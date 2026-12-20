// IA que roda dentro do navegador, na placa de vídeo do próprio aparelho, com o WebLLM.
// Grátis, sem conta, e nada do que a pessoa escreve sai daqui. O modelo é baixado uma vez e fica guardado.

import { locale, tr } from '../i18n.js';
import { AiError } from './errors.js';
import { withoutThinking } from './json.js';

const LIB = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js';

/** Modelos testados em português nas tarefas do Habit. `f16` gasta menos memória, mas nem toda placa aceita. */
export const LOCAL_MODELS = [
  { id: 'gemma', name: 'Gemma 2 2B', maker: 'Google', size: 1.5, memory: 2.5, context: 4096, f16: 'gemma-2-2b-it-q4f16_1-MLC', f32: 'gemma-2-2b-it-q4f32_1-MLC', hint: tr('O mais equilibrado nos testes') },
  { id: 'qwen', name: 'Qwen 2.5 1.5B', maker: 'Alibaba', size: 0.9, memory: 1.9, context: 4096, f16: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', f32: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC', hint: tr('O mais leve, para placas simples') },
  { id: 'llama', name: 'Llama 3.2 3B', maker: 'Meta', size: 1.8, memory: 3, context: 2048, f16: 'Llama-3.2-3B-Instruct-q4f16_1-MLC', f32: 'Llama-3.2-3B-Instruct-q4f32_1-MLC', hint: tr('Conversa um pouco melhor e pede mais memória') },
];

// ---------- estado que a tela acompanha ----------

let status = { state: 'desligado', progress: 0, text: '', model: null };
const listeners = new Set();
const update = (changes) => { status = { ...status, ...changes }; for (const l of listeners) l(status); };
export const localStatus = () => status;
export const onLocalStatus = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

let libPromise = null;
const lib = () => {
  libPromise ??= import(LIB).catch(() => { libPromise = null; throw new AiError('rede', tr('Não consegui carregar o motor da IA local. Verifique a internet.')); });
  return libPromise;
};
// O cache comum do navegador recusa arquivos grandes do modelo, por isso ele vai para o disco do site (OPFS).
const config = (webllm) => ({ ...webllm.prebuiltAppConfig, cacheBackend: 'opfs' });

// ---------- o aparelho aguenta? ----------

let gpuPromise = null;
export function gpuInfo() {
  gpuPromise ??= (async () => {
    if (!navigator.gpu) return { ok: false, reason: tr('Este navegador não tem WebGPU. Use o Chrome ou o Edge atualizado.') };
    if (!navigator.storage?.getDirectory) return { ok: false, reason: tr('Este navegador não deixa o site guardar o modelo.') };
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
    if (!adapter) return { ok: false, reason: tr('O navegador não encontrou uma placa de vídeo compatível.') };
    const phone = /android|iphone|ipad|mobile/i.test(navigator.userAgent);
    return { ok: true, phone, f16: adapter.features.has('shader-f16'), name: [adapter.info?.vendor, adapter.info?.architecture].filter(Boolean).join(' ') };
  })();
  return gpuPromise;
}

const variant = async (model) => ((await gpuInfo()).f16 ? model.f16 : model.f32);
const find = (id) => LOCAL_MODELS.find((m) => m.id === id) || LOCAL_MODELS[0];

export async function isDownloaded(id) {
  try {
    const webllm = await lib();
    return await webllm.hasModelInCache(await variant(find(id)), config(webllm));
  } catch { return false; }
}

export async function deleteLocal(id) {
  const webllm = await lib();
  if (status.model === id) stopLocal();
  await webllm.deleteModelAllInfoInCache(await variant(find(id)), config(webllm));
}

// ---------- ligar e desligar ----------

let worker = null;
let engine = null;
let loading = null;
let heating = null;
let session = 0;
const pending = new Set();

/**
 * O Windows derruba a placa de vídeo quando um único envio passa de uns 2 segundos, e a leitura de
 * uma mensagem longa passava disso em placas simples. Ler em blocos de 64 tokens evita a queda.
 */
const WORKER = `import { WebWorkerMLCEngineHandler } from "${LIB}";
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (message) => {
  for (const pipeline of handler.engine.loadedModelIdToPipeline.values()) pipeline.prefillChunkSize = Math.min(pipeline.prefillChunkSize, 64);
  handler.onmessage(message);
};`;

/** Um worker encerrado nunca responde. Quem estiver esperando por ele recebe o motivo na hora. */
const untilStopped = (promise) => new Promise((resolve, reject) => {
  pending.add(reject);
  promise.then(resolve, reject).finally(() => pending.delete(reject));
});

export function stopLocal(reason) {
  session += 1;
  worker?.terminate();
  worker = null;
  engine = null;
  loading = null;
  memory = null;
  clearInterval(heating);
  const error = reason instanceof AiError ? reason : new AiError('parado', tr('A IA do aparelho foi desligada.'));
  for (const reject of [...pending]) reject(error);
  update({ state: 'desligado', progress: 0, text: '', model: null });
}

const progressText = (p) => {
  const mb = p.text.match(/(\d+)\s*MB/);
  if (/fetch|param cache/i.test(p.text) && mb) return tr`Baixando o modelo: ${Number(mb[1]).toLocaleString(locale)} MB`;
  return tr('Abrindo o modelo');
};

/**
 * A primeira palavra de cada sessão demora, porque a placa ainda está montando os programas dela
 * (uns 20 segundos numa GTX 1050 Ti). Gastar isso aqui deixa a primeira pergunta rápida.
 */
async function heat(running) {
  const start = Date.now();
  update({ text: tr('Aquecendo a placa de vídeo') });
  heating = setInterval(() => update({ progress: 0.8 + 0.19 * (1 - Math.exp((start - Date.now()) / 12000)) }), 500);
  try { await running.chat.completions.create({ messages: [{ role: 'user', content: tr('Oi') }], max_tokens: 1 }); } finally { clearInterval(heating); }
}

export function loadLocal(id) {
  const model = find(id);
  if (status.state === 'pronto' && status.model === model.id) return Promise.resolve(engine);
  if (loading && status.model === model.id) return loading;
  stopLocal();
  update({ state: 'carregando', progress: 0, text: tr('Começando'), model: model.id });
  const mine = session;
  const check = () => { if (mine !== session) throw new AiError('parado', tr('A IA do aparelho foi desligada.')); };

  loading = untilStopped((async () => {
    const gpu = await gpuInfo();
    if (!gpu.ok) throw new AiError('memoria', gpu.reason);
    const webllm = await lib();
    check();
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
    worker = new Worker(url, { type: 'module' });
    // Um worker que não abre fica mudo. Sem isto, a tela esperaria para sempre em 0%.
    worker.onerror = () => {
      if (mine !== session || status.state !== 'carregando') return;
      const error = new AiError('rede', tr('O motor da IA não abriu. Verifique a internet e tente de novo.'));
      for (const reject of [...pending]) reject(error);
    };
    const starting = new webllm.WebWorkerMLCEngine(worker, {
      appConfig: config(webllm), logLevel: 'ERROR',
      initProgressCallback: (p) => { if (mine === session) update({ progress: p.progress * 0.8, text: progressText(p) }); },
    });
    await starting.reload(await variant(model), { context_window_size: model.context });
    URL.revokeObjectURL(url);
    check();
    await heat(starting);
    check();
    engine = starting;
    update({ state: 'pronto', progress: 1, text: '' });
    return engine;
  })()).catch((error) => {
    const failure = translate(error);
    if (failure.kind !== 'parado') {
      stopLocal(failure);
      update({ state: 'erro', text: failure.message, model: model.id });
    }
    throw failure;
  });
  return loading;
}

function translate(error) {
  if (error instanceof AiError) return error;
  const message = String(error?.message || error);
  if (/quota|storage|space/i.test(message)) return new AiError('memoria', tr('Faltou espaço no aparelho para guardar o modelo.'));
  if (/fetch|network|load failed/i.test(message)) return new AiError('rede', tr('O download do modelo parou. Verifique a internet e tente de novo; ele continua de onde estava.'));
  return new AiError('memoria', tr('A placa de vídeo não aguentou este modelo. Feche outros programas pesados ou escolha um serviço na nuvem.'));
}

// ---------- memória da conversa ----------

const size = (text) => Math.ceil(text.length / 3);

/** Corta as mensagens antigas para caber na memória curta do modelo. */
function fit(system, messages, context, reserve) {
  let room = context - reserve - size(system) - 40;
  const kept = [];
  for (const m of [...messages].reverse()) {
    const cost = size(m.content) + 8;
    if (kept.length && cost > room) break;
    kept.unshift({ role: m.role, content: cost > room ? m.content.slice(-Math.max(300, room * 3)) : m.content });
    room -= cost;
  }
  while (kept.length > 1 && kept[0].role !== 'user') kept.shift();
  return kept;
}

/**
 * Placas simples leem uns 50 tokens por segundo, e reler a conversa a cada pergunta custaria vários
 * segundos. O WebLLM aproveita o que já leu se receber o mesmo texto, letra por letra. Por isso a
 * conversa guarda o que foi enviado, e os dados do dia só vão de novo quando mudam.
 *
 * { state, base, hidden, sent: [{ role, content: o que a tela mostra, raw: o que o modelo recebeu }] }
 * As primeiras `hidden` falas são a preparação, que a tela não mostra. `base` é a última fala da tela antes dela.
 */
let memory = null;
const spoken = (text = '') => text.replace(/\s+/g, ' ').replace(/…$/, '').trim();

/** Monta o que vai para o modelo: continua a conversa anterior se der, ou começa outra com as últimas falas. */
export function nextTurns(past, { system, state, messages, context, reserve }) {
  const last = messages.at(-1);
  const before = messages.slice(0, -1);
  const same = (a, b) => a.role === b.role && spoken(a.content) === spoken(b.content);

  if (past) {
    const seen = past.sent.slice(past.hidden);
    // O app responde algumas perguntas sozinho. Elas entram como recado na próxima fala.
    for (let missed = 0; missed <= Math.min(6, before.length); missed += 1) {
      const known = before.slice(0, before.length - missed);
      const count = Math.min(seen.length, known.length);
      const fits = count
        ? seen.slice(-count).every((m, i) => same(m, known[known.length - count + i]))
        : !seen.length && spoken(known.at(-1)?.content) === spoken(past.base);
      if (!fits) continue;
      const note = before.slice(known.length).map((m) => `${m.role === 'user' ? tr('Eu') : 'App'}: ${m.content}`).join('\n');
      const raw = [past.state !== state && state, note && tr`Enquanto isso, no app:\n${note}`, last.content].filter(Boolean).join('\n\n');
      const sent = [...past.sent, { ...last, raw }];
      if (size(system) + sent.reduce((total, m) => total + size(m.raw) + 8, 40) > context - reserve) break;
      return { hidden: past.hidden, base: past.base, sent };
    }
  }

  const recent = before.slice(-4);
  while (recent.length && recent[0].role !== 'user') recent.shift();
  const raw = `${state}\n\n${last.content}`;
  const room = Math.max(300, (context - reserve - size(system) - size(raw)) * 3);
  return { hidden: 0, sent: [...recent.map((m) => ({ ...m, raw: m.content.slice(0, Math.floor(room / recent.length)) })), { ...last, raw }] };
}

// ---------- perguntar ----------

// Um pedido por vez, na ordem em que chegaram.
let line = Promise.resolve();
function queue(work) {
  const job = line.then(() => untilStopped(work()));
  line = job.catch(() => {});
  return job;
}

export const localAsk = (request) => queue(() => run(request));

/** Liga o modelo e já deixa lidos as instruções e o dia da pessoa. Aí a primeira pergunta quase não espera. */
export const prepareLocal = ({ history, ...request }) => queue(async () => {
  await loadLocal(request.model);
  if (memory) return;
  await run({ ...request, messages: [...history, { role: 'user', content: tr('Oi') }], maxTokens: 1 });
  memory.hidden = memory.sent.length;
  memory.base = history.at(-1)?.content;
});

/** Com `state`, é conversa e tem memória. Sem, é um pedido avulso. */
async function run({ model: id, system, state, messages, schema, onText, signal, maxTokens = 500 }) {
  const model = find(id);
  const running = await loadLocal(model.id);
  if (signal?.aborted) throw new AiError('parado', tr('Resposta interrompida.'));
  const stop = () => running.interruptGenerate();
  signal?.addEventListener('abort', stop, { once: true });
  const turns = state == null ? null : nextTurns(memory, { system, state, messages, context: model.context, reserve: maxTokens });
  memory = null;
  try {
    const stream = await running.chat.completions.create({
      messages: [{ role: 'system', content: system }, ...(turns ? turns.sent.map((m) => ({ role: m.role, content: m.raw })) : fit(system, messages, model.context, maxTokens))],
      stream: true, max_tokens: maxTokens, temperature: schema ? 0.2 : 0.6, frequency_penalty: schema ? 0 : 0.3,
      ...(schema && { response_format: { type: 'json_object', schema: JSON.stringify(schema) } }),
    });
    let text = '';
    let cut = false;
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) { text += delta; onText?.(delta); }
      if (chunk.choices[0]?.finish_reason === 'length') cut = true;
    }
    if (signal?.aborted) throw new AiError('parado', tr('Resposta interrompida.'));
    if (turns) memory = { ...turns, state, sent: [...turns.sent, { role: 'assistant', content: text, raw: text }] };
    return { text: withoutThinking(text), cut };
  } catch (error) {
    if (error instanceof AiError && error.kind === 'parado') throw error;
    // Depois que a placa cai, o motor não volta. Desligar deixa a próxima pergunta começar do zero.
    const failure = translate(error);
    stopLocal(failure);
    throw failure;
  } finally {
    signal?.removeEventListener('abort', stop);
  }
}

// Qualquer serviço que fala o formato de conversa da OpenAI: Groq, Gemini, OpenRouter, OpenAI,
// Ollama no próprio PC ou um endereço personalizado. Os modelos são listados na hora, porque mudam sempre.

import { tr } from '../i18n.js';
import { AiError } from './errors.js';

export const SERVICES = {
  groq: {
    name: 'Groq', free: true, url: 'https://api.groq.com/openai/v1', keys: 'https://console.groq.com/keys',
    about: tr('Roda modelos abertos muito rápido. O plano grátis tem limite de mensagens por minuto e por dia.'),
    prefer: [/gpt-oss-120b/, /llama.*70b/, /qwen/, /gpt-oss/],
  },
  openrouter: {
    name: 'OpenRouter', free: true, url: 'https://openrouter.ai/api/v1', keys: 'https://openrouter.ai/keys',
    about: tr('Junta dezenas de modelos. Os marcados como free não custam nada, com 50 mensagens por dia.'),
    prefer: [/^openrouter\/free$/, /:free$/],
  },
  gemini: {
    name: 'Google Gemini', free: true, url: 'https://generativelanguage.googleapis.com/v1beta/openai', keys: 'https://aistudio.google.com/apikey',
    about: tr('Tem plano grátis. Nele, o Google pode usar e revisar o que você escreve. É só para maiores de 18 anos.'),
    prefer: [/gemini-[\d.]+-flash$/, /flash(?!.*lite)/, /flash/, /gemini/],
  },
  openai: {
    name: 'OpenAI', url: 'https://api.openai.com/v1', keys: 'https://platform.openai.com/api-keys',
    about: tr('A mesma empresa do ChatGPT. É paga por uso e separada da assinatura do ChatGPT.'),
    prefer: [/^gpt-[\d.]+-mini$/, /^gpt-[\d.]+$/, /^gpt-/],
  },
  ollama: {
    name: tr('Ollama no seu PC'), url: 'http://localhost:11434/v1', noKey: true, keys: 'https://ollama.com/download',
    about: tr('Para quem já roda modelos no computador. Só funciona neste PC, e o Ollama precisa liberar o endereço do Habit em OLLAMA_ORIGINS.'),
    prefer: [/./],
  },
  outro: { name: tr('Outro serviço'), url: '', about: tr('Qualquer endereço compatível com a API da OpenAI.'), prefer: [/./] },
};

const NOT_CHAT = /whisper|tts|embed|image|audio|moderation|guard|dall|realtime|transcri|imagen|veo|aqa|robotics|computer|lyria|sora|banana|orpheus|playai|rerank|-live/i;

const headers = (config) => ({
  'Content-Type': 'application/json',
  ...(config.key && { Authorization: `Bearer ${config.key}` }),
});

async function fail(response, name) {
  let detail = '';
  try {
    const body = await response.json();
    const error = Array.isArray(body) ? body[0]?.error : body.error;
    detail = error?.message || body.detail || body.message || '';
  } catch { /* resposta sem corpo legível */ }
  const { status } = response;
  if (status === 401 || status === 403 || /api key/i.test(detail)) return new AiError('chave', tr`${name} não aceitou essa chave. Confira se ela foi copiada inteira.`);
  if (status === 402) return new AiError('saldo', tr`A conta em ${name} está sem créditos.`);
  if (status === 429) return new AiError('limite', tr`Você chegou ao limite de uso de ${name}. Espere um pouco ou troque de modelo.`);
  if (status === 404) return new AiError('modelo', tr`${name} não encontrou esse modelo. Escolha outro nos Ajustes.`);
  if (status >= 500) return new AiError('servico', tr`${name} está instável agora. Tente de novo em instantes.`);
  return new AiError('pedido', tr`${name} recusou o pedido${detail ? `: ${String(detail).slice(0, 180)}` : ''}.`);
}

async function call(config, path, options = {}) {
  const name = SERVICES[config.service]?.name || tr('o serviço');
  let response;
  try {
    response = await fetch(`${config.url.replace(/\/+$/, '')}${path}`, { ...options, headers: headers(config), referrerPolicy: 'no-referrer' });
  } catch (error) {
    if (error.name === 'AbortError') throw new AiError('parado', tr('Resposta interrompida.'));
    throw new AiError('rede', config.service === 'ollama' ? tr('Não achei o Ollama neste PC. Veja se ele está aberto e se OLLAMA_ORIGINS inclui este endereço.') : tr`Não consegui falar com ${name}. Verifique a internet.`);
  }
  if (!response.ok) throw await fail(response, name);
  return response;
}

/** Modelos de conversa do serviço, com o mais indicado na frente. */
export async function listModels(config) {
  const body = await (await call(config, '/models')).json();
  const raw = (body.data || body.models || []).map((m) => ({ id: String(m.id || m.name).replace(/^models\//, ''), created: m.created || 0 })).filter((m) => m.id && !NOT_CHAT.test(m.id));
  if (config.service === 'openrouter' && !raw.some((m) => m.id === 'openrouter/free')) raw.unshift({ id: 'openrouter/free', created: 0 });
  const prefer = SERVICES[config.service]?.prefer || [/./];
  const rank = (id) => { const i = prefer.findIndex((r) => r.test(id)); return i < 0 ? prefer.length : i; };
  return raw.sort((a, b) => rank(a.id) - rank(b.id) || b.created - a.created || b.id.localeCompare(a.id, undefined, { numeric: true })).map((m) => m.id);
}

/** A lista de modelos do OpenRouter é pública, então lá a chave precisa de uma conferência própria. */
export async function checkKey(config) {
  if (config.service === 'openrouter') await call(config, '/key');
  return listModels(config);
}

const withFiles = (messages, files) => messages.map((m, i) => (i === messages.length - 1 && files?.length
  ? { role: m.role, content: [{ type: 'text', text: m.content }, ...files.map((f) => ({ type: 'image_url', image_url: { url: `data:${f.type};base64,${f.data}` } }))] }
  : { role: m.role, content: m.content }));

export async function compatAsk({ config, system, messages, files, json = false, onText, signal }) {
  const body = {
    model: config.model, stream: Boolean(onText),
    messages: [{ role: 'system', content: system }, ...withFiles(messages, files)],
    ...(json && { response_format: { type: 'json_object' } }),
  };
  const send = (payload) => call(config, '/chat/completions', { method: 'POST', body: JSON.stringify(payload), signal });
  let response;
  try {
    response = await send(body);
  } catch (error) {
    // Nem todo modelo aceita o modo JSON. O formato já está descrito no pedido, então dá para seguir sem ele.
    if (!json || error.kind !== 'pedido') throw error;
    const { response_format: _, ...plainBody } = body;
    response = await send(plainBody);
  }
  if (!onText) {
    const data = await response.json();
    const choice = data.choices?.[0];
    return { text: choice?.message?.content || '', cut: choice?.finish_reason === 'length' };
  }

  let text = '';
  let buffer = '';
  let cut = false;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        const data = line.trim().replace(/^data:\s*/, '');
        if (!data || data === '[DONE]' || !data.startsWith('{')) continue;
        const event = JSON.parse(data);
        if (event.error) throw new AiError('servico', String(event.error.message || tr('O serviço interrompeu a resposta.')).slice(0, 200));
        const choice = event.choices?.[0];
        if (choice?.finish_reason === 'length') cut = true;
        const delta = choice?.delta?.content;
        if (delta) { text += delta; onText(delta); }
      }
    }
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error.name === 'AbortError') throw new AiError('parado', tr('Resposta interrompida.'));
    throw new AiError('rede', tr('A resposta foi cortada no meio. Verifique a internet.'));
  }
  return { text, cut };
}

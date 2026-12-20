// Qual IA responde. A IA do Habit já vem ligada. Quem quiser troca pela própria chave (de um serviço ou do Claude),
// usa sem IA, ou, num computador com placa de vídeo, roda um modelo aberto no próprio aparelho.

import { tr } from '../i18n.js';
import { html, cls, confirmBox, num, toast, useEffect, useReducer, useState } from '../ui.js';
import { profile } from '../store.js';
import { link } from '../router.js';
import { ageOf } from '../domain/body.js';
import { aiInfo, aiSettings, chat, habitStatus, saveAi } from '../ai/index.js';
import { CLAUDE_MODELS, claudeCheck } from '../ai/claude.js';
import { checkKey, SERVICES } from '../ai/compat.js';
import { deleteLocal, gpuInfo, isDownloaded, loadLocal, LOCAL_MODELS, localStatus, onLocalStatus, stopLocal } from '../ai/webllm.js';
import { Page } from '../components/Shell.js';
import { Panel, Tile } from '../components/Panel.js';
import { Icon } from '../components/Icon.js';
import { Bar } from '../components/Bars.js';
import { Prose } from '../components/AiText.js';
import { Chips, Choices, Select, Switch, Text } from '../components/Form.js';

const ALL_OPTIONS = [
  { key: 'habit', title: tr('IA do Habit'), icon: 'brilho', color: 'ciano', text: tr('Grátis e já vem ligada. Conversa, monta etapas e lê fichas e fotos.') },
  { key: 'chave', title: tr('Minha própria chave'), icon: 'nuvem', color: 'azul', text: tr('Para quem já tem conta no Claude, Groq, Gemini, OpenRouter ou OpenAI.') },
  { key: 'aparelho', title: tr('Neste computador'), icon: 'escudo', color: 'verde', text: tr('Uma IA aberta roda na sua placa de vídeo, sem enviar nada. Precisa baixar 1 GB ou mais.') },
  { key: 'basico', title: tr('Modo básico'), icon: 'alvo', color: 'violeta', text: tr('Sem IA. Respostas prontas sobre o seu dia, mesmo sem internet.') },
];

// No celular, o modelo do aparelho passa da memória e o navegador fecha a página. Lá ele nem aparece.
const PHONE = /android|iphone|ipad|mobile/i.test(navigator.userAgent);

/** As opções que fazem sentido aqui. A IA do Habit some se o site não tiver ela ligada. */
export const aiOptions = (current) => ALL_OPTIONS.filter((o) => (o.key === 'habit' ? habitStatus().reason !== 'site'
  : o.key === 'aparelho' ? current === 'aparelho' || (!PHONE && 'gpu' in navigator) : true));

/** servico e claude aparecem juntos, como "Minha própria chave". */
const choiceOf = (mode) => (mode === 'servico' || mode === 'claude' ? 'chave' : mode);

export default function AjustesIA({ start }) {
  const [, redraw] = useReducer((n) => n + 1, 0);
  const info = aiInfo();
  const options = aiOptions(info.mode);
  const wanted = choiceOf(start);
  const [mode, setMode] = useState(options.some((o) => o.key === wanted) ? wanted : choiceOf(info.mode));
  useEffect(() => onLocalStatus(redraw), []);
  const option = options.find((o) => o.key === mode) || options[0];
  const active = choiceOf(info.mode) === option.key;

  return html`<${Page} title="Qual IA responde" back=${[link('ajustes'), tr('Ajustes')]} icon=${html`<${Tile} color="ciano" icon="conversa" size=${46} />`} side=${html`<${Now} info=${info} option=${option} />`}>
    <${Choices} value=${option.key} onChange=${setMode} options=${options} />
    <${Panel} key=${option.key} color=${option.color} title=${option.title} note=${active ? tr('Em uso') : ''}><${SETUP[option.key]} active=${active} start=${start} /><//>
    <${Panel} plain=${true} title="Privacidade">
      <${Switch} label="A IA pode saber dos vícios que estou largando" checked=${aiSettings().shareQuit} onChange=${(shareQuit) => saveAi({ shareQuit })}
        hint="Vale para a IA do Habit e para as da nuvem. Desligado, ela nunca recebe esses dados, e o botão de emergência usa as respostas do próprio Habit." />
      <p class="small mute">As chaves próprias ficam só neste aparelho. Elas não entram no backup nem na sua conta, e vão direto para o serviço que você escolher.</p>
    <//>
  <//>`;
}

const use = (changes, name) => { saveAi(changes); toast(tr`${name} em uso`); };

// ---------- IA do Habit ----------

function Habit({ active }) {
  const { ok, reason } = habitStatus();
  if (!ok && reason === 'idade') return html`<p>A IA do Habit usa o Gemini, do Google, e pelos termos do Google ela é só para maiores de 18 anos. Você pode usar o modo básico ou a sua própria chave.</p>`;
  return html`<p>Já vem ligada e não precisa de conta nem de chave. Ela conversa sobre qualquer assunto, divide projetos em etapas, lê fichas, PDFs e fotos de prato, e comenta seus resultados.</p>
    <p class="small mute">É o Gemini, do Google, pelo Firebase deste site. O uso grátis tem um limite por dia, dividido entre quem usa o site. Se ele acabar, o Habit responde no modo básico até liberar.</p>
    ${!active && html`<div><button class="btn" onClick=${() => use({ mode: 'habit' }, tr('IA do Habit'))}>Usar a IA do Habit</button></div>`}`;
}

// ---------- modo básico ----------

function Basic({ active }) {
  return html`<p>Entende frases como "bebi 500 ml", "almocei arroz, feijão e frango" e "marcar dentista amanhã às 14h por 1h". Também diz o que fazer agora e quando cada projeto termina. Funciona sem internet.</p>
    ${!active && html`<div><button class="btn" onClick=${() => use({ mode: 'basico' }, tr('Modo básico'))}>Usar o modo básico</button></div>`}`;
}

// ---------- no computador ----------

function Device({ active }) {
  const settings = aiSettings();
  const status = localStatus();
  const [gpu, setGpu] = useState(null);
  const [pick, setPick] = useState(settings.local);
  const [saved, setSaved] = useState({});
  const model = LOCAL_MODELS.find((m) => m.id === pick);
  const using = active && settings.local === pick;
  const busy = status.state === 'carregando';
  const loading = busy && status.model === pick;

  useEffect(() => { gpuInfo().then(setGpu); }, []);
  useEffect(() => { if (gpu?.ok && saved[pick] == null) isDownloaded(pick).then((value) => setSaved((s) => ({ ...s, [pick]: value }))); }, [gpu, pick]);

  const start = async () => {
    try {
      await loadLocal(pick);
      setSaved((s) => ({ ...s, [pick]: true }));
      use({ mode: 'aparelho', local: pick }, model.name);
    } catch { /* o motivo já aparece na tela, vindo do status */ }
  };
  const erase = async () => {
    if (!await confirmBox({ title: tr`Apagar ${model.name}?`, text: tr`Libera ${num(model.size, 1)} GB. Para usar de novo, será preciso baixar outra vez.`, confirm: tr('Apagar modelo') })) return;
    await deleteLocal(pick).catch(() => {});
    setSaved((s) => ({ ...s, [pick]: false }));
    if (using) saveAi({ mode: 'habit' });
    toast(tr('Modelo apagado'));
  };

  if (!gpu) return html`<div class="row"><span class="spin"></span><span>Vendo se a sua placa de vídeo aguenta</span></div>`;
  if (!gpu.ok) return html`<p>${gpu.reason}</p><p>Nesse caso, use a IA do Habit.</p>`;
  return html`
    ${gpu.phone && html`<p class="note">Em celular a memória costuma não dar conta. Se o navegador fechar sozinho, use a IA do Habit.</p>`}
    <${Models} label="Modelo" value=${pick} onChange=${(id) => !busy && setPick(id)}
      rows=${LOCAL_MODELS.map((m) => [m.id, m.name, `${m.hint}${m.id === 'llama' ? '. Built with Llama' : ''}`, `${num(m.size, 1)} GB`])} />
    ${loading ? html`<div class="stack-s" role="status">
        <${Bar} value=${status.progress * 100} height=${18} label="Download do modelo" />
        <div class="between"><span>${status.text}, ${Math.round(status.progress * 100)}%</span><button class="textbtn" onClick=${stopLocal}>Cancelar</button></div>
      </div>`
    : html`<div class="row">
        ${!using && html`<button class="btn" onClick=${start}>${saved[pick] ? tr`Usar ${model.name}` : tr`Baixar ${num(model.size, 1)} GB e usar`}</button>`}
        ${saved[pick] && html`<button class="textbtn" onClick=${erase}>Apagar do aparelho</button>`}
      </div>`}
    ${status.state === 'erro' && status.model === pick && html`<p class="note" data-c="vermelho" role="alert">${status.text}</p>`}
    <p class="small mute">O download acontece uma vez e continua de onde parou. São modelos pequenos: bons para o dia a dia, mas erram mais que os da nuvem. Os arquivos vêm do Hugging Face e seguem as licenças de cada criador: <a href="https://ai.google.dev/gemma/terms" target="_blank" rel="noreferrer">Gemma</a>, <a href="https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct" target="_blank" rel="noreferrer">Qwen</a> e <a href="https://www.llama.com/llama3_2/license/" target="_blank" rel="noreferrer">Llama 3.2</a>.</p>`;
}

/** Lista de modelos: [id, nome, explicação, número à direita]. */
const Models = ({ label, rows, value, onChange }) => html`<div class="models" role="radiogroup" aria-label=${label}>
  ${rows.map(([id, name, hint, side]) => html`<button type="button" key=${id} class="model" role="radio" aria-checked=${String(id === value)} onClick=${() => onChange(id)}>
    <i class="choice-mark"><${Icon} name="ok" size=${17} /></i><span class="grow"><b>${name}</b><span class="small">${hint}</span></span><span class="strong nowrap">${side}</span>
  </button>`)}
</div>`;

// ---------- chave própria ----------

/** Serviços na ordem em que aparecem: primeiro os grátis, depois o Claude e os pagos. */
const KEYS = [...['groq', 'gemini', 'openrouter'].map((id) => [id, tr`${SERVICES[id].name}, grátis`]), ['claude', 'Claude'], ...['openai', 'ollama', 'outro'].map((id) => [id, SERVICES[id].name])];

function OwnKey({ start }) {
  const settings = aiSettings();
  const info = aiInfo();
  const [pick, setPick] = useState(start === 'claude' || (start !== 'servico' && settings.mode === 'claude') ? 'claude' : settings.service);
  return html`<p>Use a sua própria conta. As mensagens vão direto para o serviço escolhido, com o limite e o preço dele.</p>
    <${Chips} label="Serviço" value=${pick} onChange=${setPick} options=${KEYS} />
    ${pick === 'claude' ? html`<${Claude} key="claude" active=${info.mode === 'claude'} />` : html`<${Cloud} key=${pick} service=${pick} active=${info.mode === 'servico'} />`}`;
}

function Cloud({ active, service }) {
  const settings = aiSettings();
  const info = SERVICES[service];
  const [key, setKey] = useState(settings.keys[service] || '');
  const [url, setUrl] = useState(settings.customUrl);
  const [models, setModels] = useState(null);
  const [state, setState] = useState(null);
  const using = active && settings.service === service;
  const age = ageOf(profile());
  const blocked = service === 'gemini' && age != null && age < 18;

  const check = async (event) => {
    event?.preventDefault();
    setState('conferindo');
    try {
      const list = await checkKey({ service, url: service === 'outro' ? url.trim() : info.url, key: key.trim() });
      if (!list.length) throw new Error(tr`${info.name} não devolveu nenhum modelo de conversa.`);
      const now = aiSettings();
      const model = list.includes(now.models[service]) ? now.models[service] : list[0];
      setModels(list);
      setState(null);
      use({ mode: 'servico', service, customUrl: url.trim(), keys: { ...now.keys, [service]: key.trim() }, models: { ...now.models, [service]: model } }, info.name);
    } catch (error) { setState(error.message); }
  };
  const forget = () => {
    const now = aiSettings();
    const { [service]: _, ...keys } = now.keys;
    saveAi({ keys, ...(using && { mode: 'habit' }) });
    setKey(''); setModels(null);
    toast(tr('Chave apagada deste aparelho'));
  };
  const model = settings.models[service] || '';

  return html`
    <p>${info.about}</p>
    ${blocked ? html`<p class="note">Pelos termos do Google, menores de 18 anos não podem usar a API do Gemini. Groq e OpenRouter também têm plano grátis.</p>` : html`<form class="stack" onSubmit=${check}>
      ${service === 'outro' && html`<${Text} label="Endereço da API" value=${url} onChange=${setUrl} placeholder="https://exemplo.com/v1" inputmode="url" />`}
      ${!info.noKey && html`<${Text} label="Chave de API" type="password" value=${key} onChange=${setKey} placeholder="Cole a chave aqui" autocomplete="off" spellcheck="false" hint=${info.keys ? html`Ainda não tem? <a href=${info.keys} target="_blank" rel="noreferrer">Crie uma na página de chaves</a>${info.free ? tr(', é grátis.') : '.'}` : null} />`}
      ${info.noKey && html`<p><a href=${info.keys} target="_blank" rel="noreferrer">Baixar o Ollama</a></p>`}
      <div class="row">
        <button class="btn" disabled=${state === 'conferindo' || (service === 'outro' ? !url.trim() : !info.noKey && !key.trim())}>${state === 'conferindo' ? tr('Conferindo') : using && !models ? tr('Conferir de novo') : tr('Conferir e usar')}</button>
        ${settings.keys[service] && html`<button type="button" class="textbtn" onClick=${forget}>Apagar chave</button>`}
      </div>
      ${state && state !== 'conferindo' && html`<p class="note" data-c="vermelho" role="alert">${state}</p>`}
    </form>`}
    ${using && (models ? html`<${Select} label="Modelo" value=${model} onChange=${(m) => saveAi({ models: { ...aiSettings().models, [service]: m } })} options=${models.map((m) => [m, m])} hint="O mais indicado vem primeiro. A lista é a que o serviço oferece agora." />`
    : html`<p class="small">Modelo em uso: <b>${model}</b>. <button class="textbtn" onClick=${check}>Ver outros modelos</button></p>`)}`;
}

// ---------- Claude ----------

/** Custo aproximado de uma mensagem com o resumo do dia junto: 3 mil tokens lidos e mil escritos. */
const perMessage = ([input, output]) => (3000 * input + 1000 * output) / 1e6;

function Claude({ active }) {
  const settings = aiSettings();
  const [key, setKey] = useState(settings.keys.claude || '');
  const [state, setState] = useState(null);
  const check = async (event) => {
    event.preventDefault();
    setState('conferindo');
    try {
      const list = await claudeCheck(key.trim());
      const now = aiSettings();
      const chosen = list.includes(now.claudeModel) ? now.claudeModel : CLAUDE_MODELS.find((m) => list.includes(m.id))?.id || now.claudeModel;
      setState(null);
      use({ mode: 'claude', claudeModel: chosen, keys: { ...now.keys, claude: key.trim() } }, CLAUDE_MODELS.find((m) => m.id === chosen).name);
    } catch (error) { setState(error.message); }
  };
  const forget = () => {
    const { claude: _, ...keys } = aiSettings().keys;
    saveAi({ keys, ...(active && { mode: 'habit' }) });
    setKey('');
    toast(tr('Chave apagada deste aparelho'));
  };
  return html`
    <form class="stack" onSubmit=${check}>
      <${Text} label="Chave de API da Anthropic" type="password" value=${key} onChange=${setKey} placeholder="sk-ant-..." autocomplete="off" spellcheck="false"
        hint=${html`<a href="https://platform.claude.com/docs/en/get-api-key" target="_blank" rel="noreferrer">Como criar a chave</a>. Faça uma só para o Habit, num workspace com limite de gasto e com data para vencer. Assim, se ela vazar, o estrago é pequeno.`} />
      <div class="row">
        <button class="btn" disabled=${!key.trim() || state === 'conferindo'}>${state === 'conferindo' ? tr('Conferindo') : active ? tr('Conferir de novo') : tr('Conferir e usar')}</button>
        ${settings.keys.claude && html`<button type="button" class="textbtn" onClick=${forget}>Apagar chave</button>`}
      </div>
      ${state && state !== 'conferindo' && html`<p class="note" data-c="vermelho" role="alert">${state}</p>`}
    </form>
    <${Models} label="Modelo do Claude" value=${settings.claudeModel} onChange=${(claudeModel) => saveAi({ claudeModel })} rows=${CLAUDE_MODELS.map((m) => [m.id, m.name, m.hint, `US$ ${num(perMessage(m.price), 3)}`])} />
    <p class="small mute">O valor é uma estimativa por mensagem comum, pela tabela da Anthropic. Ler foto ou PDF custa mais. Se o filtro de segurança de um modelo recusar um pedido por engano, a Anthropic repassa a outro modelo Claude, com o preço dele.</p>`;
}

const SETUP = { habit: Habit, chave: OwnKey, aparelho: Device, basico: Basic };

// ---------- coluna do lado ----------

const ALL = ['habit', 'chave', 'aparelho', 'basico'];
const CAN = [
  [tr('Responde sobre o seu dia'), ALL],
  [tr('Divide o projeto em etapas'), ALL, { basico: tr('com roteiros prontos') }],
  [tr('Lê ficha de treino impressa'), ALL],
  [tr('Conversa sobre qualquer assunto'), ['habit', 'chave', 'aparelho']],
  [tr('Comenta seu corpo e sua semana'), ['habit', 'chave', 'aparelho']],
  [tr('Lê ficha à mão e prato por foto'), ['habit', 'chave'], { chave: tr('se o modelo enxergar imagens') }],
  [tr('Funciona sem internet'), ['basico', 'aparelho'], { aparelho: tr('depois de baixado') }],
];
const WHERE = {
  habit: tr('O que você escreve e o resumo do seu dia vão para o Gemini, do Google. No uso grátis, o Google pode usar esses dados para melhorar os serviços dele.'),
  basico: tr('O que você escreve não vai para nenhuma IA de fora.'),
  aparelho: tr('A IA roda aqui, e o que você escreve não vai para nenhuma IA de fora.'),
  servico: tr('O que você escreve e o resumo do seu dia vão para o serviço escolhido.'),
  claude: tr('O que você escreve e o resumo do seu dia vão para a Anthropic.'),
};

function Now({ info, option }) {
  const [test, setTest] = useState(null);
  const run = async () => {
    setTest({ busy: true, text: '' });
    const start = performance.now();
    const reply = await chat({ messages: [{ role: 'user', content: tr('Me dê uma ideia curta para organizar melhor o meu dia.') }], onText: (text) => setTest({ busy: true, text }) });
    setTest({ text: reply.text, note: reply.warning || tr`Respondeu em ${num((performance.now() - start) / 1000, 1)} segundos.` });
  };
  return html`
    <${Panel} color="ciano" solid=${true} title="Em uso agora">
      <p class="big">${info.name}</p>
      <p>${WHERE[info.mode]}</p>
      ${info.mode !== 'basico' && html`<div><button class="btn" disabled=${test?.busy} onClick=${run}>${test?.busy ? tr('Testando') : tr('Fazer um teste')}</button></div>`}
    <//>
    ${test && html`<${Panel} color="ciano" title="Resposta">${test.text ? html`<${Prose} text=${test.text} />${test.note && html`<p class="small mute">${test.note}</p>`}` : html`<div class="row"><span class="spin"></span><span>${localStatus().state === 'carregando' ? localStatus().text : tr('Pensando')}</span></div>`}<//>`}
    <${Panel} color=${option.color} plain=${true} title="O que esta opção faz">
      <ul class="can">${CAN.map(([label, modes, notes]) => {
    const yes = modes.includes(option.key);
    return html`<li key=${label} class=${cls(!yes && 'mute')}><span data-c=${yes ? 'verde' : 'cinza'}><${Icon} name=${yes ? 'ok' : 'fechar'} size=${17} /></span><span><span class="sr">${yes ? tr('Sim: ') : tr('Não: ')}</span>${label}${yes && notes?.[option.key] ? `, ${notes[option.key]}` : ''}</span></li>`;
  })}</ul>
    <//>`;
}

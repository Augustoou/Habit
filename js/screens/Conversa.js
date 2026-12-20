// Conversa: responde dúvidas, monta tarefas e registra o que a pessoa contar ("bebi 500 ml").

import { tr } from '../i18n.js';
import { html, cls, confirmBox, toast, useEffect, useReducer, useRef, useState } from '../ui.js';
import { all, db, patch, profile, put, remove, shown } from '../store.js';
import { link } from '../router.js';
import { duration, relativeDay, toKey } from '../domain/dates.js';
import { aiInfo, chat, prepareChat } from '../ai/index.js';
import { describeCommand, parseCommand } from '../ai/commands.js';
import { isCrisis } from '../ai/support.js';
import { localStatus, onLocalStatus } from '../ai/webllm.js';
import { keptIn } from '../services/account.js';
import { record, toDraft } from '../services/record.js';
import { Page } from '../components/Shell.js';
import { Panel, Tile } from '../components/Panel.js';
import { Bar } from '../components/Bars.js';
import { Icon } from '../components/Icon.js';
import { GrowText } from '../components/Form.js';
import { Prose } from '../components/AiText.js';
import { TaskSheet } from './Hoje.js';
import { CrisisCalls } from './Sos.js';

const DAY = 86400000;
const say = (message) => put('chats', { at: Date.now(), ...message });
const history = () => [...all('chats')].sort((a, b) => a.at - b.at);

// A resposta continua sendo escrita mesmo que a pessoa mude de tela no meio.
let live = null;
const watchers = new Set();
const setLive = (value) => { live = value; for (const w of watchers) w(); };

/** O que a IA recebe: só as últimas 24 horas, começando por uma fala da pessoa. */
function context() {
  const recent = history().filter((m) => m.at > Date.now() - DAY).slice(-20)
    .map((m) => ({ role: m.role, content: m.command ? (m.state === 'feito' ? tr`Registrado: ${m.result}` : tr('Não registrei nada.')) : m.content }))
    .filter((m) => m.content);
  return recent.slice(Math.max(0, recent.findIndex((m) => m.role === 'user')));
}

async function answer() {
  const control = new AbortController();
  setLive({ text: '', control });
  const reply = await chat({ messages: context(), signal: control.signal, onText: (text) => setLive({ text, control }) });
  setLive(null);
  const { text, tasks = [], links = [], by, warning, crisis, stopped } = reply;
  if (text || tasks.length) say({ role: 'assistant', content: text, tasks, links, by, warning, crisis, stopped });
}

async function send(text) {
  const said = text.trim();
  if (!said || live) return;
  say({ role: 'user', content: said });
  const command = isCrisis(said) ? null : parseCommand(said, { db: db(), profile: profile() });
  if (command) say({ role: 'assistant', content: `${describeCommand(command)}?`, command, at: Date.now() + 1 });
  else await answer();
}

export default function Conversa() {
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState(null);
  const end = useRef(null);
  const list = history().slice(-80);
  const info = aiInfo();

  useEffect(() => { watchers.add(redraw); const stop = onLocalStatus(redraw); return () => { watchers.delete(redraw); stop(); }; }, []);
  // O modelo do aparelho leva alguns segundos para ligar, então começa assim que a conversa abre.
  useEffect(() => { if (localStatus().state !== 'erro') prepareChat(context()); }, []);
  useEffect(() => { if (list.length) end.current?.scrollIntoView({ block: 'end' }); }, [list.length, live?.text.length]);

  const submit = (event) => { event?.preventDefault(); if (live) return; send(text); setText(''); };
  const clear = async () => {
    if (await confirmBox({ title: tr('Apagar a conversa?'), text: tr('As mensagens somem de todos os seus aparelhos. O que você registrou por aqui continua salvo.'), confirm: tr('Apagar conversa') })) for (const m of history()) remove('chats', m.id);
  };
  const status = localStatus();
  const loading = info.mode === 'aparelho' && status.state === 'carregando';

  return html`<${Page} title="Conversa" icon=${html`<${Tile} icon="conversa" size=${46} />`} class=${cls('with-chat', list.length > 0 && 'has-chat')} side=${html`<${Examples} onPick=${send} />`}
    lead=${html`Quem responde é ${info.mode === 'basico' ? tr('o modo básico, sem internet') : info.name}. <a href=${link('ajustes', 'ia')}>Trocar</a>`}
    actions=${list.length > 0 && html`<button class="iconbtn" aria-label="Apagar conversa" onClick=${clear}><${Icon} name="apagar" /></button>`}>
    <div class="stack">
      ${loading && html`<div class="stack-s"><${Bar} value=${status.progress * 100} label=${status.text} /><p class="small mute">${status.text}, ${Math.round(status.progress * 100)}%</p></div>`}
      ${!list.length && html`<${Hello} onPick=${send} />`}
      <ol class="chat" aria-live="polite">
        ${list.map((m, i) => {
    const day = toKey(new Date(m.at));
    const first = i === 0 || toKey(new Date(list[i - 1].at)) !== day;
    return html`${first && html`<li class="chat-day" key=${day}>${relativeDay(day)}</li>`}<${Message} key=${m.id} m=${m} engine=${info.name} onDraft=${setDraft} />`;
  })}
        ${live && html`<li class="bubble">${live.text ? html`<${Prose} text=${live.text} />` : html`<div class="row" role="status"><span class="spin"></span><span class="sr">Pensando</span></div>`}</li>`}
      </ol>
      <div ref=${end} class="chat-end" aria-hidden="true"></div>
    </div>
    <form class="quick talkbar" onSubmit=${submit}>
      <label><span class="sr">Sua mensagem</span><${GrowText} value=${text} onChange=${setText} placeholder="Pergunte ou conte o que fez" maxlength="6000" enterkeyhint="send"
        onKeyDown=${(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) submit(e); }} /></label>
      ${live ? html`<button type="button" class="send" aria-label="Parar resposta" onClick=${() => live?.control.abort()}><${Icon} name="parar" /></button>`
    : html`<button class="send" aria-label="Enviar" disabled=${!text.trim()}><${Icon} name="enviar" /></button>`}
    </form>
    ${draft && html`<${TaskSheet} draft=${draft.task} date=${draft.task.date || toKey()} onClose=${() => setDraft(null)} onSaved=${draft.done} />`}
  <//>`;
}

function Hello({ onPick }) {
  const project = db().projects.find((p) => p.status === 'ativo');
  const ideas = [tr('O que eu faço agora?'), tr('Estou sem energia, o que dá para adiar?'), project && tr`Quando termino ${project.name}?`, shown('comida') && tr('Quanta água falta hoje?')].filter(Boolean);
  const { name } = profile();
  return html`<${Panel} class="hello">
    <h2 class="title">Oi${name ? `, ${name.split(' ')[0]}` : ''}. Em que eu ajudo?</h2>
    <div class="chips">${ideas.map((t) => html`<button class="chip" key=${t} onClick=${() => onPick(t)}>${t}</button>`)}</div>
  <//>`;
}

function Message({ m, engine, onDraft }) {
  if (m.role === 'user') return html`<li class="bubble is-mine">${m.content}</li>`;
  if (m.command) return html`<${Command} m=${m} onDraft=${onDraft} />`;
  return html`<li class="bubble" data-c=${m.crisis ? 'vermelho' : null}>
    ${m.content && html`<${Prose} text=${m.content} />`}
    ${m.crisis && html`<${CrisisCalls} />`}
    ${m.tasks?.length > 0 && html`<${Tasks} m=${m} onDraft=${onDraft} />`}
    ${m.links?.length > 0 && html`<div class="row">${m.links.map(([label, name, id]) => html`<a class="btn small line" key=${label} href=${link(name, id)}>${label}</a>`)}</div>`}
    ${m.stopped && html`<p class="small mute">Você parou a resposta aqui.</p>`}
    ${m.warning ? html`<p class="small mute">${m.warning} Respondi pelo modo básico. <a href=${link('ajustes', 'ia')}>Ver a IA</a></p>`
    : m.by && m.by !== engine && !m.crisis && html`<p class="small mute">${m.by}</p>`}
  </li>`;
}

/** Cartão "Registrar 500 ml de água?": nada é gravado sem o toque de confirmação. */
function Command({ m, onDraft }) {
  const finish = (result) => patch('chats', m.id, { state: 'feito', result });
  const accept = () => {
    const done = record(m.command);
    if (done.draft) { onDraft({ task: done.draft, done: () => finish(tr`${done.draft.title} entrou na agenda.`) }); return; }
    finish(done.text);
    toast(done.text, { action: tr('Desfazer'), onAction: () => { done.undo(); patch('chats', m.id, { state: null, result: null }); } });
  };
  // Se a leitura por regras se enganou, a mesma frase vai para a conversa normal.
  const refuse = () => { remove('chats', m.id); answer(); };
  if (m.state === 'feito') return html`<li class="bubble" data-c="verde"><span class="row"><${Icon} name="ok" size=${20} /><span class="grow strong">${m.result}</span></span></li>`;
  return html`<li class="bubble"><p class="strong">${m.content}</p>
    <div class="row"><button class="btn small" onClick=${accept}>${m.command.kind === 'tarefa' ? tr('Adicionar') : m.command.kind === 'feito' ? tr('Marcar') : tr('Registrar')}</button><button class="btn small line" onClick=${refuse}>Não era isso</button></div></li>`;
}

/** Tarefas que a IA sugeriu. Cada uma passa pelo limite do dia antes de entrar na agenda. */
function Tasks({ m, onDraft }) {
  const added = m.added || [];
  const mark = (indexes) => patch('chats', m.id, { added: [...new Set([...added, ...indexes])] });
  const add = (task, i) => {
    const done = record({ kind: 'tarefa', draft: toDraft(task) });
    if (done.draft) { onDraft({ task: done.draft, done: () => mark([i]) }); return; }
    mark([i]);
    toast(done.text, { action: tr('Desfazer'), onAction: () => { done.undo(); patch('chats', m.id, { added }); } });
  };
  const addAll = () => {
    const fit = m.tasks.map((task, i) => [task, i]).filter(([, i]) => !added.includes(i)).filter(([task]) => !record({ kind: 'tarefa', draft: toDraft(task) }).draft).map(([, i]) => i);
    mark(fit);
    const left = m.tasks.length - added.length - fit.length;
    toast(left ? tr`${fit.length} na agenda. ${left === 1 ? tr('Uma não coube') : tr`${left} não couberam`} no limite do dia, toque nela para ajustar.` : tr('Tudo na agenda'));
  };
  return html`<div class="stack-s">
    <ul class="list bubble-tasks">${m.tasks.map((t, i) => html`<li key=${i}><div class="item">
      <span class="grow"><span class="strong">${t.title}</span><span class="small mute" style="display:block">${relativeDay(toDraft(t).date)}${t.start ? tr` às ${t.start}` : ''}, ${duration(t.minutes)}</span></span>
      ${added.includes(i) ? html`<span class="tag" data-c="verde"><${Icon} name="ok" size=${16} />Na agenda</span>` : html`<button class="btn small" onClick=${() => add(t, i)}>Adicionar</button>`}
    </div></li>`)}</ul>
    ${m.tasks.length - added.length > 1 && html`<div><button class="btn line small" onClick=${addAll}>Adicionar todas</button></div>`}
  </div>`;
}

// Cada exemplo: [texto, tela a que pertence]. Só aparecem os do que a pessoa acompanha.
const EXAMPLES = [
  [tr('Registrar'), 'verde', [[tr('Bebi 500 ml'), 'comida'], [tr('Almocei arroz, feijão e frango'), 'comida'], [tr('Dormi das 23h às 7h'), 'sono'], [tr('Pesei 72,5'), 'corpo']]],
  [tr('Planejar'), 'violeta', [[tr('Marcar dentista amanhã às 14h por 1h'), 'hoje'], [tr('O que eu faço agora?'), 'hoje']]],
  [tr('Entender'), 'amarelo', [[tr('Quanto falta de proteína hoje?'), 'comida'], [tr('Como foi meu dia?'), 'hoje'], [tr('Que horas eu devo dormir?'), 'sono']]],
];

function Examples({ onPick }) {
  return html`${EXAMPLES.map(([title, color, items]) => [title, color, items.filter(([, place]) => shown(place))]).filter(([, , items]) => items.length).map(([title, color, items]) => html`<${Panel} key=${title} color=${color} title=${title}>
      <ul class="list">${items.map(([t]) => html`<li key=${t}><button class="item" onClick=${() => onPick(t)}><span class="grow strong">${t}</span><${Icon} name="enviar" size=${20} /></button></li>`)}</ul>
    <//>`)}
    <p class="small mute">As mensagens ficam guardadas ${keptIn()}. Com uma IA na nuvem ligada, elas também vão para o serviço que você escolheu, junto com um resumo do seu dia.</p>`;
}

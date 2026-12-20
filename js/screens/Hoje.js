// Hoje: a barra do dia, as tarefas em quadro ou por horário, os foguinhos e os cuidados (água, comida e sono).

import { tr } from '../i18n.js';
import { html, cls, num, toast, upper, useNow, useState } from '../ui.js';
import { db, device, get, patch, profile, put, remove, saveDevice, saveProfile, shown } from '../store.js';
import { go, link } from '../router.js';
import { PLACES } from '../colors.js';
import { addDays, dayFrom, diffDays, duration, formatDay, freeTime, isWeekend, relativeDay, toClock, today, toMinutes, weekday } from '../domain/dates.js';
import { AREAS, guessArea, logId, parseTask, suggestStart } from '../domain/schedule.js';
import { checkFit, costOf, dayEnergy, EFFORTS, imbalance, nextFreeDay } from '../domain/energy.js';
import { dailyGoals } from '../domain/body.js';
import { dayPoints, weekReport } from '../domain/points.js';
import { RULES, streakStatus } from '../domain/streaks.js';
import { FLAMES } from '../domain/flames.js';
import { DayNav, Page } from '../components/Shell.js';
import { Sheet } from '../components/Sheet.js';
import { Meter, Panel, Tile } from '../components/Panel.js';
import { Bar, SegBar, WeekBars } from '../components/Bars.js';
import { Flame } from '../components/Flame.js';
import { Icon } from '../components/Icon.js';
import { LimitNote } from '../components/Limit.js';
import { markDay, quitNumber } from '../components/Streak.js';
import { WorkSheet } from '../components/WorkLog.js';
import { FoodPanel, SleepPanel, WaterPanel } from '../components/Care.js';
import { Chips, DayPicker, DurationField, Segmented, Text } from '../components/Form.js';

const hello = (hour) => (hour < 5 || hour >= 18 ? tr('Boa noite') : hour < 12 ? tr('Bom dia') : tr('Boa tarde'));
const blank = (date) => ({ title: '', area: 'outro', effort: 'medio', minutes: 30, start: '', days: [], date, since: null, note: '' });

function distance(date) {
  const days = diffDays(today(), date);
  if (Math.abs(days) < 2) return upper(relativeDay(date));
  return days < 0 ? tr`Há ${-days} dias` : tr`Daqui a ${days} dias`;
}

export default function Hoje({ route }) {
  const now = useNow();
  const adding = route.id === 'nova';
  const date = dayFrom(route.id);
  const [editing, setEditing] = useState(null);
  const [opened, setOpened] = useState(null);
  const [working, setWorking] = useState(null);
  const energy = dayEnergy(date, db(), profile());
  const points = dayPoints(date, db(), profile()).total;
  const isToday = date === today();
  const name = profile().name.split(' ')[0];

  const open = (item) => (item.source === 'task' ? setEditing(get('tasks', item.id)) : setOpened(item));

  /** Leva uma tarefa para outra coluna. Treino abre a tela de treinar e projeto abre o registro de horas. */
  const move = (item, state) => {
    if (item.source === 'task') setState(item, date, state);
    else if (item.source === 'project') { if (state !== 'todo') setWorking(get('projects', item.id)); } else if (state !== 'todo') go(item.done || !isToday ? 'treinos' : 'treinar', item.id);
  };
  const check = (item) => move(item, item.source === 'task' && item.done ? 'todo' : 'done');

  const actions = html`
    <${DayNav} prev=${link('hoje', addDays(date, -1))} next=${link('hoje', addDays(date, 1))} now=${!isToday && link('hoje')} />
    <button class="btn" onClick=${() => setEditing(blank(date))}><${Icon} name="novo" size=${20} />Nova tarefa</button>`;

  const draft = editing || (adding ? blank(date) : null);
  const closeDraft = () => { setEditing(null); if (adding) go('hoje'); };

  return html`<${Page} class="hoje" title=${isToday ? `${hello(now.getHours())}${name ? `, ${name}` : ''}` : upper(formatDay(date))} lead=${isToday ? upper(formatDay(date)) : distance(date)}
    actions=${actions} side=${html`<${Care} date=${date} now=${now} />`}>
    ${isToday && html`<${Guide} onTask=${() => setEditing(blank(date))} />`}
    <${DayBar} energy=${energy} points=${points} onOpen=${open} />
    <${Tasks} list=${energy.list} date=${date} now=${now} onCheck=${check} onOpen=${open} onMove=${move} onEdit=${setEditing} />
    ${isToday && html`<${Flames} now=${now} />`}
    ${draft && html`<${TaskSheet} draft=${draft} date=${date} onClose=${closeDraft} />`}
    ${opened && html`<${ItemSheet} item=${opened} date=${date} onClose=${() => setOpened(null)} onWork=${() => { setOpened(null); setWorking(get('projects', opened.id)); }} />`}
    ${working && html`<${WorkSheet} project=${working} date=${date} onClose=${() => setWorking(null)} />`}
  <//>`;
}

// ---------- para começar ----------

/** Primeiros passos de quem acabou de chegar. Some sozinho quando tudo foi feito. */
function Guide({ onTask }) {
  if (!profile().guide) return null;
  const d = db();
  const steps = [
    { key: 'hoje', color: 'violeta', icon: 'ok', title: tr('Marque a primeira tarefa'), done: d.tasks.length, act: onTask },
    { key: 'projetos', title: tr('Crie um projeto e veja quando termina'), done: d.projects.length, href: link('projetos', 'novo') },
    { key: 'treinos', title: tr('Monte ou envie sua ficha'), done: d.workouts.length, href: link('treinos', 'importar') },
    { key: 'foguinhos', title: shown('habitos') ? tr('Acenda o primeiro foguinho') : tr('Comece a contar os dias sem o vício'), done: d.streaks.length, href: link('foguinhos', 'novo') },
    { key: 'comida', title: tr('Registre o que comeu ou bebeu'), done: d.meals.length + d.water.length, href: link('comida') },
    { key: 'sono', title: tr('Conte como dormiu'), done: d.sleep.length, href: link('sono') },
  ].filter((s) => shown(s.key)).map((s) => ({ color: PLACES[s.key].color, icon: s.key, ...s }));
  const left = steps.filter((s) => !s.done);
  if (!left.length) return null;
  return html`<${Panel} plain=${true} title="Para começar" note=${tr`${steps.length - left.length} de ${steps.length}`}>
    <${SegBar} height=${16} label=${tr`${steps.length - left.length} de ${steps.length} passos feitos`} parts=${steps.map((s) => ({ key: s.key, size: 1, fill: s.done ? 1 : 0, color: s.color, title: s.title }))} />
    <div class="more guide">${left.map((s) => {
    const inside = html`<${Tile} icon=${s.icon} size=${34} /><span>${s.title}</span>`;
    return s.act ? html`<button key=${s.key} data-c=${s.color} onClick=${s.act}>${inside}</button>` : html`<a key=${s.key} data-c=${s.color} href=${s.href}>${inside}</a>`;
  })}</div>
    <div><button class="textbtn" onClick=${() => saveProfile({ guide: false })}>Não mostrar mais</button></div>
  <//>`;
}

// ---------- a barra do dia ----------

/** Cada tarefa é um pedaço, do tamanho do esforço que pede. Feita, ela acende; o listrado é o que ainda cabe. */
function DayBar({ energy, points, onOpen }) {
  const { list, planned, capacity, percent, free, over, reasons } = energy;
  const left = list.filter((o) => !o.done).length;
  const heavy = imbalance(list);
  const status = !list.length ? tr('Seu dia está livre') : !left ? tr('Tudo feito') : left === 1 ? tr('Falta 1 tarefa') : tr`Faltam ${left} tarefas`;
  const room = over ? tr`Passou ${duration(over)} do seu limite` : free < 5 ? tr('Você chegou ao seu limite') : list.length ? tr`Ainda cabem ${duration(free)} de esforço` : tr`Cabem ${duration(free)} de esforço`;
  const notes = [
    reasons.length > 0 && tr`Limite de ${duration(capacity)} hoje, por causa de ${reasons.join(tr(' e '))}.`,
    heavy && tr`Quase tudo no dia é ${AREAS[heavy.area].label.toLowerCase()}. Deixe um espaço para descansar a cabeça.`,
  ].filter(Boolean);
  return html`<${Meter} color="violeta" label="Progresso do dia" value=${percent} unit="%" title=${status} text=${points ? tr`${num(points)} pontos até agora` : tr('Cada tarefa feita pinta um pedaço da barra')}
    tag=${html`<p class=${cls('tag', over && 'is-solid')} data-c=${over ? 'vermelho' : null}>${room}</p>`}>
    <${SegBar} height=${46} label=${tr`${percent}% do dia cumprido. ${room}.`} free=${free} limit=${over ? capacity / planned : null} parts=${list.map((o) => ({
    key: o.key, size: costOf(o.minutes, o.effort), fill: o.ratio, color: o.color, text: o.title, onClick: () => onOpen(o),
    title: tr`${o.title}, ${duration(o.minutes)}, esforço ${EFFORTS[o.effort].label.toLowerCase()}${o.done ? tr(', feito') : ''}`,
  }))} />
    ${notes.length > 0 && html`<p class="small mute">${notes.join(' ')}</p>`}
  <//>`;
}

// ---------- as tarefas ----------

const saveTask = (task) => put('tasks', task);

function setState(item, date, state) {
  const id = logId(item.key, date);
  put('taskLogs', { ...get('taskLogs', id), id, key: item.key, date, done: state === 'done', doing: state === 'doing', doneAt: state === 'done' ? new Date().toISOString() : null });
}

/** Tira um item repetido só deste dia. */
function skip(key, date, title) {
  const id = logId(key, date);
  put('taskLogs', { id, key, date, done: false, skipped: true });
  toast(tr`${title} ficou para outro dia`, { action: tr('Desfazer'), onAction: () => remove('taskLogs', id) });
}

function Quick({ date, onEdit }) {
  const [text, setText] = useState('');
  const submit = (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    const found = parseTask(text);
    const area = found.area || 'outro';
    const draft = {
      title: found.title || text.trim(), area, effort: found.effort || AREAS[area].effort, minutes: found.minutes || 30,
      start: found.start || '', days: found.days || [], date: found.days ? null : found.date || date, since: found.days ? today() : null, note: '',
    };
    setText('');
    // Só entra direto se a frase disse a duração e a tarefa cabe no dia. Senão, abre para revisar.
    if (!found.title || !found.minutes || !checkFit(draft, db(), profile()).ok) { onEdit(draft); return; }
    const saved = saveTask(draft);
    const when = draft.days.length ? '' : ` ${relativeDay(draft.date)}`;
    toast(tr`Adicionada${when}${draft.start ? tr` às ${draft.start}` : ''}`, { action: tr('Desfazer'), onAction: () => remove('tasks', saved.id) });
  };
  return html`<form class="quick" onSubmit=${submit}>
    <label><span class="sr">Nova tarefa</span>
      <input class="input" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="Escreva uma tarefa: ler às 20h por 30 min" autocomplete="off" enterkeyhint="done" /></label>
    <button class="send" aria-label="Adicionar tarefa" disabled=${!text.trim()}><${Icon} name="novo" /></button>
  </form>`;
}

const VIEWS = [['quadro', tr('Quadro'), 'quadro'], ['horarios', tr('Horários'), 'relogio']];

function Tasks({ list, date, now, onEdit, ...actions }) {
  const [view, setView] = useState(() => device().dayView || (matchMedia('(min-width: 900px)').matches ? 'quadro' : 'horarios'));
  const pick = (next) => { setView(next); saveDevice({ dayView: next }); };
  const props = { list, date, now, ...actions };
  return html`<section class="section" aria-label="Tarefas">
    <${Quick} date=${date} onEdit=${onEdit} />
    <div class="tabs" role="tablist">${VIEWS.map(([key, label, icon]) => html`<button key=${key} role="tab" aria-selected=${String(view === key)} onClick=${() => pick(key)}><${Icon} name=${icon} size=${19} />${label}</button>`)}</div>
    ${view === 'quadro' ? html`<${Board} ...${props} onAdd=${() => onEdit(blank(date))} />` : html`<${Timeline} ...${props} />`}
  </section>`;
}

const CHECK_LABEL = { task: tr('Concluir'), workout: tr('Começar'), project: tr('Registrar horas em') };

const Check = ({ item, date, onCheck }) => html`<button class="check" role="checkbox" aria-checked=${String(item.done)} aria-label=${`${CHECK_LABEL[item.source]} ${item.title}`}
  disabled=${date > today()} onClick=${() => onCheck(item)}><${Icon} name="ok" size=${17} /></button>`;

const isLate = (item, date, now) => !item.done && !item.doing && item.start && date === today() && toMinutes(item.start) < now.getHours() * 60 + now.getMinutes();
const timeText = (item) => (item.logged && !item.done ? tr`${duration(item.logged)} de ${duration(item.minutes)}` : duration(item.minutes));

const LANES = [['todo', tr('A fazer'), 'cinza'], ['doing', tr('Em andamento'), 'azul'], ['done', tr('Feito'), 'verde']];
const laneOf = (item) => (item.done ? 'done' : item.doing ? 'doing' : 'todo');

/** Três colunas, como num quadro de papel. No computador, as tarefas são arrastadas de uma para outra. */
function Board({ list, date, now, onCheck, onOpen, onMove, onAdd }) {
  const [over, setOver] = useState('');
  const drop = (event, lane) => {
    event.preventDefault();
    setOver('');
    const item = list.find((o) => o.key === event.dataTransfer.getData('text/plain'));
    if (item && laneOf(item) !== lane && date <= today()) onMove(item, lane);
  };
  return html`<div class="board">${LANES.map(([lane, label, color]) => {
    const items = list.filter((o) => laneOf(o) === lane);
    return html`<section key=${lane} class=${cls('lane', over === lane && 'is-over', !items.length && 'is-empty')} data-c=${color} aria-label=${label}
      onDragOver=${(e) => { e.preventDefault(); setOver(lane); }} onDragLeave=${(e) => !e.currentTarget.contains(e.relatedTarget) && setOver('')} onDrop=${(e) => drop(e, lane)}>
      <div class="lane-head"><h3 class="tag is-solid">${label}</h3><span class="strong ink-c">${items.length || ''}</span></div>
      <ul class="stack-s">${items.map((o) => html`<${Card} key=${o.key} item=${o} date=${date} late=${isLate(o, date, now)} onCheck=${onCheck} onOpen=${onOpen} onMove=${onMove} />`)}</ul>
      ${lane === 'todo' && html`<button class="textbtn lane-add" onClick=${onAdd}><${Icon} name="novo" size=${18} />Adicionar tarefa</button>`}
    </section>`;
  })}</div>`;
}

function Card({ item, date, late, onCheck, onOpen, onMove }) {
  const drag = { draggable: true, onDragStart: (e) => { e.dataTransfer.setData('text/plain', item.key); e.dataTransfer.effectAllowed = 'move'; } };
  const top = html`<${Check} item=${item} date=${date} onCheck=${onCheck} /><button class="card-open" onClick=${() => onOpen(item)}>${item.title}</button>`;
  if (item.done) return html`<li class="card is-done" data-c=${item.color} ...${drag}><div class="card-top">${top}</div></li>`;
  return html`<li class="card" data-c=${item.color} ...${drag}>
    <div class="card-top">${top}
      ${!item.doing && date === today() && html`<button class="iconbtn card-start" aria-label=${tr`Começar ${item.title}`} title="Começar agora" onClick=${() => onMove(item, 'doing')}><${Icon} name="tocar" size=${18} /></button>`}
    </div>
    ${item.logged > 0 && html`<${Bar} value=${item.ratio * 100} height=${9} label="Horas de hoje" />`}
    <div class="card-meta">
      <span class="tag">${AREAS[item.area].label}</span>
      <span class=${cls('meta', late && 'is-late')} title=${late ? tr('O horário já passou') : null}><${Icon} name="relogio" size=${16} />${item.start ? `${item.start}, ` : ''}${timeText(item)}</span>
      <span class="meta flag" data-c=${EFFORTS[item.effort].color} title="Esforço"><${Icon} name="bandeira" size=${16} />${EFFORTS[item.effort].label}</span>
    </div>
  </li>`;
}

/** O dia em ordem de horário. A altura de cada bloco acompanha a duração. */
function Timeline({ list, date, now, onCheck, onOpen }) {
  if (!list.length) return html`<p class="mute timeline-empty">Nada marcado. Escreva acima o que quer fazer, com o horário e a duração.</p>`;
  const minute = now.getHours() * 60 + now.getMinutes();
  const showNow = date === today() && list.some((o) => o.start);
  const next = list.findIndex((o) => !o.start || toMinutes(o.start) > minute);
  const line = html`<li class="timeline-now" key="agora"><span class="time">${toClock(minute)}</span><i></i></li>`;
  let end = null;
  return html`<ol class="timeline" aria-label="Agenda">
    ${list.map((o, i) => {
    const start = toMinutes(o.start);
    const gap = start != null && end != null ? start - end : 0;
    const loose = !o.start && (i === 0 || list[i - 1].start);
    if (start != null) end = Math.max(end ?? 0, start + o.minutes);
    return html`
      ${gap >= 30 && html`<li class="timeline-gap" key=${`gap-${o.key}`}><span></span><span>${freeTime(gap)}</span></li>`}
      ${showNow && i === next && line}
      ${loose && html`<li class="timeline-gap" key="sem-horario"><span></span><span>Sem horário</span></li>`}
      <li key=${o.key}>
        <span class=${cls('time', isLate(o, date, now) && 'is-late')}>${o.start}</span>
        <div class=${cls('slot', o.done && 'is-done')} data-c=${o.color} style=${`min-height:${Math.max(52, Math.min(170, o.minutes * 0.75))}px`}>
          <${Check} item=${o} date=${date} onCheck=${onCheck} />
          <button class="slot-open" onClick=${() => onOpen(o)}><b>${o.title}</b><span>${timeText(o)}, ${AREAS[o.area].label.toLowerCase()}, esforço ${EFFORTS[o.effort].label.toLowerCase()}</span></button>
        </div>
      </li>`;
  })}
    ${showNow && next === -1 && line}
  </ol>`;
}

/** Treino ou projeto tocado na agenda. */
function ItemSheet({ item, date, onClose, onWork }) {
  const workout = item.source === 'workout';
  return html`<${Sheet} color=${item.color} title=${item.title} onClose=${onClose}>
    <p>${duration(item.minutes)} de ${AREAS[item.area].label.toLowerCase()}${item.start ? tr`, às ${item.start}` : ''}. ${item.done ? tr('Feito.') : item.logged ? tr`Você já fez ${duration(item.logged)}.` : item.note ? tr`São ${item.note}.` : ''}</p>
    ${item.logged > 0 && html`<${Bar} value=${item.ratio * 100} height=${14} label="Horas de hoje" />`}
    <div class="stack-s">
      ${workout ? !item.done && date === today() && html`<a class="btn wide" href=${link('treinar', item.id)}>Começar treino</a>`
    : date <= today() && html`<button class="btn wide" onClick=${onWork}>Registrar horas</button>`}
      <a class="btn line wide" href=${link(workout ? 'treinos' : 'projetos', item.id)}>${workout ? tr('Ver ficha') : tr('Ver projeto')}</a>
      ${!item.done && !item.logged && html`<button class="btn line wide" onClick=${() => { skip(item.key, date, item.title); onClose(); }}>Pular ${date === today() ? 'hoje' : tr('neste dia')}</button>`}
    </div>
  <//>`;
}

/** Criar ou editar tarefa. O botão de salvar só libera quando ela cabe no limite do dia. */
export function TaskSheet({ draft, date, onClose, onSaved }) {
  const [task, setTask] = useState(() => ({ ...draft, date: draft.date || date }));
  const [repeat, setRepeat] = useState(Boolean(draft.days?.length));
  const [areaPicked, setAreaPicked] = useState(Boolean(draft.title));
  const set = (changes) => setTask((t) => ({ ...t, ...changes }));
  const ask = { date: task.date, days: repeat ? task.days : [], minutes: task.minutes, effort: task.effort, excludeKey: task.id ? `task:${task.id}` : null };
  const fit = checkFit(ask, db(), profile());
  const freeDay = !fit.ok && !repeat ? nextFreeDay(ask, db(), profile(), task.date) : null;
  const ready = task.title.trim() && fit.ok && (!repeat || task.days.length);

  const pickRepeat = (value) => {
    setRepeat(value);
    if (value && !task.days.length) set({ days: [weekday(task.date)] });
  };
  // Enquanto a pessoa não escolhe a área, ela acompanha o que está sendo escrito.
  const rename = (title) => set(areaPicked ? { title } : { title, area: guessArea(title) || 'outro' });

  const save = () => {
    saveTask({ ...task, title: task.title.trim(), days: repeat ? task.days : [], date: repeat ? null : task.date, since: repeat ? task.since || today() : null });
    toast(task.id ? tr('Tarefa atualizada') : tr('Tarefa adicionada'));
    onSaved?.();
    onClose();
  };
  const erase = () => {
    // Uma tarefa repetida para de acontecer, mas o que já foi feito continua no histórico.
    const ends = draft.days?.length && draft.since < today();
    const undo = ends ? () => patch('tasks', task.id, { until: null }) : remove('tasks', task.id);
    if (ends) patch('tasks', task.id, { until: addDays(today(), -1) });
    toast(tr('Tarefa excluída'), { action: tr('Desfazer'), onAction: undo });
    onClose();
  };
  const suggest = () => {
    const now = new Date();
    const start = suggestStart(ask, db(), profile(), task.date === today() ? now.getHours() * 60 + now.getMinutes() : null);
    if (start == null) toast(tr('Não sobrou horário livre antes de dormir.'));
    else set({ start: toClock(start) });
  };

  const footer = html`
    <${LimitNote} fit=${fit} repeat=${repeat} freeDay=${freeDay} onReduce=${(minutes) => set({ minutes })} onMove=${(day) => set({ date: day })}
      onDropDays=${repeat && task.days.length > fit.problems.length ? (days) => set({ days: task.days.filter((d) => !days.includes(d)) }) : null} />
    <div class="row">
      <button class="btn grow" disabled=${!ready} onClick=${save}>Salvar tarefa</button>
      ${task.id && html`<button class="btn line" onClick=${erase}>Excluir</button>`}
    </div>`;

  return html`<${Sheet} color=${AREAS[task.area].color} title=${task.id ? tr('Editar tarefa') : tr('Nova tarefa')} onClose=${onClose} footer=${footer}>
    <${Text} label="O que você vai fazer" value=${task.title} onChange=${rename} autofocus=${!task.title} />
    <${Chips} label="Área" value=${task.area} onChange=${(area) => { setAreaPicked(true); set({ area }); }} options=${Object.entries(AREAS).map(([key, a]) => [key, a.label, a.color])} />
    <${Segmented} label="Quando" value=${repeat} onChange=${pickRepeat} options=${[[false, tr('Um dia')], [true, tr('Toda semana')]]} />
    ${repeat
    ? html`<${DayPicker} value=${task.days} onChange=${(days) => set({ days })} />`
    : html`<${Text} label="Dia" type="date" value=${task.date} onChange=${(value) => value && set({ date: value })} />`}
    <div class="field">
      <${Text} label="Horário" type="time" value=${task.start} onChange=${(start) => set({ start })} />
      <div><button class="textbtn" onClick=${suggest}>Sugerir um horário livre</button></div>
    </div>
    <${DurationField} value=${task.minutes} onChange=${(minutes) => set({ minutes })} />
    <${Segmented} label="Esforço" value=${task.effort} onChange=${(effort) => set({ effort })} options=${Object.entries(EFFORTS).map(([key, e]) => [key, e.label])} hint=${tr`Exemplos: ${EFFORTS[task.effort].hint}.`} />
    ${task.id && draft.days?.length > 0 && html`<div><button class="textbtn" onClick=${() => { skip(`task:${task.id}`, date, task.title); onClose(); }}>Pular só ${relativeDay(date)}</button></div>`}
  <//>`;
}

// ---------- foguinhos ----------

/** Os foguinhos à mão: marcar o de hoje ou pedir ajuda leva um toque. */
function Flames({ now }) {
  const goals = dailyGoals(db(), profile());
  const { streaks } = db();
  if (!streaks.length || !shown('foguinhos')) return null;
  return html`<section class="section" data-c="laranja">
    <h2 class="h2">Foguinhos</h2>
    <ul class="fires">${streaks.map((streak) => {
    const status = streakStatus(streak, db(), goals, now);
    const quit = streak.kind === 'vicio';
    const lit = quit || status.count > 0;
    const [count, unit] = quit ? quitNumber(status) : [status.count, status.count === 1 ? tr('dia') : tr('dias')];
    const next = status.next ? tr`${status.next.inDays === 1 ? tr('Falta 1 dia') : tr`Faltam ${status.next.inDays} dias`} para a próxima chama` : tr('Última chama conquistada');
    return html`<li key=${streak.id} class="fire" data-c=${lit ? 'laranja' : 'cinza'} style=${lit ? `--c:${FLAMES[Math.max(0, status.level)].tones[1]}` : ''}>
        <a href=${link('foguinhos', streak.id)}><${Flame} tight=${true} level=${status.level} size=${58} lit=${lit} />
          <span><b class="big">${count}</b> <b>${unit}</b><span class="small">${quit ? tr`sem ${streak.name.toLowerCase()}` : streak.name}</span></span></a>
        <div class="fire-next"><${Bar} value=${status.progress * 100} height=${9} label=${next} /><span>${next}</span></div>
        ${quit ? html`<a class="btn line small wide" href=${link('sos', streak.id)}>Estou quase cedendo</a>`
    : status.today === 'done' ? html`<p class="fire-done"><${Icon} name="ok" size=${18} />Feito hoje</p>`
      : RULES[streak.rule].auto ? html`<p class="fire-done">Ainda não contou hoje</p>`
        : html`<button class="btn line small wide" onClick=${() => markDay(streak)}>Fiz hoje</button>`}
      </li>`;
  })}</ul>
  </section>`;
}

// ---------- cuidados ----------

function Care({ date, now }) {
  const goals = dailyGoals(db(), profile(), date);
  return html`
    ${isWeekend(date) && date <= today() && html`<${WeekPeek} date=${date} />`}
    ${shown('comida') && html`<${WaterPanel} date=${date} goal=${goals.water} href=${link('comida')} />`}
    ${shown('comida') && html`<${FoodPanel} date=${date} goals=${goals} now=${now} href=${link('comida')} />`}
    ${shown('sono') && html`<${SleepPanel} key=${date} date=${date} goal=${goals.sleep} href=${link('sono')} />`}`;
}

/** No fim de semana, o resultado da semana vem antes de tudo. */
function WeekPeek({ date }) {
  const week = weekReport(date, db(), profile());
  if (!week.total) return null;
  return html`<${Panel} color="amarelo" icon="semana" title="Sua semana" href=${link('semana')} note=${tr`${num(week.total)} pontos`}>
    <${WeekBars} days=${week.days} height=${92} />
    <a class="btn wide" href=${link('semana')}>Ver o que você fez</a>
  <//>`;
}

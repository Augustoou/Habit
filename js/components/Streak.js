// Peças dos foguinhos usadas em mais de uma tela: marcar o dia, recomeçar depois de uma recaída,
// a coleção das treze chamas e a comemoração quando uma nova acende.

import { tr } from '../i18n.js';
import { html, cls, createPortal, toast, useEffect, useNow, useRef, useState } from '../ui.js';
import { db, get, patch, profile, put, remove } from '../store.js';
import { keptIn } from '../services/account.js';
import { readable } from '../colors.js';
import { formatShort, toKey, today } from '../domain/dates.js';
import { dailyGoals } from '../domain/body.js';
import { FLAMES, HABIT_STEPS } from '../domain/flames.js';
import { dayStatus, habitStatus, plural, quitStatus, streakStatus } from '../domain/streaks.js';
import { Flame } from './Flame.js';
import { Panel } from './Panel.js';
import { Bar } from './Bars.js';
import { Sheet } from './Sheet.js';
import { Text } from './Form.js';

export const flameName = (level) => FLAMES[level].name;

const TINTS = FLAMES.map(({ tones }) => ({ c: tones[1], ...readable(tones[1]) }));

/** Pinta um bloco com a cor da chama dele. Apagada, fica cinza. */
export function flameTint(level, lit = true) {
  if (!lit || level < 0) return { 'data-c': 'cinza' };
  const { c, b, on } = TINTS[level];
  return { 'data-c': 'laranja', style: `--c:${c};--b:${b};--on:${on}` };
}

/** Marca ou desmarca um dia. A marcação à mão vale mais do que a regra automática. */
export function markDay(streak, date = today()) {
  const id = `${streak.id}|${date}`;
  const goals = dailyGoals(db(), profile());
  const before = habitStatus(streak, db(), goals);
  const log = get('streakLogs', id);
  const undo = log ? remove('streakLogs', id) : (put('streakLogs', { id, streakId: streak.id, date, done: dayStatus(streak, date, db(), goals) !== 'done' }), () => remove('streakLogs', id));
  const after = habitStatus(streak, db(), goals);
  const text = after.level > before.level ? tr`Chama nova: ${flameName(after.level)}` : after.count > before.count ? tr`${plural(after.count, tr('dia seguido'), tr('dias seguidos'))} em ${streak.name}` : tr('Dia desmarcado');
  toast(text, { action: tr('Desfazer'), onAction: undo });
}

/** O número grande do modo vício: dias e, no primeiro dia, horas ou minutos. */
export function quitNumber(status) {
  if (status.days) return [status.days, status.days === 1 ? tr('dia') : tr('dias')];
  return status.hours ? [status.hours, status.hours === 1 ? tr('hora') : tr('horas')] : [status.minutes, status.minutes === 1 ? tr('minuto') : tr('minutos')];
}

/** Barra até a próxima chama, com a silhueta dela no fim do caminho. */
export function NextFlame({ status }) {
  if (!status.next) return html`<p class="strong">Você chegou na última chama.</p>`;
  const { level, inDays } = status.next;
  const text = tr`${inDays === 1 ? tr('Falta 1 dia') : tr`Faltam ${inDays} dias`} para a chama ${flameName(level)}`;
  return html`<div class="next-flame"><div class="grow stack-s"><${Bar} value=${status.progress * 100} label=${text} /><p class="small">${text}</p></div>
    <${Flame} level=${level} size=${46} tight=${true} lit=${false} /></div>`;
}

const forInput = (date) => new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** "Eu cedi": a contagem recomeça, o recorde e a história ficam. */
export function RelapseSheet({ streak, onClose, onDone }) {
  const [when, setWhen] = useState(() => forInput(new Date()));
  const [note, setNote] = useState('');
  const status = quitStatus(streak, new Date(when));
  const valid = when && new Date(when) <= new Date() && new Date(when) >= new Date(streak.startedAt);
  const restart = () => {
    const at = new Date(when).toISOString();
    const before = { startedAt: streak.startedAt, history: streak.history || [], best: streak.best || 0, urges: streak.urges || [], seen: streak.seen, urgeAt: streak.urgeAt };
    patch('streaks', streak.id, {
      startedAt: at, best: Math.max(before.best, status.days), seen: 0, urgeAt: null,
      history: [...before.history, { from: streak.startedAt, to: at, note: note.trim() }],
      urges: [...before.urges, { at, won: false }],
    });
    toast(tr('Contagem recomeçada. O que você já viveu continua contando.'), { action: tr('Desfazer'), onAction: () => patch('streaks', streak.id, before) });
    onClose();
    onDone?.();
  };
  return html`<${Sheet} title="Recomeçar a contagem" color="violeta" onClose=${onClose} footer=${html`<button class="btn wide" disabled=${!valid} onClick=${restart}>Recomeçar daqui</button>`}>
    <p>Recair faz parte de parar, e não apaga os dias que você já viveu sem ${streak.name.toLowerCase()}. ${status.days ? tr`Foram ${plural(status.days, tr('dia'), tr('dias'))} desta vez, e o recorde fica guardado.` : ''}</p>
    <${Text} label="Quando foi" type="datetime-local" max=${forInput(new Date())} value=${when} onChange=${setWhen} />
    <${Text} label="O que veio logo antes" area=${true} rows="3" value=${note} onChange=${setNote} placeholder="Onde você estava, com quem, o que sentia" hint=${tr`Opcional. Ajuda a perceber o gatilho da próxima vez, e fica ${keptIn()}.`} />
  <//>`;
}

// ---------- coleção ----------

const reach = (kind, level) => (kind === 'vicio'
  ? (level === 0 ? tr('no primeiro mês') : level === 12 ? tr('com 1 ano') : tr`com ${plural(level, tr('mês'), tr('meses'))}`)
  : tr`com ${plural(HABIT_STEPS[level], tr('dia'), tr('dias'))}`);

/** As treze chamas. As conquistadas ficam acesas; tocar em qualquer uma mostra como ela é. */
export function Collection({ level, kind = 'habito', title = tr('As treze chamas') }) {
  const [pick, setPick] = useState(null);
  const at = pick ?? Math.max(0, level);
  return html`<${Panel} plain=${true} title=${title} note=${level >= 0 ? tr`${level + 1} de ${FLAMES.length}` : ''}>
    <div class="spotlight" ...${flameTint(at)} aria-live="polite">
      <${Flame} key=${at} level=${at} size=${132} />
      <div><h3 class="h2">${flameName(at)}</h3><p>${FLAMES[at].about}</p><p class="small mute">${at <= level ? tr('Conquistada') : tr('Acende')} ${reach(kind, at)}.</p></div>
    </div>
    <ul class="collection">${FLAMES.map((flame, i) => html`<li key=${flame.name}>
      <button aria-pressed=${String(i === at)} aria-label=${`${flame.name}, ${i <= level ? tr('conquistada') : tr('ainda não conquistada')}`} onClick=${() => setPick(i)} ...${flameTint(i)}>
        <${Flame} level=${i} size=${50} lit=${i <= level} /><span>${flame.name}</span>
      </button></li>`)}</ul>
  <//>`;
}

// ---------- comemoração ----------

function NewFlame({ streak, level, onClose }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  const why = streak.kind === 'vicio' ? (level === 12 ? tr`Um ano sem ${streak.name.toLowerCase()}.` : tr`${plural(level, tr('mês'), tr('meses'))} sem ${streak.name.toLowerCase()}.`) : tr`${plural(HABIT_STEPS[level], tr('dia'), tr('dias'))} de ${streak.name}.`;
  return createPortal(html`<dialog ref=${ref} class="new-flame" ...${flameTint(level)} aria-labelledby="chama-nova" onCancel=${(e) => { e.preventDefault(); onClose(); }}>
    <${Flame} level=${level} size=${Math.min(320, innerHeight * 0.4)} />
    <p class="lead">${why} Chama nova:</p>
    <h2 class="huge" id="chama-nova">${flameName(level)}</h2>
    <p class="lead measure">${FLAMES[level].about}</p>
    <button class="btn" autofocus onClick=${onClose}>Continuar</button>
  </dialog>`, document.getElementById('layers'));
}

/** Fica de olho em todos os foguinhos e comemora a chama nova em qualquer tela, uma de cada vez. */
export function FlameHost() {
  const now = useNow(60000);
  const goals = dailyGoals(db(), profile());
  const rows = db().streaks.map((streak) => ({ streak, level: streakStatus(streak, db(), goals, now).level, seen: streak.seen ?? (streak.kind === 'vicio' ? 0 : -1) }));
  const down = rows.filter((r) => r.level < r.seen);
  // A chama baixou ou apagou: guarda isso para comemorar de novo quando ela voltar.
  useEffect(() => { for (const { streak, level } of down) patch('streaks', streak.id, { seen: level }); }, [down.map((r) => r.streak.id + r.level).join()]);
  const fresh = rows.find((r) => r.level > r.seen);
  return fresh ? html`<${NewFlame} key=${fresh.streak.id + fresh.level} ...${fresh} onClose=${() => patch('streaks', fresh.streak.id, { seen: fresh.level })} />` : null;
}

// ---------- calendário ----------

/** Dias em bolinhas: cheia é feito, anel é não feito, número solto não conta. */
export function Calendar({ days, onPick, label }) {
  const words = { done: tr('feito'), miss: tr('não feito'), off: tr('não conta'), pending: tr('em aberto'), future: tr('ainda não chegou') };
  return html`<div class="calendar" role="group" aria-label=${label}>
    ${[tr('seg'), tr('ter'), tr('qua'), tr('qui'), tr('sex'), tr('sáb'), tr('dom')].map((d) => html`<b key=${d}>${d}</b>`)}
    ${days.map(({ date, status }) => {
    const text = +date.slice(8);
    const name = `${formatShort(date)}: ${words[status] || tr('antes do começo')}`;
    const props = { key: date, class: cls('is-' + status, date === today() && 'is-today'), 'aria-label': name };
    return onPick && status !== 'future' && status !== 'before'
      ? html`<button ...${props} onClick=${() => onPick(date)}>${text}</button>`
      : html`<span ...${props}>${text}</span>`;
  })}
  </div>`;
}

export const dayOf = (iso) => toKey(new Date(iso));
export { forInput };

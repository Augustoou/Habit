// Datas do app. Um dia é sempre a chave 'AAAA-MM-DD' no fuso do usuário,
// o que evita o erro clássico de o dia "pular" por causa de UTC.

import { lang } from '../i18n.js';

const en = lang === 'en';

export const WEEKDAYS = en ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const WEEKDAYS_SHORT = en ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MONTHS = en ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Semana começando na segunda, na ordem em que aparece na tela. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today = () => toKey(new Date());

/** O dia que veio no endereço da tela. Se não for um dia válido, ou passar de `max`, vale hoje. */
export const dayFrom = (text, max = '9999-12-31') => (/^\d{4}-\d{2}-\d{2}$/.test(text) && text <= max ? text : today());

export function addDays(key, amount) {
  const date = fromKey(key);
  date.setDate(date.getDate() + amount);
  return toKey(date);
}

/** Soma meses sem estourar o mês: 31/01 + 1 mês = 28/02. */
export function addMonths(date, amount) {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + amount);
  const last = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, last));
  return result;
}

/** Meses completos entre duas datas. */
export function monthsBetween(from, to) {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
  if (addMonths(from, months) > to) months -= 1;
  return Math.max(0, months);
}

/** Dias de `a` até `b` (positivo se `b` vem depois). */
export function diffDays(a, b) {
  const utc = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 86400000);
}

export const weekday = (key) => fromKey(key).getDay();

/** Segunda-feira da semana que contém o dia. */
export function weekStart(key) {
  return addDays(key, -((weekday(key) + 6) % 7));
}

export function weekKeys(key) {
  const start = weekStart(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function formatDay(key) {
  const date = fromKey(key);
  if (en) return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`;
}

export function formatDate(key) {
  const date = fromKey(key);
  if (en) return `${MONTHS[date.getMonth()]} ${date.getDate()}${date.getFullYear() === new Date().getFullYear() ? '' : `, ${date.getFullYear()}`}`;
  const year = date.getFullYear() === new Date().getFullYear() ? '' : ` de ${date.getFullYear()}`;
  return `${date.getDate()} de ${MONTHS[date.getMonth()]}${year}`;
}

/** 'entre 11 de abril e 17 de julho de 2027', sem repetir o ano. */
export function formatBetween(a, b) {
  const sameYear = a.slice(0, 4) === b.slice(0, 4);
  if (en) return `between ${sameYear ? formatDate(a).replace(/, \d{4}$/, '') : formatDate(a)} and ${formatDate(b)}`;
  return `entre ${sameYear ? formatDate(a).replace(/ de \d{4}$/, '') : formatDate(a)} e ${formatDate(b)}`;
}

export function formatShort(key) {
  const date = fromKey(key);
  if (en) return `${MONTHS[date.getMonth()].slice(0, 3)} ${date.getDate()}`;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

/** 'hoje', 'amanhã', 'ontem' ou 'sexta, 19/12'. */
export function relativeDay(key, base = today()) {
  const diff = diffDays(base, key);
  if (diff === 0) return en ? 'today' : 'hoje';
  if (diff === 1) return en ? 'tomorrow' : 'amanhã';
  if (diff === -1) return en ? 'yesterday' : 'ontem';
  return `${WEEKDAYS[weekday(key)]}, ${formatShort(key)}`;
}

/** '19:30' -> 1170 */
export function toMinutes(clock) {
  if (!clock) return null;
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** 1170 -> '19:30' */
export function toClock(minutes) {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** 90 -> '1h30', 45 -> '45 min', 120 -> '2h' */
/** "45 min livres", "1h livre", "3h livres". */
export const freeTime = (minutes) => en ? `${duration(minutes)} free` : `${duration(minutes)} ${minutes >= 60 && minutes < 120 ? 'livre' : 'livres'}`;

export function duration(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  if (en && m) return `${h}h ${m}m`;
  return m ? `${h}h${pad(m)}` : `${h}h`;
}

/** Lista de dias da semana em texto: 'segunda, quarta e sexta'. */
export function daysText(days) {
  if (!days?.length) return en ? 'no days' : 'nenhum dia';
  if (days.length === 7) return en ? 'every day' : 'todos os dias';
  const sorted = WEEK_ORDER.filter((d) => days.includes(d));
  if (sorted.join() === '1,2,3,4,5') return en ? 'Monday to Friday' : 'de segunda a sexta';
  if (sorted.join() === '6,0') return en ? 'on weekends' : 'no fim de semana';
  const names = sorted.map((d) => WEEKDAYS[d]);
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${en ? 'and' : 'e'} ${names.at(-1)}`;
}

export const isWeekend = (key) => [0, 6].includes(weekday(key));

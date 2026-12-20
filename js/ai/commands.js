// Transforma frases da conversa em registros: "bebi 500 ml", "pesei 78,5", "dormi das 23h às 7h".
// É lido por regras, então funciona igual em qualquer modo de IA. A tela sempre pede confirmação.

import { locale, tr } from '../i18n.js';
import { daysText, duration, relativeDay, toClock, toKey, toMinutes } from '../domain/dates.js';
import { AREAS, englishClock, occurrences, parseTask } from '../domain/schedule.js';
import { mealNameAt, mealTotals, parseMeal } from '../domain/foods.js';
import { sleepMinutes } from '../domain/sleep.js';
import { plain } from '../domain/workouts.js';

const decimal = (text) => parseFloat(String(text).replace(',', '.'));
const OTHER_DRINKS = /cerveja|vinho|refri|coca|suco|caf[eé]|leite|ch[aá]\b|vodka|energ[eé]tic|whey|vitamina|\b(?:beers?|wine|soda|juice|coffee|tea|milk|energy|smoothie|shake|coke)\b/i;
const COUNT = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, meio: 0.5, meia: 0.5, a: 1, one: 1, two: 2, three: 3, four: 4, half: 0.5 };

function water(text, profile) {
  if (!/\b(?:bebi|tomei|drank)\b|\bhad\b.*\bwater\b/i.test(text) || OTHER_DRINKS.test(text)) return null;
  const amount = text.match(/(\d+(?:[.,]\d+)?)\s*(ml|l|litros?|lit(?:er|re)s?|(?:fl\.? ?)?oz)(?![\p{L}])/iu);
  if (amount) return { kind: 'agua', ml: Math.round(decimal(amount[1]) * (/^ml/i.test(amount[2]) ? 1 : /oz$/i.test(amount[2]) ? 29.57 : 1000)) };
  const simple = plain(text);
  const vessel = simple.match(/\b(\d+|um|uma|dois|duas|tres|quatro|meio|meia|a|one|two|three|four|half)\s+(?:an?\s+)?(copos?|garrafas?|garrafinhas?|litros?|glass(?:es)?|cups?|bottles?|lit(?:er|re)s?)\b/);
  if (vessel) {
    const count = COUNT[vessel[1]] ?? +vessel[1];
    const size = /^(?:copo|glass|cup)/.test(vessel[2]) ? profile.cup || 300 : /^lit/.test(vessel[2]) ? 1000 : 500;
    return { kind: 'agua', ml: Math.round(count * size) };
  }
  return /\b(?:agua|water)\b/.test(simple) ? { kind: 'agua', ml: profile.cup || 300 } : null;
}

const HOUR = '(\\d{1,2})(?:[:h](\\d{2}))?\\s*h?';
const clock = (h, m) => (+h < 24 ? `${String(+h).padStart(2, '0')}:${m || '00'}` : null);

const ENGLISH_HOUR = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?';

/** "I slept from 11pm to 7am", "slept 7 and a half hours". */
function sleepEnglish(text, profile, now) {
  if (!/\bslept\b/i.test(text)) return null;
  const date = toKey(now);
  const simple = text.replace(/midnight/gi, '12am');
  const range = simple.match(new RegExp(`(?:from|at|between)\\s+${ENGLISH_HOUR}\\s*(?:to|until|till|and(?:\\s+woke\\s+up)?(?:\\s+at)?)\\s*${ENGLISH_HOUR}`, 'i'));
  if (range) {
    // "from 11 to 7" não diz se é noite: deitar é à noite, acordar é de manhã.
    const bed = englishClock(range[1], range[2], range[3] || (range[2] || +range[1] > 12 ? '' : +range[1] >= 7 && +range[1] < 12 ? 'pm' : 'am'));
    const wake = englishClock(range[4], range[5], range[6]);
    if (bed && wake) return { kind: 'sono', date, bed, wake, minutes: sleepMinutes(bed, wake) };
  }
  const total = simple.match(/slept\s+(?:for\s+|only\s+|about\s+|around\s+)*(\d{1,2}(?:\.\d)?)(\s+and\s+a\s+half)?\s*(?:h|hrs?|hours?)(?:\s*(?:and\s+)?(?:(\d{1,2})|(a\s+half)))?/i);
  if (!total) return null;
  const minutes = Math.round(+total[1] * 60) + (total[2] || total[4] ? 30 : +(total[3] || 0));
  if (minutes < 30 || minutes > 1080) return null;
  const wake = profile.wake || '07:00';
  return { kind: 'sono', date, bed: toClock(toMinutes(wake) - minutes), wake, minutes };
}

function sleep(text, profile, now) {
  if (!/\bdormi\b/i.test(text)) return sleepEnglish(text, profile, now);
  const range = text.match(new RegExp(`(?:d[ae]s?|às|as|meia[- ]noite)\\s*${HOUR}\\s*(?:às|as|até|ate|e\\s+acordei\\s+(?:às|as))\\s*(?:as\\s+|às\\s+)?${HOUR}`, 'iu'));
  const date = toKey(now);
  if (range) {
    const bed = clock(range[1], range[2]);
    const wake = clock(range[3], range[4]);
    if (bed && wake) return { kind: 'sono', date, bed, wake, minutes: sleepMinutes(bed, wake) };
  }
  const total = text.match(/dormi\s+(?:só\s+|umas?\s+|cerca de\s+)?(\d{1,2}(?:[.,]5)?)\s*(?:h|horas?)(?:\s*(?:e\s+)?(\d{1,2}|meia))?/i);
  if (!total) return null;
  const minutes = Math.round(decimal(total[1]) * 60) + (total[2] === 'meia' ? 30 : +(total[2] || 0));
  if (minutes < 30 || minutes > 1080) return null;
  const wake = profile.wake || '07:00';
  return { kind: 'sono', date, bed: toClock(toMinutes(wake) - minutes), wake, minutes };
}

function weight(text) {
  const match = text.match(/(?:pesei|pesando|meu peso (?:é|e|está|esta|hoje)?(?: de)?|peso atual|peso hoje|\bi weigh(?:ed)?|weighed in|my weight|current weight)\D{0,12}(\d{2,3}(?:[.,]\d{1,2})?)\s*(lbs?\b|pounds)?/i);
  const value = match && (match[2] ? Math.round(decimal(match[1]) * 4.536) / 10 : decimal(match[1]));
  return value >= 25 && value <= 350 ? { kind: 'peso', weight: value } : null;
}

function meal(text, now) {
  if (!/\b(?:comi|almocei|jantei|lanchei|tomei|ate|had)\b/i.test(text)) return null;
  const { items, unknown } = parseMeal(text);
  if (!items.length) return null;
  const said = plain(text);
  const name = /almoc|lunch/.test(said) ? 'Almoço' : /jant|dinner|supper/.test(said) ? 'Jantar' : /lanch|snack/.test(said) ? 'Lanche' : /cafe da manha|tomei cafe|breakfast/.test(said) ? 'Café da manhã' : mealNameAt(now.getHours());
  return { kind: 'refeicao', name, items, unknown, ...mealTotals(items) };
}

/** Procura na lista o nome que mais combina com o texto. */
function closest(text, list, nameOf) {
  const wordsIn = plain(text).split(' ').filter((w) => w.length > 2);
  let best = null;
  for (const item of list) {
    const words = plain(nameOf(item)).split(' ').filter((w) => w.length > 2);
    const score = words.filter((w) => wordsIn.some((t) => t === w || (w.length > 4 && t.startsWith(w.slice(0, 5))))).length / Math.max(1, words.length);
    if (score >= 0.5 && (!best || score > best.score)) best = { item, score };
  }
  return best?.item || null;
}

function worked(text, db) {
  const match = text.match(/(?:trabalhei|programei|estudei|avancei|fiz|worked|studied|coded|programmed|spent|did)\s+(?:(?:por|for)\s+)?(\d{1,2}(?:[.,]5)?)\s*(h|horas?|hours?|hrs?|min|minutos?|minutes?)(?:\s*e?\s*(\d{1,2}))?/i);
  if (!match) return null;
  const project = closest(text, db.projects.filter((p) => p.status === 'ativo'), (p) => p.name);
  if (!project) return null;
  const minutes = Math.round(/^h/i.test(match[2]) ? decimal(match[1]) * 60 + +(match[3] || 0) : decimal(match[1]));
  return minutes >= 5 && minutes <= 960 ? { kind: 'projeto', projectId: project.id, name: project.name, minutes } : null;
}

function finished(text, db, now) {
  if (!/\b(?:fiz|terminei|conclu[ií]|acabei|finalizei|completei|finished|completed|did|done)\b/i.test(text)) return null;
  const open = occurrences(toKey(now), db).filter((o) => o.source === 'task' && !o.done);
  const found = closest(text, open, (o) => o.title);
  return found ? { kind: 'feito', key: found.key, title: found.title, date: toKey(now) } : null;
}

function task(text, now) {
  const order = text.match(/^\s*(?:por favor,?\s*)?(?:adicion[ae]r?|anot[ae]r?|marc[ae]r?|agend[ae]r?|cri[ae]r?(?: uma)?(?: tarefa)?(?: de| para)?|coloc[ae]r?|p[oõ]e|bota|me lembr[ae]r?(?: de)?|lembrete(?: de| para)?:?)\s+(?:(?:uma\s+)?tarefa(?:\s+(?:de|para))?:?\s+|a[ií]\s+)?(.+)/i);
  const plan = !order && text.match(/^\s*(?:preciso|tenho que|tenho de|vou|quero)\s+(.+)/i);
  const orderEnglish = text.match(/^\s*(?:please,?\s*)?(?:add|schedule|book|create|plan|remind me to|reminder(?: to)?:?|new task:?)\s+(?:(?:an?\s+)?(?:new\s+)?(?:task|reminder)(?:\s+(?:to|for))?:?\s+)?(.+)/i);
  const planEnglish = text.match(/^\s*(?:i\s+)?(?:need to|have to|must|want to|will|am going to|['’]m going to|gonna)\s+(.+)/i);
  const body = (order || orderEnglish)?.[1] || (plan || planEnglish)?.[1];
  if (!body) return null;
  const found = parseTask(body, toKey(now));
  // "Vou desistir" não é tarefa: sem ordem direta, só vale se a frase trouxer horário.
  if (!found.title || (!order && !orderEnglish && !found.start)) return null;
  const area = found.area || 'outro';
  return {
    kind: 'tarefa',
    draft: {
      title: found.title, area, effort: found.effort || AREAS[area].effort, minutes: found.minutes || 30, start: found.start || '',
      days: found.days || [], date: found.days ? null : found.date || toKey(now), since: found.days ? toKey(now) : null, note: '',
    },
  };
}

/** Devolve o registro que a frase pede, ou null quando é só conversa. */
export function parseCommand(text, { db, profile, now = new Date() }) {
  if (text.length > 240 || /\?\s*$/.test(text)) return null;
  return water(text, profile) || sleep(text, profile, now) || weight(text) || worked(text, db) || meal(text, now) || finished(text, db, now) || task(text, now);
}

/** Frase de confirmação do cartão. */
export function describeCommand(c) {
  const n = (v) => v.toLocaleString(locale);
  switch (c.kind) {
    case 'agua': return tr`Registrar ${n(c.ml)} ml de água`;
    case 'sono': return tr`Registrar ${duration(c.minutes)} de sono, das ${c.bed} às ${c.wake}`;
    case 'peso': return tr`Registrar peso de ${n(c.weight)} kg`;
    case 'refeicao': return tr`Registrar ${tr(c.name).toLowerCase()} com ${c.items.map((i) => `${tr(i.name).toLowerCase()} (${i.grams} g)`).join(', ')}: ${n(c.kcal)} kcal`;
    case 'projeto': return tr`Registrar ${duration(c.minutes)} em ${c.name}`;
    case 'feito': return tr`Marcar "${c.title}" como feita`;
    default: return tr`Adicionar "${c.draft.title}" ${c.draft.days.length ? daysText(c.draft.days) : relativeDay(c.draft.date)}${c.draft.start ? tr` às ${c.draft.start}` : ''}, ${duration(c.draft.minutes)}`;
  }
}

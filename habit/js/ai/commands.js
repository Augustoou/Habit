// Transforma frases da conversa em registros: "bebi 500 ml", "pesei 78,5", "dormi das 23h às 7h".
// É lido por regras, então funciona igual em qualquer modo de IA. A tela sempre pede confirmação.

import { daysText, duration, relativeDay, toClock, toKey, toMinutes } from '../domain/dates.js';
import { AREAS, occurrences, parseTask } from '../domain/schedule.js';
import { mealNameAt, mealTotals, parseMeal } from '../domain/foods.js';
import { sleepMinutes } from '../domain/sleep.js';
import { plain } from '../domain/workouts.js';

const decimal = (text) => parseFloat(String(text).replace(',', '.'));
const OTHER_DRINKS = /cerveja|vinho|refri|coca|suco|caf[eé]|leite|ch[aá]\b|vodka|energ[eé]tic|whey|vitamina/i;
const COUNT = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, meio: 0.5, meia: 0.5 };

function water(text, profile) {
  if (!/\b(?:bebi|tomei)\b/i.test(text) || OTHER_DRINKS.test(text)) return null;
  const amount = text.match(/(\d+(?:[.,]\d+)?)\s*(ml|l|litros?)(?![\p{L}])/iu);
  if (amount) return { kind: 'agua', ml: Math.round(decimal(amount[1]) * (/^ml/i.test(amount[2]) ? 1 : 1000)) };
  const simple = plain(text);
  const vessel = simple.match(/(\d+|um|uma|dois|duas|tres|quatro|meio|meia)\s+(copos?|garrafas?|garrafinhas?|litros?)/);
  if (vessel) {
    const count = COUNT[vessel[1]] ?? +vessel[1];
    const size = /^copo/.test(vessel[2]) ? profile.cup || 300 : /^litro/.test(vessel[2]) ? 1000 : 500;
    return { kind: 'agua', ml: Math.round(count * size) };
  }
  return /\bagua\b/.test(simple) ? { kind: 'agua', ml: profile.cup || 300 } : null;
}

const HOUR = '(\\d{1,2})(?:[:h](\\d{2}))?\\s*h?';
const clock = (h, m) => (+h < 24 ? `${String(+h).padStart(2, '0')}:${m || '00'}` : null);

function sleep(text, profile, now) {
  if (!/\bdormi\b/i.test(text)) return null;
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
  const match = text.match(/(?:pesei|pesando|meu peso (?:é|e|está|esta|hoje)?(?: de)?|peso atual|peso hoje)\D{0,12}(\d{2,3}(?:[.,]\d{1,2})?)/i);
  const value = match && decimal(match[1]);
  return value >= 25 && value <= 350 ? { kind: 'peso', weight: value } : null;
}

function meal(text, now) {
  if (!/\b(?:comi|almocei|jantei|lanchei|tomei)\b/i.test(text)) return null;
  const { items, unknown } = parseMeal(text);
  if (!items.length) return null;
  const said = plain(text);
  const name = /almoc/.test(said) ? 'Almoço' : /jant/.test(said) ? 'Jantar' : /lanch/.test(said) ? 'Lanche' : /cafe da manha|tomei cafe/.test(said) ? 'Café da manhã' : mealNameAt(now.getHours());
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
  const match = text.match(/(?:trabalhei|programei|estudei|avancei|fiz)\s+(?:por\s+)?(\d{1,2}(?:[.,]5)?)\s*(h|horas?|min|minutos?)(?:\s*e?\s*(\d{1,2}))?/i);
  if (!match) return null;
  const project = closest(text, db.projects.filter((p) => p.status === 'ativo'), (p) => p.name);
  if (!project) return null;
  const minutes = Math.round(/^h/i.test(match[2]) ? decimal(match[1]) * 60 + +(match[3] || 0) : decimal(match[1]));
  return minutes >= 5 && minutes <= 960 ? { kind: 'projeto', projectId: project.id, name: project.name, minutes } : null;
}

function finished(text, db, now) {
  if (!/\b(?:fiz|terminei|conclu[ií]|acabei|finalizei|completei)\b/i.test(text)) return null;
  const open = occurrences(toKey(now), db).filter((o) => o.source === 'task' && !o.done);
  const found = closest(text, open, (o) => o.title);
  return found ? { kind: 'feito', key: found.key, title: found.title, date: toKey(now) } : null;
}

function task(text, now) {
  const order = text.match(/^\s*(?:por favor,?\s*)?(?:adicion[ae]r?|anot[ae]r?|marc[ae]r?|agend[ae]r?|cri[ae]r?(?: uma)?(?: tarefa)?(?: de| para)?|coloc[ae]r?|p[oõ]e|bota|me lembr[ae]r?(?: de)?|lembrete(?: de| para)?:?)\s+(?:(?:uma\s+)?tarefa(?:\s+(?:de|para))?:?\s+|a[ií]\s+)?(.+)/i);
  const plan = !order && text.match(/^\s*(?:preciso|tenho que|tenho de|vou|quero)\s+(.+)/i);
  const body = order?.[1] || plan?.[1];
  if (!body) return null;
  const found = parseTask(body, toKey(now));
  // "Vou desistir" não é tarefa: sem ordem direta, só vale se a frase trouxer horário.
  if (!found.title || (plan && !found.start)) return null;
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
  const n = (v) => v.toLocaleString('pt-BR');
  switch (c.kind) {
    case 'agua': return `Registrar ${n(c.ml)} ml de água`;
    case 'sono': return `Registrar ${duration(c.minutes)} de sono, das ${c.bed} às ${c.wake}`;
    case 'peso': return `Registrar peso de ${n(c.weight)} kg`;
    case 'refeicao': return `Registrar ${c.name.toLowerCase()} com ${c.items.map((i) => `${i.name.toLowerCase()} (${i.grams} g)`).join(', ')}: ${n(c.kcal)} kcal`;
    case 'projeto': return `Registrar ${duration(c.minutes)} em ${c.name}`;
    case 'feito': return `Marcar "${c.title}" como feita`;
    default: return `Adicionar "${c.draft.title}" ${c.draft.days.length ? daysText(c.draft.days) : relativeDay(c.draft.date)}${c.draft.start ? ` às ${c.draft.start}` : ''}, ${duration(c.draft.minutes)}`;
  }
}

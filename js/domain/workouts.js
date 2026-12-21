// Treinos: biblioteca de exercícios, leitura de ficha em texto, volume e recordes.

import { aliases, tr } from '../i18n.js';
import { WEEKDAYS } from './dates.js';

export const GROUPS = ['Peito', 'Costas', 'Ombro', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteo', 'Panturrilha', 'Abdômen', 'Cardio', 'Corpo todo'];

// [nome, grupo, outras formas de escrever]
export const EXERCISES = [
  ['Supino reto com barra', 'Peito', 'supino reto|supino barra|supino'],
  ['Supino reto com halteres', 'Peito', 'supino halter|supino reto halter'],
  ['Supino inclinado com barra', 'Peito', 'supino inclinado|inclinado barra'],
  ['Supino inclinado com halteres', 'Peito', 'supino inclinado halter|inclinado halter'],
  ['Supino declinado', 'Peito', 'declinado'],
  ['Crucifixo', 'Peito', 'crucifixo reto|crucifixo inclinado'],
  ['Voador', 'Peito', 'peck deck|pec deck|fly'],
  ['Crossover', 'Peito', 'cross over|cross'],
  ['Flexão de braço', 'Peito', 'flexao|flexoes|push up'],
  ['Puxada frontal', 'Costas', 'puxada|puxada frente|pulldown|puxada alta|pulley frente'],
  ['Puxada com triângulo', 'Costas', 'puxada triangulo|pulley triangulo'],
  ['Barra fixa', 'Costas', 'pull up|chin up'],
  ['Remada curvada', 'Costas', 'remada barra|remada curvada barra'],
  ['Remada baixa', 'Costas', 'remada sentada|remada triangulo|remada'],
  ['Remada unilateral', 'Costas', 'serrote|remada serrote|remada halter'],
  ['Remada cavalinho', 'Costas', 'cavalinho|remada t'],
  ['Pulldown com braço estendido', 'Costas', 'pullover polia|pull down corda'],
  ['Levantamento terra', 'Costas', 'terra|deadlift'],
  ['Desenvolvimento com halteres', 'Ombro', 'desenvolvimento|desenvolvimento halter|shoulder press'],
  ['Desenvolvimento com barra', 'Ombro', 'desenvolvimento militar|militar'],
  ['Desenvolvimento Arnold', 'Ombro', 'arnold'],
  ['Elevação lateral', 'Ombro', 'lateral|elevacao lateral halter'],
  ['Elevação frontal', 'Ombro', 'frontal'],
  ['Crucifixo inverso', 'Ombro', 'voador inverso|posterior de ombro'],
  ['Face pull', 'Ombro', 'facepull'],
  ['Encolhimento', 'Ombro', 'trapezio|encolhimento ombro'],
  ['Rosca direta', 'Bíceps', 'rosca barra|rosca direta barra|rosca w'],
  ['Rosca alternada', 'Bíceps', 'rosca halter|rosca alternada halter'],
  ['Rosca martelo', 'Bíceps', 'martelo'],
  ['Rosca Scott', 'Bíceps', 'scott|banco scott'],
  ['Rosca concentrada', 'Bíceps', 'concentrada'],
  ['Tríceps corda', 'Tríceps', 'triceps polia corda|corda'],
  ['Tríceps pulley', 'Tríceps', 'triceps barra|triceps polia|pulley triceps'],
  ['Tríceps testa', 'Tríceps', 'testa'],
  ['Tríceps francês', 'Tríceps', 'frances'],
  ['Mergulho', 'Tríceps', 'paralela|paralelas|triceps banco|dips'],
  ['Agachamento livre', 'Quadríceps', 'agachamento|squat'],
  ['Agachamento no Smith', 'Quadríceps', 'agachamento smith|smith'],
  ['Agachamento búlgaro', 'Quadríceps', 'bulgaro'],
  ['Hack', 'Quadríceps', 'hack machine|agachamento hack'],
  ['Leg press', 'Quadríceps', 'leg 45|legpress|leg press 45'],
  ['Cadeira extensora', 'Quadríceps', 'extensora'],
  ['Afundo', 'Quadríceps', 'avanco|passada|afundo halter'],
  ['Mesa flexora', 'Posterior', 'flexora|flexora deitado'],
  ['Cadeira flexora', 'Posterior', 'flexora sentado'],
  ['Stiff', 'Posterior', 'levantamento romeno|rdl|stiff barra'],
  ['Elevação pélvica', 'Glúteo', 'pelvica|hip thrust'],
  ['Cadeira abdutora', 'Glúteo', 'abdutora|abducao'],
  ['Cadeira adutora', 'Quadríceps', 'adutora|aducao'],
  ['Coice na polia', 'Glúteo', 'coice|gluteo polia|gluteo 4 apoios'],
  ['Panturrilha em pé', 'Panturrilha', 'panturrilha|gemeos em pe|panturrilha smith'],
  ['Panturrilha sentado', 'Panturrilha', 'gemeos sentado|soleo'],
  ['Abdominal', 'Abdômen', 'abdominal reto|abdominal supra|crunch'],
  ['Abdominal infra', 'Abdômen', 'infra|elevacao de pernas'],
  ['Prancha', 'Abdômen', 'prancha isometrica|plank'],
  ['Dead bug', 'Abdômen', 'deadbug|inseto morto'],
  ['Hollow hold', 'Abdômen', 'hollow|canoinha'],
  ['Abdominal na polia', 'Abdômen', 'abdominal polia|abdominal corda'],
  ['Esteira', 'Cardio', 'corrida|caminhada|esteira inclinada'],
  ['Bicicleta', 'Cardio', 'bike|ergometrica'],
  ['Elíptico', 'Cardio', 'transport|eliptico'],
  ['Escada', 'Cardio', 'stairmaster|simulador de escada'],
  ['Corda de pular', 'Cardio', 'pular corda'],
  ['Burpee', 'Corpo todo', 'burpees'],
  ['Kettlebell swing', 'Corpo todo', 'swing'],
];

export const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

const INDEX = EXERCISES.flatMap(([name, group, alias]) => [name, tr(name), ...alias.split('|'), ...aliases(name).flatMap((a) => [a, `${a}s`])].map((n) => ({ key: plain(n), name: tr(name), group })))
  .sort((a, b) => b.key.length - a.key.length);

/** Encontra o exercício da biblioteca que combina com o texto digitado. */
export function findExercise(text) {
  const query = ` ${plain(text).replace(/dumbbells/g, 'dumbbell').replace(/\b(?:com|de|na|no|em|c)\b/g, ' ').replace(/halteres/g, 'halter').replace(/\s+/g, ' ').trim()} `;
  if (query.trim().length < 3) return null;
  return INDEX.find((item) => query.includes(` ${item.key.replace(/\b(?:com|de|na|no|em)\b/g, ' ').replace(/halteres/g, 'halter').replace(/\s+/g, ' ').trim()} `)) || null;
}

export const guessGroup = (name) => findExercise(name)?.group || null;

/** Tempo estimado: cada série leva uns 40 s, mais o descanso, mais a troca de aparelho. */
export function workoutMinutes(workout) {
  if (workout.minutes) return workout.minutes;
  const seconds = (workout.exercises || []).reduce((sum, e) => sum + (e.sets || 3) * (40 + (e.rest ?? 60)) + 60, 0);
  return Math.max(15, Math.round(seconds / 60 / 5) * 5);
}

export function sessionVolume(session) {
  return session.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.done).reduce((v, s) => v + (s.load || 0) * (s.reps || 0), 0), 0);
}

export const sessionSets = (session) => session.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.done).length, 0);

/** Séries feitas da última vez neste exercício, para mostrar "última vez: 60 kg x 10". */
export function lastSets(name, sessions, beforeId = null) {
  const key = plain(name);
  const past = sessions
    .filter((s) => s.finishedAt && s.id !== beforeId)
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  for (const session of past) {
    const found = session.exercises.find((e) => plain(e.name) === key && e.sets.some((s) => s.done));
    if (found) return { date: session.date, sets: found.sets.filter((s) => s.done) };
  }
  return null;
}

/** Carga máxima estimada para 1 repetição (fórmula de Epley). Serve para comparar séries diferentes. */
export const oneRepMax = (load, reps) => (reps <= 1 ? load : load * (1 + Math.min(reps, 15) / 30));

/** Exercícios em que esta sessão bateu o recorde anterior. */
export function records(session, sessions) {
  const best = (name, list) => Math.max(0, ...list.flatMap((s) => s.exercises.filter((e) => plain(e.name) === plain(name))
    .flatMap((e) => e.sets.filter((x) => x.done && x.load).map((x) => oneRepMax(x.load, x.reps)))));
  const past = sessions.filter((s) => s.finishedAt && s.id !== session.id && s.finishedAt < (session.finishedAt || '9'));
  return session.exercises
    .map((e) => ({ name: e.name, now: best(e.name, [session]), before: best(e.name, past) }))
    .filter((r) => r.before > 0 && r.now > r.before + 0.01);
}

// ---------- fotos e vídeos escritos na ficha ----------

/** Aceita os formatos de link do YouTube: watch, youtu.be, shorts, embed e live. */
export function parseYouTube(text) {
  const match = String(text).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/i);
  if (!match) return null;
  const time = String(text).match(/[?&](?:t|start)=(?:(\d+)m)?(\d+)s?/);
  return { type: 'youtube', id: match[1], start: time ? (+time[1] || 0) * 60 + +time[2] : 0 };
}

/** Marca que o leitor de PDF põe na linha do exercício. A foto número 1 é a primeira da lista. */
export const photoMark = (n) => `[[foto:${n}]]`;
const LINK = /(?:https?:\/\/|www\.|(?:m\.)?youtube\.com\/|youtu\.be\/)[^\s|)\]]+/gi;
const VIDEO_WORDS = /(?<!\p{L})(?:(?:ver|veja|assistir|assista|watch|see)\s+)?(?:(?:o|the)\s+)?(?:v[ií]deo|link)(?:\s+(?:no|on)\s+youtube)?(?!\p{L})\s*:?/giu;

/** Tira os links e as marcas de foto da linha, para os números deles não virarem séries. */
export function takeMedia(line) {
  const media = [];
  let text = line.replace(/\[\[foto:(\d+)\]\]/g, (_, n) => { media.push({ type: 'image/jpeg', photo: +n }); return ' '; });
  text = text.replace(LINK, (url) => {
    const video = parseYouTube(url);
    if (video && !media.some((m) => m.id === video.id)) media.push(video);
    return ' ';
  });
  return { text: media.some((m) => m.type === 'youtube') ? text.replace(VIDEO_WORDS, ' ') : text, media };
}

const addMedia = (exercise, media) => {
  const fresh = media.filter((m) => !exercise.media?.some((x) => (m.id ? x.id === m.id : x.photo === m.photo)));
  if (fresh.length) exercise.media = [...(exercise.media || []), ...fresh];
};

// ---------- leitura da ficha ----------

const DAY_HINTS = [[/\b(?:dom(?:ingo)?|sun(?:day)?)\b/, 0], [/\b(?:seg(?:unda)?|mon(?:day)?)\b/, 1], [/\b(?:ter(?:ca)?|tue(?:s(?:day)?)?)\b/, 2], [/\b(?:qua(?:rta)?|wed(?:nesday)?)\b/, 3], [/\b(?:qui(?:nta)?|thu(?:rs(?:day)?)?)\b/, 4], [/\b(?:sex(?:ta)?|fri(?:day)?)\b/, 5], [/\b(?:sab(?:ado)?|sat(?:urday)?)\b/, 6]];

/** Dias da semana citados numa linha. */
export const daysIn = (line) => DAY_HINTS.filter(([r]) => r.test(plain(line))).map(([, d]) => d);

const restFrom = (line) => {
  const marked = line.match(/(?:desc(?:anso)?|interv(?:alo)?|rest|pausa)\.?\s*(?:de\s*)?:?\s*(\d+(?:[:.,]\d+)?)\s*('|min(?:utos?)?|m\b|"|s(?:eg(?:undos?)?)?)?/i)
    || line.match(/(\d+(?:[:.,]\d+)?)\s*('|min(?:utos?)?|"|s(?:eg(?:undos?)?)?)\s*(?:de\s*)?(?:desc(?:anso)?|interv(?:alo)?)/i)
    || line.match(/(\d+)\s*("|seg(?:undos?)?|s)(?![\p{L}])/iu)
    || line.match(/(\d+(?:[:.,]\d+)?)\s*(min(?:utos?)?|')(?![\p{L}])/iu);
  if (!marked) return { rest: null, text: line };
  const [whole, value, unit = ''] = marked;
  let seconds;
  if (value.includes(':')) seconds = +value.split(':')[0] * 60 + +value.split(':')[1];
  else {
    const number = parseFloat(value.replace(',', '.'));
    seconds = /^(?:min|m$|')/i.test(unit) || (!unit && number <= 5) ? number * 60 : number;
  }
  return seconds > 0 && seconds <= 600 ? { rest: Math.round(seconds), text: line.replace(whole, ' ') } : { rest: null, text: line };
};

const loadFrom = (line) => {
  const match = line.match(/(\d+(?:[.,]\d+)?)\s*(kg|kgs|quilos?|lbs?|pounds?)\b(?:\s*(?:cada(?:\s+lado)?|por lado|each(?:\s+side)?|per side))?/i);
  return match ? { load: /^(?:lb|pound)/i.test(match[2]) ? Math.round(parseFloat(match[1].replace(',', '.')) * 0.9072) / 2 : parseFloat(match[1].replace(',', '.')), text: line.replace(match[0], ' ') } : { load: 0, text: line };
};

// "4x10", "3 x 12/10/8", "4 séries de 10 a 12 repetições", "3x falha", "3 x 30s".
// Em "3x15 - 45 seg" o segundo número é descanso, por isso o hífen com espaços não aceita unidade de tempo depois.
const UNIT = '\\s*(?:s(?:eg(?:undos?)?)?|min(?:utos?)?)(?![\\p{L}])';
const REPS = `\\d{1,3}(?:(?:[-–]|\\s*[\\/,]\\s*|\\s+(?:a|to)\\s+)\\d{1,3}|\\s+[-–]\\s+\\d{1,3}(?!\\d|${UNIT}|\\s*["']))*(?:${UNIT})?`;
const FAIL = '(?:at[eé]\\s+(?:a\\s+)?)?falha|m[aá]x(?:imo)?|amrap|(?:to\\s+)?failure';
const GAP = '(?:\\s{2,}|\\s*[|;]\\s*)';
const SETS = [
  new RegExp(`(\\d{1,2})\\s*[x×*]\\s*(${REPS}|${FAIL})`, 'iu'),
  new RegExp(`(\\d{1,2})\\s*(?:s[eé]r(?:ies?)?|sets?)\\.?\\s*(?:de|x|com|of)?\\s*(${REPS}|${FAIL})`, 'iu'),
  // Tabela com uma coluna para séries e outra para repetições: "Leg press   4   8-12".
  new RegExp(`(?<=\\p{L}[^|;]*)${GAP}([1-9])${GAP}(${REPS}|${FAIL})(?=\\s|[|;]|$)`, 'iu'),
];

/** A linha tem séries e repetições? */
export const hasSets = (line) => { const { text } = loadFrom(line); return SETS.some((regex) => regex.test(text)); };

/** Conserta as trocas comuns do leitor de fotos: "O9Os" é 90s, "3xX15" é 3x15, "160 ka" é 160 kg. */
export const repairOcr = (text) => text
  .replace(/(\d)\s*[xX×](?:\s*[xX×])+\s*(?=\d|[lIO])/g, '$1x')
  .replace(/(\d\s*[xX×]\s*)[lI](?=[\dOo])/g, '$11')
  .replace(/(?<=\d)[oO](?=[\s\d]|s(?![\p{L}])|kg|$)/gmu, '0')
  .replace(/(?<![\p{L}\d])[OS](?=\d{2}\s*(?:s|seg|kg|min)(?![\p{L}]))/gu, '')
  .replace(/(\d)\s*k(?:[aoq9]|kg)(?![\p{L}\d])/giu, '$1 kg')
  .replace(/(\d)\s*g(?:[gq9]\s+|\s*)(?=d[eo]\s)/gu, '$1 g ')
  .replace(/(?<![\p{L}])(treino|ficha)\s+[ÀÁÂÃ](?![\p{L}])/giu, '$1 A');

const DAY_NAMES = /(?<![\p{L}])(?:domingo|dom|segunda|seg|ter[cç]a|ter|quarta|qua|quinta|qui|sexta|sex|s[aá]bado|s[aá]b|(?:sun|mon|tues|wednes|thurs|fri|satur)days?|sun|mon|tue|wed|thu|fri)(?:[- ]feira)?(?![\p{L}])/giu;

/** "TREINO A - SEGUNDA E QUINTA" vira "Treino A"; os dias já ficam no campo próprio. */
function sheetName(line, days) {
  let name = line.replace(/\(\s*[~±≈]?\s*\d+\s*(?:min(?:utos)?|h|horas?)\s*\)/giu, ' ').replace(DAY_NAMES, '\u0001')
    .replace(/(?:[\s,;/&]*(?<![\p{L}])(?:[ea]|and|to)(?![\p{L}]))?[\s,;/&]*\u0001/giu, ' ')
    .replace(/\(\s*\)/g, ' ').replace(/^[\s:;,–—\-/|]+|[\s:;,–—\-/|]+$/g, '').replace(/^\((.+)\)$/, '$1').replace(/\s+/g, ' ').trim();
  if (!name) return tr`Treino de ${days.map((d) => WEEKDAYS[d]).join(tr(' e '))}`;
  if (name === name.toUpperCase()) name = name.toLowerCase().replace(/^((?:treino|ficha|s[eé]rie|dia|divis[aã]o|workout|day)\s+)([a-z])(?![\p{L}])/iu, (_, word, letter) => word + letter.toUpperCase());
  // "TREINO A — empurrar e quadríceps": só a palavra do começo estava gritando.
  else name = name.replace(/^(TREINO|FICHA|S[EÉ]RIE|DIA|DIVIS[AÃ]O|WORKOUT|DAY)(?=\s)/u, (word) => word[0] + word.slice(1).toLowerCase());
  return name[0].toUpperCase() + name.slice(1);
}

const opens = (text) => (text.match(/\(/g) || []).length - (text.match(/\)/g) || []).length;
// Nome que termina em "sob", "com", "de"... continua na linha de baixo, como na célula de tabela que quebrou.
const HANGING = /\s(?:sob|com|sem|de|do|da|dos|das|no|na|nos|nas|em|ao|aos|para|pra|e|ou|a|o|with|on|of|to|the|and|or|in|at)$/iu;
const UNIT_START = /^(?:kg|kgs|lbs?|min|s|seg|reps?|x|cm)(?![\p{L}])/iu;
// "3 meses  Flexão 4 × 10" é meta de prazo, não exercício.
const DEADLINE = /^\d+\s*(?:dias?|semanas?|m[eê]s|meses|anos?|days?|weeks?|months?|years?)(?![\p{L}])/iu;

/**
 * Lê uma ficha colada em texto (ou vinda do OCR) e devolve uma ou mais fichas.
 * Aceita os formatos mais comuns das academias; o usuário revisa antes de salvar.
 */
export function parseWorkoutText(text) {
  const sheets = [];
  let current = null;
  let held = []; // vídeo que veio numa linha própria, antes do primeiro exercício
  let hanging = null; // exercício cujo nome continua na próxima linha
  let capitals = 0; // exercícios escritos com letra maiúscula no começo
  const open = (name, days = []) => {
    current = { name, days, exercises: [] };
    sheets.push(current);
  };

  for (const raw of text.split(/\r?\n/)) {
    const { text: bare, media } = takeMedia(raw);
    const line = bare.replace(/[•●▪·*]+(?=\s|$)/g, ' ').replace(/^\s*(?:\d{1,2}\s*[.)º°-]\s+|[-–]\s+)/, '').replace(/\t/g, '  ').trim()
      // Número do bloco ou da bi-série na primeira coluna: "1  Flexão", "fim  Hollow hold", "A1 Supino".
      .replace(/^(?:\d{1,2}|fim|extra|end|bloco\s*\d+|block\s*\d+)\s{2,}(?=\p{L})/iu, '').replace(/^[A-F][1-9]\s+(?=\p{L})/u, '');
    const continued = hanging;
    hanging = null;
    if (line.length < 3) {
      const last = current?.exercises.at(-1);
      if (last) addMedia(last, media); else held.push(...media.filter((m) => m.id));
      continue;
    }

    // A carga sai primeiro: em "3 séries de 12 - 22,5kg", o "12 - 22" pareceria uma faixa de repetições.
    const loadInfo = loadFrom(line);
    const match = SETS.map((regex) => loadInfo.text.match(regex)).find(Boolean);
    if (!match) {
      const piece = line.split(/\s{2,}/)[0];
      if (continued && /^\p{L}/u.test(piece) && !UNIT_START.test(piece) && piece.length <= 40) {
        continued.name = `${continued.name} ${piece}`;
        continued.group ||= findExercise(continued.name)?.group || '';
        continue;
      }
      const simple = plain(line);
      // "A - Peito" e "B) Costas" abrem ficha; "A mesa" e "É a única regra" são frases.
      const letter = /^[A-Ea-e](?:\s*$|\s*[-–—:.)|])|^[A-E]\s+\p{Lu}/u.test(line);
      // Parêntese fechando sem ter aberto, como em "Treino B) punho", é o resto de uma célula da tabela.
      const heading = (/^(?:treino|ficha|dia|serie|workout|day|push|pull|legs|upper|lower|full body)\b/.test(simple) || letter || DAY_HINTS.some(([r]) => r.test(simple)))
        && opens(line.replace(/^[A-Za-z\d]{1,2}\)/, '')) >= 0;
      if (heading && line.length <= 60) {
        const days = DAY_HINTS.filter(([r]) => r.test(simple)).map(([, d]) => d);
        open(sheetName(line, days), days);
        held = [];
      } else if (media.length) {
        // Lista de vídeos separada: "Supino reto: link" procura o supino que já foi lido.
        const known = findExercise(line)?.name;
        const same = known && sheets.flatMap((s) => s.exercises).filter((e) => findExercise(e.name)?.name === known);
        if (same?.length) for (const e of same) addMedia(e, media);
        else if (!known && current?.exercises.length) addMedia(current.exercises.at(-1), media);
      }
      continue;
    }

    const sets = +match[1];
    if (!sets || sets > 12) continue;
    const restInfo = restFrom(loadInfo.text.replace(match[0], ' | '));
    const [before, after] = restInfo.text.split('|').map((part) => part.replace(/\b(?:reps?|repetitions?|repeti[cç](?:[aã]o|[oõ]es))\b\.?/gi, ' ').replace(/[\s:;,–—\-()|]+$/g, '').replace(/^[\s:;,–—\-()|]+/g, '').replace(/\s+/g, ' ').trim());
    const name = before?.length >= 3 ? before : after;
    if (!name || name.length < 3) continue;
    const known = findExercise(name);
    // Frase que só cita séries ("quando chegar a 4×12, passe para...") e meta de prazo não são exercícios.
    if (name.split(' ').length > 7 || DEADLINE.test(name)) continue;
    // Começo minúsculo sem nome conhecido, numa ficha escrita com maiúscula, é resto da frase de cima.
    if (/^\p{Ll}/u.test(name) && !known && capitals) continue;
    if (/^\p{Lu}/u.test(name)) capitals += 1;
    const hangs = HANGING.test(name) || opens(name) > 0;
    if (!current) open(tr('Treino importado'));
    current.exercises.push({
      name: known && !hangs && plain(name).split(' ').length <= 2 ? known.name : name[0].toUpperCase() + name.slice(1),
      group: known?.group || '',
      sets,
      reps: match[2].replace(/\s*(-|–|a|to)\s*(?=\d)/g, '-').replace(/\s+/g, ' ').trim().toLowerCase(),
      load: loadInfo.load,
      rest: restInfo.rest ?? 60,
      note: before?.length >= 3 && after && after.length > 2 ? after : '',
    });
    addMedia(current.exercises.at(-1), [...held, ...media]);
    held = [];
    if (hangs) hanging = current.exercises.at(-1);
  }
  return sheets.filter((s) => s.exercises.length);
}

/** Primeiro número de "8-12" ou "12/10/8", usado para preencher as repetições. */
export function repsTarget(reps, setIndex = 0) {
  const numbers = String(reps).match(/\d+/g)?.map(Number);
  if (!numbers) return 0;
  return String(reps).includes('/') ? numbers[Math.min(setIndex, numbers.length - 1)] : numbers.at(-1);
}

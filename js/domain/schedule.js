// O que acontece em cada dia. Junta três origens (tarefas, treinos e projetos)
// numa lista única de "ocorrências", para a agenda e o limite diário usarem a mesma conta.

import { addDays, diffDays, toMinutes, today, weekday } from './dates.js';
import { workoutMinutes } from './workouts.js';
import { lang, tr } from '../i18n.js';

export const AREAS = {
  projeto: { label: tr('Projeto'), effort: 'medio', color: 'azul' },
  treino: { label: tr('Treino'), effort: 'pesado', color: 'vermelho' },
  estudo: { label: tr('Estudo'), effort: 'medio', color: 'amarelo' },
  trabalho: { label: tr('Trabalho'), effort: 'medio', color: 'ciano' },
  casa: { label: tr('Casa'), effort: 'leve', color: 'laranja' },
  saude: { label: tr('Saúde'), effort: 'leve', color: 'verde' },
  lazer: { label: tr('Lazer'), effort: 'leve', color: 'rosa' },
  outro: { label: tr('Outro'), effort: 'medio', color: 'violeta' },
};

export const logId = (key, date) => `${key}|${date}`;

const happens = (item, date, days) =>
  date >= (item.since || '0000-00-00') && (!item.until || date <= item.until) && days.includes(weekday(date));

export function taskHappens(task, date) {
  return task.days?.length ? happens(task, date, task.days) : task.date === date;
}

// ---------- fichas que revezam ----------
// Treino A e B na segunda, quarta e sexta: A, B, A numa semana e B, A, B na outra.
// A vez de cada uma sai da conta dos dias de treino desde que o revezamento começou, então nada precisa ser guardado.

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || String(a.id).localeCompare(String(b.id));

/** Dias da semana de `days` entre `from` (incluído) e `to` (excluído). Negativo quando `to` vem antes. */
function countDays(from, to, days) {
  const span = diffDays(from, to);
  if (span < 0) return -countDays(to, from, days);
  let count = Math.floor(span / 7) * days.size;
  for (let i = span - (span % 7); i < span; i += 1) if (days.has(weekday(addDays(from, i)))) count += 1;
  return count;
}

/** Outras fichas que caem em algum dos mesmos dias. São com elas que dá para revezar. */
export const partners = (sheet, workouts) => workouts.filter((w) => w.id !== sheet.id && !w.archived && w.days?.some((d) => sheet.days?.includes(d)));

/**
 * A ficha cai neste dia? `plan` olha só o plano da semana, sem as datas de início e fim:
 * serve para mostrar a semana inteira de uma ficha que começou hoje.
 */
export function workoutDue(workout, date, workouts, { plan = false } = {}) {
  const day = weekday(date);
  const on = (w) => !w.archived && w.days?.includes(day) && (plan || happens(w, date, w.days));
  if (!on(workout)) return false;
  if (!workout.alternate) return true;
  const pool = workouts.filter((w) => w.alternate && w.id !== workout.id && on(w)).concat(workout).sort(byName);
  if (pool.length < 2) return true;
  const start = pool.map((w) => w.since || date).sort().at(-1);
  const turn = countDays(start, date, new Set(pool.flatMap((w) => w.days))) % pool.length;
  return pool[(turn + pool.length) % pool.length].id === workout.id;
}

/** Vezes por semana que a ficha acontece. Quem reveza divide cada dia com as parceiras. */
export const timesPerWeek = (workout, workouts) => (workout.days || []).reduce((sum, day) => {
  if (!workout.alternate) return sum + 1;
  return sum + 1 / (1 + workouts.filter((w) => w.id !== workout.id && w.alternate && !w.archived && w.days?.includes(day)).length);
}, 0);

/** Todas as ocorrências de um dia, em ordem de horário. */
export function occurrences(date, db) {
  const logs = new Map(db.taskLogs.filter((l) => l.date === date).map((l) => [l.id, l]));
  const list = [];

  for (const task of db.tasks) {
    if (!taskHappens(task, date)) continue;
    const key = `task:${task.id}`;
    const log = logs.get(logId(key, date));
    if (log?.skipped) continue;
    list.push({
      key, source: 'task', id: task.id, title: task.title, area: task.area || 'outro',
      start: task.start || null, minutes: task.minutes, effort: task.effort || 'medio',
      repeats: Boolean(task.days?.length), note: task.note || '', color: (AREAS[task.area] || AREAS.outro).color,
      ratio: log?.done ? 1 : 0, done: Boolean(log?.done), doing: Boolean(log?.doing && !log.done), doneAt: log?.doneAt || null,
    });
  }

  for (const workout of db.workouts) {
    if (workout.archived) continue;
    const key = `workout:${workout.id}`;
    const session = db.sessions.find((s) => s.workoutId === workout.id && s.date === date && s.finishedAt);
    const scheduled = workoutDue(workout, date, db.workouts) && !logs.get(logId(key, date))?.skipped;
    // Treino feito fora do dia marcado também conta no dia em que foi feito.
    if (!scheduled && !session) continue;
    list.push({
      key, source: 'workout', id: workout.id, title: workout.name, area: 'treino',
      start: workout.start || null, minutes: workoutMinutes(workout), effort: workout.effort || 'pesado',
      repeats: true, note: tr`${workout.exercises.length} exercícios`, color: AREAS.treino.color,
      ratio: session ? 1 : 0, done: Boolean(session), doneAt: session?.finishedAt || null,
      doing: !session && db.sessions.some((s) => s.workoutId === workout.id && s.date === date && !s.finishedAt),
    });
  }

  for (const project of db.projects) {
    const key = `project:${project.id}`;
    const logged = db.projectLogs
      .filter((l) => l.projectId === project.id && l.date === date)
      .reduce((sum, l) => sum + l.minutes, 0);
    const active = project.status === 'ativo' && happens(project, date, project.days || []);
    const scheduled = active && !logs.get(logId(key, date))?.skipped;
    if (!scheduled && !logged) continue;
    const planned = scheduled ? Math.round(project.hoursPerDay * 60) : logged;
    list.push({
      key, source: 'project', id: project.id, title: project.name, area: 'projeto',
      start: project.start || null, minutes: planned, effort: project.effort || 'medio',
      repeats: true, note: '', logged, color: project.color || AREAS.projeto.color,
      ratio: Math.min(1, logged / planned), done: logged >= planned, doing: logged > 0 && logged < planned, doneAt: null,
    });
  }

  return list.sort((a, b) => (toMinutes(a.start) ?? 1e4) - (toMinutes(b.start) ?? 1e4) || a.title.localeCompare(b.title));
}

/** Próxima data (a partir de `from`) que cai no dia da semana pedido. */
export function nextDateFor(day, from = today()) {
  return addDays(from, (day - weekday(from) + 7) % 7);
}

/**
 * Sugere um horário livre para a tarefa. Esforço pesado vai para quando há mais energia
 * (manhã), leve fica para a noite, e nada invade o horário de dormir.
 */
export function suggestStart({ date, minutes, effort }, db, profile, now = null) {
  const windows = {
    pesado: [[480, 720], [840, 1140]],
    medio: [[540, 720], [840, 1080], [1140, 1260]],
    leve: [[1080, 1290], [720, 840], [480, 720]],
  }[effort || 'medio'];
  const busy = occurrences(date, db)
    .filter((o) => o.start && !o.done)
    .map((o) => [toMinutes(o.start), toMinutes(o.start) + o.minutes]);
  const wake = toMinutes(profile.wake || '07:00');
  const bedtime = toMinutes(profile.bed || '23:00');
  const limit = bedtime > wake ? bedtime : bedtime + 1440;
  const earliest = Math.max(wake + 30, now ?? 0);

  const fits = (start) => start >= earliest && start + minutes <= limit - 30
    && busy.every(([from, to]) => start + minutes <= from || start >= to);

  for (const [from, to] of windows) {
    for (let start = Math.ceil(Math.max(from, earliest) / 15) * 15; start + minutes <= to; start += 15) {
      if (fits(start)) return start;
    }
  }
  for (let start = Math.ceil(earliest / 15) * 15; start + minutes <= limit - 30; start += 15) {
    if (fits(start)) return start;
  }
  return null;
}

// Em JavaScript, \b só entende letras sem acento ("às" e "amanhã" ficariam de fora).
// Por isso os limites de palavra são feitos com \p{L}.
const word = (source) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'iu');

const DAY_NAMES = [
  ['domingo', 0], ['segunda(?:-feira)?', 1], ['ter[cç]a(?:-feira)?', 2], ['quarta(?:-feira)?', 3],
  ['quinta(?:-feira)?', 4], ['sexta(?:-feira)?', 5], ['s[aá]bado', 6],
];
const EVERY = 'tod[ao]s?(?:\\s+[ao]s?)?|cada';

/**
 * Lê uma tarefa escrita em frase: "ler às 19h por 1h30 toda segunda e quarta".
 * Devolve só o que encontrou; o resto fica com os padrões do formulário.
 */
export const parseTask = (text, base) => (lang === 'en' ? parseEnglish : parsePortuguese)(text, base);

function parsePortuguese(text, base = today()) {
  let rest = ` ${text.trim()} `;
  const found = {};
  const take = (source, handler = () => {}) => {
    const match = rest.match(word(source));
    if (!match || handler(match) === false) return false;
    rest = rest.replace(match[0], ' ');
    return true;
  };
  const clock = (h, m) => `${String(h).padStart(2, '0')}:${m || '00'}`;

  // "das 19h às 20h30"
  take('d[ae]s?\\s+(\\d{1,2})(?:[:h](\\d{2}))?\\s*h?\\s+(?:às|as|até|ate)\\s+(\\d{1,2})(?:[:h](\\d{2}))?\\s*h?', (m) => {
    if (+m[1] > 23 || +m[3] > 23) return false;
    const from = +m[1] * 60 + +(m[2] || 0);
    const to = +m[3] * 60 + +(m[4] || 0);
    found.start = clock(m[1], m[2]);
    found.minutes = (to - from + 1440) % 1440 || 60;
    return true;
  });

  const setStart = (m) => {
    if (found.start || +m[1] > 23) return false;
    found.start = clock(m[1], m[2]);
    return true;
  };
  const setMinutes = (m) => {
    const total = +m[1] * 60 + +(m[2] || 0);
    if (found.minutes || !total || total > 960) return false;
    found.minutes = total;
    return true;
  };

  // Com preposição não há dúvida: "às 19" é horário, "por 2h" é duração.
  take('(?:a partir das?|às|as)\\s+(\\d{1,2})(?:[:h](\\d{2}))?\\s*(?:h|horas?)?', setStart);
  take('(?:por|durante)\\s+(\\d{1,2})\\s*(?:h|horas?)\\s*(?:e\\s+)?(\\d{1,2})?\\s*(?:min|minutos?|m)?', setMinutes);
  take('(\\d{1,2}):(\\d{2})', setStart);
  // Sem preposição, "18h" é horário e "2h" é duração.
  take('([6-9]|1\\d|2[0-3])h(\\d{2})?', setStart);
  take('(\\d{1,2})\\s*(?:h|horas?)\\s*(?:e\\s+)?(\\d{1,2})?\\s*(?:min|minutos?|m)?', setMinutes);
  take('(?:(?:por|durante)\\s+)?(\\d{1,3})\\s*(?:min|minutos?)', (m) => {
    if (found.minutes || !+m[1]) return false;
    found.minutes = +m[1];
    return true;
  });

  if (take('todos os dias|todo dia|diariamente')) found.days = [0, 1, 2, 3, 4, 5, 6];
  else if (take('(?:nos\\s+)?dias? [úu]t(?:eis|il)|(?:de\\s+)?segunda a sexta|seg a sex')) found.days = [1, 2, 3, 4, 5];
  else if (take('depois de amanh[ãa]')) found.date = addDays(base, 2);
  else if (take('amanh[ãa]')) found.date = addDays(base, 1);
  else if (take('hoje')) found.date = base;
  else {
    const days = DAY_NAMES.filter(([name]) => word(`${name}s?`).test(rest)).map(([, day]) => day);
    if (days.length) {
      const plural = DAY_NAMES.some(([name]) => word(`${name}s`).test(rest));
      const repeats = plural || days.length > 1 || word(`(?:${EVERY})\\s+(?:${DAY_NAMES.map(([n]) => n).join('|')})`).test(rest);
      if (repeats) found.days = days;
      else found.date = nextDateFor(days[0], base);
      for (const [name] of DAY_NAMES) {
        while (take(`(?:(?:${EVERY}|na|no|nas|nos|às|as|e)\\s+)*${name}s?`));
      }
    }
  }

  take('(?:esforço\\s+)?(?:pesad[ao]|intens[ao])', () => { found.effort = 'pesado'; });
  take('(?:esforço\\s+)?leve', () => { found.effort = 'leve'; });

  const area = guessArea(text);
  if (area) found.area = area;

  const title = rest
    .replace(/[\s,;]+/g, ' ')
    .trim()
    .replace(/(?:\s(?:às|as|à|na|no|nas|nos|por|de|e|toda|todo))+$/iu, '')
    .replace(/^(?:e|de)\s/iu, '')
    .trim();
  found.title = title ? title[0].toUpperCase() + title.slice(1) : '';
  return found;
}

// ---------- a mesma leitura, em inglês ----------

/** ('7', '30', 'pm') -> '19:30'. Sem am nem pm, vale o relógio de 24 horas. */
export function englishClock(h, m, half = '') {
  const hour = half ? (+h % 12) + (/^p/i.test(half) ? 12 : 0) : +h;
  return hour > 23 || (half && +h > 12) || +(m || 0) > 59 ? null : `${String(hour).padStart(2, '0')}:${m || '00'}`;
}

const ENGLISH_DAYS = [['sun(?:day)?', 0], ['mon(?:day)?', 1], ['tue(?:s(?:day)?)?', 2], ['wed(?:nesday)?', 3], ['thu(?:rs(?:day)?)?', 4], ['fri(?:day)?', 5], ['sat(?:urday)?', 6]];
const ENGLISH_TIME = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';

/** "read at 7pm for 1h30 every Monday and Wednesday". */
function parseEnglish(text, base = today()) {
  let rest = ` ${text.trim()} `;
  const found = {};
  const take = (source, handler = () => {}) => {
    const match = rest.match(word(source));
    if (!match || handler(match) === false) return false;
    rest = rest.replace(match[0], ' ');
    return true;
  };
  const setStart = (clock) => {
    if (found.start || !clock) return false;
    found.start = clock;
    return true;
  };
  const setMinutes = (total) => {
    if (found.minutes || !total || total > 960) return false;
    found.minutes = Math.round(total);
    return true;
  };

  // "from 7 to 8:30pm": a metade do dia que falta vem do outro horário.
  take(`(from\\s+)?${ENGLISH_TIME}\\s*(?:to|until|till|-|–)\\s*${ENGLISH_TIME}`, (m) => {
    if (!m[1] && !m[4] && !m[7] && !(m[3] && m[6])) return false;
    const to = toMinutes(englishClock(m[5], m[6], m[7] || (m[4] && +m[5] <= 12 && /^p/i.test(m[4]) && +m[5] % 12 > +m[2] % 12 ? m[4] : m[4] && +m[5] <= 12 && /^a/i.test(m[4]) && +m[5] % 12 > +m[2] % 12 ? m[4] : '')));
    let from = toMinutes(englishClock(m[2], m[3], m[4] || (+m[2] <= 12 ? m[7] : '')));
    if (to == null || from == null) return false;
    if (!m[4] && m[7] && from > to) from = toMinutes(englishClock(m[2], m[3], 'am'));
    found.start = `${String(Math.floor(from / 60)).padStart(2, '0')}:${String(from % 60).padStart(2, '0')}`;
    found.minutes = (to - from + 1440) % 1440 || 60;
    return true;
  });
  take('(?:at\\s+)?(?:noon|midday)', () => setStart('12:00'));
  take('(?:at\\s+)?midnight', () => setStart('00:00'));
  // "at 5" costuma ser de tarde; de 7 em diante, vale o que está escrito.
  take(`(?:at|from|around)\\s+${ENGLISH_TIME}`, (m) => setStart(englishClock(m[1], m[2], m[3] || (!m[2] && +m[1] >= 1 && +m[1] <= 6 ? 'pm' : ''))));
  take('(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)', (m) => setStart(englishClock(m[1], m[2], m[3])));
  take('(\\d{1,2}):(\\d{2})', (m) => setStart(englishClock(m[1], m[2])));

  take('(?:for\\s+)?(\\d{1,2})h(\\d{2})', (m) => setMinutes(+m[1] * 60 + +m[2]));
  take('(?:for\\s+)?(\\d{1,2})\\s*(?:h|hrs?|hours?)\\s*(?:and\\s+)?(\\d{1,2})\\s*(?:m|mins?|minutes?)', (m) => setMinutes(+m[1] * 60 + +m[2]));
  take('(?:for\\s+)?(\\d{1,2})\\s*(?:hours?\\s+)?and\\s+a\\s+half(?:\\s+hours?)?', (m) => setMinutes(+m[1] * 60 + 30));
  take('(?:for\\s+)?(\\d{1,2}(?:\\.\\d{1,2})?)\\s*(?:h|hrs?|hours?)', (m) => setMinutes(+m[1] * 60));
  take('(?:for\\s+)?(?:an|one)\\s+hour\\s+and\\s+a\\s+half', () => setMinutes(90));
  take('(?:for\\s+)?half\\s+an\\s+hour', () => setMinutes(30));
  take('(?:for\\s+)?(?:an|one)\\s+hour', () => setMinutes(60));
  take('(?:for\\s+)?(\\d{1,3})\\s*(?:m|mins?|minutes?)', (m) => setMinutes(+m[1]));

  if (take('every\\s?day|each day|daily')) found.days = [0, 1, 2, 3, 4, 5, 6];
  else if (take('(?:on\\s+|every\\s+)?weekdays?|(?:from\\s+)?mon(?:day)?\\s*(?:to|through|-|–)\\s*fri(?:day)?')) found.days = [1, 2, 3, 4, 5];
  else if (take('(?:on\\s+|every\\s+)weekends?|weekends')) found.days = [0, 6];
  else if (take('(?:the\\s+)?day after tomorrow')) found.date = addDays(base, 2);
  else if (take('tomorrow')) found.date = addDays(base, 1);
  else if (take('today|tonight')) found.date = base;
  else {
    const days = ENGLISH_DAYS.filter(([name]) => word(`${name}s?`).test(rest)).map(([, day]) => day);
    if (days.length) {
      const plural = word('(?:sun|mon|tues|wednes|thurs|fri|satur)days').test(rest);
      if (plural || days.length > 1 || word(`(?:every|each)\\s+(?:${ENGLISH_DAYS.map(([n]) => n).join('|')})`).test(rest)) found.days = days;
      else found.date = nextDateFor(days[0], base);
      for (const [name] of ENGLISH_DAYS) while (take(`(?:(?:every|each|on|and|next|this)\\s+)*${name}s?`));
    }
  }
  take('(?:heavy|hard|intense)\\s+effort', () => { found.effort = 'pesado'; });
  take('(?:light|easy)\\s+effort', () => { found.effort = 'leve'; });

  const area = guessArea(text);
  if (area) found.area = area;
  const title = rest.replace(/[\s,;]+/g, ' ').trim().replace(/(?:\s(?:at|on|for|from|and|every|each|to|in|the))+$/i, '').replace(/^(?:and|to)\s/i, '').trim();
  found.title = title ? title[0].toUpperCase() + title.slice(1) : '';
  return found;
}

const ENGLISH_AREAS = {
  treino: /\b(train|workout|work out|gym|run|swim|lift|yoga|stretch|soccer|football|basketball|bike|cycling|walk)/i,
  estudo: /\b(stud|class|course|exam|test|review|read|book|english|homework|college|school|essay|learn)/i,
  projeto: /\b(project|program|cod(?:e|ing)|website|site|app|portfolio|github|deploy)/i,
  trabalho: /\b(work|meeting|client|report|deliver|freelance|email)/i,
  casa: /\b(clean|wash|tidy|house|home|grocer|shopping|cook|dishes|laundry|pay|bill)/i,
  saude: /\b(doctor|dentist|medicine|meds|therapy|meditat|appointment|checkup|sleep)/i,
  lazer: /\b(play|movie|series|show|friend|relax|rest|music|guitar|party)/i,
};

const AREA_WORDS = {
  treino: /\b(treinar|treino|academia|muscula|corr(?:er|ida)|pedal|nata[cç]|futebol|alongar|caminh)/i,
  estudo: /\b(estud|aula|curso|prova|revis|ler|leitura|ingl[eê]s|mat[eé]ria|faculdade|escola|tcc)/i,
  projeto: /\b(projeto|program|c[oó]dig|site|app|portf[oó]lio|github|deploy)/i,
  trabalho: /\b(trabalh|reuni[aã]o|cliente|relat[oó]rio|entrega|freela)/i,
  casa: /\b(limpar|lavar|arrumar|casa|mercado|cozinhar|lou[cç]a|roupa|compras|pagar|conta)/i,
  saude: /\b(m[eé]dico|dentista|rem[eé]dio|terapia|medita|consulta|exame|dormir)/i,
  lazer: /\b(jogar|filme|s[eé]rie|amig|passear|descans|m[uú]sica|violão)/i,
};

export function guessArea(text) {
  const words = lang === 'en' ? ENGLISH_AREAS : AREA_WORDS;
  return Object.keys(words).find((area) => words[area].test(text)) || null;
}

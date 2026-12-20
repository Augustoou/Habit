// O que acontece em cada dia. Junta três origens (tarefas, treinos e projetos)
// numa lista única de "ocorrências", para a agenda e o limite diário usarem a mesma conta.

import { addDays, toMinutes, today, weekday } from './dates.js';
import { workoutMinutes } from './workouts.js';

export const AREAS = {
  projeto: { label: 'Projeto', effort: 'medio', color: 'azul' },
  treino: { label: 'Treino', effort: 'pesado', color: 'vermelho' },
  estudo: { label: 'Estudo', effort: 'medio', color: 'amarelo' },
  trabalho: { label: 'Trabalho', effort: 'medio', color: 'ciano' },
  casa: { label: 'Casa', effort: 'leve', color: 'laranja' },
  saude: { label: 'Saúde', effort: 'leve', color: 'verde' },
  lazer: { label: 'Lazer', effort: 'leve', color: 'rosa' },
  outro: { label: 'Outro', effort: 'medio', color: 'violeta' },
};

export const logId = (key, date) => `${key}|${date}`;

const happens = (item, date, days) =>
  date >= (item.since || '0000-00-00') && (!item.until || date <= item.until) && days.includes(weekday(date));

export function taskHappens(task, date) {
  return task.days?.length ? happens(task, date, task.days) : task.date === date;
}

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
    const scheduled = happens(workout, date, workout.days || []) && !logs.get(logId(key, date))?.skipped;
    // Treino feito fora do dia marcado também conta no dia em que foi feito.
    if (!scheduled && !session) continue;
    list.push({
      key, source: 'workout', id: workout.id, title: workout.name, area: 'treino',
      start: workout.start || null, minutes: workoutMinutes(workout), effort: workout.effort || 'pesado',
      repeats: true, note: `${workout.exercises.length} exercícios`, color: AREAS.treino.color,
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
export function parseTask(text, base = today()) {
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
  return Object.keys(AREA_WORDS).find((area) => AREA_WORDS[area].test(text)) || null;
}

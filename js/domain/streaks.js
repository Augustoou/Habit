// Streaks. Existem dois tipos:
//  - 'habito': conta dias em que a regra escolhida pelo usuário foi cumprida;
//  - 'vicio': conta o tempo corrido desde a última recaída, e a chama muda a cada mês.

import { tr } from '../i18n.js';
import { addDays, addMonths, diffDays, monthsBetween, today, toKey, weekday } from './dates.js';
import { FLAMES, HABIT_STEPS, habitLevel, quitLevel } from './flames.js';
import { occurrences } from './schedule.js';
import { costOf } from './energy.js';

export const RULES = {
  manual: { label: tr('Eu marco quando fizer'), auto: false },
  treino: { label: tr('Concluir um treino'), auto: true },
  projeto: { label: tr('Trabalhar em um projeto'), auto: true, unit: 'min', preset: 30 },
  tarefa: { label: tr('Concluir uma tarefa'), auto: true },
  dia: { label: tr('Cumprir parte do dia'), auto: true, unit: '%', preset: 80 },
  agua: { label: tr('Bater a meta de água'), auto: true },
  comida: { label: tr('Registrar o que comi'), auto: true, unit: tr('refeições'), preset: 3 },
  sono: { label: tr('Dormir a meta de horas'), auto: true },
};

/** Texto curto do que conta como cumprido, para a tela do foguinho. */
export function ruleText(streak, db) {
  const target = streak.target;
  switch (streak.rule) {
    case 'treino': return tr('Conta quando você conclui um treino.');
    case 'projeto': {
      const project = db.projects.find((p) => p.id === streak.refId);
      return tr`Conta com ${target || 30} min em ${project ? project.name : tr('qualquer projeto')}.`;
    }
    case 'tarefa': {
      const task = db.tasks.find((t) => t.id === streak.refId);
      return task ? tr`Conta quando você conclui "${task.title}".` : tr('Conta quando você conclui qualquer tarefa.');
    }
    case 'dia': return tr`Conta quando você cumpre ${target || 80}% do dia.`;
    case 'agua': return tr('Conta quando você bate a meta de água.');
    case 'comida': return tr`Conta com ${target || 3} refeições registradas.`;
    case 'sono': return tr('Conta quando você dorme a sua meta.');
    default: return tr('Você marca quando fizer.');
  }
}

function ruleMet(streak, date, db, goals) {
  switch (streak.rule) {
    case 'treino':
      return db.sessions.some((s) => s.finishedAt && s.date === date);
    case 'projeto':
      return db.projectLogs.filter((l) => l.date === date && (!streak.refId || l.projectId === streak.refId))
        .reduce((sum, l) => sum + l.minutes, 0) >= (streak.target || 30);
    case 'tarefa':
      return db.taskLogs.some((l) => l.date === date && l.done && (streak.refId ? l.key === `task:${streak.refId}` : l.key.startsWith('task:')));
    case 'dia': {
      const list = occurrences(date, db);
      const planned = list.reduce((sum, o) => sum + costOf(o.minutes, o.effort), 0);
      const done = list.reduce((sum, o) => sum + costOf(o.minutes, o.effort) * o.ratio, 0);
      return planned > 0 && (done / planned) * 100 >= (streak.target || 80) - 0.5;
    }
    case 'agua':
      return db.water.filter((w) => w.date === date).reduce((sum, w) => sum + w.ml, 0) >= goals.water;
    case 'comida':
      return db.meals.filter((m) => m.date === date).length >= (streak.target || 3);
    case 'sono':
      return (db.sleep.find((s) => s.date === date)?.minutes || 0) >= goals.sleep - 15;
    default:
      return false;
  }
}

/**
 * Situação de um dia: 'done', 'off' (dia que não conta), 'miss' ou 'pending' (hoje, ainda dá tempo).
 * Uma marcação manual do usuário sempre vence a regra automática.
 */
export function dayStatus(streak, date, db, goals, now = today()) {
  if (date > now || date < streak.since) return 'off';
  const log = db.streakLogs.find((l) => l.streakId === streak.id && l.date === date);
  if (log) return log.done ? 'done' : 'miss';
  // Dias anteriores ao cadastro contam: o usuário disse que já vinha fazendo.
  if (date < streak.createdOn) return streak.days.includes(weekday(date)) ? 'done' : 'off';
  // Fazer num dia que não estava marcado também conta. Só não fazer é que não pesa.
  if (streak.rule !== 'manual' && ruleMet(streak, date, db, goals)) return 'done';
  if (!streak.days.includes(weekday(date))) return 'off';
  return date === now ? 'pending' : 'miss';
}

/** Contagem atual, recorde e nível da chama de uma streak comum. */
export function habitStatus(streak, db, goals, now = today()) {
  let count = 0;
  let best = 0;
  let run = 0;
  const total = Math.max(0, Math.min(1500, diffDays(streak.since, now)));
  for (let i = total; i >= 0; i -= 1) {
    const status = dayStatus(streak, addDays(now, -i), db, goals, now);
    if (status === 'done') run += 1;
    else if (status === 'miss') run = 0;
    best = Math.max(best, run);
  }
  count = run;
  const level = habitLevel(count);
  const next = HABIT_STEPS[level + 1] ?? null;
  return {
    kind: 'habito', count, best: Math.max(best, streak.best || 0), level,
    today: dayStatus(streak, now, db, goals, now),
    next: next ? { level: level + 1, inDays: next - count, at: next } : null,
    progress: next ? (count - (HABIT_STEPS[level] || 0)) / (next - (HABIT_STEPS[level] || 0)) : 1,
  };
}

/** Todo projeto tem um foguinho próprio: dias marcados, em sequência, com pelo menos 10 minutos registrados. */
export const projectStreak = (project, db, now = today()) => habitStatus(
  { id: `project:${project.id}`, kind: 'habito', rule: 'projeto', refId: project.id, target: 10, days: project.days, since: project.since, createdOn: project.since },
  db, {}, now,
);

/** Tempo limpo, melhor marca e próxima chama do modo vício. */
export function quitStatus(streak, now = new Date()) {
  const start = new Date(streak.startedAt);
  const ms = Math.max(0, now - start);
  const days = Math.floor(ms / 86400000);
  const months = monthsBetween(start, now);
  const level = quitLevel(months);
  const turnsAt = addMonths(start, months);
  const nextAt = addMonths(start, months + 1);
  return {
    kind: 'vicio', days, months, level,
    hours: Math.floor((ms % 86400000) / 3600000),
    minutes: Math.floor((ms % 3600000) / 60000),
    count: days,
    best: Math.max(days, streak.best || 0),
    nextAt,
    next: level < FLAMES.length - 1 ? { level: level + 1, inDays: Math.max(1, Math.ceil((nextAt - now) / 86400000)) } : null,
    progress: Math.min(1, (now - turnsAt) / (nextAt - turnsAt)),
    resisted: (streak.urges || []).filter((u) => u.won).length,
    saved: streak.dailyCost ? streak.dailyCost * (ms / 86400000) : 0,
  };
}

export const streakStatus = (streak, db, goals, now = new Date()) => (
  streak.kind === 'vicio' ? quitStatus(streak, now) : habitStatus(streak, db, goals, toKey(now))
);

/** Frase do dia: muda a cada dia, mas é a mesma durante o dia inteiro. */
export function phraseFor(streak, status, date = today()) {
  if (streak.kind === 'vicio') {
    const options = FLAMES[status.level].quit;
    return options[Math.abs(diffDays('2024-01-01', date)) % options.length];
  }
  if (status.level < 0) return status.best > 0 ? tr`Apagou, acontece. Seu recorde é ${status.best} ${status.best === 1 ? tr('dia') : tr('dias')}. Acenda de novo.` : tr('Cumpra hoje para acender.');
  return FLAMES[status.level].habit;
}

export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** '3 meses e 4 dias', '12 dias', '5 horas' */
export function quitText(status, startedAt, now = new Date()) {
  if (status.months) {
    const rest = Math.floor((now - addMonths(new Date(startedAt), status.months)) / 86400000);
    return rest ? tr`${plural(status.months, tr('mês'), tr('meses'))} e ${plural(rest, tr('dia'), tr('dias'))}` : plural(status.months, tr('mês'), tr('meses'));
  }
  if (status.days) return plural(status.days, tr('dia'), tr('dias'));
  return status.hours ? plural(status.hours, tr('hora'), tr('horas')) : plural(status.minutes, tr('minuto'), tr('minutos'));
}

// Limite diário: a regra que impede o usuário de planejar um dia impossível.
// Tudo é medido em "minutos de energia": o tempo da tarefa vezes o peso do esforço.

import { tr } from '../i18n.js';
import { addDays, duration, today, weekday, weekKeys } from './dates.js';
import { nextDateFor, occurrences } from './schedule.js';

export const EFFORTS = {
  leve: { label: tr('Leve'), weight: 0.6, hint: tr('ler, organizar, caminhar'), color: 'verde' },
  medio: { label: tr('Médio'), weight: 1, hint: tr('estudar, trabalhar no computador'), color: 'amarelo' },
  pesado: { label: tr('Pesado'), weight: 1.4, hint: tr('treino forte, prova, foco total'), color: 'vermelho' },
};

const FULL_DAY = 600; // 10h de energia num dia sem compromisso fixo
const FIXED_WEIGHT = 0.75; // aula ou emprego cansa, mas menos do que foco total
const MIN_DAY = 120;

export const costOf = (minutes, effort = 'medio') => minutes * EFFORTS[effort].weight;

/** Energia já comprometida no dia. `excludeKey` pode ser uma chave ou uma lista delas. */
export function load(date, db, { excludeKey = null } = {}) {
  const skip = [].concat(excludeKey ?? []);
  return occurrences(date, db)
    .filter((o) => !skip.includes(o.key))
    .reduce((sum, o) => sum + costOf(o.minutes, o.effort), 0);
}

/** Quanto do que foi planejado realmente saiu, em energia. */
export function doneLoad(date, db) {
  return occurrences(date, db).reduce((sum, o) => sum + costOf(o.minutes, o.effort) * o.ratio, 0);
}

/**
 * Energia disponível no dia e os motivos do valor, para a tela poder explicar.
 * Sono ruim e vários dias cheios seguidos encolhem o limite.
 */
export function capacity(date, db, profile) {
  const manual = profile.capacityHours ? profile.capacityHours * 60 : null;
  const fixed = (profile.fixedHours?.[weekday(date)] || 0) * 60;
  const reasons = [];
  let minutes = manual ?? FULL_DAY - fixed * FIXED_WEIGHT;
  if (!manual && fixed) reasons.push(tr`${duration(fixed)} de compromisso fixo`);
  minutes = Math.max(MIN_DAY, minutes);

  const slept = db.sleep.find((s) => s.date === date)?.minutes;
  if (slept != null && slept < 420) {
    const factor = slept < 300 ? 0.7 : slept < 360 ? 0.8 : 0.9;
    minutes *= factor;
    reasons.push(tr`noite de ${duration(slept)}`);
  }

  const heavy = [1, 2, 3].every((n) => {
    const day = addDays(date, -n);
    const base = manual ?? Math.max(MIN_DAY, FULL_DAY - (profile.fixedHours?.[weekday(day)] || 0) * 60 * FIXED_WEIGHT);
    return doneLoad(day, db) >= base * 0.9;
  });
  if (heavy) {
    minutes *= 0.85;
    reasons.push(tr('três dias cheios seguidos'));
  }

  return { minutes: Math.round(minutes / 5) * 5, reasons };
}

/** Resumo do dia para a tela principal. */
export function dayEnergy(date, db, profile) {
  const list = occurrences(date, db);
  const cap = capacity(date, db, profile);
  const planned = list.reduce((sum, o) => sum + costOf(o.minutes, o.effort), 0);
  const done = list.reduce((sum, o) => sum + costOf(o.minutes, o.effort) * o.ratio, 0);
  return {
    list, done, planned, capacity: cap.minutes, reasons: cap.reasons,
    free: Math.max(0, cap.minutes - planned),
    over: Math.max(0, planned - cap.minutes),
    percent: planned ? Math.round((done / planned) * 100) : 0,
  };
}

/**
 * Cabe no dia? Para tarefas que se repetem, confere cada dia da semana na próxima vez que ele cai.
 * `problems` traz só os dias que estouram.
 */
export function checkFit({ date, days, minutes, effort, excludeKey }, db, profile) {
  const dates = days?.length ? days.map((d) => nextDateFor(d)) : [date || today()];
  const cost = costOf(minutes, effort);
  const weight = EFFORTS[effort].weight;
  const problems = [];
  let maxMinutes = Infinity;

  for (const day of dates) {
    const free = capacity(day, db, profile).minutes - load(day, db, { excludeKey });
    const fitsMinutes = Math.max(0, Math.floor(free / weight / 5) * 5);
    maxMinutes = Math.min(maxMinutes, fitsMinutes);
    if (cost > free + 0.5) problems.push({ date: day, free: Math.max(0, free), over: cost - free, maxMinutes: fitsMinutes });
  }
  return { ok: problems.length === 0, problems, maxMinutes };
}

/** Primeiro dia, a partir de amanhã, em que a tarefa cabe inteira. */
export function nextFreeDay({ minutes, effort, excludeKey }, db, profile, from = today()) {
  for (let i = 1; i <= 21; i += 1) {
    const date = addDays(from, i);
    if (checkFit({ date, minutes, effort, excludeKey }, db, profile).ok) return date;
  }
  return null;
}

/** Aviso quando uma única área toma conta do dia. */
export function imbalance(list) {
  const total = list.reduce((sum, o) => sum + costOf(o.minutes, o.effort), 0);
  if (total < 240) return null;
  const byArea = {};
  for (const o of list) byArea[o.area] = (byArea[o.area] || 0) + costOf(o.minutes, o.effort);
  const [area, value] = Object.entries(byArea).sort((a, b) => b[1] - a[1])[0];
  const share = value / total;
  return share > 0.7 && list.length > 1 ? { area, share: Math.round(share * 100) } : null;
}

/** Dias seguidos de treino até hoje, para sugerir descanso. */
export function trainingRun(db, date = today()) {
  const trained = new Set(db.sessions.filter((s) => s.finishedAt).map((s) => s.date));
  let run = 0;
  for (let day = trained.has(date) ? date : addDays(date, -1); trained.has(day); day = addDays(day, -1)) run += 1;
  return run;
}

/** Carga planejada para cada dia da semana atual. */
export function weekLoad(date, db, profile) {
  return weekKeys(date).map((day) => {
    const cap = capacity(day, db, profile).minutes;
    return { date: day, load: load(day, db), capacity: cap };
  });
}

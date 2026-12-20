// Pontos do dia e resumo da semana. Cada ponto tem um motivo visível, nada é mágico.

import { locale, tr } from '../i18n.js';
import { addDays, duration, toKey, today, weekKeys, weekStart } from './dates.js';
import { dailyGoals } from './body.js';
import { dayEnergy } from './energy.js';
import { dayStatus } from './streaks.js';
import { sessionSets, sessionVolume } from './workouts.js';

const TASK = { leve: 5, medio: 10, pesado: 15 };
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);
const number = (value) => Math.round(value).toLocaleString(locale);

/** O dia inteiro foi passado sem o vício? */
export function cleanOn(streak, date) {
  const runs = [...(streak.history || []), { from: streak.startedAt, to: null }];
  return runs.some((r) => toKey(new Date(r.from)) <= date && (!r.to || date < toKey(new Date(r.to))));
}

export function dayPoints(date, db, profile) {
  const goals = dailyGoals(db, profile, date);
  const energy = dayEnergy(date, db, profile);
  const items = [];
  const add = (points, label, area, detail = '') => { if (points > 0) items.push({ points: Math.round(points), label, area, detail }); };

  for (const o of energy.list) {
    if (o.source === 'task' && o.done) add(TASK[o.effort] + (o.minutes >= 120 ? 5 : 0), o.title, 'esforco', duration(o.minutes));
    if (o.source === 'workout' && o.done) {
      const session = db.sessions.find((s) => s.workoutId === o.id && s.date === date && s.finishedAt);
      const volume = session ? sessionVolume(session) : 0;
      add(30, o.title, 'corpo', session ? tr`${sessionSets(session)} séries${volume ? tr`, ${number(volume)} kg no total` : ''}` : '');
    }
    if (o.source === 'project' && o.logged) add(Math.min(40, (o.logged / 60) * 10), o.title, 'esforco', tr`${duration(o.logged)} de trabalho`);
  }

  const water = sum(db.water.filter((w) => w.date === date), (w) => w.ml);
  if (water >= goals.water) add(10, tr('Meta de água'), 'corpo', tr`${(water / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} litros`);
  const meals = db.meals.filter((m) => m.date === date);
  if (meals.length >= 3) add(10, tr('Alimentação registrada'), 'corpo', tr`${meals.length} refeições, ${number(sum(meals, (m) => m.kcal))} kcal`);
  if (meals.length && sum(meals, (m) => m.protein || 0) >= goals.protein) add(5, tr('Meta de proteína'), 'corpo', `${number(sum(meals, (m) => m.protein || 0))} g`);
  const night = db.sleep.find((s) => s.date === date);
  if (night && night.minutes >= goals.sleep - 15) add(15, tr('Meta de sono'), 'corpo', duration(night.minutes));

  for (const streak of db.streaks) {
    if (streak.kind === 'vicio') {
      if (date <= today() && cleanOn(streak, date)) add(10, tr`Dia sem ${streak.name.toLowerCase()}`, 'mente');
      const won = (streak.urges || []).filter((u) => u.won && toKey(new Date(u.at)) === date).length;
      add(won * 15, won === 1 ? tr('Vontade vencida') : tr`${won} vontades vencidas`, 'mente', streak.name);
    } else if (dayStatus(streak, date, db, goals) === 'done' && date >= streak.createdOn) {
      add(5, tr`Foguinho: ${streak.name}`, 'mente');
    }
  }

  // Equilíbrio: produzir e se cuidar no mesmo dia, sem estourar o limite.
  const areas = new Set(items.map((i) => i.area));
  if (areas.has('esforco') && areas.has('corpo') && energy.over === 0) add(20, tr('Dia equilibrado'), 'bonus', tr('esforço e cuidado, dentro do limite'));

  return { total: sum(items, (i) => i.points), items, percent: energy.percent, planned: energy.planned, done: energy.done, capacity: energy.capacity };
}

export function weekReport(date, db, profile) {
  const now = today();
  const days = weekKeys(date).map((day) => ({ date: day, future: day > now, ...(day > now ? { total: 0, items: [], percent: 0, planned: 0, done: 0 } : dayPoints(day, db, profile)) }));
  const keys = days.map((d) => d.date);
  const inWeek = (item) => keys.includes(item.date);
  const past = days.filter((d) => !d.future);
  const total = sum(days, (d) => d.total);
  const before = weekKeys(addDays(weekStart(date), -7)).map((day) => (day > now ? 0 : dayPoints(day, db, profile).total));
  const sessions = db.sessions.filter((s) => s.finishedAt && inWeek(s));
  const sleeps = db.sleep.filter(inWeek);
  const water = db.water.filter(inWeek);
  const waterDays = new Set(water.map((w) => w.date)).size;
  const best = past.reduce((a, b) => (b.total > (a?.total ?? -1) ? b : a), null);
  const planned = sum(past, (d) => d.planned);

  return {
    start: keys[0], end: keys[6], days, total, previous: sum(before, (v) => v), pace: sum(before.slice(0, past.length), (v) => v), best,
    percent: planned ? Math.round((sum(past, (d) => d.done) / planned) * 100) : 0,
    workouts: sessions.length,
    volume: sum(sessions, sessionVolume),
    projectMinutes: sum(db.projectLogs.filter(inWeek), (l) => l.minutes),
    tasks: db.taskLogs.filter((l) => l.done && inWeek(l)).length,
    sleep: sleeps.length ? sum(sleeps, (s) => s.minutes) / sleeps.length : null,
    water: waterDays ? sum(water, (w) => w.ml) / waterDays : null,
    urges: sum(db.streaks.filter((s) => s.kind === 'vicio'), (s) => (s.urges || []).filter((u) => u.won && keys.includes(toKey(new Date(u.at)))).length),
  };
}

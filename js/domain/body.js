// Corpo: metas de água, calorias e proteína, e a previsão de quando o objetivo chega.
// As contas usam fórmulas conhecidas (Mifflin-St Jeor, déficit moderado) e, quando existe
// histórico suficiente, o ritmo real da pessoa. A IA explica o resultado, mas não faz a conta.

import { locale, tr } from '../i18n.js';
import { addDays, diffDays, formatBetween, formatDate, today, toKey, weekKeys } from './dates.js';

export const EXPERIENCE = {
  iniciante: { label: tr('Começando'), hint: tr('menos de 1 ano') },
  intermediario: { label: tr('Intermediário'), hint: tr('1 a 3 anos') },
  avancado: { label: tr('Avançado'), hint: tr('mais de 3 anos') },
};

export const GOALS = {
  ganhar: { label: tr('Ganhar massa') },
  perder: { label: tr('Perder gordura') },
  manter: { label: tr('Manter e definir') },
};

// cm por mês que um iniciante bem treinado costuma ganhar. São médias: servem de ponto de partida.
export const MUSCLES = {
  braco: { label: tr('Braço'), rate: 0.35 },
  antebraco: { label: tr('Antebraço'), rate: 0.2 },
  ombro: { label: tr('Ombros'), rate: 0.8 },
  peito: { label: tr('Peito'), rate: 0.8 },
  cintura: { label: tr('Cintura'), rate: 1, shrink: true },
  quadril: { label: tr('Quadril'), rate: 0.6 },
  coxa: { label: tr('Coxa'), rate: 0.6 },
  panturrilha: { label: tr('Panturrilha'), rate: 0.2 },
};

const EXPERIENCE_FACTOR = { iniciante: 1, intermediario: 0.5, avancado: 0.22 };

export function ageOf(profile, now = new Date()) {
  if (!profile.birth) return null;
  const [y, m, d] = profile.birth.split('-').map(Number);
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
}

const byDate = (a, b) => a.date.localeCompare(b.date);

export const weights = (db) => db.measures.filter((m) => m.weight).sort(byDate);
export const currentWeight = (db, profile) => weights(db).at(-1)?.weight ?? profile.weight ?? null;

/** Última medida registrada de um músculo. */
export const currentSize = (db, muscle) => db.measures.filter((m) => m.sizes?.[muscle]).sort(byDate).at(-1)?.sizes[muscle] ?? null;

export const bmi = (weight, heightCm) => weight / (heightCm / 100) ** 2;

/** Dias de treino por semana: o que aconteceu nas últimas 4 semanas ou, sem histórico, o que está na ficha. */
export function trainingDays(db, date = today()) {
  const from = addDays(date, -28);
  const done = new Set(db.sessions.filter((s) => s.finishedAt && s.date > from && s.date <= date).map((s) => s.date)).size;
  const planned = new Set(db.workouts.filter((w) => !w.archived).flatMap((w) => w.days || [])).size;
  return done >= 4 ? Math.round((done / 4) * 10) / 10 : planned;
}

/** Metas diárias. O que o usuário definiu à mão sempre vence o cálculo. */
export function dailyGoals(db, profile, date = today()) {
  const weight = currentWeight(db, profile);
  const age = ageOf(profile);
  const minor = age != null && age < 18;
  const days = trainingDays(db, date);
  const trainedToday = db.sessions.some((s) => s.finishedAt && s.date === date);
  const goal = profile.goal || 'manter';

  let kcal = null;
  let basal = null;
  if (weight && profile.height && age) {
    const sex = { m: 5, f: -161 }[profile.sex] ?? -78;
    basal = 10 * weight + 6.25 * profile.height - 5 * age + sex;
    const activity = days >= 6 ? 1.7 : days >= 4 ? 1.6 : days >= 2 ? 1.45 : 1.3;
    const total = basal * activity;
    // Menores de idade não recebem meta de déficit: estão crescendo.
    if (goal === 'ganhar') kcal = total * 1.1;
    else if (goal === 'perder' && !minor) kcal = Math.max(basal, total - Math.min(500, total * 0.18));
    else kcal = total;
    kcal = Math.round(kcal / 10) * 10;
  }
  const protein = weight ? Math.round(weight * (goal === 'manter' ? 1.6 : 1.8)) : null;
  const fat = kcal ? Math.round((kcal * 0.25) / 9) : null;
  const water = weight ? Math.round(Math.min(4000, Math.max(1500, weight * 35 + (trainedToday ? 400 : 0))) / 50) * 50 : 2000;

  return {
    water: profile.waterGoal || water,
    kcal: profile.kcalGoal || kcal || 2000,
    protein: profile.proteinGoal || protein || 100,
    fat: fat || 60,
    carbs: kcal ? Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) : 250,
    sleep: profile.sleepGoal || 480,
    basal: basal ? Math.round(basal) : null,
    estimated: !kcal,
  };
}

/** Variação por semana calculada sobre o histórico (reta de mínimos quadrados). */
export function trend(points) {
  if (points.length < 3) return null;
  const last = points.at(-1).date;
  const recent = points.filter((p) => diffDays(p.date, last) <= 60);
  if (recent.length < 3 || diffDays(recent[0].date, last) < 14) return null;
  const xs = recent.map((p) => diffDays(recent[0].date, p.date));
  const ys = recent.map((p) => p.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const top = xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0);
  const bottom = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
  return bottom ? (top / bottom) * 7 : null;
}

const finish = (weeks, date) => ({
  weeks,
  date: addDays(date, Math.round(weeks * 7)),
  early: addDays(date, Math.round(weeks * 7 * 0.75)),
  late: addDays(date, Math.round(weeks * 7 * 1.4)),
});

/** Quanto o treino, o sono e a proteína das últimas semanas ajudam ou atrapalham. */
export function adherence(db, profile, date = today(), ideal = null) {
  const goals = dailyGoals(db, profile, date);
  const days = trainingDays(db, date);
  const from = addDays(date, -14);
  const sleeps = db.sleep.filter((s) => s.date > from && s.date <= date);
  const meals = db.meals.filter((m) => m.date > from && m.date <= date);
  const mealDays = new Set(meals.map((m) => m.date)).size;
  const parts = [];

  const training = ideal === tr('Treino') ? 1 : Math.max(0.35, Math.min(1.1, days / 4));
  parts.push({ label: tr('Treino'), factor: training, text: tr`${days.toLocaleString(locale)} dias por semana` });

  let rest = 1;
  if (sleeps.length >= 3) {
    const average = sleeps.reduce((sum, s) => sum + s.minutes, 0) / sleeps.length;
    rest = average >= 420 || ideal === tr('Sono') ? 1 : average >= 360 ? 0.9 : 0.75;
    parts.push({ label: tr('Sono'), factor: rest, text: tr`média de ${Math.floor(average / 60)}h${String(Math.round(average % 60)).padStart(2, '0')}` });
  }
  let food = 1;
  if (mealDays >= 3) {
    const average = meals.reduce((sum, m) => sum + (m.protein || 0), 0) / mealDays;
    food = ideal === tr('Proteína') ? 1 : Math.max(0.6, Math.min(1.05, 0.5 + (average / goals.protein) * 0.5));
    parts.push({ label: tr('Proteína'), factor: food, text: tr`média de ${Math.round(average)} g por dia` });
  }
  return { factor: training * rest * food, parts };
}

/** Quando o peso desejado deve chegar. */
export function weightForecast(db, profile, date = today(), ideal = null) {
  const weight = currentWeight(db, profile);
  const target = profile.targetWeight;
  if (!weight || !target) return null;
  const delta = target - weight;
  if (Math.abs(delta) < 0.3) return { reached: true, weight, target, delta };

  const losing = delta < 0;
  const age = ageOf(profile);
  if (losing && profile.height && bmi(target, profile.height) < 18.5) {
    return { unsafe: 'baixo-peso', weight, target, delta, minimum: Math.ceil(18.5 * (profile.height / 100) ** 2) };
  }
  if (losing && age != null && age < 18) return { unsafe: 'menor', weight, target, delta };

  const { factor, parts } = adherence(db, profile, date, ideal);
  const level = profile.experience || 'iniciante';
  const expected = losing
    ? -weight * 0.006 * Math.max(0.6, factor)
    : weight * { iniciante: 0.0032, intermediario: 0.002, avancado: 0.001 }[level] * Math.max(0.5, factor);

  const observed = trend(weights(db).map((m) => ({ date: m.date, value: m.weight })));
  const sameWay = observed != null && Math.sign(observed) === Math.sign(delta) && Math.abs(observed) > 0.03;
  // O ritmo real entra com metade do peso, e com teto para não projetar perda ou ganho rápido demais.
  const cap = weight * (losing ? 0.01 : 0.006);
  const rate = sameWay ? (expected + Math.sign(delta) * Math.min(Math.abs(observed), cap)) / 2 : expected;
  const start = startValue(weights(db).map((m) => ({ date: m.date, value: m.weight })), weight);
  return {
    weight, target, delta, rate, observed, usedHistory: sameWay,
    against: observed != null && !sameWay && Math.abs(observed) > 0.05,
    percent: progress(start, weight, target), start, parts,
    ...finish(Math.abs(delta) / Math.abs(rate), date),
  };
}

const startValue = (points, fallback) => points[0]?.value ?? fallback;
const progress = (start, now, target) => {
  if (start === target) return 100;
  return Math.round(Math.max(0, Math.min(1, (now - start) / (target - start))) * 100);
};

/** Quando a medida desejada de um músculo deve chegar. */
export function muscleForecast(muscle, db, profile, date = today(), ideal = null) {
  const info = MUSCLES[muscle];
  const target = profile.targets?.[muscle];
  const points = db.measures.filter((m) => m.sizes?.[muscle]).sort(byDate).map((m) => ({ date: m.date, value: m.sizes[muscle] }));
  const size = points.at(-1)?.value;
  if (!size || !target) return null;
  const delta = target - size;
  if (Math.abs(delta) < 0.1 || (info.shrink ? delta > 0 : delta < 0)) return { reached: true, size, target, delta, muscle };

  const { factor, parts } = adherence(db, profile, date, ideal);
  const slow = info.shrink ? 1 : EXPERIENCE_FACTOR[profile.experience || 'iniciante'];
  const expected = (info.rate * slow * Math.max(0.4, factor)) / 4.345;
  const observed = trend(points);
  const sameWay = observed != null && Math.sign(observed) === Math.sign(delta) && Math.abs(observed) > 0.01;
  const rate = sameWay ? (expected + Math.min(Math.abs(observed), expected * 2.5)) / 2 : expected;
  const start = startValue(points, size);
  return {
    muscle, size, target, delta, rate, parts, start, usedHistory: sameWay,
    percent: progress(start, size, target),
    ...finish(Math.abs(delta) / rate, date),
  };
}

/** Calorias de cada dia da semana, para o gráfico. */
export function weekCalories(db, date = today()) {
  return weekKeys(date).map((day) => ({ date: day, kcal: Math.round(db.meals.filter((m) => m.date === day).reduce((s, m) => s + m.kcal, 0)) }));
}

export const measuredToday = (db, date = toKey()) => db.measures.find((m) => m.date === date);

const IMPROVE = {
  [tr('Treino')]: () => tr('Treinar 4 dias por semana'),
  [tr('Sono')]: () => tr('Dormir pelo menos 7 horas'),
  [tr('Proteína')]: (goals) => tr`Chegar na meta de ${goals.protein} g de proteína`,
};

/**
 * Leitura completa do objetivo: a previsão principal, o que mais segura a data e quanto dá para
 * adiantar mudando só isso. `lines` aparece na tela, `facts` vai para a IA.
 */
export function bodyReport(db, profile, date = today()) {
  const goals = dailyGoals(db, profile, date);
  const weight = weightForecast(db, profile, date);
  const muscles = Object.keys(profile.targets || {}).map((m) => muscleForecast(m, db, profile, date)).filter(Boolean);
  const open = muscles.filter((m) => !m.reached).sort((a, b) => b.weeks - a.weeks);
  const lead = weight?.date ? weight : open[0] || null;
  const { parts } = adherence(db, profile, date);
  const n = (v) => v.toLocaleString(locale, { maximumFractionDigits: 1 });
  const lines = [];
  const facts = [];

  const age = ageOf(profile);
  facts.push(tr`Idade: ${age ?? tr('não informada')}. Altura: ${profile.height ? tr`${profile.height} cm` : tr('não informada')}. Experiência de treino: ${EXPERIENCE[profile.experience || 'iniciante'].label}. Objetivo: ${GOALS[profile.goal || 'manter'].label}.`);
  if (weight?.unsafe === 'baixo-peso') lines.push(tr`${n(weight.target)} kg fica abaixo do peso considerado saudável para a sua altura, então o Habit não calcula essa meta. O mínimo seria ${weight.minimum} kg. Se a vontade de emagrecer está pesando, converse com um médico ou nutricionista.`);
  if (weight?.unsafe === 'menor') lines.push(tr('Antes dos 18 anos o corpo ainda está crescendo, e por isso o Habit não calcula perda de peso. Um nutricionista pode montar isso com você.'));
  if (weight?.reached) lines.push(tr`Você chegou aos ${n(weight.target)} kg que queria. Escolha a próxima meta ou mude o objetivo para manter.`);
  if (weight?.date) facts.push(tr`Peso: ${n(weight.weight)} kg, quer ${n(weight.target)} kg. Ritmo previsto: ${n(Math.abs(weight.rate) * 4.345)} kg por mês. Previsão de chegada: ${formatDate(weight.date)}, ${formatBetween(weight.early, weight.late)}.${weight.usedHistory ? tr(' O ritmo real das últimas semanas entrou na conta.') : ''}`);
  if (weight?.against) lines.push(tr`Seu peso está ${weight.observed > 0 ? tr('subindo') : tr('descendo')} nas últimas semanas, o contrário do objetivo. A data acima só vale se isso virar, e o que mais muda o peso é a comida.`);
  for (const m of open) facts.push(tr`${MUSCLES[m.muscle].label}: ${n(m.size)} cm, quer ${n(m.target)} cm. Previsão: ${formatDate(m.date)}.`);

  const worst = parts.filter((p) => p.factor < 0.95).sort((a, b) => a.factor - b.factor)[0];
  if (lead && worst) {
    const better = lead === weight ? weightForecast(db, profile, date, worst.label) : muscleForecast(lead.muscle, db, profile, date, worst.label);
    const saved = diffDays(better.date, lead.date);
    if (saved >= 7) {
      const text = tr`${IMPROVE[worst.label](goals)} traria a data de ${formatDate(lead.date)} para ${formatDate(better.date)}.`;
      lines.push(tr`${worst.label} é o que mais segura a previsão agora, com ${worst.text}. ${text}`);
      facts.push(tr`O que mais atrasa: ${worst.label.toLowerCase()}, ${worst.text}. ${text}`);
    }
  } else if (lead) {
    lines.push(parts.length === 3
      ? tr('Treino, sono e comida estão a favor. Daqui para a frente é constância: forçar mais costuma terminar em lesão.')
      : tr`${parts.map((p) => p.label).join(tr(' e '))} a favor da data. ${[tr('Sono'), tr('Proteína')].filter((l) => !parts.some((p) => p.label === l)).join(tr(' e '))} ainda sem registro suficiente, e podem mudar a previsão.`);
  }
  for (const p of parts) facts.push(`${p.label}: ${p.text}.`);
  facts.push(tr`Meta diária: ${goals.kcal} kcal, ${goals.protein} g de proteína, ${goals.sleep / 60} horas de sono.`);
  return { weight, muscles, lead, parts, lines, facts: facts.join('\n') };
}

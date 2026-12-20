// O assistente por regras. Não é um modelo de linguagem: lê os dados do dia e responde o que
// consegue calcular. Funciona sem internet, sem chave e em qualquer aparelho, e também é a rede
// de segurança quando a IA escolhida falha.

import { duration, formatBetween, formatDate, formatDay, relativeDay, toKey, toMinutes, WEEKDAYS, weekday, addDays } from '../domain/dates.js';
import { costOf, dayEnergy, nextFreeDay, trainingRun } from '../domain/energy.js';
import { occurrences } from '../domain/schedule.js';
import { currentWeight, dailyGoals, weightForecast } from '../domain/body.js';
import { bedtimeFor, sleepStats } from '../domain/sleep.js';
import { currentStep, projectStatus } from '../domain/projects.js';
import { dayPoints } from '../domain/points.js';
import { plural, quitText, streakStatus } from '../domain/streaks.js';
import { FOODS, portion } from '../domain/foods.js';
import { plain } from '../domain/workouts.js';
import { CRISIS_TEXT, isCrisis } from './support.js';

const n = (value, digits = 0) => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: digits });
const sum = (list, pick) => list.reduce((total, item) => total + (pick(item) || 0), 0);
const at = (o) => (o.start ? ` às ${o.start}` : '');

function nextTask({ db, profile, now }, tired) {
  const energy = dayEnergy(toKey(now), db, profile);
  const open = energy.list.filter((o) => !o.done);
  if (!open.length) {
    return energy.list.length
      ? 'Você já cumpriu tudo de hoje. O resto do dia é descanso, e descanso também conta.'
      : `Não tem nada marcado para hoje. Ainda cabem ${duration(energy.free)} de esforço, se quiser adiantar alguma coisa.`;
  }
  const minute = now.getHours() * 60 + now.getMinutes();
  const late = open.filter((o) => o.start && toMinutes(o.start) + 15 < minute);
  const soon = open.find((o) => o.start && toMinutes(o.start) + 15 >= minute);
  if (tired) {
    const light = [...open].sort((a, b) => costOf(a.minutes, a.effort) - costOf(b.minutes, b.effort))[0];
    const heavy = [...open].sort((a, b) => costOf(b.minutes, b.effort) - costOf(a.minutes, a.effort))[0];
    const free = heavy !== light && nextFreeDay({ minutes: heavy.minutes, effort: heavy.effort }, db, profile, toKey(now));
    return `Com o corpo cansado, faça só a mais leve: ${light.title}, ${duration(light.minutes)}.${free ? ` ${heavy.title} cabe ${relativeDay(free)}. Mudar de dia é planejamento, não é desistir.` : ' Depois disso, descanse sem culpa.'}`;
  }
  const first = late[0] || soon || open[0];
  const when = late[0] ? `Era para ${first.start}, mas ainda dá` : first.start ? `Está marcado para ${first.start}` : 'Não tem horário, então pode ser agora';
  const rest = open.length - 1;
  return `Comece por ${first.title}, ${duration(first.minutes)}. ${when}.${rest ? ` Depois ${rest === 1 ? 'falta mais uma tarefa' : `faltam mais ${rest}`}.` : ' É a última de hoje.'}`;
}

function summary({ db, profile, now }) {
  const date = toKey(now);
  const energy = dayEnergy(date, db, profile);
  const goals = dailyGoals(db, profile, date);
  const water = sum(db.water.filter((w) => w.date === date), (w) => w.ml);
  const kcal = sum(db.meals.filter((m) => m.date === date), (m) => m.kcal);
  const points = dayPoints(date, db, profile).total;
  const done = energy.list.filter((o) => o.done).length;
  const first = energy.list.length ? `Você fez ${done} de ${energy.list.length} tarefas, ${energy.percent}% do esforço do dia.` : 'Hoje não tem tarefa marcada.';
  return `${first} Bebeu ${n(water / 1000, 1)} de ${n(goals.water / 1000, 1)} litros de água e registrou ${n(kcal)} kcal. São ${points} pontos até agora, e ${energy.over ? `o dia está ${duration(energy.over)} acima do seu limite` : `ainda cabem ${duration(energy.free)} de esforço`}.`;
}

function waterAdvice({ db, profile, now }) {
  const date = toKey(now);
  const goal = dailyGoals(db, profile, date).water;
  const left = goal - sum(db.water.filter((w) => w.date === date), (w) => w.ml);
  if (left <= 0) return 'Meta de água batida. Continue bebendo só se sentir sede.';
  const bed = toMinutes(profile.bed || '23:00');
  const hours = Math.max(1, Math.round(((bed < 300 ? bed + 1440 : bed) - now.getHours() * 60 - now.getMinutes()) / 60) - 1);
  const cups = Math.ceil(left / (profile.cup || 300));
  return `Faltam ${n(left / 1000, 1)} litros, uns ${plural(cups, 'copo', 'copos')}. Até a hora de dormir dá ${cups <= hours ? `um copo a cada ${duration(Math.round((hours * 60) / cups / 10) * 10)}` : 'um copo por hora, e tudo bem se não fechar a meta hoje'}.`;
}

const GOOD_PROTEIN = ['Peito de frango grelhado', 'Ovo cozido', 'Atum em lata', 'Queijo minas frescal', 'Iogurte natural', 'Whey protein', 'Feijão carioca', 'Carne moída'];

function foodAdvice({ db, profile, now }) {
  const date = toKey(now);
  const goals = dailyGoals(db, profile, date);
  const meals = db.meals.filter((m) => m.date === date);
  const kcal = goals.kcal - sum(meals, (m) => m.kcal);
  const protein = goals.protein - sum(meals, (m) => m.protein);
  if (!meals.length) return `Você ainda não registrou nada hoje. A meta é ${n(goals.kcal)} kcal e ${n(goals.protein)} g de proteína. Pode me dizer "comi 2 ovos e 1 pão francês" que eu anoto.`;
  if (protein <= 5) return kcal > 150 ? `Proteína resolvida. Ainda cabem ${n(kcal)} kcal, de preferência com fruta, arroz, feijão e verdura.` : 'Proteína e calorias do dia estão no ponto.';
  const options = GOOD_PROTEIN.map((name) => FOODS.find((f) => f.name === name)).filter(Boolean).slice(0, 4)
    .map((f) => { const grams = Object.values(f.units)[0]; const p = portion(f, grams); return `${f.name.toLowerCase()} (${grams} g dão ${n(p.protein)} g)`; });
  return `Faltam ${n(protein)} g de proteína e ${kcal > 0 ? `${n(kcal)} kcal` : 'as calorias já fecharam'}. Boas opções: ${options.join(', ')}.`;
}

function sleepAdvice({ db, profile, now }) {
  const goal = profile.sleepGoal || 480;
  const stats = sleepStats(db, goal, toKey(now));
  const bed = bedtimeFor(profile.wake || '07:00', goal);
  const base = `Para acordar às ${profile.wake || '07:00'} com ${duration(goal)} de sono, deite às ${bed}.`;
  if (stats.average == null) return `${base} Registre suas noites para eu comparar com a meta.`;
  return `${base} Sua média desta semana é ${duration(stats.average)}${stats.debt > 60 ? `, e você acumulou ${duration(stats.debt)} de sono atrasado. Recupere deitando meia hora mais cedo, sem virar a manhã dormindo.` : '. Está indo bem.'}`;
}

function workoutAdvice({ db, now }) {
  const list = db.workouts.filter((w) => !w.archived);
  if (!list.length) return { text: 'Você ainda não tem ficha de treino. Dá para enviar a sua em foto, PDF ou texto.', links: [['Enviar ficha', 'treinos', 'importar']] };
  const run = trainingRun(db, toKey(now));
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(toKey(now), i);
    const next = occurrences(day, db).find((o) => o.source === 'workout' && !o.done);
    if (next) return { text: `Seu próximo treino é ${next.title}, ${relativeDay(day)}${at(next)}, cerca de ${duration(next.minutes)}.${run >= 5 ? ` Você vem de ${run} dias seguidos, então um descanso faria bem.` : ''}`, links: [[i === 0 ? 'Começar treino' : 'Ver ficha', i === 0 ? 'treinar' : 'treinos', next.id]] };
  }
  return { text: 'Suas fichas estão sem dia marcado. Escolha os dias para elas entrarem na agenda.', links: [['Ver treinos', 'treinos']] };
}

function projectAdvice({ db, now }, text) {
  const list = db.projects.filter((p) => p.status === 'ativo');
  if (!list.length) return { text: 'Nenhum projeto em andamento. Me diga o que quer fazer na tela Projetos e eu divido em etapas, com a data de término.', links: [['Novo projeto', 'projetos', 'novo']] };
  const named = list.filter((p) => plain(p.name).split(' ').some((w) => w.length > 3 && text.includes(w)));
  const lines = (named.length ? named : list).slice(0, 3).map((p) => {
    const s = projectStatus(p, db, toKey(now));
    const step = currentStep(p);
    return `${p.name} está em ${s.percent}%${s.finish ? `, com fim previsto para ${formatDate(s.finish)}` : ''}.${step ? ` A etapa agora é "${step.name}".` : ''}${s.paceKnown && s.pace < 0.8 ? ` Você está rendendo ${Math.round(s.pace * 100)}% das horas planejadas, e a data já considera isso.` : ''}`;
  });
  return { text: lines.join('\n\n'), links: [['Ver projetos', 'projetos']] };
}

function flameAdvice({ db, profile, now }) {
  if (!db.streaks.length) return { text: 'Você ainda não tem foguinho. Escolha algo que quer repetir, ou um vício que quer largar.', links: [['Novo foguinho', 'foguinhos', 'novo']] };
  const goals = dailyGoals(db, profile, toKey(now));
  const lines = db.streaks.map((s) => {
    const st = streakStatus(s, db, goals, now);
    if (s.kind === 'vicio') return `Sem ${s.name.toLowerCase()} há ${quitText(st, s.startedAt, now)}.`;
    return `${s.name}: ${st.count ? plural(st.count, 'dia seguido', 'dias seguidos') : 'apagado'}${st.today === 'pending' ? ', falta o de hoje' : ''}.`;
  });
  return { text: lines.join('\n'), links: [['Ver foguinhos', 'foguinhos']] };
}

function bodyAdvice({ db, profile, now }) {
  const weight = currentWeight(db, profile);
  if (!weight) return { text: 'Ainda não sei o seu peso. Preencha a tela Corpo que eu calculo a previsão do seu objetivo.', links: [['Abrir Corpo', 'corpo']] };
  const f = weightForecast(db, profile, toKey(now));
  if (!f || f.unsafe) return { text: `Seu último peso é ${n(weight, 1)} kg. ${f?.unsafe ? 'A meta que você escolheu não é segura, veja o motivo na tela Corpo.' : 'Defina um peso desejado para eu prever a data.'}`, links: [['Abrir Corpo', 'corpo']] };
  if (f.reached) return { text: `Você chegou ao peso que queria, ${n(f.target, 1)} kg.`, links: [['Abrir Corpo', 'corpo']] };
  return { text: `De ${n(weight, 1)} para ${n(f.target, 1)} kg, a previsão é chegar perto de ${formatDate(f.date)}, ${formatBetween(f.early, f.late)}.`, links: [['Ver previsão', 'corpo']] };
}

const pushes = [
  (o) => `Combine com você mesmo só cinco minutos de ${o}. Se depois disso quiser parar, pode. Quase sempre você continua.`,
  (o) => `Vontade costuma aparecer depois que a gente começa, não antes. Abra ${o} e faça a menor parte possível.`,
  (o) => `Faltar a inteira é pior do que fazer pela metade. Uma versão curta de ${o} já mantém a chama.`,
];

/** Resposta do modo básico: { text, links: [[rótulo, rota, id]] } */
export function coachReply(message, ctx) {
  if (isCrisis(message)) return { text: CRISIS_TEXT, links: [], crisis: true };
  const t = plain(message);
  const is = (regex) => regex.test(t);
  const answer = (result) => (typeof result === 'string' ? { text: result, links: [] } : result);

  if (is(/\b(?:ced(?:er|endo|i)|recai|vontade de (?:fumar|beber|usar|apostar|jogar)|quase (?:fum|beb|us|apost|ced)|tentacao|abstinencia)/)) {
    const quits = ctx.db.streaks.filter((s) => s.kind === 'vicio');
    return quits.length
      ? { text: 'Abra o modo de apoio agora. São 15 minutos acompanhados, e a vontade perde força nesse tempo.', links: quits.slice(0, 3).map((s) => [`Ajuda com ${s.name.toLowerCase()}`, 'sos', s.id]) }
      : { text: 'Crie um foguinho para largar isso. Ele conta o tempo limpo e tem um modo de apoio para a hora da vontade.', links: [['Criar foguinho', 'foguinhos', 'novo']] };
  }
  if (is(/cansad|exaust|esgotad|burnout|sem energia|acabad|sobrecarreg/)) return answer(nextTask(ctx, true));
  if (is(/desanim|preguic|sem vontade|motiva|procrastin|nao consigo comecar|enrol/)) {
    const open = dayEnergy(toKey(ctx.now), ctx.db, ctx.profile).list.filter((o) => !o.done)[0];
    return answer(pushes[ctx.now.getDate() % pushes.length](open ? open.title : 'uma coisa pequena'));
  }
  if (is(/\bagua\b|hidrat|\bsede\b/)) return answer(waterAdvice(ctx));
  if (is(/\bcomer|comida|caloria|kcal|proteina|dieta|fome|almoc|jant|lanch/)) return answer(foodAdvice(ctx));
  if (is(/\bdormir|\bsono|insonia|deitar|acordar/)) return answer(sleepAdvice(ctx));
  if (is(/trein|academia|ficha|exercicio|musculacao/)) return answer(workoutAdvice(ctx));
  if (is(/projeto|quando (?:eu )?(?:termino|acabo)|previsao|etapa/)) return answer(projectAdvice(ctx, t));
  if (is(/foguinho|streak|sequencia|dias seguidos/)) return answer(flameAdvice(ctx));
  if (is(/\bpeso\b|emagrec|engord|massa|musculo|objetivo|\bmeta\b/)) return answer(bodyAdvice(ctx));
  if (is(/o que (?:eu )?(?:faco|fazer|faz)|por onde|proxim|agora|comeco|priorid/)) return answer(nextTask(ctx, false));
  if (is(/como (?:esta|foi|ta|vai)|resumo|meu dia|hoje|pontos/)) return answer(summary(ctx));
  if (is(/^(?:oi|ola|eai|e ai|bom dia|boa tarde|boa noite|opa)\b/)) return answer(`Oi${ctx.profile.name ? `, ${ctx.profile.name}` : ''}. ${summary(ctx)}`);
  if (is(/obrigad|valeu/)) return answer('Por nada. Estou aqui.');
  return {
    text: `Estou no modo básico, que responde sobre o seu dia: o que fazer agora, água, comida, sono, treinos, projetos e foguinhos. Também anoto coisas como "bebi 500 ml" ou "marcar dentista amanhã às 14h por 1h".\n\nPara conversar sobre qualquer assunto, ligue uma IA nos Ajustes. Tem opção grátis.`,
    links: [['Escolher uma IA', 'ajustes', 'ia']],
  };
}

const ABOUT_DATA = new RegExp([
  'o que (?:eu )?(?:faco|devo fazer|fazer|posso fazer) (?:agora|hoje|primeiro|depois)', 'por onde (?:eu )?comec',
  'quant[oa]s? (?:\\w+ ){0,4}(?:agua|copos?|proteinas?|calorias?|kcal|pontos)', 'faltam? (?:\\w+ ){0,4}(?:agua|proteinas?|calorias?|kcal)',
  'que horas? (?:\\w+ ){0,3}(?:dormir|deitar|durmo)', 'quando (?:eu )?(?:vou )?(?:termin|acab|cheg)(?:o|ar)\\b',
  'como (?:foi|esta|ta|vai) (?:o )?meu (?:dia|projeto)', 'resumo do (?:meu )?dia', '(?:meu|qual o) proximo treino', 'meus foguinhos',
  '^(?:eu )?(?:estou|to|tou) (?:muito |bem |tao )?(?:cansad|exaust|esgotad)',
].join('|'));

/** A pessoa quer um número ou um passo que o próprio app já calcula? */
export function isAboutData(message) {
  const t = plain(message);
  return t.length <= 80 && ABOUT_DATA.test(t);
}

/** Resumo em texto do dia e dos projetos, entregue aos modelos como contexto. */
export function describeState({ db, profile, now }, { includeQuit = false, brief = false } = {}) {
  const date = toKey(now);
  const energy = dayEnergy(date, db, profile);
  const goals = dailyGoals(db, profile, date);
  const water = sum(db.water.filter((w) => w.date === date), (w) => w.ml);
  const meals = db.meals.filter((m) => m.date === date);
  const night = db.sleep.find((s) => s.date === date);
  const lines = [
    `Agora: ${formatDay(date)} de ${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}. A data de hoje é ${date}.`,
    profile.name && `Nome: ${profile.name}.`,
    `Hoje: ${energy.list.length ? energy.list.map((o) => `${o.start || 'sem horário'} ${o.title}, ${duration(o.minutes)}, esforço ${o.effort}${o.done ? ' (feito)' : o.ratio ? ` (${Math.round(o.ratio * 100)}% feito)` : ' (pendente)'}`).join('; ') : 'nada marcado'}.`,
    `Esforço: ${energy.percent}% cumprido. ${energy.over ? `O dia já passou ${duration(energy.over)} do limite.` : `Ainda cabem ${duration(energy.free)} antes do limite diário.`}`,
    `Água: ${n(water / 1000, 1)} de ${n(goals.water / 1000, 1)} litros. Comida: ${n(sum(meals, (m) => m.kcal))} de ${n(goals.kcal)} kcal, ${n(sum(meals, (m) => m.protein))} de ${n(goals.protein)} g de proteína.`,
    night ? `Dormiu ${duration(night.minutes)}. Meta: ${duration(goals.sleep)}.` : `Sono de hoje não registrado. Meta: ${duration(goals.sleep)}.`,
  ];
  if (!brief) {
    for (let i = 1; i <= 6; i += 1) {
      const day = addDays(date, i);
      const e = dayEnergy(day, db, profile);
      lines.push(`${WEEKDAYS[weekday(day)]} (${day}): ${e.list.map((o) => `${o.start || ''} ${o.title} ${duration(o.minutes)}`.trim()).join('; ') || 'livre'}. Cabem ${duration(e.free)}.`);
    }
    const weight = currentWeight(db, profile);
    if (weight) lines.push(`Corpo: ${n(weight, 1)} kg${profile.targetWeight ? `, quer chegar a ${n(profile.targetWeight, 1)} kg` : ''}. Objetivo: ${profile.goal}.`);
    for (const w of db.workouts.filter((x) => !x.archived).slice(0, 7)) lines.push(`Ficha ${w.name}: ${w.exercises.map((e) => `${e.name} ${e.sets}x${e.reps}${e.load ? ` ${e.load}kg` : ''}`).join(', ')}.`);
  }
  for (const p of db.projects.filter((x) => x.status === 'ativo').slice(0, brief ? 2 : 6)) {
    const s = projectStatus(p, db, date);
    lines.push(`Projeto ${p.name}: ${s.percent}%, ${n(p.hoursPerDay, 1)}h por dia${s.finish ? `, fim previsto ${formatDate(s.finish)}` : ''}${currentStep(p) ? `, etapa atual "${currentStep(p).name}"` : ''}.`);
  }
  for (const s of db.streaks) {
    const st = streakStatus(s, db, goals, now);
    if (s.kind === 'vicio') { if (includeQuit) lines.push(`Está sem ${s.name.toLowerCase()} há ${quitText(st, s.startedAt, now)}.`); } else lines.push(`Foguinho ${s.name}: ${plural(st.count, 'dia', 'dias')}.`);
  }
  return lines.filter(Boolean).join('\n');
}

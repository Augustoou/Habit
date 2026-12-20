// O assistente por regras. Não é um modelo de linguagem: lê os dados do dia e responde o que
// consegue calcular. Funciona sem internet, sem chave e em qualquer aparelho, e também é a rede
// de segurança quando a IA escolhida falha.

import { locale, tr } from '../i18n.js';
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

const n = (value, digits = 0) => Number(value).toLocaleString(locale, { maximumFractionDigits: digits });
const sum = (list, pick) => list.reduce((total, item) => total + (pick(item) || 0), 0);
const at = (o) => (o.start ? tr` às ${o.start}` : '');

function nextTask({ db, profile, now }, tired) {
  const energy = dayEnergy(toKey(now), db, profile);
  const open = energy.list.filter((o) => !o.done);
  if (!open.length) {
    return energy.list.length
      ? tr('Você já cumpriu tudo de hoje. O resto do dia é descanso, e descanso também conta.')
      : tr`Não tem nada marcado para hoje. Ainda cabem ${duration(energy.free)} de esforço, se quiser adiantar alguma coisa.`;
  }
  const minute = now.getHours() * 60 + now.getMinutes();
  const late = open.filter((o) => o.start && toMinutes(o.start) + 15 < minute);
  const soon = open.find((o) => o.start && toMinutes(o.start) + 15 >= minute);
  if (tired) {
    const light = [...open].sort((a, b) => costOf(a.minutes, a.effort) - costOf(b.minutes, b.effort))[0];
    const heavy = [...open].sort((a, b) => costOf(b.minutes, b.effort) - costOf(a.minutes, a.effort))[0];
    const free = heavy !== light && nextFreeDay({ minutes: heavy.minutes, effort: heavy.effort }, db, profile, toKey(now));
    return tr`Com o corpo cansado, faça só a mais leve: ${light.title}, ${duration(light.minutes)}.${free ? tr` ${heavy.title} cabe ${relativeDay(free)}. Mudar de dia é planejamento, não é desistir.` : tr(' Depois disso, descanse sem culpa.')}`;
  }
  const first = late[0] || soon || open[0];
  const when = late[0] ? tr`Era para ${first.start}, mas ainda dá` : first.start ? tr`Está marcado para ${first.start}` : tr('Não tem horário, então pode ser agora');
  const rest = open.length - 1;
  return tr`Comece por ${first.title}, ${duration(first.minutes)}. ${when}.${rest ? tr` Depois ${rest === 1 ? tr('falta mais uma tarefa') : tr`faltam mais ${rest}`}.` : tr(' É a última de hoje.')}`;
}

function summary({ db, profile, now }) {
  const date = toKey(now);
  const energy = dayEnergy(date, db, profile);
  const goals = dailyGoals(db, profile, date);
  const water = sum(db.water.filter((w) => w.date === date), (w) => w.ml);
  const kcal = sum(db.meals.filter((m) => m.date === date), (m) => m.kcal);
  const points = dayPoints(date, db, profile).total;
  const done = energy.list.filter((o) => o.done).length;
  const first = energy.list.length ? tr`Você fez ${done} de ${energy.list.length} tarefas, ${energy.percent}% do esforço do dia.` : tr('Hoje não tem tarefa marcada.');
  return tr`${first} Bebeu ${n(water / 1000, 1)} de ${n(goals.water / 1000, 1)} litros de água e registrou ${n(kcal)} kcal. São ${points} pontos até agora, e ${energy.over ? tr`o dia está ${duration(energy.over)} acima do seu limite` : tr`ainda cabem ${duration(energy.free)} de esforço`}.`;
}

function waterAdvice({ db, profile, now }) {
  const date = toKey(now);
  const goal = dailyGoals(db, profile, date).water;
  const left = goal - sum(db.water.filter((w) => w.date === date), (w) => w.ml);
  if (left <= 0) return tr('Meta de água batida. Continue bebendo só se sentir sede.');
  const bed = toMinutes(profile.bed || '23:00');
  const hours = Math.max(1, Math.round(((bed < 300 ? bed + 1440 : bed) - now.getHours() * 60 - now.getMinutes()) / 60) - 1);
  const cups = Math.ceil(left / (profile.cup || 300));
  return tr`Faltam ${n(left / 1000, 1)} litros, uns ${plural(cups, tr('copo'), tr('copos'))}. Até a hora de dormir dá ${cups <= hours ? tr`um copo a cada ${duration(Math.round((hours * 60) / cups / 10) * 10)}` : tr('um copo por hora, e tudo bem se não fechar a meta hoje')}.`;
}

const GOOD_PROTEIN = ['Peito de frango grelhado', 'Ovo cozido', 'Atum em lata', 'Queijo minas frescal', 'Iogurte natural', 'Whey protein', 'Feijão carioca', 'Carne moída'];

function foodAdvice({ db, profile, now }) {
  const date = toKey(now);
  const goals = dailyGoals(db, profile, date);
  const meals = db.meals.filter((m) => m.date === date);
  const kcal = goals.kcal - sum(meals, (m) => m.kcal);
  const protein = goals.protein - sum(meals, (m) => m.protein);
  if (!meals.length) return tr`Você ainda não registrou nada hoje. A meta é ${n(goals.kcal)} kcal e ${n(goals.protein)} g de proteína. Pode me dizer "comi 2 ovos e 1 pão francês" que eu anoto.`;
  if (protein <= 5) return kcal > 150 ? tr`Proteína resolvida. Ainda cabem ${n(kcal)} kcal, de preferência com fruta, arroz, feijão e verdura.` : tr('Proteína e calorias do dia estão no ponto.');
  const options = GOOD_PROTEIN.map((name) => FOODS.find((f) => f.name === name)).filter(Boolean).slice(0, 4)
    .map((f) => { const grams = Object.values(f.units)[0]; const p = portion(f, grams); return tr`${tr(f.name).toLowerCase()} (${grams} g dão ${n(p.protein)} g)`; });
  return tr`Faltam ${n(protein)} g de proteína e ${kcal > 0 ? tr`${n(kcal)} kcal` : tr('as calorias já fecharam')}. Boas opções: ${options.join(', ')}.`;
}

function sleepAdvice({ db, profile, now }) {
  const goal = profile.sleepGoal || 480;
  const stats = sleepStats(db, goal, toKey(now));
  const bed = bedtimeFor(profile.wake || '07:00', goal);
  const base = tr`Para acordar às ${profile.wake || '07:00'} com ${duration(goal)} de sono, deite às ${bed}.`;
  if (stats.average == null) return tr`${base} Registre suas noites para eu comparar com a meta.`;
  return tr`${base} Sua média desta semana é ${duration(stats.average)}${stats.debt > 60 ? tr`, e você acumulou ${duration(stats.debt)} de sono atrasado. Recupere deitando meia hora mais cedo, sem virar a manhã dormindo.` : tr('. Está indo bem.')}`;
}

function workoutAdvice({ db, now }) {
  const list = db.workouts.filter((w) => !w.archived);
  if (!list.length) return { text: tr('Você ainda não tem ficha de treino. Dá para enviar a sua em foto, PDF ou texto.'), links: [[tr('Enviar ficha'), 'treinos', 'importar']] };
  const run = trainingRun(db, toKey(now));
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(toKey(now), i);
    const next = occurrences(day, db).find((o) => o.source === 'workout' && !o.done);
    if (next) return { text: tr`Seu próximo treino é ${next.title}, ${relativeDay(day)}${at(next)}, cerca de ${duration(next.minutes)}.${run >= 5 ? tr` Você vem de ${run} dias seguidos, então um descanso faria bem.` : ''}`, links: [[i === 0 ? tr('Começar treino') : tr('Ver ficha'), i === 0 ? 'treinar' : 'treinos', next.id]] };
  }
  return { text: tr('Suas fichas estão sem dia marcado. Escolha os dias para elas entrarem na agenda.'), links: [[tr('Ver treinos'), 'treinos']] };
}

function projectAdvice({ db, now }, text) {
  const list = db.projects.filter((p) => p.status === 'ativo');
  if (!list.length) return { text: tr('Nenhum projeto em andamento. Me diga o que quer fazer na tela Projetos e eu divido em etapas, com a data de término.'), links: [[tr('Novo projeto'), 'projetos', 'novo']] };
  const named = list.filter((p) => plain(p.name).split(' ').some((w) => w.length > 3 && text.includes(w)));
  const lines = (named.length ? named : list).slice(0, 3).map((p) => {
    const s = projectStatus(p, db, toKey(now));
    const step = currentStep(p);
    return tr`${p.name} está em ${s.percent}%${s.finish ? tr`, com fim previsto para ${formatDate(s.finish)}` : ''}.${step ? tr` A etapa agora é "${step.name}".` : ''}${s.paceKnown && s.pace < 0.8 ? tr` Você está rendendo ${Math.round(s.pace * 100)}% das horas planejadas, e a data já considera isso.` : ''}`;
  });
  return { text: lines.join('\n\n'), links: [[tr('Ver projetos'), 'projetos']] };
}

function flameAdvice({ db, profile, now }) {
  if (!db.streaks.length) return { text: tr('Você ainda não tem foguinho. Escolha algo que quer repetir, ou um vício que quer largar.'), links: [[tr('Novo foguinho'), 'foguinhos', 'novo']] };
  const goals = dailyGoals(db, profile, toKey(now));
  const lines = db.streaks.map((s) => {
    const st = streakStatus(s, db, goals, now);
    if (s.kind === 'vicio') return tr`Sem ${s.name.toLowerCase()} há ${quitText(st, s.startedAt, now)}.`;
    return `${s.name}: ${st.count ? plural(st.count, tr('dia seguido'), tr('dias seguidos')) : tr('apagado')}${st.today === 'pending' ? tr(', falta o de hoje') : ''}.`;
  });
  return { text: lines.join('\n'), links: [[tr('Ver foguinhos'), 'foguinhos']] };
}

function bodyAdvice({ db, profile, now }) {
  const weight = currentWeight(db, profile);
  if (!weight) return { text: tr('Ainda não sei o seu peso. Preencha a tela Corpo que eu calculo a previsão do seu objetivo.'), links: [[tr('Abrir Corpo'), 'corpo']] };
  const f = weightForecast(db, profile, toKey(now));
  if (!f || f.unsafe) return { text: tr`Seu último peso é ${n(weight, 1)} kg. ${f?.unsafe ? tr('A meta que você escolheu não é segura, veja o motivo na tela Corpo.') : tr('Defina um peso desejado para eu prever a data.')}`, links: [[tr('Abrir Corpo'), 'corpo']] };
  if (f.reached) return { text: tr`Você chegou ao peso que queria, ${n(f.target, 1)} kg.`, links: [[tr('Abrir Corpo'), 'corpo']] };
  return { text: tr`De ${n(weight, 1)} para ${n(f.target, 1)} kg, a previsão é chegar perto de ${formatDate(f.date)}, ${formatBetween(f.early, f.late)}.`, links: [[tr('Ver previsão'), 'corpo']] };
}

const pushes = [
  (o) => tr`Combine com você mesmo só cinco minutos de ${o}. Se depois disso quiser parar, pode. Quase sempre você continua.`,
  (o) => tr`Vontade costuma aparecer depois que a gente começa, não antes. Abra ${o} e faça a menor parte possível.`,
  (o) => tr`Faltar a inteira é pior do que fazer pela metade. Uma versão curta de ${o} já mantém a chama.`,
];

/** Resposta do modo básico: { text, links: [[rótulo, rota, id]] } */
export function coachReply(message, ctx) {
  if (isCrisis(message)) return { text: CRISIS_TEXT, links: [], crisis: true };
  const t = plain(message);
  const is = (regex) => regex.test(t);
  const answer = (result) => (typeof result === 'string' ? { text: result, links: [] } : result);

  if (is(/\b(?:ced(?:er|endo|i)|recai|vontade de (?:fumar|beber|usar|apostar|jogar)|quase (?:fum|beb|us|apost|ced)|tentacao|abstinencia|giv(?:e|ing) in|gave in|relaps|craving|urges?\b|tempt|withdrawal|(?:want|about) to (?:smoke|drink|use|bet|gamble|vape))/)) {
    const quits = ctx.db.streaks.filter((s) => s.kind === 'vicio');
    return quits.length
      ? { text: tr('Abra o modo de apoio agora. São 15 minutos acompanhados, e a vontade perde força nesse tempo.'), links: quits.slice(0, 3).map((s) => [tr`Ajuda com ${s.name.toLowerCase()}`, 'sos', s.id]) }
      : { text: tr('Crie um foguinho para largar isso. Ele conta o tempo limpo e tem um modo de apoio para a hora da vontade.'), links: [[tr('Criar foguinho'), 'foguinhos', 'novo']] };
  }
  if (is(/cansad|exaust|esgotad|burnout|sem energia|acabad|sobrecarreg|\btired|burn(?:ed|t)? ?out|no energy|worn out|overwhelm/)) return answer(nextTask(ctx, true));
  if (is(/desanim|preguic|sem vontade|motiva|procrastin|nao consigo comecar|enrol|lazy|can t (?:start|get started)|don t feel like/)) {
    const open = dayEnergy(toKey(ctx.now), ctx.db, ctx.profile).list.filter((o) => !o.done)[0];
    return answer(pushes[ctx.now.getDate() % pushes.length](open ? open.title : tr('uma coisa pequena')));
  }
  if (is(/\bagua\b|hidrat|\bsede\b|\bwater\b|hydrat|thirst/)) return answer(waterAdvice(ctx));
  if (is(/\bcomer|comida|caloria|kcal|proteina|dieta|fome|almoc|jant|lanch|\beat\b|\bfood|calorie|protein|\bdiet\b|hungry|lunch|dinner|snack|breakfast/)) return answer(foodAdvice(ctx));
  if (is(/\bdormir|\bsono|insonia|deitar|acordar|\bsleep|\bbed\b|bedtime|insomnia|wake up/)) return answer(sleepAdvice(ctx));
  if (is(/trein|academia|ficha|exercicio|musculacao|workout|\bgym\b|exercis|\btrain/)) return answer(workoutAdvice(ctx));
  if (is(/projeto|quando (?:eu )?(?:termino|acabo)|previsao|etapa|project|when (?:do|will) i finish|forecast/)) return answer(projectAdvice(ctx, t));
  if (is(/foguinho|streak|sequencia|dias seguidos|flame|days in a row/)) return answer(flameAdvice(ctx));
  if (is(/\bpeso\b|emagrec|engord|massa|musculo|objetivo|\bmeta\b|\bweight\b|muscle|\bgoal\b/)) return answer(bodyAdvice(ctx));
  if (is(/o que (?:eu )?(?:faco|fazer|faz)|por onde|proxim|agora|comeco|priorid|what (?:should|do|can) i do|where (?:do|should) i start|\bnext\b|\bnow\b|priorit/)) return answer(nextTask(ctx, false));
  if (is(/como (?:esta|foi|ta|vai)|resumo|meu dia|hoje|pontos|how (?:was|is|s|did)|summary|my day|today|points/)) return answer(summary(ctx));
  if (is(/^(?:oi|ola|eai|e ai|bom dia|boa tarde|boa noite|opa|hi|hello|hey|good (?:morning|afternoon|evening))\b/)) return answer(tr`Oi${ctx.profile.name ? `, ${ctx.profile.name}` : ''}. ${summary(ctx)}`);
  if (is(/obrigad|valeu|thank/)) return answer(tr('Por nada. Estou aqui.'));
  return {
    text: tr`Estou no modo básico, que responde sobre o seu dia: o que fazer agora, água, comida, sono, treinos, projetos e foguinhos. Também anoto coisas como "bebi 500 ml" ou "marcar dentista amanhã às 14h por 1h".\n\nPara conversar sobre qualquer assunto, ligue uma IA nos Ajustes. Tem opção grátis.`,
    links: [[tr('Escolher uma IA'), 'ajustes', 'ia']],
  };
}

const ABOUT_DATA = new RegExp([
  'o que (?:eu )?(?:faco|devo fazer|fazer|posso fazer) (?:agora|hoje|primeiro|depois)', 'por onde (?:eu )?comec',
  'quant[oa]s? (?:\\w+ ){0,4}(?:agua|copos?|proteinas?|calorias?|kcal|pontos)', 'faltam? (?:\\w+ ){0,4}(?:agua|proteinas?|calorias?|kcal)',
  'que horas? (?:\\w+ ){0,3}(?:dormir|deitar|durmo)', 'quando (?:eu )?(?:vou )?(?:termin|acab|cheg)(?:o|ar)\\b',
  'como (?:foi|esta|ta|vai) (?:o )?meu (?:dia|projeto)', 'resumo do (?:meu )?dia', '(?:meu|qual o) proximo treino', 'meus foguinhos',
  '^(?:eu )?(?:estou|to|tou) (?:muito |bem |tao )?(?:cansad|exaust|esgotad)',
  'what (?:should|do|can) i do (?:now|today|first|next)', 'where (?:do|should) i start', 'how (?:much|many) (?:\\w+ ){0,4}(?:water|glasses|protein|calories?|kcal|points)',
  'what time (?:\\w+ ){0,4}(?:sleep|bed)', 'when (?:do|will) i finish', 'how (?:was|is|s) my (?:day|project)', 'summary of my day', 'my next workout', 'my streaks', '^i (?:m|am) (?:\\w+ )?(?:tired|exhausted)',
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
    tr`Agora: ${formatDay(date)} de ${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}. A data de hoje é ${date}.`,
    profile.name && tr`Nome: ${profile.name}.`,
    tr`Hoje: ${energy.list.length ? energy.list.map((o) => tr`${o.start || tr('sem horário')} ${o.title}, ${duration(o.minutes)}, esforço ${tr(o.effort)}${o.done ? tr(' (feito)') : o.ratio ? tr` (${Math.round(o.ratio * 100)}% feito)` : tr(' (pendente)')}`).join('; ') : tr('nada marcado')}.`,
    tr`Esforço: ${energy.percent}% cumprido. ${energy.over ? tr`O dia já passou ${duration(energy.over)} do limite.` : tr`Ainda cabem ${duration(energy.free)} antes do limite diário.`}`,
    tr`Água: ${n(water / 1000, 1)} de ${n(goals.water / 1000, 1)} litros. Comida: ${n(sum(meals, (m) => m.kcal))} de ${n(goals.kcal)} kcal, ${n(sum(meals, (m) => m.protein))} de ${n(goals.protein)} g de proteína.`,
    night ? tr`Dormiu ${duration(night.minutes)}. Meta: ${duration(goals.sleep)}.` : tr`Sono de hoje não registrado. Meta: ${duration(goals.sleep)}.`,
  ];
  if (!brief) {
    for (let i = 1; i <= 6; i += 1) {
      const day = addDays(date, i);
      const e = dayEnergy(day, db, profile);
      lines.push(tr`${WEEKDAYS[weekday(day)]} (${day}): ${e.list.map((o) => `${o.start || ''} ${o.title} ${duration(o.minutes)}`.trim()).join('; ') || tr('livre')}. Cabem ${duration(e.free)}.`);
    }
    const weight = currentWeight(db, profile);
    if (weight) lines.push(tr`Corpo: ${n(weight, 1)} kg${profile.targetWeight ? tr`, quer chegar a ${n(profile.targetWeight, 1)} kg` : ''}. Objetivo: ${tr(profile.goal)}.`);
    for (const w of db.workouts.filter((x) => !x.archived).slice(0, 7)) lines.push(tr`Ficha ${w.name}: ${w.exercises.map((e) => `${e.name} ${e.sets}x${e.reps}${e.load ? tr` ${e.load}kg` : ''}`).join(', ')}.`);
  }
  for (const p of db.projects.filter((x) => x.status === 'ativo').slice(0, brief ? 2 : 6)) {
    const s = projectStatus(p, db, date);
    lines.push(tr`Projeto ${p.name}: ${s.percent}%, ${n(p.hoursPerDay, 1)}h por dia${s.finish ? tr`, fim previsto ${formatDate(s.finish)}` : ''}${currentStep(p) ? tr`, etapa atual "${currentStep(p).name}"` : ''}.`);
  }
  for (const s of db.streaks) {
    const st = streakStatus(s, db, goals, now);
    if (s.kind === 'vicio') { if (includeQuit) lines.push(tr`Está sem ${s.name.toLowerCase()} há ${quitText(st, s.startedAt, now)}.`); } else lines.push(tr`Foguinho ${s.name}: ${plural(st.count, tr('dia'), tr('dias'))}.`);
  }
  return lines.filter(Boolean).join('\n');
}

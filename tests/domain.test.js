import { emptyDb, equal, near, ok, test } from './harness.js';
import * as D from '../js/domain/dates.js';
import { nextDateFor, occurrences, parseTask, suggestStart, timesPerWeek, workoutDue } from '../js/domain/schedule.js';
import { capacity, checkFit, dayEnergy, nextFreeDay } from '../js/domain/energy.js';
import { findExercise, parseWorkoutText, records, repsTarget, workoutMinutes } from '../js/domain/workouts.js';
import { habitStatus, quitStatus, quitText } from '../js/domain/streaks.js';
import { FLAMES, HABIT_STEPS } from '../js/domain/flames.js';
import { ageOf, dailyGoals, muscleForecast, trend, weightForecast } from '../js/domain/body.js';
import { estimateLocal, projectStatus, projectType, totalHours } from '../js/domain/projects.js';
import { cleanOn, dayPoints, weekReport } from '../js/domain/points.js';
import { findFood, mealTotals, parseMeal, portion, searchFoods } from '../js/domain/foods.js';
import { bedtimeFor, regularity, sleepMinutes, sleepStats } from '../js/domain/sleep.js';

const now = D.today();
const goals = { water: 2000, sleep: 480, protein: 120, kcal: 2000 };
const task = (extra) => ({ id: 't1', title: 'Tarefa', minutes: 60, effort: 'medio', area: 'estudo', since: '2000-01-01', ...extra });

// ---------- datas ----------
test('datas: soma de dias atravessa mês e ano', () => {
  equal(D.addDays('2026-12-31', 1), '2027-01-01');
  equal(D.addDays('2028-02-28', 1), '2028-02-29');
  equal(D.diffDays('2026-12-19', '2027-01-19'), 31);
});
test('datas: semana começa na segunda', () => {
  equal(D.weekStart('2026-12-19'), '2026-12-14');
  equal(D.weekStart('2026-12-20'), '2026-12-14');
  equal(D.weekKeys('2026-12-14').at(-1), '2026-12-20');
});
test('datas: meses completos e fim de mês curto', () => {
  equal(D.monthsBetween(new Date(2026, 0, 31), new Date(2026, 1, 28)), 1);
  equal(D.monthsBetween(new Date(2026, 0, 15), new Date(2026, 1, 14)), 0);
  equal(D.toKey(D.addMonths(new Date(2026, 0, 31), 1)), '2026-02-28');
});
test('datas: textos em português', () => {
  equal(D.duration(90), '1h30');
  equal(D.duration(45), '45 min');
  equal(D.duration(120), '2h');
  equal([45, 90, 180].map(D.freeTime), ['45 min livres', '1h30 livre', '3h livres']);
  equal(D.daysText([1, 2, 3, 4, 5]), 'de segunda a sexta');
  equal(D.daysText([1, 3, 5]), 'segunda, quarta e sexta');
  equal(D.formatDay('2026-12-19'), 'sábado, 19 de dezembro');
});

// ---------- frase para tarefa ----------
const sat = '2026-12-19';
test('frase: horário, duração e repetição', () => {
  const t = parseTask('estudar inglês às 19h por 1h30 toda segunda e quarta', sat);
  equal([t.title, t.start, t.minutes, t.days, t.area], ['Estudar inglês', '19:00', 90, [1, 3], 'estudo']);
});
test('frase: amanhã, hora com minutos', () => {
  const t = parseTask('médico amanhã às 8h30', sat);
  equal([t.title, t.date, t.start], ['Médico', '2026-12-20', '08:30']);
});
test('frase: intervalo de horas', () => {
  const t = parseTask('reunião das 14h às 15h30 na sexta', sat);
  equal([t.title, t.start, t.minutes, t.date], ['Reunião', '14:00', 90, '2026-12-25']);
});
test('frase: "18h" é horário e "2h" é duração', () => {
  const t = parseTask('academia 18h 2h todo dia', sat);
  equal([t.title, t.start, t.minutes, t.days.length], ['Academia', '18:00', 120, 7]);
});
test('frase: dias úteis e minutos', () => {
  const t = parseTask('ler 20 min dias úteis', sat);
  equal([t.title, t.minutes, t.days], ['Ler', 20, [1, 2, 3, 4, 5]]);
});
test('frase: plural indica repetição', () => {
  equal(parseTask('futebol aos sábados às 16h', sat).days, [6]);
  equal(parseTask('lavar roupa no sábado', sat).days, undefined);
});
test('frase: sem nada especial vira só título', () => {
  const t = parseTask('comprar pilha', sat);
  equal([t.title, t.start, t.minutes, t.days, t.date], ['Comprar pilha', undefined, undefined, undefined, undefined]);
});

// ---------- agenda ----------
test('agenda: repetição respeita início, fim e dia da semana', () => {
  const db = emptyDb({ tasks: [task({ days: [6], since: '2026-12-12', until: '2026-12-26' })] });
  equal(['2026-12-05', '2026-12-12', '2026-12-18', '2026-12-19', '2027-01-02'].map((d) => occurrences(d, db).length), [0, 1, 0, 1, 0]);
});
test('agenda: pular um dia não afeta os outros', () => {
  const db = emptyDb({ tasks: [task({ days: [0, 1, 2, 3, 4, 5, 6] })], taskLogs: [{ id: `task:t1|${sat}`, key: 'task:t1', date: sat, skipped: true }] });
  equal([occurrences(sat, db).length, occurrences('2026-12-20', db).length], [0, 1]);
});
test('agenda: projeto conta progresso parcial', () => {
  const project = { id: 'p1', name: 'C', status: 'ativo', days: [6], hoursPerDay: 2, since: '2026-01-01', steps: [] };
  const db = emptyDb({ projects: [project], projectLogs: [{ id: 'l', projectId: 'p1', date: sat, minutes: 60 }] });
  const [o] = occurrences(sat, db);
  equal([o.minutes, o.ratio, o.done], [120, 0.5, false]);
});
test('agenda: sugere horário livre fora do sono e do que já existe', () => {
  const db = emptyDb({ tasks: [task({ date: sat, start: '09:00', minutes: 180 })] });
  const start = suggestStart({ date: sat, minutes: 60, effort: 'medio' }, db, { wake: '07:00', bed: '23:00' });
  ok(start >= 840 && start + 60 <= 1350, `início ${start}`);
});

// ---------- limite diário ----------
test('limite: compromisso fixo, sono ruim e limite manual', () => {
  equal(capacity(now, emptyDb(), {}).minutes, 600);
  const fixed = Array(7).fill(8);
  equal(capacity(now, emptyDb(), { fixedHours: fixed }).minutes, 240);
  equal(capacity(now, emptyDb({ sleep: [{ date: now, minutes: 280 }] }), {}).minutes, 420);
  equal(capacity(now, emptyDb(), { capacityHours: 5 }).minutes, 300);
});
test('limite: três dias cheios seguidos reduzem o próximo', () => {
  const tasks = [1, 2, 3].map((n) => task({ id: `a${n}`, date: D.addDays(now, -n), minutes: 600 }));
  const taskLogs = tasks.map((t) => ({ id: `task:${t.id}|${t.date}`, key: `task:${t.id}`, date: t.date, done: true }));
  equal(capacity(now, emptyDb({ tasks, taskLogs }), {}).minutes, 510);
});
test('limite: barra o que não cabe e diz quanto cabe', () => {
  const db = emptyDb({ tasks: [task({ date: now, minutes: 540 })] });
  const fit = checkFit({ date: now, minutes: 120, effort: 'medio' }, db, {});
  equal([fit.ok, fit.maxMinutes], [false, 60]);
  ok(checkFit({ date: now, minutes: 60, effort: 'medio' }, db, {}).ok);
  ok(!checkFit({ date: now, minutes: 60, effort: 'pesado' }, db, {}).ok, 'pesado pesa mais');
  equal(nextFreeDay({ minutes: 120, effort: 'medio' }, db, {}), D.addDays(now, 1));
});
test('limite: repetição confere cada dia da semana', () => {
  const day = (D.weekday(now) + 2) % 7;
  const db = emptyDb({ tasks: [task({ days: [day], minutes: 590 })] });
  const fit = checkFit({ days: [D.weekday(now), day], minutes: 60, effort: 'medio' }, db, {});
  equal([fit.ok, fit.problems.length, fit.problems[0].date], [false, 1, nextDateFor(day)]);
});
test('limite: editar uma tarefa não conta ela duas vezes', () => {
  const db = emptyDb({ tasks: [task({ date: now, minutes: 600 })] });
  ok(checkFit({ date: now, minutes: 600, effort: 'medio', excludeKey: 'task:t1' }, db, {}).ok);
});

test('agenda: treino A e B revezam nos mesmos dias', () => {
  // 2026-12-21 é segunda. Semana 1: A, B, A. Semana 2: B, A, B.
  const sheet = (id, name, extra) => ({ id, name, days: [1, 3, 5], since: '2026-12-20', alternate: true, effort: 'pesado', exercises: [{ name: 'Flexão', sets: 3, reps: '10', rest: 60 }], ...extra });
  const workouts = [sheet('b', 'Treino B'), sheet('a', 'Treino A')];
  const db = emptyDb({ workouts });
  const dates = ['2026-12-21', '2026-12-23', '2026-12-25', '2026-12-28', '2026-12-30', '2027-01-01'];
  equal(dates.map((d) => occurrences(d, db).map((o) => o.title).join()), ['Treino A', 'Treino B', 'Treino A', 'Treino B', 'Treino A', 'Treino B']);
  equal(occurrences('2026-12-22', db).length, 0);
  // No plano da semana, a ficha que começa depois também aparece, e a vez segue a mesma conta para trás.
  equal(['2026-12-14', '2026-12-16', '2026-12-18'].map((d) => workouts.filter((w) => workoutDue(w, d, workouts, { plan: true })).map((w) => w.name).join()), ['Treino B', 'Treino A', 'Treino B']);
  equal(workoutDue(workouts[0], '2026-12-18', workouts), false);
  equal(workouts.map((w) => timesPerWeek(w, workouts)), [1.5, 1.5]);
  // Sem revezar, as duas caem juntas.
  const together = emptyDb({ workouts: workouts.map((w) => ({ ...w, alternate: false })) });
  equal(occurrences('2026-12-21', together).length, 2);
  equal(timesPerWeek({ ...workouts[0], alternate: false }, workouts), 3);
});
test('limite: ficha que reveza não soma com a parceira', () => {
  const day = D.weekday(now);
  const b = { id: 'b', name: 'Treino B', days: [day], since: '2000-01-01', alternate: true, effort: 'pesado', minutes: 400, exercises: [] };
  const db = emptyDb({ workouts: [b] });
  const a = { days: [day], minutes: 400, effort: 'pesado' };
  ok(!checkFit({ ...a, excludeKey: null }, db, {}).ok, 'juntas não cabem');
  ok(checkFit({ ...a, excludeKey: ['workout:b'] }, db, {}).ok, 'revezando cabe');
});

// ---------- treinos ----------
const SHEET = `TREINO A - Peito e tríceps (segunda)
1. Supino reto 4x10 60kg desc 90s
2) Supino inclinado halter 3 séries de 12 - 22,5kg cada
- Crucifixo 3x15 - 45 seg
Tríceps corda 4x 12/10/8/8
Flexão 3x falha
Prancha 3 x 30s descanso 1min

Treino B - Costas e bíceps (quarta)
Puxada frontal 4 x 8 a 12 reps 50 kg intervalo 1:30
Rosca direta 3x10`;
test('ficha: lê duas fichas com dias, séries, carga e descanso', () => {
  const sheets = parseWorkoutText(SHEET);
  equal(sheets.length, 2);
  equal([sheets[0].days, sheets[1].days], [[1], [3]]);
  const a = sheets[0].exercises;
  equal(a.length, 6);
  equal([a[0].name, a[0].sets, a[0].reps, a[0].load, a[0].rest, a[0].group], ['Supino reto com barra', 4, '10', 60, 90, 'Peito']);
  equal([a[1].sets, a[1].reps, a[1].load], [3, '12', 22.5]);
  equal([a[2].name, a[2].rest], ['Crucifixo', 45]);
  equal([a[3].reps, a[3].group], ['12/10/8/8', 'Tríceps']);
  equal(a[4].reps, 'falha');
  equal([a[5].reps, a[5].rest], ['30s', 60]);
  const b = sheets[1].exercises;
  equal([b[0].reps, b[0].load, b[0].rest, b[0].group], ['8-12', 50, 90, 'Costas']);
});
test('ficha: texto sem exercício não inventa nada', () => equal(parseWorkoutText('oi tudo bem\nhoje choveu'), []));
test('treino: grupo muscular, repetições alvo e duração', () => {
  equal(findExercise('agachamento búlgaro com halteres').group, 'Quadríceps');
  equal(findExercise('rosca martelo').name, 'Rosca martelo');
  equal([repsTarget('8-12'), repsTarget('12/10/8', 1), repsTarget('falha')], [12, 10, 0]);
  equal(workoutMinutes({ exercises: [{ sets: 4, rest: 90 }, { sets: 3, rest: 60 }] }), 15);
});
test('treino: recorde só quando supera o passado', () => {
  const make = (id, at, load) => ({ id, finishedAt: at, date: at.slice(0, 10), exercises: [{ name: 'Supino', sets: [{ done: true, load, reps: 10 }] }] });
  const old = make('1', '2026-12-01T10:00:00Z', 60);
  equal(records(make('2', '2026-12-08T10:00:00Z', 62), [old]).length, 1);
  equal(records(make('3', '2026-12-08T10:00:00Z', 60), [old]).length, 0);
});

// ---------- foguinhos ----------
const habit = (extra) => ({ id: 's1', kind: 'habito', name: 'Ler', rule: 'manual', days: [0, 1, 2, 3, 4, 5, 6], since: D.addDays(now, -30), createdOn: D.addDays(now, -30), ...extra });
const marks = (offsets) => offsets.map((n) => ({ id: `s1|${n}`, streakId: 's1', date: D.addDays(now, -n), done: true }));
test('streak: hoje pendente não apaga a chama', () => {
  const s = habitStatus(habit(), emptyDb({ streakLogs: marks([1, 2, 3]) }), goals);
  equal([s.count, s.today, s.level], [3, 'pending', 1]);
});
test('streak: um dia perdido zera, mas o recorde fica', () => {
  const s = habitStatus(habit(), emptyDb({ streakLogs: marks([0, 1, 3, 4, 5, 6]) }), goals);
  equal([s.count, s.best], [2, 4]);
});
test('streak: dia de folga não quebra nem conta', () => {
  const off = D.weekday(D.addDays(now, -2));
  const s = habitStatus(habit({ days: [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== off) }), emptyDb({ streakLogs: marks([0, 1, 3, 4]) }), goals);
  equal(s.count, 4);
});
test('streak: já vinha fazendo antes de cadastrar', () => {
  equal(habitStatus(habit({ since: D.addDays(now, -9), createdOn: now }), emptyDb(), goals).count, 9);
});
test('streak: regra automática de água', () => {
  const db = emptyDb({ water: [0, 1, 2].map((n) => ({ id: `w${n}`, date: D.addDays(now, -n), ml: n === 2 ? 500 : 2000 })) });
  equal(habitStatus(habit({ rule: 'agua' }), db, goals).count, 2);
});
test('vício: a chama muda a cada mês completo', () => {
  const at = new Date(2026, 11, 19, 12);
  const run = (y, m, d) => quitStatus({ startedAt: new Date(y, m, d, 12).toISOString() }, at);
  equal([run(2026, 10, 20).level, run(2026, 10, 19).level, run(2026, 5, 19).level, run(2024, 0, 1).level], [0, 1, 6, 12]);
  equal(quitText(run(2026, 9, 15), new Date(2026, 9, 15, 12).toISOString(), at), '2 meses e 4 dias');
});
test('chamas: treze, todas diferentes e com frases', () => {
  equal([FLAMES.length, HABIT_STEPS.length], [13, 13]);

  ok(FLAMES.every((f) => f.quit.length >= 3 && f.habit && f.about && f.tones.length === 5 && f.tones.every((c) => /^#[0-9a-f]{6}$/i.test(c))));
  equal(new Set(FLAMES.map((f) => f.name)).size, 13);
});

// ---------- corpo ----------
const profile = { birth: '2000-01-01', sex: 'm', height: 178, weight: 70, goal: 'ganhar', experience: 'iniciante', targetWeight: 76, targets: { braco: 38 } };
test('corpo: metas seguem Mifflin-St Jeor', () => {
  const g = dailyGoals(emptyDb(), profile);
  const basal = 700 + 6.25 * 178 - 5 * ageOf(profile) + 5;
  equal(g.basal, Math.round(basal));
  near(g.kcal, basal * 1.3 * 1.1, 10, 'kcal');
  equal([g.water, g.protein], [2450, 126]);
});
test('corpo: previsão de peso tem data e mínimo coerente', () => {
  const f = weightForecast(emptyDb({ measures: [{ id: 'm', date: now, weight: 70 }] }), profile);
  ok(f.date > now && f.early < f.date && f.late > f.date);
  ok(f.weeks > 20 && f.weeks < 80, `semanas ${f.weeks}`);
});
test('corpo: recusa meta abaixo do peso saudável e déficit para menor de idade', () => {
  equal(weightForecast(emptyDb(), { ...profile, goal: 'perder', targetWeight: 50 }).unsafe, 'baixo-peso');
  const minor = { ...profile, birth: `${new Date().getFullYear() - 15}-01-01`, weight: 80, targetWeight: 72, goal: 'perder' };
  equal(weightForecast(emptyDb(), minor).unsafe, 'menor');
  const g = dailyGoals(emptyDb(), minor);
  ok(g.kcal > g.basal * 1.25, 'sem déficit');
});
test('corpo: histórico real entra na previsão', () => {
  const measures = [0, 7, 14, 21, 28].map((n, i) => ({ id: `m${i}`, date: D.addDays(now, n - 28), weight: 70 + i * 0.3, sizes: { braco: 35 + i * 0.1 } }));
  near(trend(measures.map((m) => ({ date: m.date, value: m.weight }))), 0.3, 0.001);
  const f = weightForecast(emptyDb({ measures }), profile);
  ok(f.usedHistory && f.percent === 20, `percentual ${f.percent}`);
  const arm = muscleForecast('braco', emptyDb({ measures }), profile);
  ok(arm.usedHistory && arm.date > now && arm.percent === 13, `braço ${arm.percent}`);
});

// ---------- projetos ----------
test('projeto: reconhece o tipo pelo texto', () => {
  equal(['programa em C', 'site de portfólio', 'jogo no roblox', 'TCC de direito', 'aprender inglês', 'app de receitas', 'plantar horta'].map(projectType),
    ['programa', 'site', 'jogo', 'escrita', 'estudo', 'aplicativo', 'outro']);
});
test('projeto: experiência muda a estimativa', () => {
  const hours = (skill) => totalHours(estimateLocal({ name: 'programa em C', skill, size: 'medio' }));
  ok(hours('nunca') > hours('pouco') && hours('pouco') > hours('muito'));
  ok(estimateLocal({ name: 'Fazer um programa em C' }).steps[2].name.includes('ponteiros'));
});
test('projeto: data de término pelas horas e dias', () => {
  const p = { id: 'p', name: 'x', status: 'ativo', days: [1, 3, 5], hoursPerDay: 2, since: '2026-12-21', steps: [{ id: 'a', hours: 12 }] };
  equal(projectStatus(p, emptyDb(), '2026-12-21').finish, '2027-01-01');
});
test('projeto: ritmo lento empurra a data e o percentual usa as etapas', () => {
  const p = { id: 'p', name: 'x', status: 'ativo', days: [0, 1, 2, 3, 4, 5, 6], hoursPerDay: 2, since: '2026-12-01', steps: [{ id: 'a', hours: 10, done: true }, { id: 'b', hours: 30 }] };
  const logs = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, projectId: 'p', stepId: 'a', date: D.addDays('2026-12-01', i), minutes: 60 }));
  const s = projectStatus(p, emptyDb({ projectLogs: logs }), '2026-12-11');
  equal([s.pace, s.percent, s.remaining], [0.5, 25, 30]);
  equal(s.finish, D.addDays('2026-12-11', 29));
});
test('projeto: só chega a 100% com todas as etapas feitas', () => {
  const p = { id: 'p', days: [1], hoursPerDay: 1, since: '2026-12-01', steps: [{ id: 'a', hours: 1, done: true }, { id: 'b', hours: 0.5 }] };
  const s = projectStatus(p, emptyDb({ projectLogs: [{ projectId: 'p', stepId: 'b', date: '2026-12-01', minutes: 900 }] }), '2026-12-02');
  equal([s.percent, s.complete], [97, false]);
  p.steps[1].done = true;
  equal(projectStatus(p, emptyDb(), '2026-12-02').percent, 100);
});

// ---------- comida ----------
test('comida: frase com números, gramas e medidas', () => {
  const { items, unknown } = parseMeal('comi 2 ovos, 150g de frango e uma concha de feijão com xpto');
  equal(items.map((i) => [i.name, i.grams]), [['Ovo cozido', 100], ['Frango grelhado', 150], ['Feijão carioca', 100]]);
  equal(unknown, ['xpto']);
  equal(mealTotals(items).kcal, 146 + 239 + 76);
});
test('comida: nome mais específico ganha do genérico', () => {
  equal(['pão de queijo', 'pão', 'batata doce', 'queijo minas', 'arroz integral', 'leite desnatado'].map((t) => findFood(t).name),
    ['Pão de queijo', 'Pão francês', 'Batata-doce cozida', 'Queijo minas frescal', 'Arroz integral', 'Leite desnatado']);
});
test('comida: plurais, meia porção e quilos', () => {
  equal(parseMeal('3 fatias de pão integral').items[0].grams, 75);
  equal(parseMeal('meia xícara de arroz').items[0].grams, 80);
  equal(parseMeal('0,2 kg de batata').items[0].grams, 200);
  equal(parseMeal('2 pães de queijo').items[0].grams, 60);
  equal(parseMeal('4 colheres de arroz').items[0].grams, 100);
  equal(parseMeal('uma colher de chá de manteiga').items[0].grams, 5);
  equal(['dois ovos', 'três ovos', 'seis ovos'].map((t) => parseMeal(t).items[0].grams), [100, 150, 300]);
});
test('comida: busca prioriza o começo do nome', () => equal(searchFoods('fran')[0].name.startsWith('Frango'), true));
test('comida: porção por grama', () => equal(portion(findFood('arroz'), 200).kcal, 256));

// ---------- sono ----------
test('sono: passa da meia-noite', () => {
  equal([sleepMinutes('23:30', '07:00'), sleepMinutes('01:00', '08:15')], [450, 435]);
  equal(bedtimeFor('07:00', 480), '22:45');
});
test('sono: regularidade trata 23:50 e 00:10 como vizinhos', () => {
  const r = regularity(['23:50', '00:10', '00:00']);
  equal(r.average, '00:00');
  ok(r.deviation <= 10);
});
test('sono: dívida da semana', () => {
  const sleep = [0, 1].map((n) => ({ date: D.addDays(now, -n), minutes: 420, bed: '23:00' }));
  equal(sleepStats(emptyDb({ sleep }), 480).debt, 120);
});

// ---------- pontos e semana ----------
test('pontos: dia equilibrado ganha bônus, dia estourado não', () => {
  const db = emptyDb({
    tasks: [task({ date: now })], taskLogs: [{ id: `task:t1|${now}`, key: 'task:t1', date: now, done: true }],
    water: [{ id: 'w', date: now, ml: 5000 }],
  });
  const p = dayPoints(now, db, {});
  equal([p.total, p.items.map((i) => i.area)], [40, ['esforco', 'corpo', 'bonus']]);
  equal(dayPoints(now, db, { capacityHours: 0.5 }).items.some((i) => i.area === 'bonus'), db.tasks[0].minutes <= 120);
});
test('pontos: recaída não apaga os dias limpos de antes', () => {
  const s = { history: [{ from: '2026-12-01T12:00:00', to: '2026-12-10T12:00:00' }], startedAt: '2026-12-12T12:00:00' };
  equal(['2026-11-30', '2026-12-05', '2026-12-10', '2026-12-13'].map((d) => cleanOn(s, d)), [false, true, false, true]);
});
test('semana: soma os dias e lista o que foi feito', () => {
  const db = emptyDb({ tasks: [task({ date: now })], taskLogs: [{ id: `task:t1|${now}`, key: 'task:t1', date: now, done: true }] });
  const w = weekReport(now, db, {});
  equal([w.total, w.tasks, w.best.date, w.days.length, w.percent], [10, 1, now, 7, 100]);
});
test('energia: resumo do dia', () => {
  const db = emptyDb({ tasks: [task({ date: now }), task({ id: 't2', date: now, minutes: 120 })], taskLogs: [{ id: `task:t1|${now}`, key: 'task:t1', date: now, done: true }] });
  const e = dayEnergy(now, db, {});
  equal([e.planned, e.done, e.free, e.percent], [180, 60, 420, 33]);
});

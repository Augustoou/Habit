// A versão em inglês: o que o app entende quando a pessoa escreve em inglês e o que ele mostra.
import { emptyDb, equal, ok, test } from './harness.js';
import { lang, tr, translateHtml } from '../js/i18n.js';
import english from '../js/en.js';
import * as D from '../js/domain/dates.js';
import { parseTask } from '../js/domain/schedule.js';
import { parseCommand } from '../js/ai/commands.js';
import { findFood, FOODS, parseMeal, searchFoods } from '../js/domain/foods.js';
import { findExercise, parseWorkoutText } from '../js/domain/workouts.js';
import { parsePlan } from '../js/domain/plan.js';
import { projectType } from '../js/domain/projects.js';
import { isCrisis, supportFor } from '../js/ai/support.js';
import { num, readNumber } from '../js/ui.js';

const sat = '2026-12-19';

test('inglês: textos soltos, com valores e dentro do html', () => {
  equal(lang, 'en');
  equal(tr('Hoje'), 'Today');
  equal(tr`Faltam ${3} tarefas`, '3 tasks to go');
  equal(tr('algo que a pessoa escreveu'), 'algo que a pessoa escreveu');
  const { strings, order } = translateHtml(['<p class="Hoje" title="Hoje">Hoje</p><b>', '</b>']);
  equal([strings, order], [['<p class="Hoje" title="Today">Today</p><b>', '</b>'], [0]]);
});
test('inglês: os marcadores da tradução batem com os do original', () => {
  const holes = (text) => [...new Set(text.match(/\{\d+\}/g) || [])].sort().join();
  equal(Object.entries(english).filter(([a, b]) => holes(a) !== holes(b)).map(([a]) => a), []);
});
test('inglês: datas, durações e números', () => {
  equal([D.duration(90), D.duration(45), D.duration(120)], ['1h 30m', '45 min', '2h']);
  equal(D.formatDay(sat), 'Saturday, December 19');
  equal([D.daysText([1, 2, 3, 4, 5]), D.daysText([1, 3, 5])], ['Monday to Friday', 'Monday, Wednesday and Friday']);
  equal([num(1234.5, 1), readNumber('1,234.5'), readNumber('72.5')], ['1,234.5', 1234.5, 72.5]);
});

const phrase = (text, expected) => test(`inglês, frase: ${text}`, () => {
  const t = parseTask(text, sat);
  equal(Object.fromEntries(Object.keys(expected).map((k) => [k, t[k]])), expected);
});
phrase('read at 8pm for 30 min', { title: 'Read', start: '20:00', minutes: 30, area: 'estudo' });
phrase('study math at 7pm for 1h30 every Monday and Wednesday', { title: 'Study math', start: '19:00', minutes: 90, days: [1, 3] });
phrase('dentist tomorrow at 8:30am', { title: 'Dentist', start: '08:30', date: '2026-12-20', area: 'saude' });
phrase('meeting from 2 to 3:30pm on Friday', { title: 'Meeting', start: '14:00', minutes: 90, date: '2026-12-25' });
phrase('meeting 11am to 1pm', { title: 'Meeting', start: '11:00', minutes: 120 });
phrase('gym 18:00 for 2 hours every day', { title: 'Gym', start: '18:00', minutes: 120, days: [0, 1, 2, 3, 4, 5, 6] });
phrase('walk the dog for half an hour', { title: 'Walk the dog', minutes: 30 });
phrase('call mom at 5', { title: 'Call mom', start: '17:00' });
phrase('buy 2 notebooks', { title: 'Buy 2 notebooks', start: undefined, minutes: undefined });
phrase('read chapter 3 on weekends', { title: 'Read chapter 3', days: [0, 6] });

const base = emptyDb();
const command = (text) => parseCommand(text, { db: base, profile: { wake: '07:00' }, now: new Date(2026, 11, 19, 15, 0) });
test('inglês: registros pela conversa', () => {
  equal([command('I drank 500 ml'), command('I drank 2 glasses of water')].map((c) => [c?.kind, c?.ml]), [['agua', 500], ['agua', 600]]);
  equal([command('I slept from 11pm to 7am'), command('I slept 7 and a half hours')].map((c) => c?.minutes), [480, 450]);
  equal([command('I weigh 72.5')?.weight, command('I weigh 160 lbs')?.weight], [72.5, 72.6]);
  const lunch = command('I had rice, beans and chicken for lunch');
  equal([lunch?.kind, lunch?.name, lunch?.items?.length], ['refeicao', 'Almoço', 3]);
  const task = command('book dentist tomorrow at 2pm for 1h');
  equal([task?.kind, task?.draft?.title], ['tarefa', 'Dentist']);
  equal(command('what should I do now?'), null);
});
test('inglês: comida', () => {
  const meal = parseMeal('2 eggs and 1 bread roll');
  equal([meal.items.map((i) => i.name), meal.unknown], [['Ovo cozido', 'Pão francês'], []]);
  equal(parseMeal('100 g of chicken breast, 1 cup of rice and a banana').unknown, []);
  equal(['coffee', 'cheese', 'strawberries', 'sweet potato', 'steak'].map((f) => findFood(f)?.name), ['Café sem açúcar', 'Queijo muçarela', 'Morango', 'Batata-doce cozida', 'Patinho grelhado']);
  ok(searchFoods('chick').length > 0);
});
test('inglês: todo alimento é achado pelo próprio nome', () => {
  const lost = FOODS.filter((f) => findFood(tr(f.name))?.name !== f.name).map((f) => f.name);
  equal(lost, []);
});
test('inglês: ficha em texto', () => {
  const [a, b] = parseWorkoutText('Monday: chest and triceps\nBench press 4x10 60kg rest 90s\nChest fly 3 sets of 12\n\nWednesday: legs\nSquats 5x5 225 lbs\nPlank 3x30s');
  equal([a.days, a.exercises.map((e) => [e.name, e.sets, e.reps, e.load, e.rest])], [[1], [['Barbell bench press', 4, '10', 60, 90], ['Dumbbell fly', 3, '12', 0, 60]]]);
  equal([b.days, b.exercises.map((e) => [e.name, e.sets, e.load])], [[3], [['Back squat', 5, 102], ['Plank', 3, 0]]]);
});
test('inglês: exercícios, projetos e vícios', () => {
  equal(['lat pulldown', 'bicep curls', 'dumbbell bench press', 'supino reto'].map((n) => findExercise(n)?.name), ['Lat pulldown', 'Barbell curl', 'Dumbbell bench press', 'Barbell bench press']);
  equal(['Write a novel', 'Build a website'].map((name) => projectType(name)), ['Escrever um conto', 'Fazer um site'].map((name) => projectType(name)));
  ok(supportFor({ name: 'Alcohol' }).warning);
  ok(!supportFor({ name: 'Smoking' }).warning);
});
test('inglês: frases de risco são reconhecidas', () => {
  for (const text of ['I want to die', 'i want to kill myself', "I don't want to live anymore", 'thinking about ending my life', 'quero morrer', 'I took too many pills']) ok(isCrisis(text), text);
  for (const text of ['I want to smoke', 'this is killing me lol', 'I want to live', 'I gave in']) ok(!isCrisis(text), text);
});

test('inglês: plano com treino, comida e metas', () => {
  const { sheets, meals, goals } = parsePlan('Goal: gain muscle\nMonday: chest\nBench press 4x10 60kg rest 90s watch video https://youtu.be/aaaaaaaaaaa\n\nMeal plan\nBreakfast 7:30am: 2 eggs, 1 banana\nLunch 1pm\n150g white rice\n150 g grilled chicken\n\nWater: 3 liters per day\nDaily calories: 2,800 kcal\nProtein: 160 g');
  equal(sheets[0].exercises[0].media[0].id, 'aaaaaaaaaaa');
  equal([sheets[0].exercises[0].rest, sheets[0].exercises[0].note], [90, '']);
  equal(meals.map((m) => [m.name, m.time, m.foods.map((f) => f.missing)]), [['Breakfast', '07:30', [false, false]], ['Lunch', '13:00', [false, false]]]);
  equal(goals, { goal: 'ganhar', water: 3000, kcal: 2800, protein: 160 });
});

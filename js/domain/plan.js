// Plano completo da academia: separa treino, refeições e metas que vêm misturados no mesmo arquivo.
// O treino vai para parseWorkoutText; aqui ficam a comida, a água, as calorias e o objetivo.

import { tr } from '../i18n.js';
import { mealNameAt, MEALS, parseMeal } from './foods.js';
import { daysIn, findExercise, hasSets, parseWorkoutText, takeMedia } from './workouts.js';

/** Sem acento e em minúsculas, mas com a mesma quantidade de letras do original. */
const fold = (text) => text.normalize('NFC').replace(/[\u00c0-\u024f]/g, (c) => c.normalize('NFD')[0]).toLowerCase();
const decimal = (text) => parseFloat(text.replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.'));

// ---------- refeições ----------

const TIME = '(?:(?:as|at)\\s+)?(?:\\d{1,2}\\s*(?::\\s*\\d{2}\\s*(?:h(?:s|rs)?)?|h(?:\\s*\\d{2}|s|rs)?)(?:\\s*[ap]m)?|\\d{1,2}\\s*[ap]m)(?![a-z\\d])';
const NAMES = [
  'cafe da manha', 'cafe da tarde', 'cafe', 'desjejum', 'colacao', 'almoco', 'jantar', 'janta', 'ceia',
  'lanche(?: da (?:manha|tarde|noite))?(?: \\d(?![\\dh:]))?', 'refeicao \\d{1,2}', '\\d{1,2}a refeicao', '(?:refeicao )?pre[ -]?treino', '(?:refeicao )?pos[ -]?treino',
  'ao acordar', 'em jejum', 'antes de dormir', 'suplement(?:os?|acao)',
  'breakfast', 'lunch', 'dinner', 'supper', '(?:(?:morning|afternoon|evening|bedtime) )?snack(?: \\d(?![\\dh:]))?', 'meal \\d{1,2}', 'pre[ -]?workout(?: meal)?', 'post[ -]?workout(?: meal)?', 'before bed', 'supplements?',
].join('|');
const MEAL = new RegExp(`^(?:(${TIME})\\s*[-–:|]?\\s*)?(${NAMES})(?![a-z])\\s*[-–(:|,]?\\s*(${TIME})?\\s*\\)?\\s*(?:$|[-–:|]+|\\s{2,})`);
const DIET = /^(?:(?:plano|planejamento|orientacao|prescricao) (?:alimentar|nutricional)|dieta|cardapio|alimentacao|meal plan|diet|nutrition)(?![a-z])/;
const WORKOUT = /^(?:treinos?|fichas?|workouts?|series?|divisao)(?![a-z])/;
const ONLY_DAYS = /(?:domingo|segunda|terca|quarta|quinta|sexta|sabado|dom|seg|ter|qua|qui|sex|sab|feira|(?:sun|mon|tues|wednes|thurs|fri|satur)days?|and|e|a|to)(?![a-z])/g;

/** "12h30", "7 am", "às 19:00" -> "12:30", "07:00", "19:00" */
function clock(text) {
  const match = text?.match(/(\d{1,2})\s*(?:[:h]\s*(\d{2}))?/);
  if (!match || +match[1] > 23 || +(match[2] || 0) > 59) return '';
  let hour = +match[1];
  if (/pm/.test(text) && hour < 12) hour += 12;
  if (/am/.test(text) && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${match[2] || '00'}`;
}

/** Em qual refeição do dia do Habit esta entra: "Lanche da tarde" é Lanche, "Refeição 1" depende da hora. */
export function mealKind({ name, time }, hour = 12) {
  const n = fold(name);
  if (/cafe da manha|^cafe$|desjejum|jejum|acordar|breakfast/.test(n)) return MEALS[0];
  if (/almoco|lunch/.test(n)) return MEALS[1];
  if (/jantar?|dinner/.test(n)) return MEALS[3];
  if (/ceia|dormir|supper|bed/.test(n)) return MEALS[4];
  if (/lanche|colacao|cafe da tarde|snack|treino|workout/.test(n)) return MEALS[2];
  return mealNameAt(time ? +time.slice(0, 2) : hour);
}

// O que não tem caloria que conte. Aparece no plano sem o aviso de "fora da tabela".
const FREE = /(?:^|[^a-z])(?:agua|cha|creatina|vitaminas?|multivitaminico|omega|cafeina|limao|sal|temperos?|glutamina|water|tea|creatine|vitamins?|multivitamin|caffeine|lemon|salt)(?![a-z])/;

/**
 * Um alimento do plano: o texto como está escrito e os valores da tabela.
 * `guess` são os valores estimados por uma IA, usados só no que a tabela não conhece.
 */
export function planFood(text, guess) {
  const label = text.replace(/\s+/g, ' ').replace(/^[\s\-–:;,|]+|[\s\-–:;,|.]+$/g, '').slice(0, 120);
  // Em "arroz ou macarrão", a conta usa a primeira opção.
  const { items, unknown } = parseMeal(label.split(/\s+(?:ou|or)\s+/i)[0]);
  const missing = unknown.filter((u) => !FREE.test(fold(u)));
  if (missing.length && guess?.kcal > 0) return { text: label, items: [{ ...guess, name: label, guessed: true }], missing: false };
  return { text: label, items, missing: missing.length > 0 };
}

const splitFoods = (line) => line.split(/\s*(?:;|\+|(?<!\d),|,(?!\d))\s*/).filter((part) => part.trim().length > 1);

// ---------- metas ----------

/** Água, calorias, proteína, objetivo e peso desejado escritos numa linha. */
function goalsIn(line, inMeal) {
  const text = fold(line);
  const found = {};
  const water = text.match(/(?:agua|water|hidratacao|liquidos?|hydration)[^\d\n]{0,40}(\d+(?:[.,]\d+)?)\s*(l|lt|lts|litros?|lit(?:er|re)s?|ml)(?![a-z/])/)
    || text.match(/(\d+(?:[.,]\d+)?)\s*(l|lt|lts|litros?|lit(?:er|re)s?|ml)\s*(?:de|of)?\s*(?:agua|water|liquidos?)(?![a-z])/);
  if (water) {
    const ml = /^ml/.test(water[2]) ? decimal(water[1]) : decimal(water[1]) * 1000;
    // Um copo numa refeição não é meta do dia.
    if (ml >= (inMeal ? 1500 : 1000) && ml <= 8000) found.water = Math.round(ml);
  }
  const daily = /meta|total|diari|por dia|ao dia|calorias|dieta|plano|goal|daily|per day|calories|target/.test(text);
  const kcal = text.match(/(\d{1,2}[.,]?\d{3}|\d{3,4})\s*(?:kcal|calorias|calories)/) || text.match(/(?:calorias|kcal|calories)[^\d\n]{0,25}(\d{1,2}[.,]?\d{3})(?!\d)/);
  if (kcal && daily) {
    const value = +kcal[1].replace(/\D/g, '');
    if (value >= 1000 && value <= 8000) found.kcal = value;
  }
  const protein = text.match(/(?:^|meta|total|goal|target|[|;,])\W*(?:de\s+)?proteinas?\W[^\d\n]{0,25}(\d{2,3})\s*g(?![a-z/])/)
    || text.match(/(?:^|[|;,:])\W*protein\s*(?:goal|target|per day)?\s*[:\-–]\s*(\d{2,3})\s*g(?![a-z/])/)
    || (daily && text.match(/(\d{2,3})\s*g\s*(?:de|of)\s*protein/));
  if (protein && +protein[1] >= (inMeal ? 80 : 40)) found.protein = +protein[1];

  const aim = text.match(/(?:objetivos?|metas?|foco|goals?|aim)(?![a-z])(.*)/)?.[1] ?? '';
  if (/hipertrofia|massa|ganh|bulk|gain|muscle|engord/.test(aim) && !/perd|emagrec|lose/.test(aim)) found.goal = 'ganhar';
  else if (/emagrec|perd|cutting|secar|queima|lose|fat loss|weight loss/.test(aim)) found.goal = 'perder';
  else if (/manter|manutencao|defini|recomp|maintain|tone/.test(aim)) found.goal = 'manter';
  const weight = text.match(/(?:peso (?:desejado|alvo|ideal|meta)|meta de peso|(?:target|goal) weight)[^\d\n]{0,20}(\d{2,3}(?:[.,]\d)?)\s*(?:kg|quilos)/)
    || aim.match(/(?:chegar|atingir|para|ate|reach|get to|down to|up to)\D{0,14}(\d{2,3}(?:[.,]\d)?)\s*(?:kg|quilos)/);
  if (weight && decimal(weight[1]) >= 35 && decimal(weight[1]) <= 250) found.targetWeight = decimal(weight[1]);
  return found;
}

// ---------- leitura do texto inteiro ----------

/** Devolve { sheets, meals, goals }. Cada linha vai para um lugar só. */
export function parsePlan(text) {
  const training = [];
  const meals = [];
  const goals = {};
  let eating = false;
  let meal = null;
  let days = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = takeMedia(raw).text.replace(/^[\s•●▪·*]+/, '').replace(/^(?:\d{1,2}\s*[.)°]\s+|[-–]\s+)/, '').replace(/\t/g, '  ').trim();
    const simple = fold(line);
    const exercise = hasSets(line) && findExercise(line);

    const head = !exercise && simple.match(MEAL);
    if (head) {
      const name = line.slice(head[0].indexOf(head[2]), head[0].indexOf(head[2]) + head[2].length);
      meal = { name: name === name.toUpperCase() ? name[0] + name.slice(1).toLowerCase() : name[0].toUpperCase() + name.slice(1), time: clock(head[1] || head[3]), days, foods: [], note: '' };
      meals.push(meal);
      eating = true;
      for (const food of splitFoods(line.slice(head[0].length))) meal.foods.push(planFood(food));
      continue;
    }

    const extra = exercise ? {} : goalsIn(line, Boolean(eating && meal));
    if (Object.keys(extra).length) { for (const [key, value] of Object.entries(extra)) goals[key] ??= value; continue; }

    if (DIET.test(simple) && !exercise) { eating = true; meal = null; days = daysIn(line); continue; }
    if (eating && (exercise || WORKOUT.test(simple))) { eating = false; meal = null; }
    if (!eating) { training.push(raw); continue; }
    if (/^(?:(?:suas |your )?metas?|objetivos?|(?:daily )?(?:goals?|targets?))(?: (?:do dia|diarias?|por dia|per day))?\W*$/.test(simple)) { meal = null; continue; }

    if (simple.length < 2) continue;
    if (daysIn(line).length && !simple.replace(ONLY_DAYS, '').replace(/[^a-z]/g, '')) {
      // Cardápio por dia da semana. O mesmo título também pode abrir um treino, e aí o leitor de treino decide.
      days = daysIn(line);
      meal = null;
      training.push(raw);
      continue;
    }
    if (/^(?:obs|observac|nota|dica|note|tip)/.test(simple) || line.length > 130) { if (meal) meal.note = `${meal.note} ${line.replace(/^[^:]{0,14}:\s*/, '')}`.trim().slice(0, 300); continue; }
    // Cabeçalho da tabela e a soma de nutrientes da refeição não são comida.
    if (/^(?:total|kcal|calorias|calories|alimentos?\s{2,}|quantidade|(?:proteinas?|protein|carboidratos?|carbo?s?|gorduras?|fats?|lipidios?|fibras?)\s*[:\-–]?\s*\d)/.test(simple)) continue;
    if (!meal) {
      if (!parseMeal(line).items.length) continue;
      meal = { name: tr('Refeição'), time: '', days, foods: [], note: '' };
      meals.push(meal);
    }
    for (const food of splitFoods(line)) meal.foods.push(planFood(food));
  }
  return { sheets: parseWorkoutText(training.join('\n')), meals: sameMeals(meals.filter((m) => m.foods.length)), goals };
}

/** Refeição igual em vários dias vira uma só, com os dias somados. */
function sameMeals(meals) {
  const merged = [];
  for (const meal of meals) {
    const key = (m) => fold(`${m.name}|${m.time}|${m.foods.map((f) => f.text).join('|')}`);
    const twin = merged.find((m) => m.days.length && meal.days.length && key(m) === key(meal));
    if (twin) twin.days = [...new Set([...twin.days, ...meal.days])];
    else merged.push({ ...meal });
  }
  return merged;
}

// ---------- o plano no dia ----------

/** Refeições do plano que valem para um dia da semana, na ordem do horário. */
export const mealsFor = (plan, day) => (plan || []).map((meal, i) => [meal, i]).filter(([m]) => !m.days?.length || m.days.includes(day))
  .sort(([a, i], [b, j]) => (a.time && b.time ? a.time.localeCompare(b.time) : 0) || i - j).map(([meal]) => meal);

/** Itens no formato do registro de refeições. O que a tabela não conhece entra só com o nome. */
export const mealItems = (meal) => meal.foods.flatMap((f) => (f.items.length ? f.items : [{ name: f.text, grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 }]));

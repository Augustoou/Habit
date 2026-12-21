// Plano da academia: treino, comida e metas misturados no mesmo texto.

import { equal, test } from './harness.js';
import { mealItems, mealKind, mealsFor, parsePlan, planFood } from '../js/domain/plan.js';
import { cleanPlan } from '../js/ai/json.js';
import { repairOcr } from '../js/domain/workouts.js';

const PLAN = `ACADEMIA CORPO EM FORMA
Aluno: Pedro   Peso: 72 kg   Altura: 178 cm
Objetivo: Hipertrofia (chegar a 80 kg)

TREINO A - SEGUNDA E QUINTA
Exercício                Séries   Reps    Carga    Descanso    Vídeo
Supino reto com barra    4        8-12    60 kg    90 s        https://www.youtube.com/watch?v=rT7DgCr-3pg
Crucifixo                3        12      14 kg    60 s        Ver vídeo  https://youtu.be/eozdVDA78K0?t=30
[[foto:1]] Tríceps corda 4x12 desc 45s

TREINO B - TERÇA
Agachamento livre 4x10 80kg desc 2 min
https://youtube.com/shorts/ultWZbUMPL8
Leg press 4x12 160kg

PLANO ALIMENTAR
Café da manhã - 7h30
- 2 ovos cozidos
- 2 fatias de pão de forma integral
- Café sem açúcar
Almoço (12:30): 150 g de arroz branco, 1 concha de feijão, 150g de frango grelhado
Lanche da tarde 16h
1 banana + 1 scoop de whey protein
Jantar
200 g de batata doce cozida ou 150 g de arroz
Obs: comer devagar
Suplementos
Creatina 5 g

METAS DO DIA
Água: 3,5 litros por dia
Calorias: 2.800 kcal
Proteína: 160 g`;

test('plano: cada parte vai para o seu lugar', () => {
  const { sheets, meals, goals } = parsePlan(PLAN);
  equal(sheets.map((s) => [s.name, s.days, s.exercises.map((e) => e.name)]), [
    ['Treino A', [1, 4], ['Supino reto com barra', 'Crucifixo', 'Tríceps corda']],
    ['Treino B', [2], ['Agachamento livre', 'Leg press']],
  ]);
  equal(meals.map((m) => [m.name, m.time, m.foods.length]), [['Café da manhã', '07:30', 3], ['Almoço', '12:30', 3], ['Lanche da tarde', '16:00', 2], ['Jantar', '', 1], ['Suplementos', '', 1]]);
  equal(meals[3].note, 'comer devagar');
  equal(goals, { goal: 'ganhar', targetWeight: 80, water: 3500, kcal: 2800, protein: 160 });
});

test('plano: vídeo e foto ficam no exercício certo, sem virar séries', () => {
  const [a, b] = parsePlan(PLAN).sheets;
  const [supino, crucifixo, triceps] = a.exercises;
  equal(supino.media, [{ type: 'youtube', id: 'rT7DgCr-3pg', start: 0 }]);
  equal([supino.sets, supino.reps, supino.load, supino.rest, supino.note], [4, '8-12', 60, 90, '']);
  equal(crucifixo.media, [{ type: 'youtube', id: 'eozdVDA78K0', start: 30 }]);
  equal(crucifixo.note, '');
  equal(triceps.media, [{ type: 'image/jpeg', photo: 1 }]);
  equal(b.exercises[0].media.map((m) => m.id), ['ultWZbUMPL8']);
  equal(b.exercises[1].media, undefined);
});

test('plano: lista de vídeos no fim acha o exercício pelo nome', () => {
  const { sheets } = parsePlan('Treino A\nSupino reto 4x10\nStiff 3x12\n\nVídeos\nStiff: https://youtu.be/aaaaaaaaaaa\nSupino reto: https://youtu.be/bbbbbbbbbbb');
  equal(sheets[0].exercises.map((e) => e.media?.map((m) => m.id)), [['bbbbbbbbbbb'], ['aaaaaaaaaaa']]);
});

test('plano: alimento usa a tabela, e opção de troca não soma', () => {
  const eggs = planFood('2 ovos cozidos');
  equal([eggs.missing, eggs.items[0].grams], [false, 100]);
  equal(planFood('200 g de batata doce cozida ou 150 g de arroz').items.map((i) => i.name), ['Batata-doce cozida']);
  equal([planFood('Creatina 5 g').missing, planFood('1 xícara de quinoa real').missing], [false, true]);
  const guessed = planFood('1 xícara de quinoa real', { name: 'x', grams: 185, kcal: 222, protein: 8, carbs: 39, fat: 4 });
  equal([guessed.missing, guessed.items[0].name, guessed.items[0].kcal, guessed.items[0].guessed], [false, '1 xícara de quinoa real', 222, true]);
});

test('plano: só dieta, só treino e texto qualquer', () => {
  const diet = parsePlan('Café da manhã\nCafé com leite\nPão francês\n\nAlmoço\nArroz\nFeijão\n1 copo de água 300 ml');
  equal([diet.sheets.length, diet.meals.map((m) => m.foods.length), diet.goals], [0, [2, 3], {}]);
  const gym = parsePlan('Segunda: peito\nSupino reto 4x10 60kg\nCrucifixo 3x12');
  equal([gym.sheets[0].exercises.length, gym.meals.length, gym.goals], [2, 0, {}]);
  equal(parsePlan('oi tudo bem\nhoje choveu'), { sheets: [], meals: [], goals: {} });
});

test('plano: cardápio por dia da semana', () => {
  const { meals } = parsePlan('Dieta\nSegunda-feira\nAlmoço: arroz, frango\nTerça-feira\nAlmoço: macarrão, carne moída\nQuarta-feira\nAlmoço: arroz, frango');
  equal(meals.map((m) => m.days), [[1, 3], [2]]);
  equal(mealsFor(meals, 2).map((m) => m.foods[0].text), ['macarrão']);
  equal(mealsFor(meals, 5), []);
});

test('plano: metas não se confundem com dados da pessoa', () => {
  equal(parsePlan('Peso: 72 kg\nAltura: 1,78').goals, {});
  equal(parsePlan('Objetivo: emagrecimento').goals, { goal: 'perder' });
  equal(parsePlan('Meta de peso: 68,5 kg').goals, { targetWeight: 68.5 });
  equal(parsePlan('Beber 3 L de água').goals, { water: 3000 });
  equal(parsePlan('Água 35 ml/kg').goals, {});
});

test('plano: refeição entra no registro com o nome do dia a dia', () => {
  equal(['Refeição 1', 'Pré-treino', 'Desjejum', 'Ceia', 'Almoço'].map((name) => mealKind({ name, time: name === 'Refeição 1' ? '20:00' : '' })), ['Jantar', 'Lanche', 'Café da manhã', 'Ceia', 'Almoço']);
  const [m] = parsePlan('Suplementos\nCreatina 5 g').meals;
  equal(mealItems(m)[0], { name: 'Creatina 5 g', grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 });
});

test('plano do modelo: link inventado e foto inexistente são descartados', () => {
  const ex = (video, foto) => ({ nome: 'Supino reto', series: 4, repeticoes: '10', carga_kg: 60, descanso_s: 90, observacao: '', video, foto });
  const raw = { fichas: [{ nome: 'A', dias: [1], exercicios: [ex('https://youtu.be/aaaaaaaaaaa', 1), ex('https://youtu.be/zzzzzzzzzzz', 9)] }],
    refeicoes: [{ nome: 'Almoço', horario: '12:30', dias: [], observacao: '', alimentos: [{ texto: '1 prato de quinoa', gramas: 200, kcal: 240, proteina_g: 9, carboidrato_g: 42, gordura_g: 4 }, { texto: '' }] }, { nome: 'Vazia', alimentos: [] }],
    metas: { agua_ml: 3000, kcal: 12, proteina_g: 0, objetivo: 'ficar gigante', peso_desejado_kg: 80 } };
  const { sheets, meals, goals } = cleanPlan(raw, { source: 'veja https://youtu.be/aaaaaaaaaaa', photos: 2 });
  equal(sheets[0].exercises.map((e) => e.media.map((m) => m.id || m.photo)), [[1, 'aaaaaaaaaaa'], []]);
  equal(meals.map((m) => [m.name, m.time, m.foods.length, m.foods[0].items[0].kcal]), [['Almoço', '12:30', 1, 240]]);
  equal(goals, { water: 3000, targetWeight: 80 });
  equal(cleanPlan(null), { sheets: [], meals: [], goals: {} });
});

test('plano: gramas lidas torto pela foto', () => {
  equal(repairOcr('150 gq de frango, 200 gde batata, 30 g de aveia'), '150 g de frango, 200 g de batata, 30 g de aveia');
});

// Ficha de PDF com tabela: cada célula vira um pedaço da linha, separados por dois espaços.
const HOME = `Como organizar a semana
Três treinos por semana, alternando A e B, com pelo menos um dia de descanso entre eles.
Exemplo: segunda, quarta e sexta.
TREINO A — empurrar e pernas (~50 min)
Bloco  Exercício  Rodadas × reps  Cadência  Descanso  Itens
—  Aquecimento  6 movimentos  —  —  nenhum
1  Flexão (degrau atual  3 × 6–12  3-1-1  75 s  chão ou o apoio do
da escada)  seu degrau
1  Remada invertida sob  3 × 8–12  3-1-1  75 s  mesa firme, toalha
a mesa
2  Elevação lateral  3 × 12–20  2-1-1  45 s  2 caneleiras de 2
kg nos punhos
TREINO B — puxar e braços (~55 min)
1  Remada unilateral com  4 × 8–12 por  3-1-1  30 s  cama + mochila
mochila  braço  com garrafas de
2  Tríceps testa unilateral  3 × 10–15 por  2-1-1  30 s  tapete + halter
deitado  braço  kg
fim  Hollow hold  1 × 20–40 s  isometria  —  tapete
A regra da dupla progressão
É a única regra que você precisa lembrar:
Exemplo prático com a flexão: você começa na mesa fazendo 4×6. Na semana seguinte
4×7. Depois 4×8… quando chegar a 4×12 limpas, passa para o apoio na cama e recomeça
confortavelmente a 3×12, use nesta ordem:
3 meses  Flexão completa no chão 4 × 10 limpas · Remada
invertida com pés no chão 3 × 12 · Búlgaro 3 × 15
elevados 3 × 10 · Prancha 90 s`;

test('plano: ficha de PDF em tabela, sem frase solta virando treino', () => {
  const { sheets } = parsePlan(HOME);
  equal(sheets.map((s) => [s.name, s.exercises.map((e) => [e.name, e.sets, e.reps, e.rest])]), [
    ['Treino A — empurrar e pernas', [['Flexão (degrau atual da escada)', 3, '6-12', 75], ['Remada invertida sob a mesa', 3, '8-12', 75], ['Elevação lateral', 3, '12-20', 45]]],
    ['Treino B — puxar e braços', [['Remada unilateral com mochila', 4, '8-12', 30], ['Tríceps testa unilateral', 3, '10-15', 30], ['Hollow hold', 1, '20-40 s', 60]]],
  ]);
});

test('plano do modelo: treinos que revezam nos mesmos dias', () => {
  const ex = { nome: 'Flexão', series: 3, repeticoes: '8-12', carga_kg: 0, descanso_s: 60, observacao: '', video: '', foto: 0 };
  const raw = (revezar, c) => ({ revezar, fichas: [{ nome: 'Treino A', dias: [1, 3, 5], exercicios: [ex] }, { nome: 'Treino B', dias: [1, 3, 5], exercicios: [ex] }, { nome: 'Corrida', dias: c, exercicios: [ex] }] });
  equal(cleanPlan(raw(true, [6])).sheets.map((s) => [s.name, Boolean(s.alternate)]), [['Treino A', true], ['Treino B', true], ['Corrida', false]]);
  equal(cleanPlan(raw(false, [6])).sheets.map((s) => Boolean(s.alternate)), [false, false, false]);
  const [shout] = cleanPlan({ fichas: [{ nome: 'TREINO A — empurrar', dias: [], exercicios: [{ ...ex, repeticoes: '6–12 por perna' }] }] }).sheets;
  equal([shout.name, shout.exercises[0].reps], ['Treino A — empurrar', '6-12 por perna']);
});

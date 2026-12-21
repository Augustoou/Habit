import { emptyDb, equal, ok, test } from './harness.js';
import { addDays, today, toKey } from '../js/domain/dates.js';
import { parseWorkoutText, repairOcr } from '../js/domain/workouts.js';
import { coachReply, describeState, isAboutData } from '../js/ai/coach.js';
import { describeCommand, parseCommand } from '../js/ai/commands.js';
import { nextTurns } from '../js/ai/webllm.js';
import { cleanFoods, cleanSheets, cleanSteps, parseJson, splitSuggestions, withoutThinking } from '../js/ai/json.js';
import { CRISIS_TEXT, isCrisis, quitKind, SUGGESTED, supportFor, supportReply } from '../js/ai/support.js';

const noon = new Date(); noon.setHours(12, 0, 0, 0);
const date = toKey(noon);
const profile = { cup: 300, wake: '07:00', bed: '23:00', sleepGoal: 480, height: 178, weight: 80, birth: '2000-01-01', sex: 'm', goal: 'ganhar' };
const task = (extra) => ({ id: 't1', title: 'Estudar inglês', minutes: 60, effort: 'medio', area: 'estudo', date, ...extra });
const ctx = (db = {}, now = noon) => ({ db: emptyDb(db), profile, now });

// ---------- leitura de ficha por foto ----------
test('foto: conserta as trocas comuns do leitor', () => {
  equal(repairOcr('Supino reto       4x10 60kg O9Os'), 'Supino reto       4x10 60kg 90s');
  equal(repairOcr('Crucifixo — 3xX15  45s'), 'Crucifixo — 3x15  45s');
  equal(repairOcr('Puxada frontal 4x10 S5Okg 90s'), 'Puxada frontal 4x10 50kg 90s');
  equal(repairOcr('Leg press 45                    4            12            160 ka          90 seg'), 'Leg press 45                    4            12            160 kg          90 seg');
  equal(repairOcr('Rosca 3xl2 Ombro 1O reps'), 'Rosca 3x12 Ombro 10 reps');
  equal(repairOcr('Treino À - segunda'), 'Treino A - segunda');
});
test('foto: texto real do leitor vira duas fichas completas', () => {
  const read = 'TREINO A - SEGUNDA E QUINTA\nSupino reto       4x10 60kg O9Os\nSupino inclinado halteres 3x12 22kg 60s\nCrucifixo — 3xX15  45s\n\nTríceps corda — 4x12/10/8/8 6Os\nTREINO B - TERÇA E SEXTA\nPuxada frontal 4x10 S5Okg 90s\n\nRemada baixa 3x12 45kg 60s\n\nRosca direta 3x10 20kg 60s\n\nPrancha 3x30s 45s';
  const [a, b] = parseWorkoutText(repairOcr(read));
  equal([a.name, a.days, b.name, b.days], ['Treino A', [1, 4], 'Treino B', [2, 5]]);
  equal(a.exercises.map((e) => [e.name, e.sets, e.reps, e.load, e.rest]), [
    ['Supino reto com barra', 4, '10', 60, 90], ['Supino inclinado halteres', 3, '12', 22, 60], ['Crucifixo', 3, '15', 0, 45], ['Tríceps corda', 4, '12/10/8/8', 0, 60]]);
  equal(b.exercises.map((e) => [e.name, e.reps, e.load, e.rest]), [['Puxada frontal', '10', 50, 90], ['Remada baixa', '12', 45, 60], ['Rosca direta', '10', 20, 60], ['Prancha', '30s', 0, 45]]);
});
test('foto: tabela com colunas separadas', () => {
  const read = 'Ficha C - Pernas (quarta)\n\nExercício                        Séries     Reps         Carga          Descanso\nAgachamento livre              4           8-10          80 kg           2 min\n\nLeg press 45                    4            12            160 ka          90 seg\nCadeira extensora               3            15            40 kg           60 seg';
  const [c] = parseWorkoutText(repairOcr(read));
  equal([c.name, c.days], ['Ficha C - Pernas', [3]]);
  equal(c.exercises.map((e) => [e.name, e.sets, e.reps, e.load, e.rest]), [['Agachamento livre', 4, '8-10', 80, 120], ['Leg press 45', 4, '12', 160, 90], ['Cadeira extensora', 3, '15', 40, 60]]);
});
test('ficha: nome sem os dias da semana', () => {
  const name = (line) => parseWorkoutText(`${line}\nSupino 3x10`)[0].name;
  equal(['Segunda: peito e tríceps', 'SEXTA-FEIRA', 'Treino A (seg e qui)', 'QUARTA - PERNAS'].map(name), ['Peito e tríceps', 'Treino de sexta', 'Treino A', 'Pernas']);
});

test('ficha: frase com letra solta não abre ficha', () => {
  const sheets = parseWorkoutText('A - Peito\nSupino 3x10\nA mesa\nCrucifixo 3x12\nÉ a única regra que você precisa lembrar:\nB) Costas\nRemada baixa 3x10');
  equal(sheets.map((s) => [s.name, s.exercises.length]), [['A - Peito', 2], ['B) Costas', 1]]);
});

// ---------- JSON dos modelos ----------
test('json: ignora raciocínio, cercas e texto em volta', () => {
  equal(parseJson('<think>hum {"x":1}</think>Claro!\n```json\n{"etapas":[{"nome":"A","horas":2},]}\n```'), { etapas: [{ nome: 'A', horas: 2 }] });
  equal(parseJson('não sei fazer isso'), null);
  equal(withoutThinking('<think>\n\n</think>Oi'), 'Oi');
});
test('json: plano de projeto inválido é recusado', () => {
  equal(cleanSteps({ etapas: [{ nome: 'Só uma', horas: 3 }] }), null);
  const plan = cleanSteps({ etapas: [{ nome: 'Estudar structs', horas: '3,2' }, { nome: 'x', horas: 4 }, { nome: 'Salvar em arquivo', horas: 9999 }], observacao: 'Cuidado' });
  equal(plan.steps, [{ name: 'Estudar structs', hours: 3 }, { name: 'Salvar em arquivo', hours: 400 }]);
});
test('json: ficha do modelo é corrigida campo a campo', () => {
  const [s] = cleanSheets({ fichas: [{ nome: '', dias: [1, 9, 1], exercicios: [{ nome: 'Supino reto', series: 99, repeticoes: '8-12', carga_kg: '60', descanso_s: null, observacao: '' }, { nome: '' }] }] });
  equal([s.name, s.days, s.exercises.length], ['Treino A', [1], 1]);
  equal([s.exercises[0].sets, s.exercises[0].load, s.exercises[0].rest, s.exercises[0].group], [12, 60, 60, 'Peito']);
});
test('json: alimento sem peso ou nome fica de fora', () => {
  equal(cleanFoods({ itens: [{ nome: 'Jabuticaba', gramas: 100, kcal: 58, proteina_g: 0.6, carboidrato_g: 15.3, gordura_g: 0.1 }, { nome: '', gramas: 10 }, { nome: 'Ar' }] }).length, 1);
});
test('json: bloco de tarefas sai do texto e vira sugestão', () => {
  const { text, tasks } = splitSuggestions('Comece cedo.\n```habit\n{"tarefas":[{"titulo":"Ler","data":"2026-12-20","inicio":"25:00","minutos":32,"esforco":"leve"}]}\n```');
  equal([text, tasks], ['Comece cedo.', [{ title: 'Ler', date: '2026-12-20', start: '', minutes: 30, effort: 'leve' }]]);
});

// ---------- frases que viram registro ----------
const command = (text, db) => parseCommand(text, ctx(db));
test('registro: água em várias medidas', () => {
  equal(['bebi 500 ml de água', 'tomei 2 copos de água', 'bebi 1,5 litro', 'bebi água', 'bebi uma garrafa'].map((t) => command(t)?.ml), [500, 600, 1500, 300, 500]);
  equal(command('bebi 2 cervejas')?.kind, undefined);
});
test('registro: sono por intervalo e por total', () => {
  const a = command('dormi das 23h30 às 7h');
  equal([a.kind, a.bed, a.wake, a.minutes], ['sono', '23:30', '07:00', 450]);
  equal([command('dormi 6h30').minutes, command('dormi só 5 horas').minutes], [390, 300]);
});
test('registro: peso, comida, tarefa feita e tarefa nova', () => {
  equal(command('pesei 78,5 hoje').weight, 78.5);
  const meal = command('almocei 150g de frango e 100g de arroz');
  equal([meal.kind, meal.name, meal.items.length], ['refeicao', 'Almoço', 2]);
  equal(command('terminei de estudar inglês', { tasks: [task()] }).key, 'task:t1');
  const draft = command('adiciona revisar prova amanhã às 19h por 1h').draft;
  equal([draft.title, draft.date, draft.start, draft.minutes], ['Revisar prova', addDays(date, 1), '19:00', 60]);
});
test('registro: horas num projeto pelo nome', () => {
  const projects = [{ id: 'p1', name: 'Agenda de contatos', status: 'ativo', steps: [], days: [1], hoursPerDay: 1, since: date }];
  const found = command('trabalhei 1h30 na agenda', { projects });
  equal([found.kind, found.projectId, found.minutes], ['projeto', 'p1', 90]);
});
test('registro: conversa comum não vira registro', () => {
  equal(['o que eu faço agora?', 'bebi pouca água hoje?', 'vou desistir', 'quero morrer', 'tenho que melhorar', 'estou cansado'].map((t) => command(t)), [null, null, null, null, null, null]);
});

test('registro: o cartão diz o dia da tarefa', () => {
  equal(describeCommand(command('adiciona revisar prova amanhã às 19h por 1h')), 'Adicionar "Revisar prova" amanhã às 19:00, 1h');
});

// ---------- conversa com o modelo do aparelho ----------
const me = (content) => ({ role: 'user', content });
const ia = (content) => ({ role: 'assistant', content });
const turns = (past, messages, state = 'DIA', context = 4096) => nextTurns(past, { system: 'REGRAS', state, messages, context, reserve: 450 });
const after = (sent, text, state = 'DIA') => ({ ...sent, state, sent: [...sent.sent, { role: 'assistant', content: text, raw: text }] });
const raws = (result) => result.sent.map((m) => m.raw);

test('conversa local: os dados do dia vão uma vez e só voltam quando mudam', () => {
  const first = turns(null, [me('oi')]);
  equal(raws(first), ['DIA\n\noi']);
  const past = after(first, ' Olá! \n');
  equal(raws(turns(past, [me('oi'), ia('Olá!'), me('e agora?')])), ['DIA\n\noi', ' Olá! \n', 'e agora?']);
  equal(raws(turns(past, [me('oi'), ia('Olá!'), me('e agora?')], 'OUTRO')).at(-1), 'OUTRO\n\ne agora?');
});
test('conversa local: a preparação vale para a conversa que já estava na tela', () => {
  const old = [me('um'), ia('dois')];
  const warm = after(turns(null, [...old, me('Oi')]), 'Olá');
  const past = { ...warm, hidden: warm.sent.length, base: 'dois' };
  equal(raws(turns(past, [...old, me('três')])), ['um', 'dois', 'DIA\n\nOi', 'Olá', 'três']);
  equal(raws(turns(past, [me('outra'), ia('conversa'), me('três')])), ['outra', 'conversa', 'DIA\n\ntrês']);
});
test('conversa local: o que o app respondeu sozinho entra como recado', () => {
  const past = after(turns(null, [me('oi')]), 'Olá!');
  const next = turns(past, [me('oi'), ia('Olá!'), me('quanta água falta?'), ia('Faltam 2 litros'), me('e por que beber?')]);
  equal(raws(next), ['DIA\n\noi', 'Olá!', 'Enquanto isso, no app:\nEu: quanta água falta?\nApp: Faltam 2 litros\n\ne por que beber?']);
});
test('conversa local: longa demais, recomeça só com as últimas falas', () => {
  const long = 'x'.repeat(9000);
  const next = turns(after(turns(null, [me('oi')]), long), [me('oi'), ia(long), me('e agora?')], 'DIA', 2048);
  equal([next.hidden, next.sent.length], [0, 3]);
  ok(raws(next).join('').length < 4900);
});
test('conversa local: pergunta sobre os próprios dados fica com a conta do app', () => {
  equal(['O que eu faço agora?', 'Quanta água falta hoje?', 'Quanto falta de proteína hoje?', 'Que horas eu devo dormir?', 'Quando termino Agenda de contatos?', 'Como foi meu dia?', 'Estou cansado, o que dá para adiar?'].filter((q) => !isAboutData(q)), []);
  equal(['me explica ponteiros em C', 'qual a capital da França', 'por que dormir faz bem?', 'como faço um projeto em C?', 'o que comer antes do treino?', 'me dê uma ideia de projeto'].filter(isAboutData), []);
});

// ---------- modo básico ----------
test('modo básico: responde com os dados do dia', () => {
  const db = { tasks: [task({ start: '19:00' }), task({ id: 't2', title: 'Correr', effort: 'pesado', minutes: 90 })] };
  ok(coachReply('o que eu faço agora?', ctx(db)).text.includes('Estudar inglês'));
  ok(coachReply('to muito cansado', ctx(db)).text.includes('Estudar inglês'), 'cansado recebe a mais leve');
  ok(/litros/.test(coachReply('quanta água falta?', ctx(db)).text));
  ok(/2 tarefas/.test(coachReply('como está meu dia?', ctx(db)).text));
});
test('modo básico: não finge saber o que não sabe', () => {
  const r = coachReply('qual a capital da Austrália', ctx());
  ok(r.text.includes('modo básico') && r.links[0][1] === 'ajustes');
});
test('modo básico: vontade de ceder leva ao apoio', () => {
  const streaks = [{ id: 's9', kind: 'vicio', name: 'Cigarro', startedAt: '2026-01-01T12:00:00Z', urges: [], history: [] }];
  equal(coachReply('to com vontade de fumar', ctx({ streaks })).links[0], ['Ajuda com cigarro', 'sos', 's9']);
});
test('contexto da IA: vício só entra com permissão', () => {
  const streaks = [{ id: 's9', kind: 'vicio', name: 'Apostas', startedAt: '2026-01-01T12:00:00Z', urges: [], history: [] }];
  ok(!describeState(ctx({ streaks })).toLowerCase().includes('apostas'));
  ok(describeState(ctx({ streaks }), { includeQuit: true }).toLowerCase().includes('apostas'));
});

// ---------- apoio ----------
test('apoio: cada sugestão de vício tem material próprio', () => {
  equal(SUGGESTED.map(quitKind), ['cigarro', 'vape', 'alcool', 'apostas', 'pornografia', 'redes', 'comida', 'jogos', 'compras']);
  equal(['parar de fumar', 'tigrinho', 'cerveja', 'Instagram', 'roer unha', 'maconha'].map(quitKind), ['cigarro', 'apostas', 'alcool', 'redes', 'outro', 'drogas']);
  for (const name of [...SUGGESTED, 'roer unha']) {
    const s = supportFor({ name });
    ok(s.reasons.length >= 3 && s.acts.length >= 6 && s.help.some((h) => h.phone === '188'), name);
  }
});
test('apoio: risco de vida sempre aponta para ajuda humana', () => {
  for (const text of ['quero me matar', 'não quero mais viver', 'tô pensando em suicídio', 'tomei muitos comprimidos', 'queria sumir', 'vontade de morrer', 'acabar com a minha vida']) {
    ok(isCrisis(text), text);
    equal(supportReply(text, { name: 'Cigarro' }), CRISIS_TEXT);
    equal(coachReply(text, ctx()).text, CRISIS_TEXT);
  }
  equal(['morrendo de fome', 'esse treino me matou', 'matei a tarefa', 'quero sumir com essa bagunça da mesa'].map(isCrisis), [false, false, false, true]);
});
test('apoio: resposta muda conforme a conversa', () => {
  const streak = { name: 'Cigarro', reasons: 'respirar melhor no treino' };
  ok(supportReply('to muito ansioso', streak).includes('ar'));
  ok(supportReply('não sei o que dizer', streak, 1).includes('respirar melhor no treino'));
  ok(supportReply('hmm', streak, 0) !== supportReply('hmm', streak, 2));
});

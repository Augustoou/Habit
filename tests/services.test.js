// Conta, avisos e as contas que ligam uma tela à outra.

import { emptyDb, equal, ok, test } from './harness.js';
import * as D from '../js/domain/dates.js';
import { compare } from '../js/services/merge.js';
import { docName } from '../js/services/cloud.js';
import { ask, readConfig } from '../js/services/account.js';
import { dueAt } from '../js/services/reminders.js';
import { occurrences } from '../js/domain/schedule.js';
import { dayStatus } from '../js/domain/streaks.js';
import { bodyReport } from '../js/domain/body.js';
import { parseWorkoutText, repairOcr } from '../js/domain/workouts.js';

const sat = '2026-12-19';
const now = D.today();
/** Roda `act` com o Google respondendo `body` e devolve a mensagem de erro que a pessoa veria. */
async function answering(status, body, act) {
  const real = window.fetch;
  window.fetch = async () => { if (!status) throw new TypeError('sem rede'); return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }); };
  try { await act(); return ''; } catch (error) { return error.message; } finally { window.fetch = real; }
}

// ---------- juntar dois aparelhos ----------
test('juntar: o registro mais novo vence e o que falta entra', () => {
  const local = { tasks: [{ id: 'a', title: 'velho', updatedAt: 1 }, { id: 'b', title: 'só aqui', updatedAt: 5 }] };
  const remote = { tasks: [{ id: 'a', title: 'novo', updatedAt: 2 }, { id: 'c', title: 'só lá', updatedAt: 1 }] };
  const { incoming, stale } = compare(local, remote);
  equal([incoming.tasks.map((r) => r.title), stale], [['novo', 'só lá'], []]);
});
test('juntar: aparelhos iguais não trocam nada', () => {
  const same = { tasks: [{ id: 'a', updatedAt: 3 }] };
  equal(compare(same, structuredClone(same)), { incoming: {}, stale: [] });
});
test('juntar: o que chega mais velho não entra e é apontado para subir de novo', () => {
  equal(compare({ tasks: [{ id: 'a', updatedAt: 9 }] }, { tasks: [{ id: 'a', updatedAt: 4 }] }), { incoming: {}, stale: [['tasks', 'a']] });
});
test('juntar: exclusão mais nova também viaja', () => {
  const { incoming } = compare({ tasks: [{ id: 'a', title: 'x', updatedAt: 1 }] }, { tasks: [{ id: 'a', deleted: true, updatedAt: 2 }] });
  equal(incoming.tasks[0].deleted, true);
});
test('juntar: arquivo estranho não entra no banco', () => {
  equal(compare({ tasks: [] }, { tasks: [null, 5, [], {}, { id: 9 }], outra: [{ id: 'z' }] }).incoming, {});
  equal(compare({ tasks: [] }, { tasks: 'texto' }).incoming, {});
});

// ---------- conta ----------
test('conta: a configuração vale colada de qualquer jeito', () => {
  const block = 'const firebaseConfig = {\n  apiKey: "AIza-1",\n  authDomain: "x.firebaseapp.com",\n  projectId: "x-1"\n};';
  const found = { apiKey: 'AIza-1', projectId: 'x-1', appId: '', recaptchaKey: '', emulator: '' };
  equal(readConfig(block), found);
  equal(readConfig(`// apiKey: "exemplo"\nimport { initializeApp } from "firebase/app";\n${block}\nconst app = initializeApp(firebaseConfig);`), found);
  equal(readConfig('{"apiKey":"AIza-1","projectId":"x-1"}'), found);
  equal(readConfig('const firebaseConfig = {\n  apiKey: "",\n  projectId: "",\n};'), { apiKey: '', projectId: '', appId: '', recaptchaKey: '', emulator: '' });
  // O bloco inteiro do console, com o appId, mais a chave do reCAPTCHA: liga a IA do Habit.
  equal(readConfig(block.replace('};', '  appId: "1:2:web:3",\n  recaptchaKey: "6Labc"\n};')), { ...found, appId: '1:2:web:3', recaptchaKey: '6Labc' });
});
test('conta: o nome do documento não deixa um registro cair na pasta de outra pessoa', () => {
  const name = docName('eu', 'registros', 'tasks.../../outro/registros/x');
  equal(name.split('/usuarios/')[1].split('/').length, 3);
  ok(docName('eu', 'registros', 'a/b') !== docName('eu', 'registros', 'a%2Fb'), 'nomes diferentes continuam diferentes');
});
test('conta: os erros do Google viram frases que dizem o que fazer', async () => {
  const google = (message, extra) => ({ error: { code: 400, message, ...extra } });
  const go = () => ask('https://exemplo.com/', { body: {}, explain: (s) => (s === 403 ? 'recusado' : undefined) });
  equal(await answering(400, google('INVALID_LOGIN_CREDENTIALS'), go), 'Email ou senha não conferem.');
  ok((await answering(400, google('WEAK_PASSWORD : Password should be at least 6 characters'), go)).includes('8 caracteres'));
  ok((await answering(400, google('API key not valid.', { details: [{ reason: 'API_KEY_INVALID' }] }), go)).includes('js/config.js'));
  equal(await answering(403, [google('Missing or insufficient permissions.', { status: 'PERMISSION_DENIED' })], go), 'recusado');
  ok((await answering(0, '', go)).startsWith('Sem internet'));
  ok((await answering(502, '<html>', go)).includes('502'));
  equal(await answering(200, { tudo: 'certo' }, go), '');
});

// ---------- avisos ----------
test('avisos: tarefa na hora, hora de dormir e foguinho pendente', () => {
  const db = emptyDb({
    tasks: [{ id: 't', title: 'Ler', date: now, start: '20:00', minutes: 30, area: 'lazer' }],
    streaks: [{ id: 's', kind: 'habito', name: 'Caminhar', rule: 'manual', days: [0, 1, 2, 3, 4, 5, 6], since: now }],
  });
  const me = { bed: '22:45', wake: '07:00', targets: {}, fixedHours: [] };
  equal(dueAt('20:00', now, db, me).map((d) => d[0]), ['task:t', 'foguinhos']);
  equal(dueAt('22:45', now, db, me).map((d) => d[0]), ['dormir']);
  equal(dueAt('20:01', now, db, me), []);
  db.taskLogs.push({ id: `task:t|${now}`, key: 'task:t', date: now, done: true });
  db.streakLogs.push({ id: `s|${now}`, streakId: 's', date: now, done: true });
  equal(dueAt('20:00', now, db, me), []);
});

// ---------- ligações entre as telas ----------
test('agenda: em andamento e cor do projeto', () => {
  const db = emptyDb({
    tasks: [{ id: 't', title: 'Ler', date: sat, minutes: 30, area: 'lazer' }],
    taskLogs: [{ id: `task:t|${sat}`, key: 'task:t', date: sat, doing: true }],
    projects: [{ id: 'p', name: 'Horta', status: 'ativo', color: 'rosa', days: [6], hoursPerDay: 1, since: '2026-12-01', steps: [] }],
    projectLogs: [{ id: 'l', projectId: 'p', date: sat, minutes: 20 }],
  });
  const list = occurrences(sat, db);
  ok(list.every((o) => o.doing && !o.done), 'os dois em andamento');
  equal(list.find((o) => o.source === 'project').color, 'rosa');
});
test('streak: dia fora dos marcados é folga', () => {
  const streak = { id: 's', kind: 'habito', rule: 'manual', days: [1, 2, 3, 4, 5], since: '2026-12-01' };
  const goals = { water: 2000, sleep: 480, protein: 120, kcal: 2000 };
  const status = (date) => dayStatus(streak, date, emptyDb(), goals, sat);
  ok(status(sat) !== 'pending' && status(sat) !== status('2026-12-18'), `sábado ${status(sat)}, sexta ${status('2026-12-18')}`);
});
test('datas: data do endereço só vale se for uma data', () => {
  equal([D.dayFrom('2026-12-01', sat), D.dayFrom('<img>', sat), D.dayFrom('2999-01-01', sat)], ['2026-12-01', D.today(), D.today()]);
  equal(D.formatBetween('2027-04-11', '2027-07-17'), 'entre 11 de abril e 17 de julho de 2027');
});
test('corpo: a leitura aponta o que mais atrasa', () => {
  const me = { birth: '2000-01-01', sex: 'm', height: 178, weight: 70, goal: 'ganhar', experience: 'iniciante', targetWeight: 76, targets: {}, sleepGoal: 480 };
  const report = bodyReport(emptyDb(), me);
  ok(report.weight.date > D.today() && report.lines[0].startsWith('Treino'), report.lines[0]);
  ok(report.facts.includes('76 kg'));
});
test('ficha: troca comum do leitor de fotos na carga', () => {
  const [sheet] = parseWorkoutText(repairOcr('Treino A\nTriceps na corda 3x12 60s 20Kkg\nSupino reto 3xX15 9Os 40 ka'));
  equal(sheet.exercises.map((e) => [e.reps, e.rest, e.load]), [['12', 60, 20], ['15', 90, 40]]);
});

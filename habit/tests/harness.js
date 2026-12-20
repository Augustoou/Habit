// Um executor de testes mínimo: sem Node, roda direto no navegador.

export const cases = [];
export const test = (name, fn) => cases.push({ name, fn });

const show = (value) => JSON.stringify(value, null, 1);

export function equal(actual, expected, label = '') {
  if (show(actual) !== show(expected)) throw new Error(`${label} esperado ${show(expected)}, veio ${show(actual)}`);
}

export function ok(value, label = 'condição') {
  if (!value) throw new Error(`${label} deveria ser verdadeira`);
}

export function near(actual, expected, tolerance, label = '') {
  if (Math.abs(actual - expected) > tolerance) throw new Error(`${label} esperado perto de ${expected}, veio ${actual}`);
}

/** Banco vazio no mesmo formato que o store entrega para as regras. */
export const emptyDb = (extra = {}) => ({
  tasks: [], taskLogs: [], workouts: [], sessions: [], projects: [], projectLogs: [], streaks: [], streakLogs: [],
  meals: [], water: [], sleep: [], measures: [], chats: [], ...extra,
});

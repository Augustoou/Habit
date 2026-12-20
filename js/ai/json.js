// Lê o JSON que um modelo devolveu, mesmo com texto em volta, e confere cada campo.
// Nada que vem de um modelo entra no app sem passar por aqui.

import { tr } from '../i18n.js';
import { findExercise, guessGroup } from '../domain/workouts.js';

/** Alguns modelos abertos escrevem o raciocínio entre <think>. Isso não é para o usuário. */
export const withoutThinking = (text) => String(text).replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*<\/think>/, '').replace(/<think>[\s\S]*$/, '').trim();

export function parseJson(text) {
  const clean = withoutThinking(text).replace(/```(?:json)?/gi, '');
  const start = clean.search(/[[{]/);
  if (start < 0) return null;
  const close = clean[start] === '{' ? '}' : ']';
  const body = clean.slice(start, clean.lastIndexOf(close) + 1);
  for (const attempt of [body, body.replace(/,\s*([}\]])/g, '$1')]) {
    try { return JSON.parse(attempt); } catch { /* tenta a próxima forma */ }
  }
  return null;
}

const number = (value, min, max, fallback) => {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const words = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Etapas de projeto. Devolve null se o modelo não entregou um plano utilizável. */
export function cleanSteps(raw) {
  const list = Array.isArray(raw) ? raw : raw?.etapas;
  if (!Array.isArray(list)) return null;
  const steps = list
    .map((s) => ({ name: words(s?.nome, 90), hours: Math.round(number(s?.horas, 0.5, 400, 0) * 2) / 2 }))
    .filter((s) => s.name.length > 2 && s.hours > 0)
    .slice(0, 14);
  return steps.length >= 2 ? { steps, note: words(raw?.observacao, 400) } : null;
}

/** Fichas de treino extraídas por um modelo. */
export function cleanSheets(raw) {
  const list = Array.isArray(raw) ? raw : raw?.fichas || (raw?.exercicios ? [raw] : null);
  if (!Array.isArray(list)) return [];
  return list.map((sheet, i) => ({
    name: words(sheet?.nome, 60) || tr`Treino ${String.fromCharCode(65 + i)}`,
    days: [...new Set((Array.isArray(sheet?.dias) ? sheet.dias : []).map(Number).filter((d) => d >= 0 && d <= 6))],
    exercises: (Array.isArray(sheet?.exercicios) ? sheet.exercicios : []).map((e) => {
      const name = words(e?.nome, 80);
      return {
        name, group: findExercise(name)?.group || guessGroup(name) || '',
        sets: Math.round(number(e?.series, 1, 12, 3)),
        reps: words(e?.repeticoes, 20) || '10',
        load: number(e?.carga_kg, 0, 500, 0),
        rest: Math.round(number(e?.descanso_s, 0, 600, 60)),
        note: words(e?.observacao, 160), media: [],
      };
    }).filter((e) => e.name.length > 2),
  })).filter((s) => s.exercises.length);
}

/** Alimentos que a tabela local não conhece, estimados por um modelo. */
export function cleanFoods(raw) {
  const list = Array.isArray(raw) ? raw : raw?.itens;
  if (!Array.isArray(list)) return [];
  return list.map((f) => ({
    name: words(f?.nome, 60), grams: Math.round(number(f?.gramas, 1, 3000, 0)),
    kcal: Math.round(number(f?.kcal, 0, 5000, 0)),
    protein: Math.round(number(f?.proteina_g, 0, 400, 0) * 10) / 10,
    carbs: Math.round(number(f?.carboidrato_g, 0, 800, 0) * 10) / 10,
    fat: Math.round(number(f?.gordura_g, 0, 400, 0) * 10) / 10,
    guessed: true,
  })).filter((f) => f.name && f.grams);
}

/** Tarefas que a conversa sugeriu num bloco ```habit. Separa o texto das sugestões. */
export function splitSuggestions(text) {
  const tasks = [];
  const clean = String(text).replace(/```habit\s*([\s\S]*?)(?:```|$)/g, (_, body) => {
    const found = parseJson(body);
    for (const t of (Array.isArray(found) ? found : found?.tarefas) || []) {
      const title = words(t?.titulo, 80);
      if (!title) continue;
      tasks.push({
        title,
        date: /^\d{4}-\d{2}-\d{2}$/.test(t?.data) ? t.data : null,
        start: /^([01]\d|2[0-3]):[0-5]\d$/.test(t?.inicio) ? t.inicio : '',
        minutes: Math.round(number(t?.minutos, 5, 480, 30) / 5) * 5,
        effort: ['leve', 'medio', 'pesado'].includes(t?.esforco) ? t.esforco : 'medio',
      });
    }
    return '';
  }).trim();
  return { text: clean, tasks: tasks.slice(0, 12) };
}

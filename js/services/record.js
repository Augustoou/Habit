// Executa o que a conversa entendeu ("bebi 500 ml") depois que a pessoa confirma.

import { db, get, patch, profile, put, remove } from '../store.js';
import { duration, relativeDay, today } from '../domain/dates.js';
import { AREAS, guessArea, logId } from '../domain/schedule.js';
import { checkFit } from '../domain/energy.js';

/** Grava por cima do registro do dia e devolve como voltar ao que era. */
function replaceDay(table, existing, row) {
  const saved = put(table, { ...existing, ...row });
  return () => (existing ? put(table, existing) : remove(table, saved.id));
}

/** Devolve { text, undo }. Para tarefa que não cabe no dia, devolve { draft } e nada é gravado. */
export function record(c) {
  switch (c.kind) {
    case 'agua': {
      const row = put('water', { date: today(), ml: c.ml });
      return { text: `${c.ml.toLocaleString('pt-BR')} ml de água registrados.`, undo: () => remove('water', row.id) };
    }
    case 'sono':
      return { text: `Noite de ${duration(c.minutes)} registrada.`, undo: replaceDay('sleep', get('sleep', c.date), { id: c.date, date: c.date, bed: c.bed, wake: c.wake, minutes: c.minutes }) };
    case 'peso':
      return { text: `Peso de ${c.weight.toLocaleString('pt-BR')} kg registrado.`, undo: replaceDay('measures', db().measures.find((m) => m.date === today()), { date: today(), weight: c.weight }) };
    case 'refeicao': {
      const { name, items, kcal, protein, carbs, fat } = c;
      const row = put('meals', { date: today(), name, items, kcal, protein, carbs, fat });
      return { text: `${name} com ${kcal.toLocaleString('pt-BR')} kcal.${c.unknown?.length ? ` Não conheço ${c.unknown.join(', ')}, então ficou de fora.` : ''}`, undo: () => remove('meals', row.id) };
    }
    case 'projeto': {
      const row = put('projectLogs', { projectId: c.projectId, stepId: null, date: today(), minutes: c.minutes });
      return { text: `${duration(c.minutes)} em ${c.name}.`, undo: () => remove('projectLogs', row.id) };
    }
    case 'feito': {
      const id = logId(c.key, c.date);
      put('taskLogs', { ...get('taskLogs', id), id, key: c.key, date: c.date, done: true, doneAt: new Date().toISOString() });
      return { text: `${c.title} está feita.`, undo: () => patch('taskLogs', id, { done: false, doneAt: null }) };
    }
    default: return addTask(c.draft);
  }
}

/** Sugestão da IA ({ title, date, start, minutes, effort }) no formato completo de tarefa. */
export const toDraft = (t) => ({ title: t.title, area: guessArea(t.title) || 'outro', effort: t.effort || 'medio', minutes: t.minutes, start: t.start || '', days: [], date: t.date && t.date >= today() ? t.date : today(), since: null, note: '' });

export function addTask(draft) {
  if (!checkFit(draft, db(), profile()).ok) return { draft };
  const row = put('tasks', { ...draft, effort: draft.effort || AREAS[draft.area].effort });
  return { text: `${draft.title} entrou ${draft.days.length ? 'na sua semana' : `na agenda de ${relativeDay(draft.date)}`}.`, undo: () => remove('tasks', row.id) };
}

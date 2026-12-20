// Registro de horas num projeto. Usado em Projetos, em Hoje e pela conversa.

import { tr } from '../i18n.js';
import { html, toast, useState } from '../ui.js';
import { db, patch, put, remove } from '../store.js';
import { duration, today } from '../domain/dates.js';
import { currentStep } from '../domain/projects.js';
import { Sheet } from './Sheet.js';
import { DurationField, Select, Switch, Text } from './Form.js';

/** Marca ou desmarca uma etapa. Fechar a última conclui o projeto. */
export function setStep(project, stepId, done) {
  const steps = project.steps.map((s) => (s.id === stepId ? { ...s, done, doneOn: done ? today() : null } : s));
  const complete = steps.every((s) => s.done);
  return patch('projects', project.id, {
    steps, status: complete ? 'concluido' : project.status === 'concluido' ? 'ativo' : project.status, finishedOn: complete ? today() : null,
  });
}

const workedOn = (projectId, date) => db().projectLogs.filter((l) => l.projectId === projectId && l.date === date).reduce((sum, l) => sum + l.minutes, 0);

export function logWork(project, { stepId, minutes, date = today() }) {
  const row = put('projectLogs', { projectId: project.id, stepId: stepId || null, date, minutes });
  const total = workedOn(project.id, date);
  const plan = project.hoursPerDay * 60;
  const text = date === today() && total > plan * 1.25 && total - plan >= 30
    ? tr`Trabalho registrado: ${duration(minutes)}. Você já passou do plano de hoje, então pode parar sem culpa.`
    : tr`Trabalho registrado: ${duration(minutes)}`;
  toast(text, { action: tr('Desfazer'), onAction: () => remove('projectLogs', row.id) });
  return row;
}

export function WorkSheet({ project, minutes = null, date = today(), onClose, onSaved }) {
  const step = currentStep(project);
  const [time, setTime] = useState(minutes || Math.max(15, Math.round(project.hoursPerDay * 60)));
  const [stepId, setStepId] = useState(step?.id || project.steps.at(-1)?.id || '');
  const [done, setDone] = useState(false);
  const [day, setDay] = useState(date);
  const save = () => {
    logWork(project, { stepId, minutes: time, date: day });
    if (done && stepId) setStep(project, stepId, true);
    onSaved?.();
    onClose();
  };
  return html`<${Sheet} color=${project.color || 'azul'} title=${project.name} onClose=${onClose} footer=${html`<button class="btn wide" disabled=${!day || day > today()} onClick=${save}>Registrar ${duration(time)}</button>`}>
    <${DurationField} label="Quanto tempo você trabalhou" value=${time} onChange=${setTime} max=${960} />
    <${Select} label="Em qual etapa" value=${stepId} onChange=${setStepId} options=${project.steps.map((s) => [s.id, s.done ? tr`${s.name} (feita)` : s.name])} />
    <${Switch} label="Terminei esta etapa" checked=${done} onChange=${setDone} />
    <${Text} label="Dia" type="date" max=${today()} value=${day} onChange=${setDay} />
  <//>`;
}

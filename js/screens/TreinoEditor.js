// Montar e editar fichas de treino. As peças também servem para conferir uma ficha enviada.

import { tr } from '../i18n.js';
import { html, confirmBox, num, toast, useState } from '../ui.js';
import { db, patch, profile, put } from '../store.js';
import { go, link } from '../router.js';
import { duration, today } from '../domain/dates.js';
import { checkFit, EFFORTS } from '../domain/energy.js';
import { EXERCISES, GROUPS, guessGroup, workoutMinutes } from '../domain/workouts.js';
import { Page } from '../components/Shell.js';
import { Sheet } from '../components/Sheet.js';
import { Icon } from '../components/Icon.js';
import { Panel, Tile } from '../components/Panel.js';
import { LimitNote } from '../components/Limit.js';
import { MediaField, MediaMarks } from '../components/Media.js';
import { Chips, DayPicker, NumberField, Segmented, Select, Stepper, Switch, Text } from '../components/Form.js';
import { partners } from '../domain/schedule.js';

/** 90 -> '1 min 30', 45 -> '45 s' */
export function restText(seconds) {
  const s = seconds ?? 60;
  if (s < 60) return `${s} s`;
  return s % 60 ? tr`${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`;
}

/** Séries, carga e descanso em etiquetas. */
export const Dose = ({ exercise: e }) => html`<span class="dose"><span class="tag">${e.sets} x ${e.reps}</span>${e.load > 0 && html`<span class="tag">${num(e.load, 1)} kg</span>`}<span class="meta"><${Icon} name="relogio" size=${16} />descanso de ${restText(e.rest)}</span></span>`;

const icon = html`<${Tile} icon="treinos" size=${46} />`;
const blankExercise = () => ({ name: '', group: '', sets: 3, reps: '10', load: 0, rest: 60, note: '', media: [] });
export const blankSheet = () => ({ name: '', days: [], start: '', effort: 'pesado', exercises: [] });

function ExerciseSheet({ value, onSave, onRemove, onClose }) {
  const [e, setE] = useState({ ...blankExercise(), ...value });
  const set = (changes) => setE((old) => ({ ...old, ...changes }));
  const rename = (name) => set({ name, group: guessGroup(name) || e.group });
  const footer = html`<div class="row">
    <button class="btn grow" disabled=${!e.name.trim() || !String(e.reps).trim()} onClick=${() => { onSave({ ...e, name: e.name.trim(), load: e.load || 0 }); onClose(); }}>Salvar exercício</button>
    ${onRemove && html`<button class="btn line" onClick=${() => { onRemove(); onClose(); }}>Tirar</button>`}
  </div>`;
  return html`<${Sheet} title=${value.name ? tr('Editar exercício') : tr('Novo exercício')} onClose=${onClose} footer=${footer} full=${true}>
    <${Text} label="Exercício" value=${e.name} onChange=${rename} list="exercicios" placeholder="Supino reto" />
    <datalist id="exercicios">${EXERCISES.map(([name]) => html`<option value=${tr(name)} />`)}</datalist>
    <${Select} label="Grupo muscular" value=${e.group} onChange=${(group) => set({ group })} options=${[['', tr('Não informar')], ...GROUPS.map((g) => [g, tr(g)])]} />
    <div class="cols">
      <${Stepper} label="Séries" value=${e.sets} onChange=${(sets) => set({ sets })} min=${1} max=${12} />
      <${Text} label="Repetições" value=${e.reps} onChange=${(reps) => set({ reps })} placeholder="8-12" />
    </div>
    <p class="hint">Vale número (10), faixa (8-12), pirâmide (12/10/8), tempo (30 s) ou falha.</p>
    <${NumberField} label="Carga" unit="kg" value=${e.load || null} onChange=${(load) => set({ load })} hint="Deixe vazio se for só com o peso do corpo." />
    <${Chips} label="Descanso entre as séries" value=${e.rest} onChange=${(rest) => set({ rest })} options=${[30, 45, 60, 90, 120, 180].map((s) => [s, restText(s)])} />
    <${Stepper} value=${e.rest} onChange=${(rest) => set({ rest })} step=${5} min=${0} max=${600} format=${restText} />
    <${MediaField} items=${e.media || []} name=${e.name} onChange=${(media) => set({ media })} />
    <${Text} label="Observação" area=${true} value=${e.note} onChange=${(note) => set({ note })} placeholder="Descer em 3 segundos, cotovelo fechado" />
  <//>`;
}

export function ExerciseList({ items, onChange }) {
  const [editing, setEditing] = useState(null);
  const move = (from, to) => {
    const next = [...items];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onChange(next);
  };
  const save = (exercise) => onChange(editing === items.length ? [...items, exercise] : items.map((e, i) => (i === editing ? exercise : e)));
  return html`<div class="stack-s">
    <ol class="exercises">
      ${items.map((e, i) => html`<li key=${i} class="exercise is-edit">
        <button class="exercise-head" onClick=${() => setEditing(i)}>
          <${Tile} letter=${String(i + 1)} size=${34} />
          <span class="grow"><b>${e.name}</b><${Dose} exercise=${e} /></span>
          <${MediaMarks} items=${e.media} />
        </button>
        <span class="exercise-move">
          <button class="iconbtn" aria-label=${tr`Subir ${e.name}`} disabled=${i === 0} onClick=${() => move(i, i - 1)}><span class="flip"><${Icon} name="baixo" size=${20} /></span></button>
          <button class="iconbtn" aria-label=${tr`Descer ${e.name}`} disabled=${i === items.length - 1} onClick=${() => move(i, i + 1)}><${Icon} name="baixo" size=${20} /></button>
        </span>
      </li>`)}
    </ol>
    <div><button class="btn line" onClick=${() => setEditing(items.length)}><${Icon} name="novo" size=${20} />Adicionar exercício</button></div>
    ${editing != null && html`<${ExerciseSheet} value=${items[editing] || blankExercise()} onSave=${save} onClose=${() => setEditing(null)}
      onRemove=${editing < items.length ? () => onChange(items.filter((_, i) => i !== editing)) : null} />`}
  </div>`;
}

export function fitOf(sheet, others = []) {
  if (!sheet.days.length) return { ok: true, problems: [], maxMinutes: Infinity };
  const workouts = [...db().workouts, ...others];
  // Quem reveza não soma no mesmo dia: a ficha entra no lugar da parceira.
  const turns = sheet.alternate ? partners(sheet, workouts).map((w) => `workout:${w.id}`) : [];
  return checkFit({ days: sheet.days, minutes: workoutMinutes(sheet), effort: sheet.effort, excludeKey: [...(sheet.id ? [`workout:${sheet.id}`] : []), ...turns] }, { ...db(), workouts }, profile());
}

/** "Treino B" ou "Treino B e Treino C". */
const namesOf = (list) => list.map((w) => w.name.trim() || tr('a outra ficha')).join(tr(' e '));

export function SheetMeta({ sheet, onChange, others = [] }) {
  const fit = fitOf(sheet, others);
  const mates = sheet.days.length ? partners(sheet, [...db().workouts, ...others]) : [];
  return html`
    <${DayPicker} label="Dias em que você faz" value=${sheet.days} onChange=${(days) => onChange({ days })} hint=${sheet.days.length ? '' : tr('Sem dia marcado, a ficha fica guardada e você começa quando quiser.')} />
    ${mates.length > 0 && html`<${Switch} label=${tr`Revezar com ${namesOf(mates)}`} checked=${Boolean(sheet.alternate)} onChange=${(alternate) => onChange({ alternate })}
      hint=${sheet.alternate ? tr('Nos dias em comum, uma ficha de cada vez: A, B, A numa semana e B, A, B na outra.') : tr('Desligado, as fichas caem juntas nos dias em comum.')} />`}
    <${Text} label="Horário" type="time" value=${sheet.start} onChange=${(start) => onChange({ start })} />
    <${Segmented} label="Esforço" value=${sheet.effort} onChange=${(effort) => onChange({ effort })} options=${Object.entries(EFFORTS).map(([key, e]) => [key, e.label])} />
    <p>Pelas séries e descansos, leva cerca de <b>${duration(workoutMinutes(sheet))}</b>.</p>
    ${sheet.days.length > 0 && html`<${LimitNote} fit=${fit} repeat=${true} onDropDays=${(days) => onChange({ days: sheet.days.filter((d) => !days.includes(d)) })} />`}`;
}

export function Editor({ workout }) {
  const [sheet, setSheet] = useState(() => ({ ...blankSheet(), ...workout }));
  const change = (changes) => setSheet((s) => ({ ...s, ...changes }));
  const ready = sheet.name.trim() && sheet.exercises.length && fitOf(sheet).ok;

  const save = () => {
    const saved = put('workouts', { ...sheet, name: sheet.name.trim(), since: sheet.since || today() });
    // Revezar é coisa de duas fichas: ligar numa liga nas parceiras dos mesmos dias.
    if (saved.alternate) for (const w of partners(saved, db().workouts)) if (!w.alternate) patch('workouts', w.id, { alternate: true });
    toast(tr('Ficha salva'));
    go('treinos', saved.id);
  };
  const archive = async () => {
    const ok = await confirmBox({ title: tr`Excluir ${workout.name}?`, text: tr('Os treinos que você já fez continuam no histórico.'), confirm: tr('Excluir ficha') });
    if (!ok) return;
    patch('workouts', workout.id, { archived: true });
    toast(tr('Ficha excluída'), { action: tr('Desfazer'), onAction: () => patch('workouts', workout.id, { archived: false }) });
    go('treinos');
  };

  const side = html`
    <${Panel} title="Quando"><${SheetMeta} sheet=${sheet} onChange=${change} /><//>
    <div class="stack-s">
      <button class="btn wide" disabled=${!ready} onClick=${save}>Salvar ficha</button>
      ${!sheet.name.trim() ? html`<p class="hint">Falta dar um nome à ficha.</p>` : !sheet.exercises.length && html`<p class="hint">Falta adicionar pelo menos um exercício.</p>`}
      ${workout && html`<button class="btn line wide" onClick=${archive}>Excluir ficha</button>`}
    </div>`;

  return html`<${Page} title=${workout ? tr('Editar ficha') : tr('Nova ficha')} icon=${icon} back=${[workout ? link('treinos', workout.id) : link('treinos'), workout ? workout.name : tr('Treinos')]} side=${side}>
    <${Text} label="Nome da ficha" value=${sheet.name} onChange=${(name) => change({ name })} placeholder="Treino A, peito e tríceps" />
    <section class="section"><h2 class="h2">Exercícios</h2><${ExerciseList} items=${sheet.exercises} onChange=${(exercises) => change({ exercises })} /></section>
  <//>`;
}

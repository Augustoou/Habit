// Montar, editar e importar fichas de treino.

import { tr } from '../i18n.js';
import { html, cls, confirmBox, num, toast, useState } from '../ui.js';
import { db, patch, profile, put } from '../store.js';
import { go, link } from '../router.js';
import { duration, today } from '../domain/dates.js';
import { checkFit, EFFORTS } from '../domain/energy.js';
import { EXERCISES, GROUPS, guessGroup, workoutMinutes } from '../domain/workouts.js';
import { importSheet } from '../ai/index.js';
import { Page } from '../components/Shell.js';
import { Sheet } from '../components/Sheet.js';
import { Icon } from '../components/Icon.js';
import { Panel, Tile } from '../components/Panel.js';
import { LimitNote } from '../components/Limit.js';
import { MediaField } from '../components/Media.js';
import { Chips, DayPicker, FileButton, NumberField, Segmented, Select, Stepper, Text } from '../components/Form.js';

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
const blankSheet = () => ({ name: '', days: [], start: '', effort: 'pesado', exercises: [] });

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

function ExerciseList({ items, onChange }) {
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
          ${e.media?.length > 0 && html`<${Icon} name=${e.media[0].type.startsWith('image/') ? 'foto' : 'video'} />`}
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

const fitOf = (sheet, others = []) => (sheet.days.length
  ? checkFit({ days: sheet.days, minutes: workoutMinutes(sheet), effort: sheet.effort, excludeKey: sheet.id ? `workout:${sheet.id}` : null }, { ...db(), workouts: [...db().workouts, ...others] }, profile())
  : { ok: true, problems: [], maxMinutes: Infinity });

function SheetMeta({ sheet, onChange, others }) {
  const fit = fitOf(sheet, others);
  return html`
    <${DayPicker} label="Dias em que você faz" value=${sheet.days} onChange=${(days) => onChange({ days })} hint=${sheet.days.length ? '' : tr('Sem dia marcado, a ficha fica guardada e você começa quando quiser.')} />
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

// ---------- importar ficha ----------

const EXAMPLE = tr('Segunda: peito e tríceps\nSupino reto 4x10 60kg desc 90s\nCrucifixo 3x12\nTríceps corda 4x12 desc 45s');

export function Importer() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  const [over, setOver] = useState(false);

  const read = async (input) => {
    setBusy(tr('Lendo a ficha'));
    try {
      const found = await importSheet({ ...input, onStatus: setBusy });
      if (!found.sheets.length) toast(tr('Não achei exercícios aí. Confira se aparecem séries e repetições, como 4x10.'));
      else setResult({ ...found, sheets: found.sheets.map((s) => ({ ...blankSheet(), ...s })) });
      if (found.text) setText(found.text);
    } catch (error) {
      toast(error.message || tr('Não consegui ler esse arquivo.'));
    }
    setBusy('');
  };

  if (result) return html`<${Review} result=${result} onBack=${() => setResult(null)} />`;

  const drop = (event) => {
    event.preventDefault();
    setOver(false);
    if (event.dataTransfer.files[0]) read({ file: event.dataTransfer.files[0] });
  };

  return html`<${Page} title="Enviar ficha" icon=${icon} lead="Foto, PDF ou texto. Você confere tudo antes de salvar." back=${[link('treinos'), tr('Treinos')]}>
    ${busy ? html`<div class="row" role="status"><span class="spin"></span><span class="strong">${busy}</span></div>` : html`
      <div class=${cls('dropzone', over && 'is-over')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${drop}>
        <${Tile} icon="subir" size=${56} />
        <p class="h2">Solte a ficha aqui</p>
        <p class="measure">O Habit separa exercício, séries, repetições, carga e descanso.</p>
        <div class="row">
          <${FileButton} accept="image/*,application/pdf,text/plain,.txt,.csv,.md" onFile=${(file) => read({ file })} class="btn"><${Icon} name="subir" size=${20} />Escolher foto ou PDF<//>
          <${FileButton} accept="image/*" capture="environment" onFile=${(file) => read({ file })} class="btn line only-touch"><${Icon} name="foto" size=${20} />Tirar foto<//>
        </div>
      </div>
      <div class="stack-s">
        <${Text} label="Ou cole o texto" area=${true} value=${text} onChange=${setText} placeholder=${EXAMPLE} rows=${8} />
        <div><button class="btn" disabled=${text.trim().length < 5} onClick=${() => read({ text })}>Ler ficha</button></div>
      </div>`}
  <//>`;
}

function Review({ result, onBack }) {
  const [sheets, setSheets] = useState(result.sheets);
  const [index, setIndex] = useState(0);
  const sheet = sheets[index];
  const change = (changes) => setSheets((list) => list.map((s, i) => (i === index ? { ...s, ...changes } : s)));
  const withoutThis = sheets.filter((_, i) => i !== index).map((s, i) => ({ ...s, id: `nova-${i}`, since: today() }));
  const ready = sheets.length && sheets.every((s, i) => s.name.trim() && s.exercises.length && fitOf(s, sheets.slice(0, i).map((o, j) => ({ ...o, id: `nova-${j}`, since: today() }))).ok);

  const save = () => {
    for (const s of sheets) put('workouts', { ...s, name: s.name.trim(), since: today() });
    toast(sheets.length > 1 ? tr`${sheets.length} fichas salvas` : tr('Ficha salva'));
    go('treinos');
  };
  const drop = () => {
    const rest = sheets.filter((_, i) => i !== index);
    if (!rest.length) { onBack(); return; }
    setSheets(rest);
    setIndex(0);
  };

  const side = html`
    <${Panel} title="Quando"><${SheetMeta} sheet=${sheet} onChange=${change} others=${withoutThis} /><//>
    <div class="stack-s">
      <button class="btn wide" disabled=${!ready} onClick=${save}>${sheets.length > 1 ? tr`Salvar as ${sheets.length} fichas` : tr('Salvar ficha')}</button>
      <button class="btn line wide" onClick=${onBack}>Voltar e tentar de novo</button>
    </div>`;

  return html`<${Page} title="Confira a ficha" icon=${icon} lead=${tr`${result.note} Toque num exercício para corrigir.`} side=${side}>
    ${sheets.length > 1 && html`<div class="chips" role="group" aria-label="Fichas encontradas">${sheets.map((s, i) => html`<button class="chip" key=${i} aria-pressed=${String(i === index)} onClick=${() => setIndex(i)}>${s.name}</button>`)}</div>`}
    <${Text} key=${`nome-${index}`} label="Nome da ficha" value=${sheet.name} onChange=${(name) => change({ name })} />
    <section class="section">
      <div class="section-head"><h2 class="h2">${sheet.exercises.length} exercícios</h2><button class="textbtn" onClick=${drop}>Descartar esta ficha</button></div>
      <${ExerciseList} key=${`lista-${index}`} items=${sheet.exercises} onChange=${(exercises) => change({ exercises })} />
    </section>
  <//>`;
}

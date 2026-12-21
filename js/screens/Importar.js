// Enviar o plano da academia: escolhe o arquivo, lê e mostra treino, comida e metas para conferir.

import { tr } from '../i18n.js';
import { html, cls, num, toast, useEffect, useRef, useState } from '../ui.js';
import { currentWeight, GOALS } from '../domain/body.js';
import { db, profile, put, saveMedia, saveProfile, uid } from '../store.js';
import { go, link } from '../router.js';
import { today } from '../domain/dates.js';
import { aiInfo, importPlan } from '../ai/index.js';
import { Page } from '../components/Shell.js';
import { Icon } from '../components/Icon.js';
import { Panel, Tile } from '../components/Panel.js';
import { MealPlanEditor } from '../components/MealPlan.js';
import { Chips, FileButton, NumberField, Segmented, Text } from '../components/Form.js';
import { blankSheet, ExerciseList, fitOf, SheetMeta } from './TreinoEditor.js';

const ACCEPT = 'image/*,application/pdf,text/plain,.pdf,.txt,.csv,.md';
const EXAMPLE = tr('Segunda: peito e tríceps\nSupino reto 4x10 60kg desc 90s\nCrucifixo 3x12\n\nCafé da manhã 7h: 2 ovos, 1 pão francês\n\nÁgua: 3 litros por dia\nObjetivo: ganhar massa');
const icon = html`<${Tile} icon="treinos" size=${46} />`;

/** Troca o número da foto pela imagem recortada do PDF. */
const withPhotos = (found) => found.sheets.map((s) => ({
  ...blankSheet(), ...s,
  exercises: s.exercises.map((e) => ({ ...e, media: (e.media || []).map((m) => (m.photo ? { id: `foto-${m.photo}-${uid()}`, type: 'image/jpeg', blob: found.photos[m.photo - 1] } : m)).filter((m) => m.type === 'youtube' || m.blob) })),
}));

export function Importer() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  const [over, setOver] = useState(false);
  const picker = useRef(null);

  // Quem tocou em "Enviar ficha" já cai na escolha do arquivo. Se o navegador não deixar, o botão está na tela.
  useEffect(() => {
    if (navigator.userActivation?.isActive) picker.current?.querySelector('input')?.click();
  }, []);

  const read = async (input) => {
    setBusy(tr('Lendo o arquivo'));
    try {
      const found = await importPlan({ ...input, onStatus: setBusy });
      if (!found.sheets.length && !found.meals.length && !Object.keys(found.goals).length) toast(tr`${found.note}Não achei treino, comida nem metas aí. Confira se a foto está nítida ou cole o texto.`);
      else setResult({ ...found, sheets: withPhotos(found), meals: found.meals.map((m) => ({ ...m, id: uid() })) });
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
    const files = [...event.dataTransfer.files];
    if (files.length) read({ files });
  };

  return html`<${Page} title="Enviar ficha" icon=${icon} lead="Treino, dieta ou os dois no mesmo arquivo. Você confere tudo antes de salvar." back=${[link('treinos'), tr('Treinos')]}>
    ${busy ? html`<div class="row" role="status"><span class="spin"></span><span class="strong">${busy}</span></div>` : html`
      <div ref=${picker} class=${cls('dropzone', over && 'is-over')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${drop}>
        <${Tile} icon="subir" size=${56} />
        <p class="h2">Escolha o arquivo da sua ficha</p>
        <p class="measure">Pode ser PDF, foto ou texto, e mais de um de uma vez. Exercícios e vídeos vão para Treinos, refeições e água para Comida, e o objetivo para Corpo.</p>
        <div class="row">
          <${FileButton} accept=${ACCEPT} multiple=${true} onFile=${(files) => read({ files })} class="btn"><${Icon} name="subir" size=${20} />Escolher arquivo<//>
          <${FileButton} accept="image/*" capture="environment" onFile=${(file) => read({ files: [file] })} class="btn line only-touch"><${Icon} name="foto" size=${20} />Tirar foto<//>
        </div>
      </div>
      ${!aiInfo().big && html`<p class="small mute">Sem IA na nuvem, o Habit lê bem texto digitado e impresso. Para letra de mão e arquivos bagunçados, <a href=${link('ajustes', 'ia')}>ligue uma IA</a>. Há opções grátis.</p>`}
      <div class="stack-s">
        <${Text} label="Ou cole o texto" area=${true} value=${text} onChange=${setText} placeholder=${EXAMPLE} rows=${8} />
        <div><button class="btn" disabled=${text.trim().length < 5} onClick=${() => read({ text })}>Ler texto</button></div>
      </div>`}
  <//>`;
}

/** Guarda as fotos do PDF no banco e devolve a ficha pronta para salvar. */
async function keepPhotos(sheet) {
  const exercises = [];
  for (const e of sheet.exercises) {
    const media = [];
    for (const m of e.media || []) media.push(m.blob ? await saveMedia(new File([m.blob], `${e.name}.jpg`, { type: 'image/jpeg' })) : m);
    exercises.push({ ...e, media });
  }
  return { ...sheet, exercises };
}

function Review({ result, onBack }) {
  const me = profile();
  const [sheets, setSheets] = useState(result.sheets);
  const [index, setIndex] = useState(0);
  const [meals, setMeals] = useState(result.meals);
  const [goals, setGoals] = useState(result.goals);
  const [replace, setReplace] = useState(true);
  const [saving, setSaving] = useState(false);

  const asSaved = (list) => list.map((s, i) => ({ ...s, id: `nova-${i}`, since: today() }));
  const bad = sheets.find((s, i) => !s.name.trim() || !s.exercises.length || !fitOf(s, asSaved(sheets.slice(0, i))).ok);
  const aims = Object.fromEntries(Object.entries(goals).filter(([, v]) => v));
  const something = sheets.length || meals.length || Object.keys(aims).length;

  const save = async () => {
    setSaving(true);
    try {
      const ready = [];
      for (const s of sheets) ready.push(await keepPhotos(s));
      for (const s of ready) put('workouts', { ...s, name: s.name.trim(), since: today() });
    } catch {
      toast(tr('Não consegui guardar as fotos. Pode faltar espaço no aparelho.'));
      setSaving(false);
      return;
    }
    const changes = {};
    if (meals.length) changes.mealPlan = replace ? meals : [...(me.mealPlan || []), ...meals];
    if (aims.water) changes.waterGoal = aims.water;
    if (aims.kcal) changes.kcalGoal = aims.kcal;
    if (aims.protein) changes.proteinGoal = aims.protein;
    if (aims.goal) changes.goal = aims.goal;
    if (aims.targetWeight) changes.targetWeight = aims.targetWeight;
    // Quem desligou Treinos ou Comida no cadastro volta a ver a parte que acabou de preencher.
    const needs = [sheets.length && 'treinos', (meals.length || aims.water || aims.kcal || aims.protein) && 'comida'].filter(Boolean);
    if (me.areas) changes.areas = [...new Set([...me.areas, ...needs])];
    if (Object.keys(changes).length) saveProfile(changes);

    const places = [sheets.length && tr('Treinos'), needs.includes('comida') && tr('Comida e água'), (aims.goal || aims.targetWeight) && tr('Corpo')].filter(Boolean);
    toast(tr`Salvo em ${places.join(', ')}`);
    go(sheets.length ? 'treinos' : needs.includes('comida') ? 'comida' : 'corpo');
  };

  const side = html`
    ${Object.keys(result.goals).length > 0 && html`<${Aims} found=${result.goals} goals=${goals} onChange=${(changes) => setGoals({ ...goals, ...changes })} />`}
    <div class="stack-s">
      <button class="btn wide" disabled=${!something || bad || saving} onClick=${save}>${saving ? tr('Salvando') : tr('Salvar tudo')}</button>
      ${bad && html`<p class="hint">Falta acertar ${bad.name.trim() || tr('uma ficha sem nome')}: confira os exercícios e os dias.</p>`}
      <button class="btn line wide" onClick=${onBack}>Voltar e tentar de novo</button>
    </div>`;

  return html`<${Page} title="Confira o que foi lido" icon=${icon} lead=${tr`${result.note} Toque em qualquer item para corrigir.`} side=${side}>
    ${sheets.length > 0 && html`<${Workouts} sheets=${sheets} index=${index} setIndex=${setIndex} setSheets=${setSheets} asSaved=${asSaved} />`}
    ${result.meals.length > 0 && html`<${Panel} color="verde" plain=${true} icon="comida" title="Plano alimentar" note=${tr('vai para Comida')}>
      <${MealPlanEditor} meals=${meals} onChange=${setMeals} />
      ${me.mealPlan?.length > 0 && html`<${Segmented} label="Você já tem um plano salvo" value=${replace} onChange=${setReplace} options=${[[true, tr('Trocar pelo novo')], [false, tr('Juntar os dois')]]} />`}
    <//>`}
  <//>`;
}

function Workouts({ sheets, index, setIndex, setSheets, asSaved }) {
  const sheet = sheets[index];
  const change = (changes) => setSheets(sheets.map((s, i) => {
    if (i === index) return { ...s, ...changes };
    // Revezar liga e desliga junto nas fichas que dividem algum dia com esta.
    const shares = s.days.some((d) => (changes.days || sheet.days).includes(d));
    return 'alternate' in changes && shares ? { ...s, alternate: changes.alternate } : s;
  }));
  const drop = () => { setSheets(sheets.filter((_, i) => i !== index)); setIndex(0); };
  return html`<${Panel} plain=${true} icon="treinos" title="Treino" note=${tr('vai para Treinos')}>
    ${sheets.length > 1 && html`<div class="chips" role="group" aria-label="Fichas encontradas">${sheets.map((s, i) => html`<button class="chip" key=${i} aria-pressed=${String(i === index)} onClick=${() => setIndex(i)}>${s.name}</button>`)}</div>`}
    <${Text} key=${`nome-${index}`} label="Nome da ficha" value=${sheet.name} onChange=${(name) => change({ name })} />
    <div class="between"><h3 class="strong">${sheet.exercises.length === 1 ? tr('1 exercício') : tr`${sheet.exercises.length} exercícios`}</h3><button class="textbtn" onClick=${drop}>Descartar esta ficha</button></div>
    <${ExerciseList} key=${`lista-${index}`} items=${sheet.exercises} onChange=${(exercises) => change({ exercises })} />
    <${SheetMeta} sheet=${sheet} onChange=${change} others=${asSaved(sheets.filter((_, i) => i !== index))} />
  <//>`;
}

/** As metas escritas no arquivo. Campo vazio não muda o que a pessoa já tinha. */
function Aims({ found, goals, onChange }) {
  const weight = currentWeight(db(), profile());
  return html`<${Panel} color="ciano" plain=${true} icon="alvo" title="Metas">
    ${'water' in found && html`<${NumberField} label="Água por dia" unit="ml" value=${goals.water} onChange=${(water) => onChange({ water })} />`}
    ${'kcal' in found && html`<${NumberField} label="Calorias por dia" unit="kcal" value=${goals.kcal} onChange=${(kcal) => onChange({ kcal })} />`}
    ${'protein' in found && html`<${NumberField} label="Proteína por dia" unit="g" value=${goals.protein} onChange=${(protein) => onChange({ protein })} />`}
    ${'goal' in found && html`<${Chips} label="Objetivo" value=${goals.goal} onChange=${(goal) => onChange({ goal })} options=${Object.entries(GOALS).map(([k, g]) => [k, g.label])} />`}
    ${'targetWeight' in found && html`<${NumberField} label="Peso desejado" unit="kg" value=${goals.targetWeight} hint=${weight ? tr`Hoje: ${num(weight, 1)} kg` : ''} onChange=${(targetWeight) => onChange({ targetWeight })} />`}
    <p class="small mute">Deixe em branco o que não quiser mudar.</p>
  <//>`;
}

// Plano alimentar: o que comer em cada refeição, com um toque para registrar.

import { tr } from '../i18n.js';
import { html, num, toast, useState } from '../ui.js';
import { db, profile, put, remove, saveProfile, uid } from '../store.js';
import { link } from '../router.js';
import { today, weekday } from '../domain/dates.js';
import { mealTotals } from '../domain/foods.js';
import { mealItems, mealKind, mealsFor, planFood } from '../domain/plan.js';
import { Icon } from './Icon.js';
import { Panel } from './Panel.js';
import { Sheet } from './Sheet.js';
import { DayPicker, Text } from './Form.js';

const totalsOf = (meal) => mealTotals(mealItems(meal));
const foodsText = (meal) => meal.foods.map((f) => f.text).join(', ');
const eaten = (meal, date) => db().meals.find((m) => m.date === date && m.planId === meal.id);

function eat(meal, date) {
  const items = mealItems(meal);
  const row = put('meals', { date, planId: meal.id, name: mealKind(meal, new Date().getHours()), items, ...mealTotals(items) });
  toast(tr`${meal.name}: ${num(row.kcal)} kcal registradas`, { action: tr('Desfazer'), onAction: () => remove('meals', row.id) });
}

/** Uma refeição: nome, horário e alimentos. `onOpen` abre a correção e `action` é o que vai à direita. */
function Meal({ meal, onOpen, action }) {
  const { kcal, protein } = totalsOf(meal);
  const missing = meal.foods.filter((f) => f.missing);
  const text = html`<span class="grow">
    <span class="strong">${meal.name}${meal.time ? tr`, às ${meal.time}` : ''}</span>
    <span class="small" style="display:block">${foodsText(meal)}</span>
    <span class="small mute" style="display:block">${num(kcal)} kcal, ${num(protein)} g de proteína${missing.length ? tr`. Sem contar ${missing.map((f) => f.text).join(', ')}` : ''}</span>
    ${meal.note && html`<span class="small mute" style="display:block">${meal.note}</span>`}
  </span>`;
  return html`<li><div class="item">
    ${onOpen ? html`<button type="button" class="item" aria-label=${tr`Corrigir ${meal.name}`} onClick=${onOpen}>${text}</button>` : text}
    ${action}
  </div></li>`;
}

/** Lista com correção ao tocar. Usada na conferência do arquivo e na edição do plano. */
export function MealPlanEditor({ meals, onChange }) {
  const [open, setOpen] = useState(null);
  return html`<div class="stack-s">
    <ul class="list">${meals.map((m, i) => html`<${Meal} key=${m.id || i} meal=${m} onOpen=${() => setOpen(i)} action=${html`<${Icon} name="editar" size=${18} />`} />`)}</ul>
    <div><button type="button" class="btn line small" onClick=${() => setOpen(meals.length)}><${Icon} name="novo" size=${18} />Adicionar refeição</button></div>
    ${open != null && html`<${MealForm} value=${meals[open]} onClose=${() => setOpen(null)}
      onSave=${(meal) => onChange(open < meals.length ? meals.map((m, i) => (i === open ? meal : m)) : [...meals, meal])}
      onRemove=${open < meals.length ? () => onChange(meals.filter((_, i) => i !== open)) : null} />`}
  </div>`;
}

function MealForm({ value, onSave, onRemove, onClose }) {
  const [form, setForm] = useState(() => ({ name: value?.name || '', time: value?.time || '', days: value?.days || [], note: value?.note || '', foods: (value?.foods || []).map((f) => f.text).join('\n') }));
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const lines = form.foods.split('\n').map((l) => l.trim()).filter(Boolean);
  const save = () => {
    // O alimento que não mudou fica como estava, com o valor que a IA tiver estimado.
    const foods = lines.map((text) => value?.foods.find((f) => f.text === text) || planFood(text));
    onSave({ ...value, ...form, id: value?.id || uid(), name: form.name.trim(), foods });
    onClose();
  };
  return html`<${Sheet} color="verde" title=${value ? tr('Corrigir refeição') : tr('Nova refeição')} onClose=${onClose} footer=${html`<div class="row">
      <button class="btn grow" disabled=${!form.name.trim() || !lines.length} onClick=${save}>Salvar refeição</button>
      ${onRemove && html`<button class="btn line" onClick=${() => { onRemove(); onClose(); }}>Tirar</button>`}</div>`}>
    <div class="cols">
      <${Text} label="Nome da refeição" value=${form.name} onChange=${(name) => set({ name })} placeholder="Café da manhã" />
      <${Text} label="Horário" type="time" value=${form.time} onChange=${(time) => set({ time })} />
    </div>
    <${Text} label="O que comer, um por linha" area=${true} rows=${6} value=${form.foods} onChange=${(foods) => set({ foods })} placeholder=${tr('2 ovos\n1 pão francês')} />
    <${DayPicker} value=${form.days} onChange=${(days) => set({ days })} hint="Sem dia marcado, vale para todos." />
    <${Text} label="Observação" area=${true} rows=${2} value=${form.note} onChange=${(note) => set({ note })} />
  <//>`;
}

/** O plano do dia. Com `next`, mostra só a próxima refeição que falta. */
export function MealPlanPanel({ date, next = false }) {
  const [editing, setEditing] = useState(null);
  const plan = profile().mealPlan || [];
  const meals = mealsFor(plan, weekday(date));
  const left = meals.filter((m) => !eaten(m, date));
  const button = (m) => (eaten(m, date) ? html`<span class="tag"><${Icon} name="ok" size=${16} />Feito</span>`
    : html`<button type="button" class="btn small" aria-label=${tr`Registrar ${m.name}`} disabled=${date > today()} onClick=${() => eat(m, date)}>Comi</button>`);

  if (next) return left.length ? html`<ul class="list"><${Meal} meal=${left[0]} action=${button(left[0])} /></ul>` : null;
  if (!plan.length) {
    return html`<${Panel} plain=${true} icon="comida" title="Plano alimentar"><p>Tem um cardápio da academia ou do nutricionista? Envie o arquivo e as refeições aparecem aqui, prontas para registrar.</p>
      <div><a class="btn line" href=${link('treinos', 'importar')}><${Icon} name="subir" size=${20} />Enviar plano</a></div><//>`;
  }
  const save = () => { saveProfile({ mealPlan: editing }); toast(tr('Plano alimentar atualizado')); setEditing(null); };
  return html`<${Panel} plain=${true} icon="comida" title="Plano alimentar" note=${meals.length ? tr`${meals.length - left.length} de ${meals.length}` : ''}>
    ${meals.length ? html`<ul class="list">${meals.map((m) => html`<${Meal} key=${m.id} meal=${m} action=${button(m)} />`)}</ul>` : html`<p class="mute">Nenhuma refeição do plano neste dia.</p>`}
    <div class="row"><button type="button" class="textbtn" onClick=${() => setEditing(plan)}>Editar plano</button><a class="textbtn" href=${link('treinos', 'importar')}>Enviar outro arquivo</a></div>
    ${editing && html`<${Sheet} color="verde" title="Plano alimentar" full=${true} onClose=${() => setEditing(null)} footer=${html`<button class="btn wide" onClick=${save}>Salvar plano</button>`}>
      <${MealPlanEditor} meals=${editing} onChange=${setEditing} /><//>`}
  <//>`;
}

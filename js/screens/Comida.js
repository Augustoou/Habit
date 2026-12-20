// Comida e água: o que entrou no dia, de onde vieram as calorias e a semana em barras.

import { tr } from '../i18n.js';
import { html, num, toast, upper, useNow, useState } from '../ui.js';
import { db, profile, remove, saveProfile } from '../store.js';
import { link } from '../router.js';
import { addDays, dayFrom, relativeDay, today, weekKeys } from '../domain/dates.js';
import { dailyGoals, weekCalories } from '../domain/body.js';
import { DayNav, Page } from '../components/Shell.js';
import { Meter, Panel, Tile } from '../components/Panel.js';
import { Bar } from '../components/Bars.js';
import { BarChart } from '../components/Charts.js';
import { Sheet } from '../components/Sheet.js';
import { CaloriesBar, FoodForm, MACROS, MealList, MealSheet, mealsOn, WaterPanel, waterOn } from '../components/Care.js';
import { NumberField, Stepper } from '../components/Form.js';
import { MealPlanPanel } from '../components/MealPlan.js';

const sum = (list, pick) => list.reduce((total, item) => total + (pick(item) || 0), 0);

export default function Comida({ route }) {
  const now = useNow();
  const date = dayFrom(route.id, today());
  const [open, setOpen] = useState(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const goals = dailyGoals(db(), profile(), date);
  const meals = mealsOn(date);
  const left = goals.kcal - sum(meals, (m) => m.kcal);
  const past = date < today();

  const actions = html`<${DayNav} prev=${link('comida', addDays(date, -1))} next=${past && link('comida', addDays(date, 1))} now=${past && link('comida')} />
    <button class="btn line" onClick=${() => setGoalsOpen(true)}>Mudar metas</button>`;
  const title = left > 50 ? tr`Ainda cabem ${num(left)} kcal` : left < -150 ? tr`Passou ${num(-left)} kcal da meta` : tr('Você chegou na meta');

  return html`<${Page} title="Comida e água" lead=${upper(relativeDay(date))} icon=${html`<${Tile} icon="comida" size=${46} />`} actions=${actions} side=${html`<${Water} date=${date} goal=${goals.water} />`}>
    <${Meter} label="Calorias do dia" value=${num(goals.kcal - left)} unit="kcal" title=${title} text=${left < -150 ? tr('Um dia não muda nada sozinho. A média da semana é que conta.') : tr`Meta de ${num(goals.kcal)} kcal`}>
      <${CaloriesBar} meals=${meals} goal=${goals.kcal} height=${34} />
      <ul class="macros">${MACROS.map(([key, name, color]) => {
    const grams = sum(meals, (m) => m[key]);
    return html`<li key=${key} data-c=${color}><div class="between"><b>${name}</b><span>${num(grams)} de ${num(goals[key])} g</span></div><${Bar} value=${(grams / goals[key]) * 100} label=${name} /></li>`;
  })}</ul>
    <//>
    <${MealPlanPanel} date=${date} />
    <${Panel} plain=${true} title="Refeições">
      <${FoodForm} date=${date} now=${now} />
      ${meals.length ? html`<${MealList} date=${date} onOpen=${setOpen} />` : html`<p class="mute">Escreva o que comeu com a quantidade, do jeito que falaria.</p>`}
    <//>
    <${Panel} plain=${true} title="Calorias da semana">
      <${BarChart} items=${weekCalories(db(), date).map((d) => ({ date: d.date, value: d.kcal }))} target=${goals.kcal} unit="kcal" label="Calorias por dia" />
      <p class="small mute">Valores por 100 g da tabela TACO, da Unicamp. ${goals.estimated && html`A meta é uma média. Informe peso, altura e idade em <a href=${link('corpo')}>Corpo</a> para ter a sua.`}</p>
    <//>
    ${open && html`<${MealSheet} meal=${open} onClose=${() => setOpen(null)} />`}
    ${goalsOpen && html`<${GoalSheet} onClose=${() => setGoalsOpen(false)} />`}
  <//>`;
}

function Water({ date, goal }) {
  const last = db().water.filter((w) => w.date === date).sort((a, b) => b.createdAt - a.createdAt)[0];
  const missing = Math.ceil((goal - waterOn(date)) / profile().cup);
  return html`
    <${WaterPanel} date=${date} goal=${goal}>
      <div class="between">
        <span class="strong">${missing > 0 ? `${missing === 1 ? tr('Falta 1 copo') : tr`Faltam ${missing} copos`}` : tr('Meta batida')}</span>
        ${last && html`<button class="textbtn" onClick=${() => toast(tr`${num(last.ml)} ml retirados`, { action: tr('Desfazer'), onAction: remove('water', last.id) })}>Tirar o último</button>`}
      </div>
    <//>
    <${Panel} color="ciano" plain=${true} title="Água da semana">
      <${BarChart} items=${weekKeys(date).map((day) => ({ date: day, value: waterOn(day) / 1000 }))} target=${goal / 1000} unit="L" digits=${1} height=${190} label="Litros por dia" />
    <//>`;
}

function GoalSheet({ onClose }) {
  const me = profile();
  const auto = dailyGoals(db(), { ...me, waterGoal: null, kcalGoal: null, proteinGoal: null });
  const [form, setForm] = useState({ waterGoal: me.waterGoal, kcalGoal: me.kcalGoal, proteinGoal: me.proteinGoal, cup: me.cup });
  const set = (changes) => setForm({ ...form, ...changes });
  const save = () => { saveProfile({ ...form, waterGoal: form.waterGoal || null, kcalGoal: form.kcalGoal || null, proteinGoal: form.proteinGoal || null }); toast(tr('Metas atualizadas')); onClose(); };
  return html`<${Sheet} title="Suas metas" onClose=${onClose} footer=${html`<button class="btn wide" onClick=${save}>Salvar metas</button>`}>
    <p>Deixe em branco para o Habit calcular pelo seu peso, idade e treino.</p>
    <${NumberField} label="Água" unit="ml" value=${form.waterGoal} onChange=${(waterGoal) => set({ waterGoal })} hint=${tr`Calculado: ${num(auto.water)} ml`} />
    <${NumberField} label="Calorias" unit="kcal" value=${form.kcalGoal} onChange=${(kcalGoal) => set({ kcalGoal })} hint=${tr`Calculado: ${num(auto.kcal)} kcal`} />
    <${NumberField} label="Proteína" unit="g" value=${form.proteinGoal} onChange=${(proteinGoal) => set({ proteinGoal })} hint=${tr`Calculado: ${num(auto.protein)} g`} />
    <${Stepper} label="Tamanho do seu copo" value=${form.cup} onChange=${(cup) => set({ cup })} step=${50} min=${100} max=${1000} format=${(v) => `${v} ml`} />
  <//>`;
}

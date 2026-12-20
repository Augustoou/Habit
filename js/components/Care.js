// Água, comida e sono. As mesmas peças aparecem em Hoje e nas telas próprias.

import { html, num, toast, useState } from '../ui.js';
import { db, profile, put, remove } from '../store.js';
import { lang, tr } from '../i18n.js';
import { link } from '../router.js';
import { duration, today } from '../domain/dates.js';
import { findFood, MEALS, mealNameAt, mealTotals, parseMeal, searchFoods } from '../domain/foods.js';
import { QUALITY, sleepMinutes } from '../domain/sleep.js';
import { aiInfo, estimateFood } from '../ai/index.js';
import { Icon } from './Icon.js';
import { Panel } from './Panel.js';
import { Bar, SegBar } from './Bars.js';
import { Sheet } from './Sheet.js';
import { MealPlanPanel } from './MealPlan.js';
import { Chips, FileButton, NumberField, Segmented, Text } from './Form.js';

const sum = (list, pick) => list.reduce((total, item) => total + (pick(item) || 0), 0);
export const liters = (ml) => num(ml / 1000, 2);

// ---------- água ----------

export const waterOn = (date) => sum(db().water.filter((w) => w.date === date), (w) => w.ml);

export function drink(date, ml) {
  const row = put('water', { date, ml });
  toast(tr`${num(ml)} ml de água`, { action: tr('Desfazer'), onAction: () => remove('water', row.id) });
}

/** Um copo desenhado para cada copo da meta, enchendo conforme a pessoa bebe. */
export function WaterPanel({ date, goal, href, children }) {
  const total = waterOn(date);
  const { cup } = profile();
  const cups = Array.from({ length: Math.ceil(goal / cup) }, (_, i) => Math.max(0, Math.min(1, (total - i * cup) / Math.min(cup, goal - i * cup))));
  return html`<${Panel} color="ciano" icon="agua" title="Água" href=${href} note=${tr`${liters(total)} de ${liters(goal)} L`}>
    <div class="cups" role="img" aria-label=${tr`${liters(total)} de ${liters(goal)} litros`}>${cups.map((fill, i) => html`<i key=${i}><b style=${`height:${fill * 100}%`}></b></i>`)}</div>
    <div class="row">
      <button class="btn grow" onClick=${() => drink(date, cup)}>Bebi ${num(cup)} ml</button>
      <button class="btn line" onClick=${() => drink(date, 500)}>500 ml</button>
    </div>
    ${children}
  <//>`;
}

// ---------- comida ----------

export const mealsOn = (date) => db().meals.filter((m) => m.date === date);

/** Último pedaço do texto, o que a pessoa está digitando agora. */
const lastPart = (text) => text.split(lang === 'en' ? /,|;|\n|\s+and\s+|\s+with\s+/i : /,|;|\n|\s+e\s+|\s+com\s+/i).at(-1);

export function FoodForm({ date, now }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const info = aiInfo();
  const part = lastPart(text).replace(/^[\s\d.,]*(?:g|ml|kg|oz)?\s*(?:(?:de|of)\s+)?/i, '').trim();
  const hints = part.length >= 3 && !findFood(part) ? searchFoods(part, 4) : [];

  const save = (items, rest = '') => {
    const totals = mealTotals(items);
    const row = put('meals', { date, name: mealNameAt(now.getHours()), items, ...totals });
    setText(rest);
    toast(rest ? tr`${num(totals.kcal)} kcal. Faltou reconhecer: ${rest}` : tr`${num(totals.kcal)} kcal registradas`, { action: tr('Desfazer'), onAction: () => remove('meals', row.id) });
  };

  const submit = async (event) => {
    event.preventDefault();
    const { items, unknown } = parseMeal(text);
    if (!unknown.length) { if (items.length) save(items); return; }
    if (info.big) {
      setBusy(tr`${info.name} está calculando ${unknown.join(', ')}`);
      try { save([...items, ...await estimateFood({ text: unknown.join(', ') })]); } catch (error) { toast(error.message); if (items.length) save(items, unknown.join(', ')); }
      setBusy('');
      return;
    }
    // Sem IA, o que não foi entendido volta para o campo, para a pessoa escrever de outro jeito.
    if (items.length) save(items, unknown.join(', '));
    else toast(tr`Não conheço "${unknown.join(', ')}". Tente outro nome ou toque numa refeição para pôr as calorias à mão.`);
  };

  const photo = async (file) => {
    setBusy(tr`${info.name} está olhando o prato`);
    try { save(await estimateFood({ file, text })); } catch (error) { toast(error.message); }
    setBusy('');
  };

  return html`<div class="stack-s">
    <form class="quick" onSubmit=${submit}>
      <label><span class="sr">O que você comeu</span>
        <input class="input" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="2 ovos e 1 pão francês" autocomplete="off" enterkeyhint="done" /></label>
      <button class="send" aria-label="Registrar refeição" disabled=${!text.trim() || busy}><${Icon} name="novo" /></button>
    </form>
    ${hints.length > 0 && html`<div class="chips">${hints.map((f) => html`<button type="button" class="chip" key=${f.name} onClick=${() => setText(`${text.slice(0, text.length - part.length)}${tr(f.name)}`)}>${tr(f.name)}</button>`)}</div>`}
    ${busy && html`<div class="row" role="status"><span class="spin"></span><span class="grow">${busy}</span></div>`}
    ${info.big && !busy && html`<div><${FileButton} accept="image/*" capture="environment" class="textbtn" onFile=${photo}><${Icon} name="foto" size=${20} />Registrar por foto do prato<//></div>`}
  </div>`;
}

export function MealList({ date, onOpen }) {
  const meals = [...mealsOn(date)].sort((a, b) => MEALS.indexOf(a.name) - MEALS.indexOf(b.name) || a.createdAt - b.createdAt);
  if (!meals.length) return null;
  return html`<ul class="list">${meals.map((m) => html`<li key=${m.id}><button class="item" onClick=${() => onOpen(m)}>
    <span class="grow"><span class="strong">${tr(m.name)}, ${num(m.kcal)} kcal</span><span class="small mute" style="display:block">${m.items.map((i) => `${tr(i.name)}${i.grams ? ` ${num(i.grams)} g` : ''}`).join(', ')}</span></span>
    <${Icon} name="abrir" size=${18} />
  </button></li>`)}</ul>`;
}

/** Os três nutrientes, sempre na mesma cor: [chave, nome, cor, calorias por grama]. */
export const MACROS = [['protein', tr('Proteína'), 'vermelho', 4], ['carbs', tr('Carboidrato'), 'amarelo', 4], ['fat', tr('Gordura'), 'azul', 9]];

/** Barra de calorias do dia, pintada com o nutriente de onde cada parte veio. */
export function CaloriesBar({ meals, goal, height = 22 }) {
  const kcal = sum(meals, (m) => m.kcal);
  const parts = MACROS.map(([key, name, color, weight]) => {
    const size = sum(meals, (m) => m[key]) * weight;
    return { key, size, color, fill: 1, title: `${name}: ${num(size)} kcal` };
  });
  const known = sum(parts, (p) => p.size);
  // Alimento posto à mão pode ter só calorias: essa parte aparece em cinza, sem inventar o nutriente.
  if (kcal > known * 1.08 + 10) parts.push({ key: 'outros', size: kcal - known, color: 'cinza', fill: 1, title: tr`Sem detalhe: ${num(kcal - known)} kcal` });
  return html`<${SegBar} height=${height} parts=${parts.filter((p) => p.size > 0)} free=${Math.max(0, goal - Math.max(kcal, known))} label=${tr`${num(kcal)} de ${num(goal)} calorias`} />`;
}

export function FoodPanel({ date, goals, now, href }) {
  const [open, setOpen] = useState(null);
  const meals = mealsOn(date);
  return html`<${Panel} color="verde" icon="comida" title="Comida" href=${href} note=${tr`${num(sum(meals, (m) => m.kcal))} de ${num(goals.kcal)} kcal`}>
    <${CaloriesBar} meals=${meals} goal=${goals.kcal} />
    ${meals.length > 0 && html`<div class="legend">${MACROS.map(([key, name, color]) => html`<span key=${key}><i class="dot" data-c=${color}></i>${name} ${num(sum(meals, (m) => m[key]))} g</span>`)}</div>`}
    <${MealPlanPanel} date=${date} next=${true} />
    <${FoodForm} date=${date} now=${now} />
    <${MealList} date=${date} onOpen=${setOpen} />
    ${goals.estimated && html`<p class="small mute">A meta é uma média. Informe peso, altura e idade em <a href=${link('corpo')}>Corpo</a> para ter a sua.</p>`}
    ${open && html`<${MealSheet} meal=${open} onClose=${() => setOpen(null)} />`}
  <//>`;
}

/** Corrigir uma refeição: trocar gramas, tirar itens ou pôr um alimento à mão. */
export function MealSheet({ meal, onClose }) {
  const [name, setName] = useState(meal.name);
  // `base` guarda o valor por grama do item original, para a conta acompanhar a nova quantidade.
  const [items, setItems] = useState(() => meal.items.map((i) => ({ ...i, base: i })));
  const [extra, setExtra] = useState({ name: '', kcal: null, protein: null });
  const totals = mealTotals(items);

  const weigh = (index, grams) => setItems(items.map((item, i) => {
    if (i !== index) return item;
    const k = item.base.grams ? (grams || 0) / item.base.grams : 1;
    const scaled = (key) => Math.round(item.base[key] * k * 10) / 10;
    return { ...item, grams: grams || 0, kcal: Math.round(item.base.kcal * k), protein: scaled('protein'), carbs: scaled('carbs'), fat: scaled('fat') };
  }));
  const add = () => {
    const item = { name: extra.name.trim(), grams: 0, kcal: Math.round(extra.kcal), protein: extra.protein || 0, carbs: 0, fat: 0 };
    setItems([...items, { ...item, base: item }]);
    setExtra({ name: '', kcal: null, protein: null });
  };
  const save = () => {
    const clean = items.map(({ base, ...item }) => item);
    put('meals', { ...meal, name, items: clean, ...mealTotals(clean) });
    toast(tr('Refeição atualizada'));
    onClose();
  };
  const erase = () => { toast(tr('Refeição excluída'), { action: tr('Desfazer'), onAction: remove('meals', meal.id) }); onClose(); };

  return html`<${Sheet} color="verde" title=${tr`${num(totals.kcal)} kcal`} onClose=${onClose} footer=${html`<div class="row"><button class="btn grow" disabled=${!items.length} onClick=${save}>Salvar refeição</button><button class="btn line" onClick=${erase}>Excluir</button></div>`}>
    <${Chips} label="Refeição" value=${name} onChange=${setName} options=${MEALS.map((m) => [m, tr(m)])} />
    <div class="field"><span class="label">O que tinha</span>
      <ul class="list">${items.map((item, i) => html`<li key=${i}><div class="item">
        <span class="grow"><span class="strong">${tr(item.name)}</span><span class="small mute" style="display:block">${num(item.kcal)} kcal, ${num(item.protein, 1)} g de proteína${item.guessed ? tr(', estimado pela IA') : ''}</span></span>
        ${item.base.grams > 0 && html`<div class="grams"><${NumberField} aria-label=${tr`Gramas de ${tr(item.name)}`} unit="g" value=${item.grams} onChange=${(g) => weigh(i, g)} /></div>`}
        <button class="iconbtn" aria-label=${tr`Tirar ${tr(item.name)}`} onClick=${() => setItems(items.filter((_, j) => j !== i))}><${Icon} name="fechar" size=${20} /></button>
      </div></li>`)}</ul>
    </div>
    <div class="field"><span class="label">Pôr outro alimento à mão</span>
      <div class="cols three">
        <${Text} label="Nome" value=${extra.name} onChange=${(value) => setExtra({ ...extra, name: value })} />
        <${NumberField} label="Calorias" value=${extra.kcal} onChange=${(kcal) => setExtra({ ...extra, kcal })} />
        <${NumberField} label="Proteína" value=${extra.protein} onChange=${(protein) => setExtra({ ...extra, protein })} />
      </div>
      <div><button class="btn line small" disabled=${!extra.name.trim() || extra.kcal == null} onClick=${add}>Adicionar</button></div>
    </div>
  <//>`;
}

// ---------- sono ----------

export function SleepPanel({ date, goal, href, title = tr('Sono'), full = false }) {
  const night = db().sleep.find((s) => s.date === date);
  const me = profile();
  const [open, setOpen] = useState(false);
  const [bed, setBed] = useState(night?.bed || me.bed);
  const [wake, setWake] = useState(night?.wake || me.wake);
  const [quality, setQuality] = useState(night?.quality ?? null);
  const save = () => {
    put('sleep', { ...night, id: date, date, bed, wake, quality, minutes: sleepMinutes(bed, wake) });
    setOpen(false);
    toast(tr('Sono registrado'));
  };
  return html`<${Panel} color="indigo" solid=${true} icon="sono" title=${title} href=${href} note=${tr`meta de ${duration(goal)}`}>
    ${night && !open
    ? html`<div class="between"><p class="big">${duration(night.minutes)}</p><button class="btn line small" onClick=${() => setOpen(true)}>Corrigir</button></div>
        <${Bar} value=${(night.minutes / goal) * 100} height=${16} label="Sono em relação à meta" />
        <p class="small">Das ${night.bed} às ${night.wake}.${night.quality != null ? tr` Você achou ${QUALITY[night.quality].toLowerCase()}.` : ''} ${night.minutes >= goal - 15 ? tr('Meta batida.') : tr`Faltaram ${duration(goal - night.minutes)}.${night.minutes < 420 ? tr(' Por isso o limite de esforço do dia encolheu.') : ''}`}</p>`
    : html`<div class="cols">
        <${Text} label="Dormi às" type="time" value=${bed} onChange=${setBed} />
        <${Text} label="Acordei às" type="time" value=${wake} onChange=${setWake} />
      </div>
      ${full && html`<${Segmented} label="Como foi" value=${quality} onChange=${setQuality} options=${QUALITY.map((q, i) => [i, q])} />`}
      <button class="btn wide" disabled=${!bed || !wake || date > today()} onClick=${save}>Registrar ${bed && wake ? duration(sleepMinutes(bed, wake)) : tr('sono')}</button>`}
  <//>`;
}

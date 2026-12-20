// Corpo: peso, medidas e a previsão de quando o objetivo chega.

import { tr } from '../i18n.js';
import { html, num, toast, upper, useState } from '../ui.js';
import { db, profile, put, saveProfile } from '../store.js';
import { addDays, formatBetween, formatDate, today } from '../domain/dates.js';
import { ageOf, bodyReport, currentSize, currentWeight, EXPERIENCE, GOALS, MUSCLES, weights } from '../domain/body.js';
import { Page } from '../components/Shell.js';
import { Meter, Panel, Tile } from '../components/Panel.js';
import { Sheet } from '../components/Sheet.js';
import { Bar } from '../components/Bars.js';
import { LineChart } from '../components/Charts.js';
import { Analysis } from '../components/AiText.js';
import { Chips, NumberField, Segmented, Text } from '../components/Form.js';

const kg = (value) => `${num(value, 1)} kg`;
const icon = html`<${Tile} icon="corpo" size=${46} />`;

export default function Corpo() {
  const me = profile();
  const [sheet, setSheet] = useState(null);
  const weight = currentWeight(db(), me);
  if (!weight || !me.height || !me.birth) return html`<${FirstTime} />`;

  const report = bodyReport(db(), me);
  const history = weights(db()).map((m) => ({ date: m.date, value: m.weight }));
  const f = report.weight;
  const title = f?.date ? tr`${f.delta > 0 ? tr('Faltam') : tr('Ainda saem')} ${kg(Math.abs(f.delta))} até ${kg(f.target)}` : f?.reached ? tr('Você chegou no peso que queria') : tr('Seu peso de hoje');
  const text = `${f?.date ? tr`Você começou em ${kg(f.start)}. ` : ''}${history.length ? tr`Pesado em ${formatDate(history.at(-1).date)}.` : ''}`;

  return html`<${Page} title="Corpo" icon=${icon} side=${html`<${Arrival} report=${report} onGoal=${() => setSheet('objetivo')} />`}
    actions=${html`<button class="btn" onClick=${() => setSheet('medidas')}>Registrar medidas</button>`}>
    <${Meter} label="Peso" value=${num(weight, 1)} unit="kg" title=${title} text=${text}>
      ${f?.date && html`<${Bar} value=${f.percent} height=${26} label=${tr`Caminho até ${kg(f.target)}`} />`}
      ${history.length > 1
    ? html`<${LineChart} points=${history} target=${f && !f.unsafe ? f.target : null} unit="kg" label="Peso" />`
    : html`<p class="small mute">Registre o peso uma vez por semana, de manhã. Com três registros em duas semanas, a previsão passa a usar o seu ritmo de verdade.</p>`}
    <//>
    <${Sizes} report=${report} targets=${me.targets} onMeasure=${() => setSheet('medidas')} />
    ${sheet === 'medidas' && html`<${MeasureSheet} onClose=${() => setSheet(null)} />`}
    ${sheet === 'objetivo' && html`<${GoalSheet} onClose=${() => setSheet(null)} />`}
  <//>`;
}

/** Um cartão por músculo medido, com a barra até a medida desejada. */
function Sizes({ report, targets, onMeasure }) {
  const rows = Object.keys(MUSCLES).map((m) => ({ m, size: currentSize(db(), m), target: targets?.[m], forecast: report.muscles.find((x) => x.muscle === m) })).filter((r) => r.size || r.target);
  if (!rows.length) {
    return html`<${Panel} plain=${true} title="Medidas"><p>Passe a fita no braço, no peito ou onde quiser acompanhar. Cada medida com objetivo ganha uma data de chegada.</p>
      <div><button class="btn line" onClick=${onMeasure}>Tirar a primeira medida</button></div><//>`;
  }
  return html`<section class="section">
    <h2 class="h2">Medidas</h2>
    <ul class="facts sizes">${rows.map(({ m, size, target, forecast }) => html`<li key=${m} class="fact">
      <span>${MUSCLES[m].label}</span>
      <b class="big">${size ? num(size, 1) : '?'}<small> cm</small></b>
      ${forecast && html`<${Bar} value=${forecast.reached ? 100 : forecast.percent} height=${14} label=${tr`${MUSCLES[m].label} até ${num(target, 1)} cm`} />`}
      ${target > 0 && html`<p class="small">${!size ? tr('Registre a medida de hoje para prever a data.') : forecast?.reached ? tr('Objetivo alcançado') : html`${num(target, 1)} cm perto de ${formatDate(forecast.date)}`}</p>`}
    </li>`)}</ul>
  </section>`;
}

/** A data em que o objetivo chega e o que está pesando nela. */
function Arrival({ report, onGoal }) {
  const { lead, weight, parts, lines, facts } = report;
  if (!lead) {
    return html`<${Panel} title=${weight?.reached ? tr('Você chegou') : weight?.unsafe ? tr('Esta meta não é segura') : tr('Qual é o objetivo?')}>
      ${lines.length ? lines.map((l) => html`<p key=${l}>${l}</p>`) : html`<p>Escolha um peso ou a medida de um músculo. O Habit junta treino, sono e proteína e diz quando você chega lá.</p>`}
      <div><button class="btn" onClick=${onGoal}>${weight ? tr('Mudar objetivo') : tr('Escolher objetivo')}</button></div>
    <//>`;
  }
  const what = lead === weight ? tr`Você chega a ${kg(lead.target)} perto de` : tr`${num(lead.target, 1)} cm de ${MUSCLES[lead.muscle].label.toLowerCase()} perto de`;
  return html`
    <${Panel} solid=${true} title=${what}>
      <p class="big">${formatDate(lead.date)}</p>
      <p>No ritmo de agora, o mais provável é ficar ${formatBetween(lead.early, lead.late)}.</p>
      <div><button class="btn line" onClick=${onGoal}>Mudar objetivo</button></div>
    <//>
    <${Panel} plain=${true} title="O que conta nessa data">
      <ul class="stack">${parts.map((p) => {
    const helps = p.factor >= 0.95;
    return html`<li key=${p.label} class="stack-s" data-c=${helps ? 'verde' : 'laranja'}>
          <div class="between"><span><b>${p.label}</b><span class="small mute" style="display:block">${p.text}</span></span><span class="tag">${helps ? tr('a favor') : tr('atrasa')}</span></div>
          <${Bar} value=${Math.min(1, p.factor) * 100} label=${`${p.label}: ${helps ? tr('a favor') : tr('atrasa')}`} /></li>`;
  })}</ul>
      ${parts.length < 3 && html`<p class="small mute">${parts.length === 1 ? tr('Registre sono e comida por três dias e eles entram na conta.') : tr('Com três dias de registro, todos os fatores entram na conta.')}</p>`}
    <//>
    <${Analysis} kind="corpo" title="O que os números dizem" lines=${lines} facts=${facts} />`;
}

// ---------- formulários ----------

const yearsAgo = (n) => addDays(today(), -Math.round(n * 365.25));
const validAge = (birth) => { const age = ageOf({ birth }); return age != null && age >= 8 && age <= 110; };
export const validBody = ({ birth, height }) => validAge(birth) && height >= 80 && height <= 250;
export const validWeight = (weight) => weight >= 20 && weight <= 400;

export function Person({ form, set }) {
  return html`
    <div class="cols">
      <${Text} label="Nascimento" type="date" value=${form.birth} min=${yearsAgo(110)} max=${yearsAgo(8)} onChange=${(birth) => set({ birth })} />
      <${NumberField} label="Altura" unit="cm" value=${form.height} onChange=${(height) => set({ height: height && height < 3 ? Math.round(height * 100) : height })} />
    </div>
    <${Segmented} label="Sexo" value=${form.sex || ''} onChange=${(sex) => set({ sex })} options=${[['m', tr('Homem')], ['f', tr('Mulher')], ['', tr('Não dizer')]]} hint="Entra só na conta de calorias." />`;
}

export function Goal({ form, set, weight }) {
  return html`
    <${Chips} label="O que você quer" value=${form.goal} onChange=${(goal) => set({ goal })} options=${Object.entries(GOALS).map(([k, g]) => [k, g.label])} />
    <${NumberField} label="Peso desejado" unit="kg" value=${form.targetWeight} hint=${weight ? tr`Hoje: ${kg(weight)}` : ''}
      onChange=${(targetWeight) => set({ targetWeight, ...(weight && targetWeight > 25 ? { goal: targetWeight > weight + 0.3 ? 'ganhar' : targetWeight < weight - 0.3 ? 'perder' : 'manter' } : {}) })} />
    <${Segmented} label="Tempo de treino" value=${form.experience} onChange=${(experience) => set({ experience })} options=${Object.entries(EXPERIENCE).map(([k, e]) => [k, e.label])}
      hint=${tr`${upper(EXPERIENCE[form.experience].hint)}. Quem começa ganha músculo mais rápido, e a previsão considera isso.`} />`;
}

/** Guarda o perfil e o peso de hoje de uma vez. Usado aqui e no cadastro. */
export function saveBody({ weight, ...person }) {
  saveProfile(person);
  if (!validWeight(weight)) return;
  const saved = db().measures.find((m) => m.date === today());
  put('measures', { ...saved, date: today(), weight });
}

export const bodyForm = () => {
  const { birth, height, sex, goal, experience, targetWeight, targets } = profile();
  return { birth, height, sex, goal, experience, targetWeight, targets: { ...targets } };
};

function FirstTime() {
  const [form, setForm] = useState(() => ({ ...bodyForm(), weight: currentWeight(db(), profile()) }));
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const save = (event) => {
    event.preventDefault();
    saveBody(form);
    toast(tr('Previsão calculada'));
  };
  return html`<${Page} title="Corpo" icon=${icon} side=${html`<${Panel} title="Para que serve">
      <p>Com peso, altura e idade, o Habit calcula suas metas de água, calorias e proteína, e prevê em que dia você chega ao objetivo.</p>
      <p>A conta usa quanto você treina, dorme e come de verdade. Conforme você registra, a data se ajusta.</p>
      <p class="small mute">É uma estimativa, não uma avaliação médica.</p><//>`}>
    <form class="form" onSubmit=${save}>
      <${NumberField} label="Peso de hoje" unit="kg" value=${form.weight} onChange=${(weight) => set({ weight })} />
      <${Person} form=${form} set=${set} />
      <${Goal} form=${form} set=${set} weight=${form.weight} />
      <div><button class="btn" disabled=${!validBody(form) || !validWeight(form.weight)}>Calcular previsão</button></div>
    </form>
  <//>`;
}

function GoalSheet({ onClose }) {
  const [form, setForm] = useState(bodyForm);
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const save = () => {
    saveProfile({ ...form, targets: Object.fromEntries(Object.entries(form.targets).filter(([, v]) => v > 0)) });
    toast(tr('Objetivo atualizado'));
    onClose();
  };
  return html`<${Sheet} title="Seu objetivo" onClose=${onClose} footer=${html`<button class="btn wide" disabled=${!validBody(form)} onClick=${save}>Salvar objetivo</button>`}>
    <${Goal} form=${form} set=${set} weight=${currentWeight(db(), profile())} />
    <div class="field"><span class="label">Medidas desejadas</span><span class="hint">Preencha só as que importam para você.</span>
      <div class="cols">${Object.entries(MUSCLES).map(([m, info]) => {
    const size = currentSize(db(), m);
    return html`<${NumberField} key=${m} label=${info.label} unit="cm" value=${form.targets[m]} hint=${size ? tr`Hoje: ${num(size, 1)} cm` : ''} onChange=${(v) => set({ targets: { ...form.targets, [m]: v } })} />`;
  })}</div>
    </div>
    <${Person} form=${form} set=${set} />
  <//>`;
}

function MeasureSheet({ onClose }) {
  const [date, setDate] = useState(today());
  const saved = db().measures.find((m) => m.date === date);
  const [weight, setWeight] = useState(saved?.weight ?? null);
  const [sizes, setSizes] = useState(saved?.sizes ?? {});
  const last = currentWeight(db(), profile());
  const filled = Object.fromEntries(Object.entries(sizes).filter(([, v]) => v > 0));
  const change = (day) => {
    if (!day || day > today()) return;
    const row = db().measures.find((m) => m.date === day);
    setDate(day); setWeight(row?.weight ?? null); setSizes(row?.sizes ?? {});
  };
  const save = () => {
    put('measures', { ...saved, date, weight: weight || null, sizes: filled });
    toast(tr('Medidas registradas'));
    onClose();
  };
  const ok = (weight == null || validWeight(weight)) && (weight || Object.keys(filled).length);
  return html`<${Sheet} title="Registrar medidas" onClose=${onClose} footer=${html`<button class="btn wide" disabled=${!ok} onClick=${save}>Salvar medidas</button>`}>
    <div class="cols">
      <${NumberField} label="Peso" unit="kg" value=${weight} onChange=${setWeight} placeholder=${last ? num(last, 1) : ''} />
      <${Text} label="Dia" type="date" value=${date} max=${today()} onChange=${change} />
    </div>
    <div class="field"><span class="label">Com a fita métrica</span><span class="hint">Músculo relaxado, fita encostada sem apertar. Pode deixar em branco.</span>
      <div class="cols">${Object.entries(MUSCLES).map(([m, info]) => {
    const size = currentSize(db(), m);
    return html`<${NumberField} key=${`${m}${date}`} label=${info.label} unit="cm" value=${sizes[m]} placeholder=${size ? num(size, 1) : ''} onChange=${(v) => setSizes((s) => ({ ...s, [m]: v }))} />`;
  })}</div>
    </div>
  <//>`;
}

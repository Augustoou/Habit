// Primeiro acesso. O app não sabe nada da pessoa, então pergunta aos poucos. Toda etapa pode ser pulada.

import { tr } from '../i18n.js';
import { html, num, toast, useState } from '../ui.js';
import { db, profile, saveProfile } from '../store.js';
import { go, link } from '../router.js';
import { TRACKS } from '../colors.js';
import { addDays, duration, today, weekStart } from '../domain/dates.js';
import { currentWeight, dailyGoals } from '../domain/body.js';
import { capacity } from '../domain/energy.js';
import { bedtimeFor } from '../domain/sleep.js';
import { FLAMES } from '../domain/flames.js';
import { account, hasCloud, keptIn } from '../services/account.js';
import { restoreBackup } from '../services/backup.js';
import { isLocal } from '../services/install.js';
import { LangButton } from '../components/Lang.js';
import { Brand } from '../components/Shell.js';
import { SegBar } from '../components/Bars.js';
import { Flame } from '../components/Flame.js';
import { flameTint } from '../components/Streak.js';
import { Chips, Choices, FileButton, NumberField, Stepper, Text, WeekHours } from '../components/Form.js';
import { bodyForm, Goal, Person, saveBody, validBody, validWeight } from './Corpo.js';
import { aiOptions } from './AjustesIA.js';
import { habitStatus } from '../ai/index.js';
import { AccountForm } from './Conta.js';

// Cada etapa tem uma cor e acende uma chama diferente.
const STEPS = [
  { key: 'conta', color: 'azul', flame: 0, title: tr('Comece com a sua conta'), lead: tr('Com ela, tudo fica salvo e aparece igual no PC e no celular.'), View: Account, when: () => hasCloud() || isLocal() },
  { key: 'nome', color: 'violeta', flame: 1, title: tr('Vamos montar o seu Habit'), lead: tr('São poucas perguntas. Pule o que não quiser responder agora, dá para mudar tudo depois.'), View: Name },
  { key: 'areas', color: 'laranja', flame: 2, title: tr('O que você quer acompanhar?'), lead: tr('Marque quantos quiser. O resto fica fora do menu até você precisar. Tarefas do dia já vêm ligadas.'), View: Areas },
  { key: 'corpo', color: 'rosa', flame: 4, title: tr('Um pouco sobre o seu corpo'), lead: tr('É daqui que saem suas metas de água e comida e a data em que você chega ao objetivo.'), View: Body, when: (areas) => !areas || areas.includes('treinos') || areas.includes('comida') },
  { key: 'rotina', color: 'amarelo', flame: 9, title: tr('Como é a sua semana?'), lead: tr('O Habit usa isso para não deixar você marcar mais do que aguenta.'), View: Routine },
  { key: 'ia', color: 'ciano', flame: 10, title: tr('Quem vai responder você?'), lead: tr('O Habit tem uma conversa para dúvidas, projetos e os dias difíceis. Escolha de onde vem a resposta.'), View: Assistant, when: () => !habitStatus().ok },
];

export default function Inicio({ route }) {
  const steps = STEPS.filter((s) => !s.when || s.when(profile().areas));
  const index = route.name === 'inicio' ? Math.max(0, steps.findIndex((s) => s.key === route.id)) : 0;
  const step = steps[index];

  /** Vai para a etapa seguinte. As etapas são refeitas porque a escolha das áreas muda a lista. */
  const next = (where) => {
    const list = STEPS.filter((s) => !s.when || s.when(profile().areas));
    const following = list[list.findIndex((s) => s.key === step.key) + 1];
    if (following) return go('inicio', following.key);
    saveProfile({ onboarded: true });
    return where ? go(...where) : go('hoje');
  };

  return html`<main class="start" id="conteudo" tabindex="-1" data-c=${step.color}>
    <header class="start-top">
      <span class="brand"><${Brand} /><span>Habit</span></span>
      <span class="row"><${LangButton} />
        <button class="textbtn" onClick=${() => { saveProfile({ onboarded: true }); go('hoje'); }}>Pular tudo</button></span>
    </header>
    <div class="start-body">
      <section class="start-form" key=${step.key}>
        <${SegBar} height=${14} label=${tr`Etapa ${index + 1} de ${steps.length}`} parts=${steps.map((s, i) => ({ key: s.key, size: 1, fill: i <= index ? 1 : 0, color: s.color }))} />
        <div><h1 class="title">${step.title}</h1><p class="lead">${step.lead}</p></div>
        <${step.View} next=${next} back=${index > 0 && link('inicio', steps[index - 1].key)} />
      </section>
      <${FlameCard} level=${step.flame} />
    </div>
  </main>`;
}

function FlameCard({ level }) {
  const wide = matchMedia('(min-width: 900px)').matches;
  return html`<aside class="panel start-flame" key=${level} ...${flameTint(level)}>
    <${Flame} level=${level} size=${wide ? 230 : 84} tight=${!wide} label=${tr`Chama ${FLAMES[level].name}`} />
    <div><p class="h2">Chama ${FLAMES[level].name}</p><p>${FLAMES[level].about}</p>
      <p class="small mute">Uma das treze que você acende mantendo seus hábitos.</p></div>
  </aside>`;
}

/** Botões do fim de cada etapa. Sem `onSkip`, continuar já serve como pular. */
const Foot = ({ back, label = tr('Continuar'), disabled, onSkip }) => html`<div class="row start-foot">
  <button class="btn" disabled=${disabled}>${label}</button>
  ${back && html`<a class="btn line" href=${back}>Voltar</a>`}
  ${onSkip && html`<button type="button" class="textbtn" onClick=${onSkip}>Pular</button>`}
</div>`;

const onSubmit = (act) => (event) => { event.preventDefault(); act(); };

// ---------- as etapas ----------

function Account({ next }) {
  const me = account();
  // Quem já usa o Habit em outro aparelho não responde as perguntas de novo.
  const done = () => (profile().onboarded ? go('hoje') : next());
  if (me) return html`<form class="form" onSubmit=${onSubmit(done)}><p class="note"><span>Você entrou como <b>${me.email}</b>.</span></p><${Foot} /></form>`;
  return html`<div class="form">
    <${AccountForm} onDone=${done} />
    <div class="note"><p><b>Prefere só experimentar?</b><br />Dá para usar sem conta, com tudo guardado neste aparelho, e criar uma depois.</p>
      <button class="btn line small" onClick=${() => next()}>Continuar sem conta</button></div>
  </div>`;
}

function Name({ next, back }) {
  const [name, setName] = useState(profile().name);
  const restore = async (file) => {
    try {
      await restoreBackup(file);
      saveProfile({ onboarded: true });
      toast(tr('Backup restaurado'));
      go('hoje');
    } catch (error) { toast(error.message); }
  };
  return html`<form class="form" onSubmit=${onSubmit(() => { saveProfile({ name: name.trim() }); next(); })}>
    <${Text} label="Como você quer ser chamado?" value=${name} onChange=${setName} maxlength="40" autofocus=${true} autocomplete="given-name" />
    <${Foot} back=${back} />
    <div class="note"><p><b>Tem um backup do Habit?</b><br />Traga tudo dele em vez de começar do zero.</p>
      <${FileButton} class="btn line small" accept=".json,application/json" onFile=${restore}>Restaurar backup<//></div>
    <p class="small mute">O que você escrever fica guardado ${keptIn()}.</p>
  </form>`;
}

function Areas({ next, back }) {
  const [areas, setAreas] = useState(profile().areas || []);
  return html`<form class="form" onSubmit=${onSubmit(() => { saveProfile({ areas: areas.length ? areas : null }); next(); })}>
    <${Choices} multi=${true} value=${areas} onChange=${setAreas} options=${TRACKS} hint=${areas.length ? '' : tr('Sem marcar nada, tudo aparece.')} />
    <${Foot} back=${back} />
  </form>`;
}

function Body({ next, back }) {
  const [form, setForm] = useState(() => ({ ...bodyForm(), weight: currentWeight(db(), profile()) }));
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const ready = validBody(form) && validWeight(form.weight);
  const goals = ready ? dailyGoals({ ...db(), measures: [] }, { ...profile(), ...form }) : null;
  return html`<form class="form" onSubmit=${onSubmit(() => { saveBody(form); next(); })}>
    <${NumberField} label="Peso de hoje" unit="kg" value=${form.weight} onChange=${(weight) => set({ weight })} />
    <${Person} form=${form} set=${set} />
    <${Goal} form=${form} set=${set} weight=${form.weight} />
    ${goals && html`<p class="note" aria-live="polite"><span>Suas metas por dia: <b>${num(goals.water / 1000, 1)} L</b> de água, <b>${num(goals.kcal)} kcal</b> e <b>${num(goals.protein)} g</b> de proteína.</span></p>`}
    <${Foot} back=${back} disabled=${!ready} onSkip=${() => next()} />
    <p class="small mute">As contas são estimativas e não substituem um profissional de saúde.</p>
  </form>`;
}

const PRESETS = [[0, tr('Nada fixo')], [4, tr('4 horas')], [6, tr('6 horas')], [8, tr('8 horas')]];

function Routine({ next, back }) {
  const me = profile();
  const [form, setForm] = useState({ wake: me.wake, sleepGoal: me.sleepGoal, fixedHours: me.fixedHours });
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const bed = bedtimeFor(form.wake, form.sleepGoal);
  const week = form.fixedHours.slice(1, 6);
  const monday = weekStart(addDays(today(), 7));
  const room = (date) => capacity(date, db(), { ...me, ...form }).minutes;
  return html`<form class="form" onSubmit=${onSubmit(() => { saveProfile({ ...form, bed }); next(); })}>
    <div class="cols">
      <${Text} label="Que horas você acorda" type="time" value=${form.wake} onChange=${(wake) => wake && set({ wake })} />
      <${Stepper} label="Quanto quer dormir" value=${form.sleepGoal} onChange=${(sleepGoal) => set({ sleepGoal })} step=${15} min=${300} max=${720} format=${duration} hint=${tr`Deite às ${bed}.`} />
    </div>
    <${Chips} label="Escola ou trabalho, de segunda a sexta" options=${PRESETS} value=${week.every((h) => h === week[0]) ? week[0] : null} onChange=${(h) => set({ fixedHours: [form.fixedHours[0], h, h, h, h, h, form.fixedHours[6]] })} />
    <${WeekHours} label="Horas ocupadas em cada dia" value=${form.fixedHours} onChange=${(fixedHours) => set({ fixedHours })} />
    <p class="note" aria-live="polite"><span>Numa segunda cabem <b>${duration(room(monday))}</b> de esforço. Num sábado, <b>${duration(room(addDays(monday, 5)))}</b>. Passou disso, o Habit sugere outro dia.</span></p>
    <${Foot} back=${back} />
  </form>`;
}

// Só aparece quando a IA do Habit não está disponível. Com ela, a IA já vem ligada e não há o que escolher.
function Assistant({ next, back }) {
  const options = aiOptions().filter((o) => o.key !== 'habit');
  const [mode, setMode] = useState('basico');
  // Nada é salvo: quando o dono ligar a IA do Habit, quem ficou no básico passa para ela sozinho.
  const done = () => next(mode === 'basico' ? null : ['ajustes', 'ia', mode]);
  return html`<form class="form" onSubmit=${onSubmit(done)}>
    <${Choices} value=${mode} onChange=${setMode} options=${options} hint="Dá para trocar quando quiser, em Ajustes." />
    <${Foot} back=${back} label=${mode === 'basico' ? tr('Entrar no Habit') : tr('Entrar e ligar a IA')} />
  </form>`;
}


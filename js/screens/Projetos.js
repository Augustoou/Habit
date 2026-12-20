// Projetos: uma barra para cada um, com um pedaço por etapa, a data prevista e um foguinho próprio.

import { tr } from '../i18n.js';
import { html, cls, confirmBox, toast, useNow, useState } from '../ui.js';
import { db, get, patch, profile, remove } from '../store.js';
import { go, link } from '../router.js';
import { addDays, daysText, diffDays, duration, formatBetween, formatDate, freeTime, today, WEEKDAYS, WEEKDAYS_SHORT, weekday } from '../domain/dates.js';
import { weekLoad } from '../domain/energy.js';
import { currentStep, projectStatus } from '../domain/projects.js';
import { plural, projectStreak } from '../domain/streaks.js';
import { Page } from '../components/Shell.js';
import { Empty, Meter, Panel, Tile } from '../components/Panel.js';
import { Icon } from '../components/Icon.js';
import { Bar, SegBar } from '../components/Bars.js';
import { Flame } from '../components/Flame.js';
import { flameTint, NextFlame } from '../components/Streak.js';
import { BarChart } from '../components/Charts.js';
import { setStep, WorkSheet } from '../components/WorkLog.js';
import { ProjectEditor } from './ProjetoEditor.js';

const hoursText = (hours) => duration(Math.round(hours * 60));
const colorOf = (project) => project.color || 'azul';

export default function Projetos({ route }) {
  if (route.id === 'novo') return html`<${ProjectEditor} />`;
  if (route.id) {
    const project = get('projects', route.id);
    if (!project) return html`<${Page} title="Esse projeto não existe mais" back=${[link('projetos'), tr('Projetos')]} />`;
    return route.extra === 'editar' ? html`<${ProjectEditor} key=${project.id} project=${project} />` : html`<${Detail} key=${project.id} project=${project} />`;
  }
  return html`<${List} />`;
}

/** Minutos registrados em cada etapa. */
function workedBySteps(project) {
  const minutes = {};
  for (const l of db().projectLogs) if (l.projectId === project.id) minutes[l.stepId] = (minutes[l.stepId] || 0) + l.minutes;
  return minutes;
}

/** Quanto da etapa já foi. Aberta, ela para em 90%: só a pessoa diz que terminou. */
const fillOf = (step, minutes = 0) => (step.done ? 1 : Math.min(0.9, minutes / 60 / Math.max(step.hours, 0.1)));

/** A barra do projeto: cada etapa é um pedaço, do tamanho das horas dela. */
function StepsBar({ project, percent, height }) {
  const minutes = workedBySteps(project);
  return html`<${SegBar} height=${height} label=${tr`${percent}% de ${project.name}`} parts=${project.steps.map((s) => ({
    key: s.id, size: s.hours, fill: fillOf(s, minutes[s.id]), text: s.name, title: `${s.name}, ${hoursText(s.hours)}${s.done ? tr(', feita') : ''}`,
  }))} />`;
}

// ---------- lista ----------

function List() {
  const [logging, setLogging] = useState(null);
  const { projects } = db();
  const active = projects.filter((p) => p.status === 'ativo');
  const rest = [[tr('Pausados'), projects.filter((p) => p.status === 'pausado')], [tr('Concluídos'), projects.filter((p) => p.status === 'concluido')]];
  const icon = html`<${Tile} icon="projetos" size=${46} />`;

  if (!projects.length) {
    return html`<${Page} title="Projetos" icon=${icon}>
      <${Empty} icon="projetos" title="O que você quer terminar?" action=${html`<a class="btn" href=${link('projetos', 'novo')}>Criar o primeiro projeto</a>`}>Conte o que é, quantas horas por dia e em quais dias. O Habit divide em etapas e diz quando fica pronto.<//>
    <//>`;
  }
  return html`<${Page} title="Projetos" icon=${icon} side=${html`<${Room} />`} actions=${html`<a class="btn" href=${link('projetos', 'novo')}><${Icon} name="novo" size=${20} />Novo projeto</a>`}>
    ${active.length > 0 ? html`<ul class="stack">${active.map((p) => html`<${Card} key=${p.id} project=${p} onLog=${() => setLogging(p)} />`)}</ul>` : html`<p class="lead">Nenhum projeto em andamento.</p>`}
    ${rest.map(([title, list]) => list.length > 0 && html`<${Panel} key=${title} plain=${true} title=${title}>
      <ul class="list">${list.map((p) => html`<li key=${p.id}><a class="item" href=${link('projetos', p.id)} data-c=${colorOf(p)}>
        <${Tile} letter=${p.name} /><span class="grow strong">${p.name}</span><span class="mute">${p.status === 'concluido' ? tr`pronto em ${formatDate(p.finishedOn || today())}` : `${projectStatus(p, db()).percent}%`}</span></a></li>`)}</ul>
    <//>`)}
    ${logging && html`<${WorkSheet} project=${logging} onClose=${() => setLogging(null)} />`}
  <//>`;
}

function Card({ project, onLog }) {
  const s = projectStatus(project, db());
  const streak = projectStreak(project, db());
  const step = currentStep(project);
  return html`<li class="panel project" data-c=${colorOf(project)}>
    <a class="project-head" href=${link('projetos', project.id)}>
      <${Tile} letter=${project.name} size=${46} />
      <span class="grow"><b class="h2">${project.name}</b><span>${s.finish ? tr`Termina perto de ${formatDate(s.finish)}` : tr('Escolha os dias de trabalho para ver a data')}</span></span>
      <b class="big">${s.percent}<small>%</small></b>
    </a>
    <${StepsBar} project=${project} percent=${s.percent} height=${44} />
    <div class="between project-foot">
      <span class="project-flame"><${Flame} level=${streak.level} size=${34} tight=${true} lit=${streak.count > 0} />${streak.count ? plural(streak.count, tr('dia seguido'), tr('dias seguidos')) : tr('Trabalhe 10 min para acender')}</span>
      <span class="grow small mute">${step ? tr`Agora: ${step.name}` : ''}</span>
      <button class="btn line small" onClick=${onLog}>Registrar horas</button>
    </div>
  </li>`;
}

/** Quanto ainda cabe em cada dia, contando tarefas, treinos e projetos no mesmo limite. */
function Room() {
  const now = today();
  return html`<${Panel} plain=${true} title="Quanto cabe na semana">
    <ul class="room">${weekLoad(now, db(), profile()).map(({ date, load, capacity }) => {
    const free = capacity - load;
    const text = free >= 5 ? freeTime(free) : free >= -5 ? 'cheio' : tr`passou ${duration(-free)}`;
    return html`<li key=${date} class=${cls(date === now && 'is-today')} data-c=${free < -5 ? 'vermelho' : free < 5 ? 'amarelo' : 'azul'}>
        <b>${WEEKDAYS_SHORT[weekday(date)]}</b><${Bar} value=${(load / capacity) * 100} height=${14} label=${`${WEEKDAYS[weekday(date)]}: ${text}`} /><span>${text}</span></li>`;
  })}</ul>
    <p class="small mute">Tarefas, treinos e projetos contam juntos.</p>
  <//>`;
}

// ---------- detalhe ----------

const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** Título e explicação ao lado da porcentagem. */
function summary(project, s) {
  if (project.status === 'concluido') {
    const end = project.finishedOn || today();
    return [tr`Pronto em ${formatDate(end)}`, tr`${hoursText(s.worked)} de trabalho em ${plural(Math.max(1, Math.round(diffDays(project.since, end) / 7)), tr('semana'), tr('semanas'))}`];
  }
  if (project.status === 'pausado') return [tr('Pausado'), tr('Não ocupa a sua agenda até você retomar')];
  if (!s.finish) return [tr('Sem data ainda'), tr('Marque os dias de trabalho em Editar')];
  return [tr`Termina perto de ${formatDate(s.finish)}`, tr`Faltam ${hoursText(s.remaining)}. O mais provável é ficar ${formatBetween(s.early, s.late)}.`];
}

function Detail({ project }) {
  const [logging, setLogging] = useState(null);
  const s = projectStatus(project, db());
  const step = currentStep(project);
  const logs = db().projectLogs.filter((l) => l.projectId === project.id);
  const minutes = workedBySteps(project);
  const [title, text] = summary(project, s);

  return html`<${Page} color=${colorOf(project)} title=${project.name} lead=${project.description} icon=${html`<${Tile} letter=${project.name} size=${46} />`} back=${[link('projetos'), tr('Projetos')]}
    side=${html`<${Facts} project=${project} status=${s} logs=${logs} />`} actions=${html`<a class="btn line" href=${link('projetos', project.id, 'editar')}>Editar</a>`}>
    <${Meter} label="Progresso" value=${s.percent} unit="%" title=${title} text=${text}>
      <${StepsBar} project=${project} percent=${s.percent} height=${48} />
      ${project.status === 'ativo' && !project.timer && html`<div class="row">
        <button class="btn" onClick=${() => patch('projects', project.id, { timer: { startedAt: new Date().toISOString() } })}><${Icon} name="tocar" size=${20} />Começar a trabalhar</button>
        <button class="btn line" onClick=${() => setLogging(0)}>Registrar horas</button>
      </div>`}
    <//>
    ${project.status === 'ativo' && project.timer && html`<${Timer} project=${project} step=${step} onLog=${setLogging} />`}
    <section class="section">
      <h2 class="h2">Etapas</h2>
      <ol class="steps">${project.steps.map((x) => html`<li key=${x.id} class=${cls('step', x.done && 'is-done')}>
        <button class="check" role="checkbox" aria-checked=${String(Boolean(x.done))} aria-label=${tr`Concluir ${x.name}`} onClick=${() => toggle(project, x)}><${Icon} name="ok" size=${17} /></button>
        <div class="grow"><b>${x.name}</b>${!x.done && minutes[x.id] > 0 && html`<${Bar} value=${fillOf(x, minutes[x.id]) * 100} height=${9} label=${x.name} />`}</div>
        ${x === step && project.status === 'ativo' && html`<span class="tag is-solid">Agora</span>`}
        <span class="step-hours">${x.done || !minutes[x.id] ? hoursText(x.hours) : tr`${duration(minutes[x.id])} de ${hoursText(x.hours)}`}</span>
      </li>`)}</ol>
    </section>
    ${logging != null && html`<${WorkSheet} project=${project} minutes=${logging || null} onClose=${() => setLogging(null)} onSaved=${() => project.timer && patch('projects', project.id, { timer: null })} />`}
  <//>`;
}

function toggle(project, step) {
  const saved = setStep(project, step.id, !step.done);
  if (saved.status === 'concluido') toast(tr('Projeto concluído. Guarde esse momento.'));
  else toast(step.done ? tr('Etapa reaberta') : tr('Etapa concluída'), { action: tr('Desfazer'), onAction: () => patch('projects', project.id, { steps: project.steps, status: project.status, finishedOn: project.finishedOn || null }) });
}

/** Cronômetro de trabalho. A hora de início fica salva, então ele continua mesmo com o app fechado. */
function Timer({ project, step, onLog }) {
  const ms = useNow(1000) - new Date(project.timer.startedAt);
  const minutes = Math.round(ms / 60000);
  const plan = project.hoursPerDay * 60;
  const cancel = () => { patch('projects', project.id, { timer: null }); toast(tr('Menos de 1 minuto não entra na conta')); };
  const stop = () => (minutes < 1 ? cancel() : onLog(Math.min(960, Math.max(5, Math.round(minutes / 5) * 5))));
  return html`<${Panel} solid=${true} aria-label="Cronômetro">
    <p class="huge tabular" role="timer">${clock(ms)}</p>
    <p>${minutes > plan ? tr`Você já passou das ${duration(plan)} de hoje. Parar agora protege o dia de amanhã.` : minutes >= 90 ? tr('Já faz mais de uma hora e meia. Levante e beba água antes de continuar.') : step ? tr`Trabalhando em "${step.name}".` : ''}</p>
    <div class="row"><button class="btn" onClick=${stop}><${Icon} name="parar" size=${20} />Parar e registrar</button>
      <button class="btn line" onClick=${() => patch('projects', project.id, { timer: null })}>Descartar tempo</button></div>
  <//>`;
}

function paceText({ paceKnown, pace }) {
  if (!paceKnown) return tr('Depois de três dias de trabalho, o Habit compara o plano com o que você fez e corrige a data sozinho.');
  const advice = pace < 0.8 ? tr('A data já considera isso. Se ficou pesado, diminua as horas por dia.') : pace > 1.1 ? tr('Está acima do plano. Cuidado para não gastar todo o fôlego no começo.') : tr('A previsão está firme.');
  return tr`Você está rendendo ${Math.round(pace * 100)}% das horas planejadas. ${advice}`;
}

function Facts({ project, status, logs }) {
  const streak = projectStreak(project, db());
  const lit = streak.count > 0;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6))
    .map((date) => ({ date, value: logs.filter((l) => l.date === date).reduce((sum, l) => sum + l.minutes, 0) / 60 }));
  const recent = [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5);
  const paused = project.status === 'pausado';
  const erase = async () => {
    const ok = await confirmBox({ title: tr`Excluir ${project.name}?`, text: tr('As horas registradas saem junto.'), confirm: tr('Excluir projeto') });
    if (!ok) return;
    const undo = [remove('projects', project.id), ...logs.map((l) => remove('projectLogs', l.id))];
    toast(tr('Projeto excluído'), { action: tr('Desfazer'), onAction: () => undo.forEach((u) => u()) });
    go('projetos');
  };

  return html`
    <section class="panel" aria-label="Foguinho do projeto" ...${flameTint(streak.level, lit)}>
      <div class="hearth-top">
        <${Flame} tight=${true} level=${streak.level} size=${118} lit=${lit} />
        <p class="grow"><b class="huge">${streak.count}</b><b>${streak.count === 1 ? tr('dia seguido') : tr('dias seguidos')}</b>${streak.best > streak.count && html`<span class="small">recorde de ${plural(streak.best, tr('dia'), tr('dias'))}</span>`}</p>
      </div>
      ${lit ? html`<${NextFlame} status=${streak} />` : html`<p>Registre 10 minutos de trabalho para acender.</p>`}
    </section>
    <${Panel} plain=${true} title="Ritmo">
      <p>${paceText(status)}</p>
      ${logs.length > 0 && html`<${BarChart} items=${week} target=${project.hoursPerDay} unit="h" digits=${1} label="Horas nos últimos 7 dias" height=${180} />`}
      <p class="small mute">Plano: ${hoursText(project.hoursPerDay)} por dia, ${daysText(project.days)}.</p>
    <//>
    ${project.note && html`<${Panel} plain=${true} title="Análise"><p>${project.note}</p><p class="small mute">${project.by || tr('Estimativa do Habit')}</p><//>`}
    ${recent.length > 0 && html`<${Panel} plain=${true} title="Últimos registros"><ul class="list">${recent.map((l) => html`<li key=${l.id}><div class="item">
      <span class="grow"><span class="strong">${duration(l.minutes)}</span><span class="small mute" style="display:block">${formatDate(l.date)}${l.stepId ? `, ${project.steps.find((x) => x.id === l.stepId)?.name || tr('etapa removida')}` : ''}</span></span>
      <button class="iconbtn" aria-label=${tr`Excluir registro de ${duration(l.minutes)}`} onClick=${() => toast(tr('Registro excluído'), { action: tr('Desfazer'), onAction: remove('projectLogs', l.id) })}><${Icon} name="apagar" size=${20} /></button>
    </div></li>`)}</ul><//>`}
    <div class="row">
      ${project.status !== 'concluido' && html`<button class="btn line small" onClick=${() => { patch('projects', project.id, { status: paused ? 'ativo' : 'pausado', timer: null }); toast(paused ? tr('Projeto retomado') : tr('Projeto pausado')); }}>${paused ? tr('Retomar projeto') : tr('Pausar projeto')}</button>`}
      <button class="btn line small" onClick=${erase}>Excluir</button>
    </div>`;
}

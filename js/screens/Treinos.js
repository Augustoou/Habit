// Treinos: o de hoje, a semana de fichas, o detalhe de cada uma, o histórico e a evolução de carga.

import { html, cls, num, useState } from '../ui.js';
import { db, get } from '../store.js';
import { link } from '../router.js';
import { MUSCLE_COLORS } from '../colors.js';
import { lang, tr } from '../i18n.js';
import { addDays, daysText, diffDays, duration, formatDate, relativeDay, today, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT, weekday, weekKeys } from '../domain/dates.js';
import { trainingRun } from '../domain/energy.js';
import { partners, timesPerWeek, workoutDue } from '../domain/schedule.js';
import { lastSets, records, sessionSets, sessionVolume, workoutMinutes } from '../domain/workouts.js';
import { Page } from '../components/Shell.js';
import { Empty, Panel, Tile } from '../components/Panel.js';
import { Bar, SegBar } from '../components/Bars.js';
import { Icon } from '../components/Icon.js';
import { Gallery, MediaMarks } from '../components/Media.js';
import { LineChart } from '../components/Charts.js';
import { Select } from '../components/Form.js';
import { Dose, Editor } from './TreinoEditor.js';
import { Importer } from './Importar.js';

export default function Treinos({ route }) {
  if (route.id === 'nova') return html`<${Editor} key="nova" />`;
  if (route.id === 'importar') return html`<${Importer} />`;
  const workout = get('workouts', route.id);
  if (workout && route.extra === 'editar') return html`<${Editor} key=${workout.id} workout=${workout} />`;
  return workout ? html`<${Detail} workout=${workout} />` : html`<${List} />`;
}

const icon = html`<${Tile} icon="treinos" size=${46} />`;
const active = () => db().workouts.filter((w) => !w.archived).sort((a, b) => a.name.localeCompare(b.name));
const finished = () => db().sessions.filter((s) => s.finishedAt).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
const names = (workout) => workout.exercises.map((e) => e.name).join(', ');
const summary = (workout) => `${workout.exercises.length === 1 ? tr('1 exercício') : tr`${workout.exercises.length} exercícios`}, ${duration(workoutMinutes(workout))}${workout.start ? tr`, às ${workout.start}` : ''}`;

function List() {
  const list = active();
  if (!list.length) {
    return html`<${Page} title="Treinos" icon=${icon}>
      <${Empty} icon="treinos" title="Monte a sua primeira ficha" action=${html`<div class="row">
        <a class="btn" href=${link('treinos', 'importar')}><${Icon} name="subir" size=${20} />Enviar ficha</a>
        <a class="btn line" href=${link('treinos', 'nova')}>Montar do zero</a>
      </div>`}>Mande a ficha da academia em PDF, foto ou texto. O Habit monta os exercícios e, se tiver dieta e metas no arquivo, guarda também.<//>
    <//>`;
  }

  const now = weekday(today());
  const keys = weekKeys(today());
  const doneOn = (workout, date) => db().sessions.some((s) => s.workoutId === workout.id && s.date === date && s.finishedAt);
  const loose = list.filter((w) => !w.days?.length);

  return html`<${Page} title="Treinos" icon=${icon} side=${html`<${History} list=${list} />`} actions=${html`
    <a class="btn line" href=${link('treinos', 'importar')}>Enviar ficha</a>
    <a class="btn" href=${link('treinos', 'nova')}><${Icon} name="novo" size=${20} />Nova ficha</a>`}>
    <${Today} list=${list} />
    <section class="section">
      <h2 class="h2">Sua semana</h2>
      <ol class="week">${WEEK_ORDER.map((day, i) => {
    // O plano da semana inteira, mesmo para a ficha que começou hoje. Quem reveza aparece só no dia da vez.
    // Dia que já passou antes de alguma ficha existir mostra a vez da semana que vem, não uma vez que nunca aconteceu.
    const date = keys[i] < today() && list.some((w) => (w.since || '') > keys[i]) ? addDays(keys[i], 7) : keys[i];
    const todays = list.filter((w) => workoutDue(w, date, list, { plan: true }));
    return html`<li key=${day} class=${cls(day === now && 'is-today')}>
        <span class="week-day" title=${WEEKDAYS[day]}>${WEEKDAYS_SHORT[day]}</span>
        ${todays.length ? html`<div class="stack-s grow">${todays.map((w) => {
      const done = doneOn(w, keys[i]);
      return html`<a key=${w.id} class=${cls('week-card', done && 'is-done')} href=${link('treinos', w.id)}><span class="grow"><b>${w.name}</b><span>${summary(w)}</span></span>${done && html`<${Icon} name="ok" />`}</a>`;
    })}</div>` : html`<span class="week-rest">Descanso</span>`}
      </li>`;
  })}</ol>
    </section>
    ${loose.length > 0 && html`<section class="section"><h2 class="h2">Sem dia marcado</h2>
      <div class="stack-s">${loose.map((w) => html`<a key=${w.id} class="week-card" href=${link('treinos', w.id)}><span class="grow"><b>${w.name}</b><span>${summary(w)}</span></span></a>`)}</div></section>`}
  <//>`;
}

/** O que fazer agora: continuar, começar ou descansar. */
function Today({ list }) {
  const now = weekday(today());
  const paused = db().sessions.find((s) => !s.finishedAt && diffDays(s.date, today()) <= 1);
  if (paused) {
    return html`<${Panel} solid=${true} icon="treinos" title=${paused.name} note="parado no meio"><p>O que você já fez está guardado.</p><div><a class="btn" href=${link('treinar', paused.workoutId)}>Continuar treino</a></div><//>`;
  }
  const todays = list.filter((w) => workoutDue(w, today(), list));
  const run = trainingRun(db());
  const rest = run >= 6 && html`<p>Você treinou ${run} dias seguidos. O músculo cresce no descanso, então um dia parado agora ajuda.</p>`;
  if (!todays.length) {
    const date = [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(today(), n)).find((d) => list.some((w) => workoutDue(w, d, list)));
    if (date == null) return rest || null;
    const next = weekday(date);
    const titles = list.filter((w) => workoutDue(w, date, list)).map((w) => w.name).join(tr(' e '));
    return html`<${Panel} icon="treinos" title="Hoje é descanso"><p>O próximo treino é ${titles}, ${next === (now + 1) % 7 ? tr('amanhã') : lang === 'en' ? `on ${WEEKDAYS[next]}` : `${next % 6 ? 'na' : 'no'} ${WEEKDAYS[next]}`}.</p>${rest}<//>`;
  }
  return todays.map((w) => {
    const session = db().sessions.find((s) => s.workoutId === w.id && s.date === today() && s.finishedAt);
    if (session) {
      const volume = sessionVolume(session);
      return html`<${Panel} key=${w.id} color="verde" solid=${true} icon="ok" title=${w.name} note="feito hoje"><p>${sessionSets(session)} séries${volume ? tr` e ${num(volume)} kg levantados no total` : ''}. Agora coma bem e durma cedo.</p><//>`;
    }
    return html`<${Panel} key=${w.id} solid=${true} icon="treinos" title=${w.name} note=${`hoje${w.start ? tr`, às ${w.start}` : ''}`}>
      <p>${names(w)}.</p>
      <div class="row"><a class="btn" href=${link('treinar', w.id)}><${Icon} name="tocar" size=${20} />Começar treino</a><span>${duration(workoutMinutes(w))}</span></div>
      ${rest}
    <//>`;
  });
}

function History({ list }) {
  const sessions = finished();
  const keys = weekKeys(today());
  const week = sessions.filter((s) => keys.includes(s.date));
  const volume = week.reduce((sum, s) => sum + sessionVolume(s), 0);
  const planned = Math.max(week.length, Math.round(list.reduce((sum, w) => sum + timesPerWeek(w, list), 0)));

  return html`
    <${Panel} title="Esta semana" note=${tr`${week.length} de ${planned} ${planned === 1 ? tr('treino') : tr('treinos')}`}>
      <${SegBar} height=${20} label=${tr`${week.length} de ${planned} treinos feitos`} parts=${Array.from({ length: planned }, (_, i) => ({ key: i, size: 1, fill: i < week.length ? 1 : 0 }))} />
      <p>${volume ? tr`Você levantou ${num(volume)} kg no total.` : sessions.length ? tr('O primeiro treino da semana começa a contagem.') : tr('Os treinos concluídos aparecem aqui, com a carga total, os recordes e a evolução de cada exercício.')}</p>
    <//>
    <${Panel} plain=${true} title="Séries por músculo na semana"><${Muscles} exercises=${list.flatMap((w) => w.exercises.map((e) => ({ ...e, sets: e.sets * timesPerWeek(w, list) }))).filter((e) => e.sets)} /><//>
    ${sessions.length > 0 && html`
      <${Progress} sessions=${sessions} />
      <${Panel} plain=${true} title="Últimos treinos">
        <ul class="list">${sessions.slice(0, 6).map((s) => {
    const best = records(s, sessions);
    return html`<li key=${s.id}><div class="item"><span class="grow">
            <span class="strong">${s.name}</span>
            <span class="small mute" style="display:block">${relativeDay(s.date)}, ${sessionSets(s)} séries${sessionVolume(s) ? `, ${num(sessionVolume(s))} kg` : ''}</span>
            ${best.length > 0 && html`<span class="record"><${Icon} name="trofeu" size=${18} />Recorde em ${best.map((r) => r.name.toLowerCase()).join(', ')}</span>`}
          </span></div></li>`;
  })}</ul>
      <//>`}`;
}

/** Maior carga de cada treino para um exercício escolhido. */
function Progress({ sessions }) {
  const loads = {};
  for (const s of [...sessions].reverse()) {
    for (const e of s.exercises) {
      const top = Math.max(0, ...e.sets.filter((x) => x.done).map((x) => x.load || 0));
      if (top) (loads[e.name] ??= []).push({ date: s.date, value: top });
    }
  }
  const options = Object.keys(loads).filter((n) => loads[n].length >= 2).sort((a, b) => loads[b].length - loads[a].length);
  const [name, setName] = useState(null);
  if (!options.length) return null;
  const chosen = options.includes(name) ? name : options[0];
  return html`<${Panel} plain=${true} title="Evolução de carga">
    <${Select} value=${chosen} onChange=${setName} options=${options.map((n) => [n, n])} />
    <${LineChart} points=${loads[chosen]} unit="kg" label=${tr`Maior carga em ${chosen}`} />
  <//>`;
}

/** Séries por grupo muscular, uma barra para cada um. */
function Muscles({ exercises }) {
  const sets = {};
  // Aquecimento prepara, não conta como série do músculo.
  for (const e of exercises.filter((x) => !/^(?:aquecimento|warm[- ]?up)/i.test(x.name))) sets[e.group || 'Outros'] = (sets[e.group || 'Outros'] || 0) + (e.sets || 0);
  // Ficha que reveza conta meia vez na semana: a soma pode quebrar, a tela mostra inteiro.
  const rows = Object.entries(sets).map(([name, count]) => [name, Math.round(count)]).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
  return html`<ul class="muscles">${rows.map(([name, count]) => html`<li key=${name} data-c=${MUSCLE_COLORS[name] || 'cinza'}><span>${tr(name)}</span><${Bar} value=${(count / rows[0][1]) * 100} height=${14} label=${tr`${tr(name)}: ${count} séries`} /><b>${count}</b></li>`)}</ul>`;
}

function Detail({ workout }) {
  const [open, setOpen] = useState(null);
  const sessions = db().sessions;
  const mine = finished().filter((s) => s.workoutId === workout.id);
  const count = mine.length;
  const volumes = [...mine].reverse().map((s) => ({ date: s.date, value: sessionVolume(s) })).filter((p) => p.value > 0);
  const mates = workout.alternate && workout.days?.length ? partners(workout, db().workouts).filter((w) => w.alternate) : [];
  const turn = mates.length ? ` ${tr`Reveza com ${mates.map((w) => w.name).join(tr(' e '))}: uma ficha de cada vez nos dias em comum.`}` : '';
  const lead = tr`${workout.days?.length ? tr`Treino de ${daysText(workout.days).replace(/^de /, '')}${workout.start ? tr`, às ${workout.start}` : ''}. ` : ''}Leva cerca de ${duration(workoutMinutes(workout))}.${count ? tr` Você já fez ${count === 1 ? tr('uma vez') : tr`${count} vezes`}.` : ''}` + turn;
  return html`<${Page} title=${workout.name} icon=${icon} lead=${lead} back=${[link('treinos'), tr('Treinos')]} actions=${html`
      <a class="btn line" href=${link('treinos', workout.id, 'editar')}>Editar</a>
      <a class="btn" href=${link('treinar', workout.id)}><${Icon} name="tocar" size=${20} />Começar treino</a>`} side=${html`
      <${Panel} plain=${true} title="Séries por músculo"><${Muscles} exercises=${workout.exercises} /><//>
      ${volumes.length >= 2 && html`<${Panel} plain=${true} title="Carga total por treino"><${LineChart} points=${volumes} unit="kg" label=${tr`Carga total em ${workout.name}`} /><//>`}`}>
    <ol class="exercises">
      ${workout.exercises.map((e, i) => {
    const last = lastSets(e.name, sessions);
    const expanded = open === i;
    return html`<li key=${i} class="exercise">
          <button class="exercise-head" aria-expanded=${String(expanded)} onClick=${() => setOpen(expanded ? null : i)}>
            <${Tile} letter=${String(i + 1)} size=${34} />
            <span class="grow"><b>${e.name}</b><${Dose} exercise=${e} /></span>
            <${MediaMarks} items=${e.media} />
            <span class=${cls('turn', expanded && 'is-open')}><${Icon} name="baixo" size=${20} /></span>
          </button>
          ${expanded && html`<div class="exercise-body">
            <${Gallery} items=${e.media} name=${e.name} />
            ${e.note && html`<p>${e.note}</p>`}
            <p class="mute">${last ? tr`Última vez, ${formatDate(last.date)}: ${last.sets.map((s) => (s.load ? `${num(s.load, 1)} kg x ${s.reps}` : s.reps)).join(', ')}.` : tr('Você ainda não registrou este exercício.')}</p>
            ${!e.media?.length && html`<p class="small mute">Sem foto nem vídeo. Dá para adicionar em <a href=${link('treinos', workout.id, 'editar')}>Editar</a>, até com link do YouTube.</p>`}
          </div>`}
        </li>`;
  })}
    </ol>
  <//>`;
}


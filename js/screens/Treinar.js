// Modo treino: uma série por vez, botão grande, vídeo na tela e o descanso cronometrado.
// Tudo é salvo a cada toque, então dá para fechar o app no meio e continuar depois.

import { tr } from '../i18n.js';
import { html, cls, confirmBox, num, readNumber, useEffect, useRef, useState } from '../ui.js';
import { db, get, patch, put, remove } from '../store.js';
import { go, link } from '../router.js';
import { diffDays, duration, formatDate, today } from '../domain/dates.js';
import { lastSets, records, repsTarget, sessionSets, sessionVolume } from '../domain/workouts.js';
import { trainingRun } from '../domain/energy.js';
import { keepAwake, signal, unlockSound } from '../services/sound.js';
import { Icon } from '../components/Icon.js';
import { Fact, Panel, Tile } from '../components/Panel.js';
import { Bar, SegBar } from '../components/Bars.js';
import { Gallery, MediaField } from '../components/Media.js';
import { Sheet } from '../components/Sheet.js';
import { restText } from './TreinoEditor.js';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** "30 s" ou "2 min" viram segundos. Repetições comuns devolvem null. */
function timedSeconds(reps) {
  const match = String(reps).match(/(\d+)\s*(s|seg|min)/i);
  return match ? +match[1] * (/^min/i.test(match[2]) ? 60 : 1) : null;
}

function begin(workout) {
  const { sessions } = db();
  return put('sessions', {
    workoutId: workout.id, name: workout.name, date: today(), startedAt: new Date().toISOString(), finishedAt: null, index: 0, timer: null,
    exercises: workout.exercises.map((e) => {
      const last = lastSets(e.name, sessions);
      return {
        name: e.name, group: e.group, reps: e.reps, rest: e.rest ?? 60,
        sets: Array.from({ length: e.sets }, (_, i) => ({
          load: last?.sets[i]?.load ?? last?.sets.at(-1)?.load ?? e.load ?? 0,
          reps: repsTarget(e.reps, i) || last?.sets[i]?.reps || 10,
          done: false,
        })),
      };
    }),
  });
}

export default function Treinar({ route }) {
  const workout = get('workouts', route.id);
  const session = db().sessions.find((s) => s.workoutId === route.id && !s.finishedAt && diffDays(s.date, today()) <= 1);
  const doneToday = db().sessions.find((s) => s.workoutId === route.id && s.finishedAt && s.date === today());
  const [finished, setFinished] = useState(null);

  useEffect(() => { if (workout && !session && !doneToday) begin(workout); }, [route.id]);
  useEffect(keepAwake, []);

  const summary = finished && get('sessions', finished);
  if (summary) return html`<${Summary} session=${summary} />`;
  if (!workout) return html`<${Frame} class="live-end"><h1 class="title">Essa ficha não existe mais</h1><div><a class="btn" href=${link('treinos')}>Ver minhas fichas</a></div><//>`;
  if (session) return html`<${Live} key=${session.id} workout=${workout} session=${session} onFinish=${setFinished} />`;
  if (doneToday) {
    return html`<${Frame} class="live-end"><${Tile} color="verde" icon="ok" size=${64} /><h1 class="title">Você já fez ${workout.name} hoje</h1>
      <div class="row"><a class="btn" href=${link('hoje')}>Ir para Hoje</a><button class="btn line" onClick=${() => begin(workout)}>Fazer de novo</button></div><//>`;
  }
  return html`<${Frame} />`;
}

const Frame = ({ children, class: extra }) => html`<main class=${cls('live', extra)} id="conteudo" tabindex="-1">${children}</main>`;

function Live({ workout, session, onFinish }) {
  const save = (changes) => put('sessions', { ...session, ...changes });
  const index = Math.min(session.index, session.exercises.length - 1);
  const exercise = session.exercises[index];
  const source = workout.exercises.find((e) => e.name === exercise.name);
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const pending = exercise.sets.findIndex((s) => !s.done);
  const current = editing ?? pending;
  const set = exercise.sets[current];
  const timed = timedSeconds(exercise.reps);
  const left = session.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
  const last = lastSets(exercise.name, db().sessions, session.id);
  const jump = (i) => { setEditing(null); save({ index: i }); };

  const withSets = (sets) => session.exercises.map((e, i) => (i === index ? { ...e, sets } : e));
  const change = (changes) => save({
    // Mudou a carga? As séries que ainda faltam acompanham.
    exercises: withSets(exercise.sets.map((s, i) => (i === current ? { ...s, ...changes } : 'load' in changes && i > current && !s.done ? { ...s, load: changes.load } : s))),
  });

  const complete = () => {
    unlockSound();
    if (editing != null) { setEditing(null); return; }
    const sets = exercise.sets.map((s, i) => (i === current ? { ...s, done: true } : s));
    const exercises = withSets(sets);
    const finishedExercise = sets.every((s) => s.done);
    const next = finishedExercise ? exercises.findIndex((e, i) => i > index && e.sets.some((s) => !s.done)) : index;
    const anyLeft = exercises.some((e) => e.sets.some((s) => !s.done));
    const goTo = next === -1 ? exercises.findIndex((e) => e.sets.some((s) => !s.done)) : next;
    signal('toque');
    save({
      exercises,
      index: anyLeft ? goTo : index,
      timer: anyLeft && exercise.rest ? { kind: 'descanso', until: Date.now() + exercise.rest * 1000, total: exercise.rest } : null,
    });
  };
  const countdown = () => { unlockSound(); save({ timer: { kind: 'serie', until: Date.now() + timed * 1000, total: timed } }); };

  const finish = async () => {
    const done = sessionSets(session);
    if (!done) {
      const ok = await confirmBox({ title: tr('Sair sem registrar?'), text: tr('Você ainda não terminou nenhuma série.'), confirm: tr('Sair do treino'), cancel: tr('Continuar') });
      if (ok) { remove('sessions', session.id); go('treinos', workout.id); }
      return;
    }
    if (left && !(await confirmBox({ title: tr('Terminar agora?'), text: tr`${left === 1 ? tr('Falta 1 série') : tr`Faltam ${left} séries`}. O que você já fez fica registrado.`, confirm: tr('Terminar treino'), cancel: tr('Continuar') }))) return;
    const minutes = Math.min(300, Math.max(1, Math.round((Date.now() - new Date(session.startedAt)) / 60000)));
    save({ finishedAt: new Date().toISOString(), timer: null, minutes });
    onFinish(session.id);
  };

  return html`<${Frame}>
    <header class="live-head">
      <a class="textbtn" href=${link('hoje')}><${Icon} name="voltar" size=${18} />Sair</a>
      <span class="strong">${workout.name}</span>
      <button class="textbtn" onClick=${finish}>Terminar</button>
    </header>
    <${SegBar} height=${38} label="Exercícios do treino" parts=${session.exercises.map((e, i) => {
    const part = e.sets.filter((s) => s.done).length / e.sets.length;
    return { key: i, size: e.sets.length, fill: part, text: e.name, title: tr`${e.name}, ${Math.round(part * 100)}% feito`, onClick: () => jump(i) };
  })} />
    <div class="live-body">
      <section class="stack live-media">
        <div class="stack-s">
          <h1 class="title">${exercise.name}</h1>
          <p>${exercise.sets.length} séries de ${exercise.reps}, descanso de ${restText(exercise.rest)}.
            ${last && html`<span class="mute"> Última vez, ${formatDate(last.date)}: ${last.sets.map((s) => (s.load ? `${num(s.load, 1)} x ${s.reps}` : s.reps)).join(', ')}.</span>`}</p>
          ${source?.note && html`<p>${source.note}</p>`}
        </div>
        <${Gallery} key=${exercise.name} items=${source?.media} name=${exercise.name} autoplay=${true} />
        ${source && !source.media?.length && html`<div><button class="btn line" onClick=${() => setAdding(true)}><${Icon} name="video" size=${20} />Adicionar vídeo ou foto</button></div>`}
        <${Panel} plain=${true} title="Exercícios"><ol class="live-plan">
          ${session.exercises.map((e, i) => html`<li key=${i} class=${cls(i === index && 'is-now')}>
            <button onClick=${() => jump(i)}>${e.name}</button>
            <span class="live-dots" role="img" aria-label=${tr`${e.sets.filter((s) => s.done).length} de ${e.sets.length} séries`}>${e.sets.map((s, j) => html`<i key=${j} class=${cls(s.done && 'is-done')}></i>`)}</span>
          </li>`)}
        </ol><//>
      </section>
      <${Panel} class="live-set">
        ${set ? html`
          <h2 class="h2">${editing != null ? tr('Corrigir série') : tr('Série')} ${current + 1}${editing == null ? tr` de ${exercise.sets.length}` : ''}</h2>
          <div class="live-values">
            <${Dial} label="Carga em kg" value=${set.load} step=${2.5} onChange=${(load) => change({ load })} />
            ${!timed && html`<${Dial} label="Repetições" value=${set.reps} step=${1} onChange=${(reps) => change({ reps })} />`}
          </div>
          ${timed && editing == null
    ? html`<div class="stack-s"><button class="btn live-go" onClick=${countdown}>Contar ${restText(timed)}</button><div><button class="textbtn" onClick=${complete}>Já fiz, marcar como feita</button></div></div>`
    : html`<button class="btn live-go" onClick=${complete}>${editing != null ? tr('Pronto') : tr('Terminei a série')}</button>`}`
    : html`<h2 class="h2">Exercício completo</h2>
          ${left ? html`<button class="btn live-go" onClick=${() => save({ index: session.exercises.findIndex((e) => e.sets.some((s) => !s.done)) })}>Próximo exercício</button>` : html`<button class="btn live-go" onClick=${finish}>Terminar treino</button>`}`}
        <ol class="live-list">
          ${exercise.sets.map((s, i) => html`<li key=${i} class=${cls(s.done && 'is-done', i === current && 'is-now')}>
            <b>${i + 1}</b>
            <span class="grow">${s.load ? `${num(s.load, 1)} kg` : tr('sem carga')}${timed ? `, ${restText(timed)}` : ` x ${s.reps}`}</span>
            ${s.done ? html`<button class="textbtn small" onClick=${() => setEditing(i)}>Corrigir</button>` : i === current && html`<span class="small strong">agora</span>`}
          </li>`)}
        </ol>
        <div><button class="textbtn" onClick=${() => save({ exercises: withSets([...exercise.sets, { ...exercise.sets.at(-1), done: false }]) })}><${Icon} name="novo" size=${18} />Adicionar série</button></div>
      <//>
    </div>
    ${session.timer && html`<${Timer} key=${session.timer.until} timer=${session.timer}
      next=${pending >= 0 ? tr`${exercise.name}, série ${pending + 1}` : ''}
      onMore=${() => save({ timer: { ...session.timer, until: session.timer.until + 15000, total: session.timer.total + 15 } })}
      onEnd=${() => (session.timer.kind === 'serie' ? complete() : save({ timer: null }))}
      onCancel=${() => save({ timer: null })} />`}
    ${adding && html`<${Sheet} title=${exercise.name} onClose=${() => setAdding(false)} footer=${html`<button class="btn wide" onClick=${() => setAdding(false)}>Pronto</button>`}>
      <${MediaField} items=${source.media || []} name=${exercise.name}
        onChange=${(media) => patch('workouts', workout.id, { exercises: workout.exercises.map((e) => (e === source ? { ...e, media } : e)) })} />
    <//>`}
  <//>`;
}

/** Valor grande com menos e mais, que também aceita digitar. */
function Dial({ label, value, step, onChange }) {
  const [text, setText] = useState(null);
  const set = (next) => onChange(Math.max(0, Math.min(999, Math.round(next * 100) / 100)));
  return html`<div class="dial" role="group" aria-label=${label}>
    <span class="strong">${label}</span>
    <div>
      <button aria-label=${tr`Diminuir ${label.toLowerCase()}`} onClick=${() => set((Math.ceil(value / step - 1e-9) - 1) * step)}><svg width="26" height="26" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M5 12h14" /></svg></button>
      <label><span class="sr">${label}</span><input inputmode="decimal" value=${text ?? num(value, 2)} onFocus=${(e) => e.target.select()} onInput=${(e) => { setText(e.target.value); const v = readNumber(e.target.value); if (v != null) set(v); }} onBlur=${() => setText(null)} /></label>
      <button aria-label=${tr`Aumentar ${label.toLowerCase()}`} onClick=${() => set((Math.floor(value / step + 1e-9) + 1) * step)}><${Icon} name="novo" size=${26} /></button>
    </div>
  </div>`;
}

/** Descanso ou série por tempo, numa faixa fixa embaixo. A barra esvazia e a faixa fica verde na hora de voltar. */
function Timer({ timer, next, onMore, onEnd, onCancel }) {
  const [now, setNow] = useState(Date.now());
  const rang = useRef(false);
  const left = Math.max(0, (timer.until - now) / 1000);
  const working = timer.kind === 'serie';

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (left > 0 || rang.current) return;
    rang.current = true;
    signal('fim');
    if (working) onEnd();
  }, [left > 0]);

  return html`<aside class="panel is-solid timer" data-c=${left <= 0 ? 'verde' : working ? 'vermelho' : 'indigo'} role="timer" aria-label=${working ? tr('Tempo da série') : tr('Descanso')}>
    <div class="timer-main">
      <span class="timer-number">${left > 0 ? clock(Math.ceil(left)) : tr('Vai!')}</span>
      <div class="grow"><p class="strong">${left <= 0 ? next : working ? tr('Segura firme') : tr('Descanso')}</p>${left > 0 && !working && next && html`<p class="small">Depois: ${next}</p>`}</div>
    </div>
    <${Bar} value=${(left / timer.total) * 100} height=${14} label="Tempo restante" />
    <div class="row">
      ${left > 0 && !working && html`<button class="btn line" onClick=${onMore}>Mais 15 s</button>`}
      ${working ? html`<button class="btn line" onClick=${onCancel}>Parar</button>` : html`<button class="btn grow" onClick=${onEnd}>${left > 0 ? tr('Pular descanso') : tr('Começar série')}</button>`}
    </div>
  </aside>`;
}

function Summary({ session }) {
  const best = records(session, db().sessions);
  const volume = sessionVolume(session);
  const run = trainingRun(db());
  const facts = [['amarelo', '30', tr('pontos')], ['vermelho', sessionSets(session), tr('séries')], ['azul', duration(session.minutes), tr('de treino')], volume && ['verde', num(volume), tr('kg no total')]].filter(Boolean);
  return html`<${Frame} class="live-end">
    <${Tile} color="verde" icon="ok" size=${88} class="live-won" />
    <h1 class="title">Treino feito</h1>
    <ul class="facts">${facts.map(([color, value, label]) => html`<${Fact} key=${label} color=${color} value=${value} label=${label} />`)}</ul>
    ${best.length > 0 && html`<${Panel} color="amarelo" icon="trofeu" title=${best.length === 1 ? tr('Recorde novo') : tr('Recordes novos')}>
      <ul class="list">${best.map((r) => html`<li key=${r.name}><div class="item"><span class="grow strong">${r.name}</span><span>força estimada de ${num(r.now, 1)} kg, antes ${num(r.before, 1)} kg</span></div></li>`)}</ul><//>`}
    ${run >= 5 && html`<p class="measure">Já são ${run} dias seguidos de treino. Que tal descansar amanhã?</p>`}
    <div class="row"><a class="btn" href=${link('hoje')}>Voltar para Hoje</a><a class="btn line" href=${link('treinos')}>Ver treinos</a></div>
  <//>`;
}

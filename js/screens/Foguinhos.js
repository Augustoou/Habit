// Foguinhos: hábitos em sequência e vícios largados. A chama muda conforme o tempo passa.

import { lang, tr } from '../i18n.js';
import { html, confirmBox, num, toast, useEffect, useNow, useState } from '../ui.js';
import { db, get, patch, profile, remove, shown } from '../store.js';
import { go, link } from '../router.js';
import { addDays, formatDate, today, toKey, weekStart } from '../domain/dates.js';
import { dailyGoals } from '../domain/body.js';
import { habitLevel, quitLevel } from '../domain/flames.js';
import { cleanOn } from '../domain/points.js';
import { dayStatus, phraseFor, plural, quitText, RULES, ruleText, streakStatus } from '../domain/streaks.js';
import { aiInfo, aiSettings, supportChat } from '../ai/index.js';
import { supportFor } from '../ai/support.js';
import { Page } from '../components/Shell.js';
import { Fact, Panel, Tile } from '../components/Panel.js';
import { Icon } from '../components/Icon.js';
import { Flame } from '../components/Flame.js';
import { Calendar, Collection, dayOf, flameName, flameTint, markDay, NextFlame, quitNumber, RelapseSheet } from '../components/Streak.js';
import { StreakEditor } from './FoguinhoEditor.js';

const goalsNow = () => dailyGoals(db(), profile());

export default function Foguinhos({ route }) {
  if (route.id === 'novo') return html`<${StreakEditor} />`;
  if (route.id) {
    const streak = get('streaks', route.id);
    if (!streak) return html`<${Page} title="Esse foguinho não existe mais" back=${[link('foguinhos'), tr('Foguinhos')]} />`;
    if (route.extra === 'editar') return html`<${StreakEditor} key=${streak.id} streak=${streak} />`;
    return html`<${streak.kind === 'vicio' ? Quit : Habit} key=${streak.id} streak=${streak} />`;
  }
  return html`<${List} />`;
}

// ---------- lista ----------

/** Chama mais alta já alcançada, contando recordes. */
const highest = (rows) => Math.max(-1, ...rows.map(({ streak, status }) => Math.max(status.level, streak.kind === 'vicio' ? quitLevel(Math.floor(status.best / 30.44)) : habitLevel(status.best))));

function List() {
  const now = useNow(60000);
  const goals = goalsNow();
  const rows = db().streaks.map((streak) => ({ streak, status: streakStatus(streak, db(), goals, now) }));

  return html`<${Page} title="Foguinhos" icon=${html`<${Tile} icon="foguinhos" size=${46} />`} side=${html`<${Collection} level=${highest(rows)} />`}
    actions=${rows.length > 0 && html`<a class="btn" href=${link('foguinhos', 'novo')}><${Icon} name="novo" size=${20} />Novo foguinho</a>`}>
    ${rows.length ? html`<ul class="hearths">${rows.map(({ streak, status }) => html`<${Hearth} key=${streak.id} streak=${streak} status=${status} />`)}</ul>`
    : html`<div class="empty">
        <${Flame} level=${0} size=${150} />
        <h2 class="h2">Acenda o seu primeiro foguinho</h2>
        <p>Escolha algo para fazer em sequência${shown('vicio') ? tr(' ou um vício para largar') : ''}. A chama nasce pequena e vira outra conforme os dias passam.</p>
        <a class="btn" href=${link('foguinhos', 'novo')}>Criar foguinho</a>
      </div>`}
  <//>`;
}

function Hearth({ streak, status }) {
  const quit = streak.kind === 'vicio';
  const lit = quit || status.count > 0;
  const [count, unit] = quit ? quitNumber(status) : [status.count, status.count === 1 ? tr('dia seguido') : tr('dias seguidos')];
  return html`<li class="hearth" ...${flameTint(status.level, lit)}>
    <a class="hearth-top" href=${link('foguinhos', streak.id)}>
      <${Flame} tight=${true} level=${status.level} size=${128} lit=${lit} />
      <span class="grow"><b class="huge">${count}</b><b>${unit}</b><span>${quit ? tr`sem ${streak.name.toLowerCase()}` : streak.name}</span></span>
    </a>
    <p class="hearth-phrase">${phraseFor(streak, status)}</p>
    <${NextFlame} status=${status} />
    <${Action} streak=${streak} status=${status} />
  </li>`;
}

const WHERE = { treino: [tr('Ir para Treinos'), 'treinos'], projeto: [tr('Ir para Projetos'), 'projetos'], tarefa: [tr('Ir para Hoje'), 'hoje'], dia: [tr('Ir para Hoje'), 'hoje'], agua: [tr('Registrar água'), 'comida'], comida: [tr('Registrar refeição'), 'comida'], sono: [tr('Registrar sono'), 'sono'] };

/** O que dá para fazer agora: marcar, ir até onde a regra se cumpre ou pedir socorro. */
function Action({ streak, status, children }) {
  if (streak.kind === 'vicio') return html`<div class="row"><a class="btn" href=${link('sos', streak.id)}>Estou quase cedendo</a>${children}</div>`;
  if (status.today === 'done') {
    return html`<div class="row"><button class="btn line" aria-pressed="true" title="Toque para desmarcar" onClick=${() => markDay(streak)}><${Icon} name="ok" size=${20} />Feito hoje</button></div>`;
  }
  if (!RULES[streak.rule].auto) {
    return html`<div class="row"><button class="btn" onClick=${() => markDay(streak)}>Fiz hoje</button>${status.today === 'off' && html`<span class="small mute grow">Hoje não é dia marcado, mas conta se você fizer.</span>`}</div>`;
  }
  const [label, place] = WHERE[streak.rule];
  return html`<div class="row"><a class="btn line" href=${link(place)}>${label}</a><span class="small mute grow">Acende sozinho.</span></div>`;
}

/** O bloco grande da chama, no topo de cada foguinho. */
function Hero({ level, lit, count, unit, phrase, children }) {
  return html`<section class="hero" ...${flameTint(level, lit)}>
    <${Flame} tight=${true} level=${level} size=${250} lit=${lit} label=${lit ? tr`Chama ${flameName(Math.max(0, level))}` : tr('Chama apagada')} />
    <div class="stack-s">
      <p class="hero-count"><b class="huge">${count}</b><span class="h2">${unit}</span></p>
      <p class="lead">${phrase}</p>
      ${children}
    </div>
  </section>`;
}

/** Cinco semanas completas, terminando na semana atual. */
function lastWeeks(read) {
  const start = addDays(weekStart(today()), -28);
  return Array.from({ length: 35 }, (_, i) => {
    const date = addDays(start, i);
    return { date, status: date > today() ? 'future' : read(date) };
  });
}

async function erase(streak) {
  if (!(await confirmBox({ title: tr`Excluir ${streak.name}?`, text: tr('A contagem e o histórico saem junto.'), confirm: tr('Excluir foguinho') }))) return;
  const undo = remove('streaks', streak.id);
  toast(tr('Foguinho excluído'), { action: tr('Desfazer'), onAction: undo });
  go('foguinhos');
}

const Edit = ({ streak }) => html`<a class="btn line" href=${link('foguinhos', streak.id, 'editar')}>Editar</a><button class="btn line" onClick=${() => erase(streak)}>Excluir</button>`;


// ---------- hábito ----------

function Habit({ streak }) {
  const goals = goalsNow();
  const status = streakStatus(streak, db(), goals);
  const total = db().streakLogs.filter((l) => l.streakId === streak.id && l.done).length;

  return html`<${Page} title=${streak.name} lead=${ruleText(streak, db())} back=${[link('foguinhos'), tr('Foguinhos')]} actions=${html`<${Edit} streak=${streak} />`}
    side=${html`<${Collection} level=${Math.max(status.level, habitLevel(status.best))} />`}>
    <${Hero} level=${status.level} lit=${status.count > 0} count=${status.count} unit=${status.count === 1 ? tr('dia seguido') : tr('dias seguidos')} phrase=${phraseFor(streak, status)}>
      <${NextFlame} status=${status} />
      <${Action} streak=${streak} status=${status} />
    <//>
    <ul class="facts">
      <${Fact} color="amarelo" value=${status.best} label=${status.best === 1 ? tr('dia de recorde') : tr('dias de recorde')} />
      ${streak.rule === 'manual' && total > 0 && html`<${Fact} color="verde" value=${total} label=${total === 1 ? tr('dia marcado no total') : tr('dias marcados no total')} />`}
    </ul>
    <${Panel} title="Últimas cinco semanas" ...${flameTint(status.level, status.count > 0)}>
      <${Calendar} label="Dias cumpridos" days=${lastWeeks((date) => (date < streak.since ? 'before' : dayStatus(streak, date, db(), goals)))} onPick=${(date) => markDay(streak, date)} />
      <p class="small mute">Toque num dia para marcar ou desmarcar.</p>
    <//>
  <//>`;
}

// ---------- vício ----------

function Quit({ streak }) {
  const now = useNow(30000);
  const status = streakStatus(streak, db(), null, now);
  const [relapse, setRelapse] = useState(false);
  const [count, unit] = quitNumber(status);
  const name = streak.name.toLowerCase();
  const support = supportFor(streak);
  const message = useDailyMessage(streak);

  return html`<${Page} title=${tr`Sem ${name}`} lead=${status.months ? tr`${quitText(status, streak.startedAt, now)} de caminho` : ''} back=${[link('foguinhos'), tr('Foguinhos')]} actions=${html`<${Edit} streak=${streak} />`}
    side=${html`
      ${streak.reasons && html`<${Panel} color="rosa" title="Por que você parou"><p class="lead">${streak.reasons}</p><//>`}
      <${Collection} level=${status.level} kind="vicio" title="Uma chama por mês" />
      ${support.warning && html`<div class="note"><p>${support.warning}</p></div>`}`}>
    <${Hero} level=${status.level} lit=${true} count=${count} unit=${tr`${unit} sem ${name}`} phrase=${message || phraseFor(streak, status)}>
      <${NextFlame} status=${status} />
      <${Action} streak=${streak} status=${status}><button class="btn line" onClick=${() => setRelapse(true)}>Eu cedi</button><//>
    <//>
    <ul class="facts">
      <${Fact} color="verde" value=${status.resisted} label=${status.resisted === 1 ? tr('vontade vencida') : tr('vontades vencidas')} />
      <${Fact} color="amarelo" value=${status.best} label=${status.best === 1 ? tr('dia de recorde') : tr('dias de recorde')} />
      ${status.saved > 0 && html`<${Fact} color="azul" value=${lang === 'pt' ? `R$ ${num(status.saved)}` : num(status.saved)} label="que você não gastou" />`}
    </ul>
    <${Panel} title="Últimas cinco semanas" ...${flameTint(status.level)}>
      <${Calendar} label=${tr`Dias sem ${name}`} days=${lastWeeks((date) => (date < firstDay(streak) ? 'before' : cleanOn(streak, date) ? 'done' : 'miss'))} />
      ${status.next && html`<p class="small mute">A chama ${flameName(status.next.level)} acende em ${formatDate(toKey(status.nextAt))}.</p>`}
    <//>
    ${relapse && html`<${RelapseSheet} streak=${streak} onClose=${() => setRelapse(false)} />`}
  <//>`;
}

const firstDay = (streak) => dayOf(streak.history?.[0]?.from || streak.startedAt);

/** Com uma IA na nuvem e a permissão dada, ela escreve uma mensagem por dia. Sem isso, vale a frase do Habit. */
function useDailyMessage(streak) {
  const allowed = aiInfo().big && aiSettings().shareQuit;
  const saved = streak.message?.date === today() ? streak.message.text : '';
  useEffect(() => {
    if (!allowed || saved) return undefined;
    const abort = new AbortController();
    supportChat({ streak, signal: abort.signal, daily: true, messages: [{ role: 'user', content: tr('Escreva uma mensagem de apoio para o meu dia de hoje, em no máximo duas frases, sem fazer perguntas.') }] })
      .then(({ text, by }) => { if (by && !abort.signal.aborted) patch('streaks', streak.id, { message: { date: today(), text } }); });
    return () => abort.abort();
  }, [streak.id, allowed]);
  return saved;
}

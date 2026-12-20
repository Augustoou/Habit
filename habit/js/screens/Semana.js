// Semana: os pontos de cada dia em sete barras, de onde eles vieram e tudo o que foi feito.

import { html, num, upper, useState } from '../ui.js';
import { db, profile, shown } from '../store.js';
import { link } from '../router.js';
import { addDays, dayFrom, duration, formatDay, formatDate, fromKey, MONTHS, today, weekStart } from '../domain/dates.js';
import { weekReport } from '../domain/points.js';
import { DayNav, Page } from '../components/Shell.js';
import { Fact, Meter, Panel, Tile } from '../components/Panel.js';
import { Bar, POINT_AREAS, WeekBars, WeekLegend } from '../components/Bars.js';
import { Analysis } from '../components/AiText.js';

const COLOR = Object.fromEntries(POINT_AREAS);

/** '14 a 20 de dezembro' ou '28 dez a 3 jan'. */
function rangeText(start, end) {
  const [a, b] = [fromKey(start), fromKey(end)];
  const short = (d) => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} de ${MONTHS[b.getMonth()]}` : `${short(a)} a ${short(b)}`;
}

function compare(week, current) {
  const gap = week.total - week.previous;
  if (!week.previous) return ['Pontos da semana', 'Cada tarefa, treino, hora de projeto e cuidado com o corpo vira ponto'];
  if (gap > 0) return [`${num(gap)} a mais que na semana anterior`, current && 'E ela ainda não acabou'];
  // Meia semana não se compara com uma inteira: aqui vale o que falta e como estava no mesmo dia.
  if (gap < 0 && current) return [`Faltam ${num(-gap)} para igualar a semana anterior`, week.total > week.pace ? `Você está ${num(week.total - week.pace)} à frente do mesmo dia da semana passada` : `Ela fechou com ${num(week.previous)} pontos`];
  if (gap < 0) return [`${num(-gap)} a menos que na semana anterior`];
  return ['O mesmo que na semana anterior'];
}

export default function Semana({ route }) {
  const date = dayFrom(route.id, today());
  const week = weekReport(date, db(), profile());
  const current = weekStart(date) === weekStart(today());
  const [picked, setPicked] = useState(null);
  const day = week.days.find((d) => d.date === picked && !d.future) || week.days.find((d) => d.date === date);
  const [title, text] = compare(week, current);
  const after = addDays(week.end, 7);

  return html`<${Page} title="Sua semana" lead=${upper(rangeText(week.start, week.end))} icon=${html`<${Tile} icon="semana" size=${46} />`} side=${html`<${Numbers} week=${week} current=${current} />`}
    actions=${html`<${DayNav} prev=${link('semana', addDays(week.start, -1))} next=${!current && link('semana', after > today() ? today() : after)} now=${!current && link('semana')} labels=${['Semana anterior', 'Próxima semana']} />`}>
    <${Meter} label="Pontos da semana" value=${num(week.total)} unit=${week.total === 1 ? 'ponto' : 'pontos'} title=${title} text=${text}>
      <${WeekBars} days=${week.days} height=${200} selected=${day.date} onPick=${setPicked} />
      <${WeekLegend} />
    <//>
    <${Panel} plain=${true} title=${upper(formatDay(day.date))} note=${day.planned > 0 ? `${day.percent}% do planejado` : ''} aria-live="polite">
      ${day.items.length ? html`<ul class="list">${day.items.map((item, i) => html`<li key=${i}><div class="item" data-c=${COLOR[item.area]}>
          <i class="dot"></i><span class="grow"><span class="strong">${item.label}</span>${item.detail && html`<span class="small mute" style="display:block">${item.detail}</span>`}</span>
          <span class="tag">${item.points}</span>
        </div></li>`)}
        <li><div class="item"><span class="grow strong">Total do dia</span><span class="mid">${num(day.total)}</span></div></li></ul>`
    : html`<p>${day.date === today() ? `Nada feito ainda hoje. O primeiro ponto vem com a primeira tarefa${shown('comida') ? ', ou com a meta de água' : ''}.` : 'Nenhum registro neste dia.'}</p>`}
      <div><a class="btn line small" href=${link('hoje', day.date)}>Abrir este dia</a></div>
    <//>
  <//>`;
}

function Numbers({ week, current }) {
  const rows = [
    ['violeta', num(week.tasks), week.tasks === 1 ? 'tarefa feita' : 'tarefas feitas', true],
    ['vermelho', num(week.workouts), week.workouts === 1 ? 'treino' : 'treinos', shown('treinos')],
    ['vermelho', num(week.volume), 'kg levantados', week.volume > 0],
    ['azul', duration(week.projectMinutes), 'em projetos', week.projectMinutes > 0],
    ['indigo', duration(week.sleep || 0), 'de sono por noite', week.sleep != null],
    ['ciano', `${num((week.water || 0) / 1000, 1)} L`, 'de água por dia', week.water != null],
    ['laranja', num(week.urges), week.urges === 1 ? 'vontade vencida' : 'vontades vencidas', week.urges > 0],
  ].filter((row) => row[3]);
  const facts = [
    `Semana de ${formatDate(week.start)} a ${formatDate(week.end)}${current ? ', ainda em andamento' : ''}.`,
    `Pontos: ${week.total}. Semana anterior: ${week.previous}. Cumpriu ${week.percent}% do esforço planejado.`,
    `Na semana: ${rows.map(([, value, label]) => `${value} ${label}`).join(', ')}.`,
    `Meta de sono: ${duration(profile().sleepGoal)}.`,
    ...week.days.filter((d) => !d.future).map((d) => `${formatDay(d.date)}: ${d.total} pontos. ${d.items.map((i) => i.label).join(', ') || 'nada registrado'}.`),
  ].join('\n');

  return html`
    <${Panel} color="violeta" title="O que você cumpriu" note=${`${week.percent}%`}><${Bar} value=${week.percent} height=${18} label="Do esforço planejado na semana" /><//>
    <ul class="facts">${rows.map(([color, value, label]) => html`<${Fact} key=${label} color=${color} value=${value} label=${label} />`)}</ul>
    <${Analysis} key=${week.start} kind="semana" title="O que esta semana mostra" lines=${reading(week, current)} facts=${facts} />`;
}

/** Leitura por regras: o melhor dia, o que pesou e o que tentar. */
function reading(week, current) {
  const past = week.days.filter((d) => !d.future);
  const lines = [];
  if (!week.total) return [current ? 'A semana está começando. Marque uma coisa pequena para hoje e cumpra.' : 'Esta semana passou sem registro. Semana vazia também faz parte, a próxima começa do zero.'];
  if (week.best?.total) lines.push(`Seu melhor dia foi ${formatDay(week.best.date)}, com ${week.best.total} pontos.`);
  const over = past.filter((d) => d.planned > d.capacity + 1);
  const blank = past.filter((d) => !d.total).length;
  if (week.sleep != null && week.sleep < profile().sleepGoal - 45) lines.push(`Você dormiu ${duration(profile().sleepGoal - week.sleep)} a menos que a meta por noite. É o que mais encolhe o seu limite de esforço.`);
  else if (over.length) lines.push(`Em ${over.length === 1 ? 'um dia' : `${over.length} dias`} você marcou mais do que cabia. Espalhe melhor na próxima.`);
  else if (week.percent >= 80) lines.push('Você cumpriu quase tudo o que marcou, sem passar do limite. Esse é o tamanho certo de semana para você.');
  else if (past.length >= 4 && week.percent < 50) lines.push('Você fez menos da metade do que marcou. Costuma ser plano grande demais, não falta de vontade: marque menos na próxima.');
  if (blank >= 2 && past.length >= 5) lines.push(`${blank} dias ficaram sem nenhum registro. Uma tarefa de 10 minutos já mantém o ritmo.`);
  return lines;
}

// As barras coloridas do Habit. Em todas elas, o que foi feito fica vivo e o que falta fica claro.

import { tr } from '../i18n.js';
import { html, cls, num } from '../ui.js';
import { link } from '../router.js';
import { formatDay, WEEKDAYS_SHORT, weekday } from '../domain/dates.js';
import { Icon } from './Icon.js';

const clamp = (value) => Math.max(0, Math.min(100, value || 0));

/** Barra simples, de 0 a 100. */
export function Bar({ value, label, color, height = 12 }) {
  const percent = clamp(value);
  return html`<div class="bar" data-c=${color} style=${`--h:${height}px`} role="progressbar" aria-valuenow=${Math.round(percent)} aria-valuemin="0" aria-valuemax="100" aria-label=${label}>
    <i class=${cls(!percent && 'is-zero')} style=${`width:${percent}%`}></i>
  </div>`;
}

/**
 * Barra em pedaços. Cada parte: { key, size, fill (0 a 1), color, text, title, onClick }.
 * `free` é o espaço que sobra no fim e `limit` a posição (0 a 1) do risco de limite.
 */
export function SegBar({ parts, free = 0, limit = null, height = 40, label }) {
  const open = parts.some((p) => p.onClick);
  return html`<div class=${cls('segbar', height < 24 && 'is-thin')} style=${`--h:${height}px`} role=${open ? 'group' : 'img'} aria-label=${label}>
    ${parts.map((p) => html`<${p.onClick ? 'button' : 'span'} key=${p.key} class=${cls('segpart', p.fill >= 1 && 'is-full')} data-c=${p.color}
      style=${`flex:${Math.max(p.size, 0.001)} 1 0`} title=${p.title} aria-label=${p.onClick ? p.title : null} onClick=${p.onClick}>
      ${p.fill > 0 && p.fill < 1 && html`<i style=${`width:${p.fill * 100}%`}></i>`}
      ${p.text && html`<span>${p.fill >= 1 && html`<${Icon} name="ok" size=${17} />`}<b>${p.text}</b></span>`}
    <//>`)}
    ${free > 0 && html`<span class="segfree" style=${`flex:${free} 1 0`}></span>`}
    ${limit != null && html`<span class="seglimit" style=${`left:${limit * 100}%`}></span>`}
  </div>`;
}

/** De onde vêm os pontos, na ordem em que empilham. */
export const POINT_AREAS = [
  ['corpo', 'verde', tr('Corpo e saúde')],
  ['mente', 'laranja', tr('Foguinhos')],
  ['esforco', 'violeta', tr('Tarefas e projetos')],
  ['bonus', 'amarelo', tr('Dia equilibrado')],
];

/** Sete barras em pé, uma por dia. O tamanho é o total de pontos e as cores dizem de onde vieram. */
export function WeekBars({ days, height = 120, selected, onPick }) {
  const top = Math.max(60, ...days.map((d) => d.total));
  return html`<div class="weekbars" style=${`--h:${height}px`}>${days.map((day) => {
    const inside = html`
      <b class="weekbar-total">${day.future ? '' : num(day.total)}</b>
      <span class="weekbar">${POINT_AREAS.map(([area, color]) => {
      const points = day.items.filter((i) => i.area === area).reduce((sum, i) => sum + i.points, 0);
      return points > 0 && html`<i key=${area} data-c=${color} style=${`height:${(points / top) * 100}%`}></i>`;
    })}</span>
      <span class="weekbar-day">${WEEKDAYS_SHORT[weekday(day.date)]}</span>`;
    const props = { key: day.date, class: cls('weekbar-col', day.future && 'is-future'), 'aria-label': `${formatDay(day.date)}${day.future ? '' : tr`, ${num(day.total)} pontos`}` };
    return onPick
      ? html`<button ...${props} aria-pressed=${String(selected === day.date)} disabled=${day.future} onClick=${() => onPick(day.date)}>${inside}</button>`
      : html`<a ...${props} href=${link('semana', day.date)}>${inside}</a>`;
  })}</div>`;
}

export const WeekLegend = () => html`<div class="legend">${POINT_AREAS.map(([area, color, label]) => html`<span key=${area}><i class="dot" data-c=${color}></i>${label}</span>`)}</div>`;

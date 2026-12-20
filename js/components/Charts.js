// Gráficos em SVG, de uma série só, na cor de onde estão. Todos respondem a mouse, toque e teclado,
// e todos têm os mesmos números numa tabela.

import { tr } from '../i18n.js';
import { html, num, useState, useWidth } from '../ui.js';
import { diffDays, duration, formatDate, formatShort, WEEKDAYS_SHORT, weekday } from '../domain/dates.js';

const M = { top: 22, right: 14, bottom: 28, left: 44 };

/** Marcas redondas para o eixo: 0, 500, 1.000... */
function ticks(min, max, count = 3) {
  const raw = (max - min) / count || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw - 1e-9);
  const list = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) list.push(+v.toFixed(6));
  return list;
}

function Tip({ x, y, width, children }) {
  return html`<div class="tip" style=${`left:${Math.max(64, Math.min(width - 64, x))}px;top:${Math.max(0, y - 12)}px`}>${children}</div>`;
}

function Table({ head, rows }) {
  return html`<details><summary>Ver em tabela</summary>
    <table class="table"><thead><tr>${head.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead>
    <tbody>${rows.map((row) => html`<tr>${row.map((cell) => html`<td>${cell}</td>`)}</tr>`)}</tbody></table>
  </details>`;
}

/** Navegação comum: o ponteiro encontra o item mais próximo, as setas andam de um em um. */
function usePick(count, locate) {
  const [pick, setPick] = useState(null);
  const bind = {
    tabindex: 0,
    onPointerMove: (e) => setPick(locate(e.clientX - e.currentTarget.getBoundingClientRect().left)),
    onPointerDown: (e) => setPick(locate(e.clientX - e.currentTarget.getBoundingClientRect().left)),
    onPointerLeave: () => setPick(null),
    onFocus: (e) => e.currentTarget.matches(':focus-visible') && setPick(count - 1),
    onBlur: () => setPick(null),
    onKeyDown: (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!move) return;
      e.preventDefault();
      setPick((p) => Math.max(0, Math.min(count - 1, (p ?? count - 1) + move)));
    },
  };
  return [pick, bind];
}

/** Linha no tempo. `points`: [{ date, value }] em ordem. `target` vira a linha tracejada da meta. */
export function LineChart({ points, target = null, unit = '', label, height = 220, digits = 1 }) {
  const [ref, width] = useWidth(600);
  const inner = Math.max(40, width - M.left - M.right);
  const plot = height - M.top - M.bottom;
  const values = points.map((p) => p.value).concat(target ?? []);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max((high - low) * 0.15, 0.5);
  const marks = ticks(low - pad, high + pad, 4);
  const min = Math.min(low - pad, marks[0]);
  const max = Math.max(high + pad, marks.at(-1));
  const span = Math.max(1, diffDays(points[0].date, points.at(-1).date));
  const x = (p) => M.left + (points.length === 1 ? inner / 2 : (diffDays(points[0].date, p.date) / span) * inner);
  const y = (v) => M.top + plot - ((v - min) / (max - min)) * plot;
  const [pick, bind] = usePick(points.length, (px) => points.reduce((best, p, i) => (Math.abs(x(p) - px) < Math.abs(x(points[best]) - px) ? i : best), 0));
  const last = points.at(-1);
  const at = pick == null ? null : points[pick];

  return html`<figure class="stack-s">
    <div class="chart" ref=${ref}>
      <svg width=${width} height=${height} role="img" aria-label=${tr`${label}: ${num(last.value, digits)} ${unit} em ${formatDate(last.date)}`} ...${bind}>
        ${marks.map((v) => html`<line class="tick" x1=${M.left} x2=${width - M.right} y1=${y(v)} y2=${y(v)} /><text x=${M.left - 8} y=${y(v) + 4} text-anchor="end">${num(v, 1)}</text>`)}
        <text x=${M.left} y=${height - 6}>${formatShort(points[0].date)}</text>
        ${points.length > 1 && html`<text x=${width - M.right} y=${height - 6} text-anchor="end">${formatShort(last.date)}</text>`}
        ${target != null && html`<line x1=${M.left} x2=${width - M.right} y1=${y(target)} y2=${y(target)} stroke="var(--mute)" stroke-width="1.500" stroke-dasharray="6 4" />
          <text x=${width - M.right} y=${y(target) - 7} text-anchor="end">Meta ${num(target, digits)} ${unit}</text>`}
        <path d=${points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} fill="none" stroke="var(--c)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        ${at && html`<line x1=${x(at)} x2=${x(at)} y1=${M.top} y2=${M.top + plot} stroke="var(--mute)" stroke-width="1" />`}
        ${[last, at].filter(Boolean).map((p) => html`<circle cx=${x(p)} cy=${y(p.value)} r="6" fill="var(--c)" stroke="var(--paper)" stroke-width="2.500" />`)}
      </svg>
      ${at && html`<${Tip} x=${x(at)} y=${y(at.value)} width=${width}><b>${num(at.value, digits)} ${unit}</b>${formatDate(at.date)}<//>`}
    </div>
    <${Table} head=${[tr('Dia'), label]} rows=${[...points].reverse().map((p) => [formatDate(p.date), `${num(p.value, digits)} ${unit}`])} />
  </figure>`;
}

/** Colunas por dia. `items`: [{ date, value }]. */
export function BarChart({ items, target = null, unit = '', label, height = 200, digits = 0 }) {
  const [ref, width] = useWidth(600);
  const inner = Math.max(40, width - M.left - M.right);
  const plot = height - M.top - M.bottom;
  const top = Math.max(target ?? 0, ...items.map((i) => i.value), 1);
  const marks = ticks(0, top * 1.05);
  const max = Math.max(top * 1.08, marks.at(-1));
  const slot = inner / items.length;
  const bar = Math.min(30, slot * 0.64);
  const y = (v) => M.top + plot - (v / max) * plot;
  const cx = (i) => M.left + slot * (i + 0.5);
  const [pick, bind] = usePick(items.length, (px) => Math.max(0, Math.min(items.length - 1, Math.floor((px - M.left) / slot))));

  return html`<figure class="stack-s">
    <div class="chart" ref=${ref}>
      <svg width=${width} height=${height} role="img" aria-label=${label} ...${bind}>
        ${marks.map((v) => html`<line class="tick" x1=${M.left} x2=${width - M.right} y1=${y(v)} y2=${y(v)} /><text x=${M.left - 8} y=${y(v) + 4} text-anchor="end">${num(v, 2)}</text>`)}
        ${items.map((item, i) => {
    const h = y(0) - y(item.value);
    const r = Math.min(6, h);
    const x = cx(i) - bar / 2;
    return html`${h > 0.5 && html`<path d=${`M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}Z`} fill="var(--c)" opacity=${pick != null && pick !== i ? 0.45 : 1} />`}
      <text x=${cx(i)} y=${height - 8} text-anchor="middle" class=${pick === i ? 'value' : ''}>${WEEKDAYS_SHORT[weekday(item.date)]}</text>`;
  })}
        ${target != null && html`<line x1=${M.left} x2=${width - M.right} y1=${y(target)} y2=${y(target)} stroke="var(--mute)" stroke-width="1.500" stroke-dasharray="6 4" />
          <text x=${width - M.right} y=${y(target) - 7} text-anchor="end">Meta ${num(target, digits)} ${unit}</text>`}
      </svg>
      ${pick != null && html`<${Tip} x=${cx(pick)} y=${y(items[pick].value)} width=${width}><b>${num(items[pick].value, digits)} ${unit}</b>${formatDate(items[pick].date)}<//>`}
    </div>
    <${Table} head=${[tr('Dia'), label]} rows=${items.map((i) => [formatDate(i.date), `${num(i.value, digits)} ${unit}`])} />
  </figure>`;
}

/** Cada noite é uma barra que vai da hora de deitar até a hora de acordar. */
export function NightChart({ nights, height = 260, label }) {
  const [ref, width] = useWidth(600);
  const inner = Math.max(40, width - M.left - M.right);
  const plot = height - M.top - M.bottom;
  // O eixo começa ao meio-dia para 23:50 e 00:10 ficarem lado a lado.
  const shift = (clock) => { const [h, m] = clock.split(':').map(Number); return (h * 60 + m + 720) % 1440; };
  const logged = nights.filter((n) => n.record);
  const starts = logged.map((n) => shift(n.record.bed));
  const ends = logged.map((n, i) => starts[i] + n.record.minutes);
  const min = Math.floor((Math.min(...starts) - 20) / 60) * 60;
  const max = Math.ceil((Math.max(...ends) + 20) / 60) * 60;
  const step = max - min > 720 ? 180 : 120;
  const marks = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) marks.push(v);
  const slot = inner / nights.length;
  const bar = Math.min(26, slot * 0.62);
  const y = (v) => M.top + ((v - min) / (max - min)) * plot;
  const cx = (i) => M.left + slot * (i + 0.5);
  const [pick, bind] = usePick(nights.length, (px) => Math.max(0, Math.min(nights.length - 1, Math.floor((px - M.left) / slot))));
  const night = pick == null ? null : nights[pick];

  return html`<figure class="stack-s">
    <div class="chart" ref=${ref}>
      <svg width=${width} height=${height} role="img" aria-label=${label} ...${bind}>
        ${marks.map((v) => html`<line class="tick" x1=${M.left} x2=${width - M.right} y1=${y(v)} y2=${y(v)} /><text x=${M.left - 8} y=${y(v) + 4} text-anchor="end">${Math.floor(((v + 720) % 1440) / 60)}h</text>`)}
        ${nights.map((n, i) => html`
          ${n.record && html`<rect x=${cx(i) - bar / 2} y=${y(shift(n.record.bed))} width=${bar} height=${Math.max(3, (n.record.minutes / (max - min)) * plot)} rx="7" fill="var(--c)" opacity=${pick != null && pick !== i ? 0.45 : 1} />`}
          ${(slot > 30 || i % 2 === (nights.length - 1) % 2) && html`<text x=${cx(i)} y=${height - 8} text-anchor="middle" class=${pick === i ? 'value' : ''}>${WEEKDAYS_SHORT[weekday(n.date)]}</text>`}`)}
      </svg>
      ${night && html`<${Tip} x=${cx(pick)} y=${night.record ? y(shift(night.record.bed)) : M.top + plot / 2} width=${width}>
        <b>${night.record ? duration(night.record.minutes) : tr('Sem registro')}</b>${formatDate(night.date)}${night.record ? html`<br />das ${night.record.bed} às ${night.record.wake}` : ''}<//>`}
    </div>
    <${Table} head=${[tr('Dia'), tr('Dormi'), tr('Acordei'), 'Total']} rows=${[...logged].reverse().map((n) => [formatDate(n.date), n.record.bed, n.record.wake, duration(n.record.minutes)])} />
  </figure>`;
}

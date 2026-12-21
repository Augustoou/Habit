// Quadradinho colorido e painel: os dois blocos com que as telas são montadas.

import { html, cls } from '../ui.js';
import { Icon } from './Icon.js';

/** Quadradinho com um ícone ou uma letra. Sem `color`, usa a cor de onde está. */
export const Tile = ({ color, icon, letter, size = 28, class: extra }) => html`<span class=${cls('tile', extra)} data-c=${color} style=${`--s:${size}px`} aria-hidden="true">
  ${icon ? html`<${Icon} name=${icon} size=${Math.round(size * 0.62)} />` : /^\d+$/.test(letter) ? letter.slice(0, 2) : (letter || '?').slice(0, 1).toUpperCase()}
</span>`;

/** Cartão branco de contorno fino. `color` pinta o ícone, as barras e as etiquetas de dentro. */
export function Panel({ color, title, href, icon, note, solid, plain, class: extra, children, ...rest }) {
  const name = html`${icon && html`<${Tile} icon=${icon} size=${28} />`}<h2 class="h2">${title}</h2>`;
  return html`<section class=${cls('panel', solid && 'is-solid', plain && 'is-plain', extra)} data-c=${color} ...${rest}>
    ${title && html`<div class="panel-head">
      ${href ? html`<a class="panel-title" href=${href}>${name}</a>` : html`<div class="panel-title">${name}</div>`}
      ${note && html`<span class="panel-note">${note}</span>`}
    </div>`}
    ${children}
  </section>`;
}

/** O bloco principal de uma tela: um número grande, o que ele quer dizer e a barra dele embaixo. */
export const Meter = ({ color, label, value, unit, title, text, tag, children }) => html`<section class="panel meter" data-c=${color} aria-label=${label}>
  <div class="meter-top">
    <b class="huge">${value}${unit && html`<small>${unit}</small>`}</b>
    <div class="grow"><p class="h2">${title}</p>${text && html`<p class="mute">${text}</p>`}</div>
    ${tag}
  </div>
  ${children}
</section>`;

/** Um número e o que ele conta. Vão em grupo, dentro de uma lista `.facts`. */
export const Fact = ({ color, value, label }) => html`<li class="fact" data-c=${color}><b class="big">${value}</b><span>${label}</span></li>`;

/** Tela ou lista sem nada ainda: diz o que fazer e já oferece o botão. */
export const Empty = ({ color, icon, title, children, action }) => html`<div class="empty" data-c=${color}>
  ${icon && html`<${Tile} icon=${icon} size=${44} />`}
  ${title && html`<h2 class="h2">${title}</h2>`}
  ${children && html`<p>${children}</p>`}
  ${action}
</div>`;

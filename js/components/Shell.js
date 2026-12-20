// Moldura do app: menu ao lado no computador, barra de baixo no celular, cabeçalho de cada tela.

import { tr } from '../i18n.js';
import { html, cls, useEffect, useRef, useState } from '../ui.js';
import { link } from '../router.js';
import { db, profile, shown } from '../store.js';
import { PLACES } from '../colors.js';
import { today } from '../domain/dates.js';
import { occurrences } from '../domain/schedule.js';
import { projectStatus } from '../domain/projects.js';
import { Icon } from './Icon.js';
import { Sheet } from './Sheet.js';
import { Tile } from './Panel.js';
import { drink } from './Care.js';

const MAIN = ['hoje', 'treinos', 'projetos', 'foguinhos'];
const CARE = ['comida', 'sono', 'corpo', 'semana'];
const TOOLS = ['conversa', 'ajustes'];

/** A marca: um H feito de barras de progresso, com a da direita acesa. */
export const Brand = ({ size = 34 }) => html`<svg class="brand-mark" width=${size} height=${size} viewBox="0 0 48 48" role="img" aria-label="Habit">
  <rect x="13" y="22.500" width="22" height="9.500" fill="#f2a600" />
  <rect x="5.500" y="5" width="12.500" height="38" rx="6.250" fill="#7551ff" />
  <rect x="30" y="20" width="12.500" height="23" rx="6.250" fill="#fa4c9c" />
  <path d="M36.400 1.800c.500 3.100 5.700 5.400 5.700 10.300a5.850 5.850 0 0 1-11.700 0c0-2.300 1.200-3.700 2.300-5 .200 1.300.800 2 1.600 2.300.300-2.700.300-5.400 2.100-7.600Z" fill="#ff7a1f" />
</svg>`;

const Place = ({ name, current, badge, onClick }) => html`<a class="nav" data-c=${PLACES[name].color} href=${link(name)} title=${PLACES[name].label} aria-current=${current === name ? 'page' : null} onClick=${onClick}>
  <${Tile} icon=${name} /><span class="grow">${PLACES[name].label}</span>${badge > 0 && html`<span class="badge" aria-label=${tr`${badge} por fazer`}>${badge}</span>`}
</a>`;

export function Rail({ current, id }) {
  const me = profile();
  const left = occurrences(today(), db()).filter((o) => !o.done).length;
  const projects = shown('projetos') ? db().projects.filter((p) => p.status === 'ativo').slice(0, 7) : [];
  return html`<nav class="rail" aria-label="Principal">
    <a class="brand" href=${link('hoje')}><${Brand} /><span>Habit</span></a>
    <div class="rail-links">${MAIN.filter(shown).map((name) => html`<${Place} key=${name} name=${name} current=${id ? null : current} badge=${name === 'hoje' ? left : 0} />`)}</div>
    ${projects.length > 0 && html`<div class="rail-links">
      <div class="rail-title" data-c="azul"><span>Seus projetos</span><a class="iconbtn" href=${link('projetos', 'novo')} aria-label="Novo projeto"><${Icon} name="novo" size=${18} /></a></div>
      ${projects.map((p) => html`<a class="nav" key=${p.id} data-c=${p.color || 'azul'} href=${link('projetos', p.id)} title=${p.name} aria-current=${current === 'projetos' && id === p.id ? 'page' : null}>
        <${Tile} letter=${p.name} /><span class="grow">${p.name}</span><span class="percent">${projectStatus(p, db()).percent}%</span>
      </a>`)}
    </div>`}
    <div class="rail-links">${CARE.filter(shown).map((name) => html`<${Place} key=${name} name=${name} current=${current} />`)}</div>
    <div class="rail-links rail-end">
      <${Place} name="conversa" current=${current} />
      <a class="nav" data-c="cinza" href=${link('ajustes')} title="Ajustes" aria-current=${current === 'ajustes' ? 'page' : null}>
        ${me.name ? html`<${Tile} class="avatar" color="violeta" letter=${me.name} />` : html`<${Tile} icon="ajustes" />`}<span class="grow">${me.name || tr('Ajustes')}</span>
        ${me.name && html`<span class="percent"><${Icon} name="ajustes" size=${18} /></span>`}
      </a>
    </div>
  </nav>`;
}

/** O botão + do celular: tudo o que dá para registrar, a um toque. */
function AddSheet({ onClose }) {
  const { cup } = profile();
  const items = [
    ['hoje', link('hoje', 'nova'), tr('Tarefa'), 'ok'],
    ['comida', link('comida'), tr('Refeição'), 'comida'],
    ['comida', null, tr`${cup} ml de água`, 'agua', 'ciano', () => drink(today(), cup)],
    ['sono', link('sono'), tr('Sono'), 'sono'],
    ['projetos', link('projetos', 'novo'), tr('Projeto'), 'projetos'],
    ['treinos', link('treinos', 'importar'), tr('Enviar ficha'), 'subir'],
    ['treinos', link('treinos', 'nova'), tr('Ficha de treino'), 'treinos'],
    ['foguinhos', link('foguinhos', 'novo'), tr('Foguinho'), 'foguinhos'],
    ['corpo', link('corpo'), tr('Medidas do corpo'), 'corpo'],
  ].filter(([place]) => shown(place));
  return html`<${Sheet} title="Adicionar" onClose=${onClose}>
    <div class="more">${items.map(([place, href, label, icon, color, act]) => {
    const inside = html`<${Tile} icon=${icon} size=${34} /><span>${label}</span>`;
    const tint = color || PLACES[place].color;
    return href ? html`<a key=${label} data-c=${tint} href=${href} onClick=${onClose}>${inside}</a>`
      : html`<button key=${label} data-c=${tint} onClick=${() => { act(); onClose(); }}>${inside}</button>`;
  })}</div>
  <//>`;
}

export function Dock({ current }) {
  const [open, setOpen] = useState('');
  const close = () => setOpen('');
  const all = [...MAIN, ...CARE].filter(shown);
  // Cabem três telas na barra: Hoje e as duas principais entre as que a pessoa usa.
  const picks = ['hoje', 'treinos', 'foguinhos', 'projetos', 'comida', 'sono', 'semana'].filter((n) => all.includes(n)).slice(0, 3);
  const rest = [...all, ...TOOLS].filter((name) => !picks.includes(name));
  const tab = (name) => html`<a key=${name} data-c=${PLACES[name].color} href=${link(name)} aria-current=${current === name ? 'page' : null}><${Tile} icon=${name} size=${30} /><span>${PLACES[name].label}</span></a>`;
  return html`<nav class="dock" aria-label="Principal">
    ${picks.slice(0, 2).map(tab)}
    <button type="button" class="dock-add" data-c="violeta" aria-label="Adicionar" onClick=${() => setOpen('add')}><${Tile} icon="novo" size=${48} /></button>
    ${picks.slice(2).map(tab)}
    <button type="button" data-c="cinza" aria-expanded=${String(open === 'more')} aria-current=${rest.includes(current) ? 'page' : null} onClick=${() => setOpen('more')}><${Tile} icon="mais" size=${30} /><span>Mais</span></button>
    ${open === 'add' && html`<${AddSheet} onClose=${close} />`}
    ${open === 'more' && html`<${Sheet} title="Mais" onClose=${close}>
      <div class="more">${rest.map((name) => html`<a key=${name} data-c=${PLACES[name].color} href=${link(name)} aria-current=${current === name ? 'page' : null} onClick=${close}><${Tile} icon=${name} size=${34} /><span>${PLACES[name].label}</span></a>`)}</div>
    <//>`}
  </nav>`;
}

/** Setas para andar no tempo. `now` é o link de volta para hoje, quando a tela está em outro dia. */
export const DayNav = ({ prev, next, now, labels = [tr('Dia anterior'), tr('Próximo dia')] }) => html`<div class="day-nav">
  <a href=${prev} aria-label=${labels[0]}><${Icon} name="voltar" size=${20} /></a>
  ${now && html`<a class="day-nav-today" href=${now}>Voltar para hoje</a>`}
  ${next && html`<a href=${next} aria-label=${labels[1]}><${Icon} name="abrir" size=${20} /></a>`}
</div>`;

/** Coluna lateral que acompanha a rolagem: para no topo se couber na tela, no próprio fim se for mais alta. */
function Side({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    const place = () => { node.style.top = `${Math.min(24, innerHeight - node.offsetHeight - 24)}px`; };
    const watch = new ResizeObserver(place);
    watch.observe(node);
    addEventListener('resize', place);
    return () => { watch.disconnect(); removeEventListener('resize', place); };
  }, []);
  return html`<div class="side-body" ref=${ref}>${children}</div>`;
}

/**
 * Cabeçalho e corpo de uma tela. `side` vira a coluna da direita e desce para baixo no celular.
 * `color` troca a cor da tela inteira, como num projeto, que usa a cor dele.
 */
export function Page({ title, lead, icon, color, back, actions, side, children, class: extra }) {
  return html`<main class=${cls('page', side && 'two', extra)} id="conteudo" tabindex="-1" data-c=${color}>
    <header class="page-head">
      ${back && html`<a class="back textbtn" href=${back[0]}><${Icon} name="voltar" size=${18} />${back[1]}</a>`}
      <div class="page-title">
        ${icon}
        <div class="grow"><h1 class="title">${title}</h1>${lead && html`<p class="mute">${lead}</p>`}</div>
        ${actions && html`<div class="row page-actions">${actions}</div>`}
      </div>
    </header>
    <div class="col">${children}</div>
    ${side && html`<div class="col side"><${Side}>${side}<//></div>`}
  </main>`;
}

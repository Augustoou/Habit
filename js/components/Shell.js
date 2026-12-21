// Moldura do app: menu ao lado no computador, barra de baixo no celular, cabeçalho de cada tela.

import { tr } from '../i18n.js';
import { html, cls, useEffect, useRef, useState } from '../ui.js';
import { link, readRoute } from '../router.js';
import { db, profile, shown } from '../store.js';
import { PLACES } from '../colors.js';
import { today } from '../domain/dates.js';
import { occurrences } from '../domain/schedule.js';
import { projectStatus } from '../domain/projects.js';
import { Icon } from './Icon.js';
import { Sheet } from './Sheet.js';
import { Tile } from './Panel.js';
import { drink } from './Care.js';

/** As telas em três grupos, na mesma ordem no menu do computador e na barra do celular. */
const GROUPS = [
  { key: 'dia', label: tr('Seu dia'), icon: 'hoje', places: ['hoje', 'semana'] },
  { key: 'saude', label: tr('Saúde'), icon: 'saude', places: ['treinos', 'comida', 'sono', 'corpo'] },
  { key: 'metas', label: tr('Metas'), icon: 'projetos', places: ['projetos', 'foguinhos'] },
];
const groupOf = (place) => GROUPS.find((g) => g.places.includes(place === 'treinar' ? 'treinos' : place));

/** A marca: um H feito de barras de progresso, com a da direita acesa. */
export const Brand = ({ size = 34 }) => html`<svg class="brand-mark" width=${size} height=${size} viewBox="0 0 48 48" role="img" aria-label="Habit">
  <rect x="13" y="22.500" width="22" height="9.500" fill="#f2a600" />
  <rect x="5.500" y="5" width="12.500" height="38" rx="6.250" fill="#7551ff" />
  <rect x="30" y="20" width="12.500" height="23" rx="6.250" fill="#fa4c9c" />
  <path d="M36.400 1.800c.500 3.100 5.700 5.400 5.700 10.300a5.850 5.850 0 0 1-11.700 0c0-2.300 1.200-3.700 2.300-5 .200 1.300.800 2 1.600 2.300.300-2.700.300-5.400 2.100-7.600Z" fill="#ff7a1f" />
</svg>`;

const Place = ({ name, current, badge, onClick }) => html`<a class="nav" data-c=${PLACES[name].color} href=${link(name)} title=${PLACES[name].label} aria-current=${current === name ? 'page' : null} onClick=${onClick}>
  <${Icon} name=${name} size=${18} /><span class="grow">${PLACES[name].label}</span>${badge > 0 && html`<span class="badge" aria-label=${tr`${badge} por fazer`}>${badge}</span>`}
</a>`;

export function Rail({ current, id }) {
  const me = profile();
  const left = occurrences(today(), db()).filter((o) => !o.done).length;
  const projects = shown('projetos') ? db().projects.filter((p) => p.status === 'ativo').slice(0, 7) : [];
  return html`<nav class="rail" aria-label="Principal">
    <a class="brand" href=${link('hoje')}><${Brand} size=${28} /><span>Habit</span></a>
    ${GROUPS.map((group) => {
    const places = group.places.filter(shown);
    return places.length > 0 && html`<div class="rail-links" key=${group.key} role="group" aria-labelledby=${`menu-${group.key}`}>
      <div class="rail-title" id=${`menu-${group.key}`}>${group.label}</div>
      ${places.map((name) => html`<${Place} key=${name} name=${name} current=${id ? null : current} badge=${name === 'hoje' ? left : 0} />`)}
    </div>`;
  })}
    ${projects.length > 0 && html`<div class="rail-links rail-projects">
      <div class="rail-title"><span>Seus projetos</span><a class="iconbtn" href=${link('projetos', 'novo')} aria-label="Novo projeto"><${Icon} name="novo" size=${16} /></a></div>
      ${projects.map((p) => html`<a class="nav" key=${p.id} data-c=${p.color || 'azul'} href=${link('projetos', p.id)} title=${p.name} aria-current=${current === 'projetos' && id === p.id ? 'page' : null}>
        <i class="pip"></i><span class="grow">${p.name}</span><span class="percent">${projectStatus(p, db()).percent}%</span>
      </a>`)}
    </div>`}
    <div class="rail-links rail-end">
      <${Place} name="conversa" current=${current} />
      <a class="nav" data-c="cinza" href=${link('ajustes')} title="Ajustes" aria-current=${current === 'ajustes' ? 'page' : null}>
        ${me.name ? html`<${Tile} class="avatar" letter=${me.name} size=${22} />` : html`<${Icon} name="ajustes" size=${18} />`}<span class="grow">${me.name || tr('Ajustes')}</span>
        ${me.name && html`<span class="percent">${tr('Ajustes')}</span>`}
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

/**
 * A barra do celular: um botão por grupo, o + no meio e a conversa com a IA.
 * Saúde e Metas abrem a primeira tela do grupo; as outras ficam nas abas do topo da tela.
 */
export function Dock({ current }) {
  const [open, setOpen] = useState(false);
  const here = groupOf(current);
  const tabs = [
    ...GROUPS.map((group) => {
      const places = group.places.filter(shown);
      if (!places.length) return null;
      const to = here === group && places.includes(current) ? current : places[0];
      return { key: group.key, href: link(to), icon: group.icon, label: group.key === 'dia' ? PLACES.hoje.label : group.label, on: here === group };
    }),
    { key: 'conversa', href: link('conversa'), icon: 'conversa', label: tr('IA'), on: current === 'conversa' },
  ].filter(Boolean);
  // Quem não usa Saúde ou Metas ganha os Ajustes (e a Semana) no lugar, para o + continuar no meio.
  const fill = ['ajustes', 'semana'].slice(0, Math.max(0, 4 - tabs.length));
  tabs.splice(tabs.length - 1, 0, ...fill.map((name) => ({ key: name, href: link(name), icon: name, label: PLACES[name].label, on: current === name })));
  if (fill.includes('semana')) tabs[0].on = current === 'hoje';
  const tab = (t) => html`<a key=${t.key} href=${t.href} aria-current=${t.on ? 'page' : null}><${Icon} name=${t.icon} size=${22} /><span>${t.label}</span></a>`;
  const middle = Math.ceil(tabs.length / 2);
  return html`<nav class="dock" aria-label="Principal">
    ${tabs.slice(0, middle).map(tab)}
    <button type="button" class="dock-add" aria-label="Adicionar" onClick=${() => setOpen(true)}><span><${Icon} name="novo" size=${24} /></span></button>
    ${tabs.slice(middle).map(tab)}
    ${open && html`<${AddSheet} onClose=${() => setOpen(false)} />`}
  </nav>`;
}

/** No celular, as outras telas do mesmo grupo, em abas no topo. */
function GroupTabs() {
  const { name, id } = readRoute();
  const group = groupOf(name);
  const places = group ? group.places.filter(shown) : [];
  if (id || places.length < 2) return null;
  return html`<nav class="group-tabs" aria-label=${group.label}>
    ${places.map((place) => html`<a key=${place} href=${link(place)} aria-current=${place === name ? 'page' : null}>${PLACES[place].label}</a>`)}
  </nav>`;
}

/** No celular, o atalho para os Ajustes fica no canto do topo, com a inicial da pessoa. */
function Me() {
  const { name, id } = readRoute();
  if (id || name === 'ajustes') return null;
  const me = profile();
  return html`<a class="me" href=${link('ajustes')} aria-label="Ajustes">${me.name ? me.name.trim().slice(0, 1).toUpperCase() : html`<${Icon} name="ajustes" size=${20} />`}</a>`;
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
    <${GroupTabs} />
    <header class="page-head">
      ${back && html`<a class="back textbtn" href=${back[0]}><${Icon} name="voltar" size=${18} />${back[1]}</a>`}
      <div class="page-title">
        ${icon}
        <div class="grow"><h1 class="title">${title}</h1>${lead && html`<p class="mute">${lead}</p>`}</div>
        ${actions && html`<div class="row page-actions">${actions}</div>`}
        ${!back && html`<${Me} />`}
      </div>
    </header>
    <div class="col">${children}</div>
    ${side && html`<div class="col side"><${Side}>${side}<//></div>`}
  </main>`;
}

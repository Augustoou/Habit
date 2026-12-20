// Painel que abre por cima da tela, caixa de confirmação e avisos rápidos.

import { tr } from '../i18n.js';
import { html, cls, createPortal, useBus, useEffect, useId, useRef, useState } from '../ui.js';
import { Icon } from './Icon.js';

/** `color` muda a cor do painel. Sem ela, fica a cor da tela que está aberta. */
export function Sheet({ title, onClose, footer, color, full = false, children }) {
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      if (dialog.open) dialog.close();
    };
  }, []);

  return createPortal(html`<dialog ref=${ref} class=${cls('sheet', full && 'full')} data-c=${color} aria-labelledby=${id}
    onCancel=${(e) => { e.preventDefault(); onClose(); }}
    onMouseDown=${(e) => e.target === ref.current && onClose()}>
    <div class="sheet-head">
      <h2 class="h2" id=${id}>${title}</h2>
      <button type="button" class="iconbtn" aria-label="Fechar" onClick=${onClose}><${Icon} name="fechar" /></button>
    </div>
    <div class="sheet-body">${children}</div>
    ${footer && html`<div class="sheet-foot">${footer}</div>`}
  </dialog>`, document.getElementById('layers'));
}

export function ConfirmHost() {
  const [ask, setAsk] = useState(null);
  const ref = useRef(null);
  useBus('confirm', setAsk);
  useEffect(() => { if (ask) ref.current.showModal(); }, [ask]);
  if (!ask) return null;
  const answer = (value) => { ref.current.close(); setAsk(null); ask.resolve(value); };
  return createPortal(html`<dialog ref=${ref} class="dialog" onCancel=${(e) => { e.preventDefault(); answer(false); }}>
    <h2 class="h2">${ask.title}</h2>
    ${ask.text && html`<p>${ask.text}</p>`}
    <div class="row">
      <button class="btn" onClick=${() => answer(true)}>${ask.confirm || tr('Confirmar')}</button>
      <button class="btn line" autofocus onClick=${() => answer(false)}>${ask.cancel || tr('Cancelar')}</button>
    </div>
  </dialog>`, document.getElementById('layers'));
}

export function ToastHost() {
  const [items, setItems] = useState([]);
  const ref = useRef(null);
  const close = (id) => setItems((list) => list.filter((t) => t.id !== id));
  useBus('toast', (item) => {
    setItems((list) => [...list.slice(-1), item]);
    setTimeout(() => close(item.id), item.action ? 7000 : 3800);
  });
  // Como popover, o aviso aparece até por cima de um painel aberto.
  useEffect(() => {
    const node = ref.current;
    if (!node?.showPopover) return;
    if (node.matches(':popover-open')) node.hidePopover();
    if (items.length) node.showPopover();
  }, [items]);
  return html`<div ref=${ref} popover="manual" class="toasts" role="status" aria-live="polite">
    ${items.map((item) => html`<div class="toast" key=${item.id}>
      <span>${item.text}</span>
      ${item.action && html`<button onClick=${() => { item.onAction(); close(item.id); }}>${item.action}</button>`}
    </div>`)}
  </div>`;
}

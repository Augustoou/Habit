// Ponto único de entrada da biblioteca de interface (Preact + htm, sem etapa de compilação).

import { createPortal, Fragment, h, render } from '../vendor/preact.mjs';
import { useCallback, useEffect, useErrorBoundary, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from '../vendor/hooks.mjs';
import htm from '../vendor/htm.mjs';
import { lang, locale, translateHtml } from './i18n.js';

const draw = htm.bind(h);
const drawn = new WeakMap();

/** Desenha a tela. Fora do português, os textos fixos passam antes pela tradução. */
export const html = lang === 'pt' ? draw : (strings, ...values) => {
  if (!drawn.has(strings)) drawn.set(strings, translateHtml(strings));
  const { strings: text, order } = drawn.get(strings);
  return draw(text, ...order.map((i) => values[i]));
};
export { createPortal, Fragment, render, useCallback, useEffect, useErrorBoundary, useId, useLayoutEffect, useMemo, useReducer, useRef, useState };

export const cls = (...names) => names.filter(Boolean).join(' ');

/** 'ontem' -> 'Ontem' */
export const upper = (text) => text[0].toUpperCase() + text.slice(1);

export const num = (value, digits = 0) => Number(value || 0).toLocaleString(locale, { maximumFractionDigits: digits });

/** Lê o número como a pessoa escreve: '78,5' -> 78.5. Em inglês, a vírgula separa os milhares. */
export const readNumber = (text) => {
  const value = parseFloat(String(text).replace(lang === 'pt' ? /\.(?=\d{3}(?:\D|$))/g : /,(?=\d{3}(?:\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(value) ? value : null;
};

/** Hora atual, atualizada de tempos em tempos. */
export function useNow(every = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), every);
    const wake = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', wake); };
  }, [every]);
  return now;
}

/** Largura real de um elemento, para os desenhos em SVG. */
export function useWidth(initial = 0) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    if (!ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(ref.current);
    setWidth(Math.round(ref.current.getBoundingClientRect().width));
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// ---------- avisos e confirmações, chamados de qualquer lugar ----------

const bus = new EventTarget();

/** toast('Água registrada', { action: 'Desfazer', onAction }) */
export const toast = (text, options = {}) => bus.dispatchEvent(new CustomEvent('toast', { detail: { id: crypto.randomUUID(), text, ...options } }));

/** const sim = await confirmBox({ title, text, confirm }) */
export const confirmBox = (options) => new Promise((resolve) => {
  bus.dispatchEvent(new CustomEvent('confirm', { detail: { ...options, resolve } }));
});

export function useBus(type, handler) {
  useEffect(() => {
    const listen = (event) => handler(event.detail);
    bus.addEventListener(type, listen);
    return () => bus.removeEventListener(type, listen);
  }, []);
}

// Claro, escuro ou igual ao aparelho. A moldura do app pega a cor da tela que está aberta.

import { tr } from './i18n.js';
import { profile } from './store.js';
import { PLACES } from './colors.js';

export const THEMES = { claro: tr('Claro'), escuro: tr('Escuro'), auto: tr('Igual ao aparelho') };

const system = matchMedia('(prefers-color-scheme: dark)');

export function applyTheme(screen) {
  const { theme } = profile();
  document.documentElement.dataset.theme = theme === 'escuro' || (theme === 'auto' && system.matches) ? 'escuro' : 'claro';
  document.body.dataset.c = PLACES[screen].color;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

/** Avisa quando o aparelho troca entre claro e escuro. */
export const onSystemTheme = (listener) => system.addEventListener('change', listener);

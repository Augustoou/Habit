// Troca de idioma, em Ajustes e na primeira tela.

import { html } from '../ui.js';
import { deviceLang, lang, langChoice, LANGS, setLang, tr } from '../i18n.js';
import { Segmented } from './Form.js';

export function LangField({ hint }) {
  const options = [['auto', tr`Igual ao aparelho (${LANGS[deviceLang]})`], ['pt', LANGS.pt], ['en', LANGS.en]];
  return html`<${Segmented} label="Idioma" hint=${hint} options=${options} value=${langChoice} onChange=${setLang} />`;
}

/** Um toque leva para o outro idioma. O nome aparece na língua de quem vai ler. */
export function LangButton() {
  const other = lang === 'pt' ? 'en' : 'pt';
  return html`<button type="button" class="textbtn" lang=${other} onClick=${() => setLang(other)}>${LANGS[other]}</button>`;
}

// Texto escrito por uma IA: formatação simples e segura, e o bloco "pedir análise".

import { tr } from '../i18n.js';
import { html, useEffect, useRef, useState } from '../ui.js';
import { link } from '../router.js';
import { aiInfo, comment } from '../ai/index.js';
import { Panel } from './Panel.js';
import { Icon } from './Icon.js';

const INLINE = /(\*\*|__)(.+?)\1|(?<![\w*])\*([^*\n]+)\*(?![\w*])|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function inline(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2]) out.push(html`<b>${m[2]}</b>`);
    else if (m[3]) out.push(html`<em>${m[3]}</em>`);
    else if (m[4]) out.push(html`<code>${m[4]}</code>`);
    else out.push(html`<a href=${m[6]} target="_blank" rel="noopener noreferrer">${m[5]}</a>`);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Separa o texto em blocos: parágrafos, títulos, listas e código. */
function blocks(text) {
  const out = [];
  let current = null;
  const start = (type, extra) => { current = { type, lines: [], ...extra }; out.push(current); };
  for (const line of text.split('\n')) {
    if (current?.type === 'code') {
      if (/^\s*```/.test(line)) current = null; else current.lines.push(line);
      continue;
    }
    const item = line.match(/^\s*(?:([-*•])|(\d{1,2})[.)])\s+(.*)/);
    const head = line.match(/^#{1,6}\s+(.*)/);
    if (/^\s*```/.test(line)) start('code');
    else if (head) { start('head'); current.lines.push(head[1]); current = null; } else if (item) {
      const type = item[1] ? 'ul' : 'ol';
      if (current?.type !== type) start(type, { first: Number(item[2]) || 1 });
      current.lines.push(item[3]);
    } else if (!line.trim()) { if (current?.type === 'p') current = null; } else {
      if (current?.type !== 'p') start('p');
      current.lines.push(line.trim());
    }
  }
  return out;
}

/** O texto nunca vira HTML direto: cada pedaço é montado aqui, então um modelo não consegue injetar nada. */
export function Prose({ text }) {
  return html`<div class="prose">${blocks(text).map(({ type, lines, first }) => {
    if (type === 'code') return html`<pre><code>${lines.join('\n')}</code></pre>`;
    if (type === 'head') return html`<h4>${inline(lines[0])}</h4>`;
    if (type === 'ul') return html`<ul>${lines.map((l) => html`<li>${inline(l)}</li>`)}</ul>`;
    if (type === 'ol') return html`<ol start=${first}>${lines.map((l) => html`<li>${inline(l)}</li>`)}</ol>`;
    return html`<p>${lines.map((l, i) => html`${i > 0 && html`<br />`}${inline(l)}`)}</p>`;
  })}</div>`;
}

/**
 * Análise: as frases calculadas pelo app aparecem sempre. Com uma IA ligada, um botão pede
 * que ela interprete os mesmos números.
 */
export function Analysis({ kind, title, lines, facts }) {
  const info = aiInfo();
  const [note, setNote] = useState(null);
  const stop = useRef(null);
  useEffect(() => () => stop.current?.abort(), []);

  const ask = async () => {
    stop.current?.abort();
    const control = new AbortController();
    stop.current = control;
    setNote({ text: '', busy: true });
    try {
      const { text, by } = await comment(kind, facts, { signal: control.signal, onText: (text) => setNote({ text, busy: true }) });
      setNote({ text, by });
    } catch (error) {
      if (error.kind !== 'parado') setNote({ text: '', error: error.message });
    }
  };

  return html`<${Panel} plain=${true} title=${title}>
    <div class="stack-s">${lines.map((line) => html`<p key=${line}>${line}</p>`)}</div>
    ${note && html`<div class="note" aria-live="polite">
      ${note.text && html`<${Prose} text=${note.text} />`}
      ${note.busy && !note.text && html`<div class="row"><span class="spin"></span><span>${info.name} está lendo os seus números</span></div>`}
      ${note.by && html`<p class="small mute">Escrito por ${note.by}. Os números são os do app.</p>`}
      ${note.error && html`<p>${note.error}</p>`}
    </div>`}
    <div>${info.mode === 'basico'
    ? html`<a class="textbtn" href=${link('ajustes', 'ia')}>Ligar uma IA para comentar esses números</a>`
    : !note?.busy && html`<button class="btn line" onClick=${ask}><${Icon} name="brilho" size=${20} />${note ? tr('Pedir outra análise') : tr('Pedir análise à IA')}</button>`}</div>
  <//>`;
}

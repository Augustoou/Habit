// Campos de formulário. Todos recebem `value` e avisam por `onChange(valor)`.

import { html, cls, readNumber, useEffect, useId, useLayoutEffect, useRef, useState } from '../ui.js';
import { duration, WEEKDAYS, WEEKDAYS_SHORT, WEEK_ORDER } from '../domain/dates.js';
import { COLORS } from '../colors.js';
import { lang, tr } from '../i18n.js';
import { Icon } from './Icon.js';
import { Tile } from './Panel.js';

const GROWS = CSS.supports('field-sizing', 'content');

/** Caixa de texto de uma linha que cresce junto com o conteúdo. */
export function GrowText({ value, onChange, class: extra, ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (GROWS) return;
    ref.current.style.height = 'auto';
    ref.current.style.height = `${ref.current.scrollHeight + 4}px`;
  }, [value]);
  return html`<textarea ref=${ref} rows="1" class=${cls('input grows', extra)} value=${value} onInput=${(e) => onChange(e.target.value)} ...${rest}></textarea>`;
}

export function Text({ label, hint, value, onChange, area = false, type = 'text', class: extra, ...rest }) {
  const props = { class: 'input', value: value ?? '', onInput: (e) => onChange(e.target.value), ...rest };
  return html`<label class=${cls('field', extra)}>
    ${label && html`<span class="label">${label}</span>`}
    ${area ? html`<textarea ...${props}></textarea>` : html`<input type=${type} autocomplete="off" ...${props} />`}
    ${hint && html`<span class="hint">${hint}</span>`}
  </label>`;
}

const show = (value) => (value == null || value === '' ? '' : String(value).replace('.', lang === 'pt' ? ',' : '.'));

/** Número com vírgula em português e com ponto em inglês. Vazio vira null. */
export function NumberField({ label, hint, unit, value, onChange, class: extra, ...rest }) {
  const [text, setText] = useState(show(value));
  useEffect(() => { if (readNumber(text) !== (value ?? null)) setText(show(value)); }, [value]);
  return html`<label class=${cls('field', extra)}>
    ${label && html`<span class="label">${label}</span>`}
    <span class="with-unit">
      <input class="input" type="text" inputmode="decimal" autocomplete="off" value=${text} ...${rest}
        onInput=${(e) => { setText(e.target.value); onChange(readNumber(e.target.value)); }} />
      ${unit && html`<span class="unit">${unit}</span>`}
    </span>
    ${hint && html`<span class="hint">${hint}</span>`}
  </label>`;
}

export function Select({ label, hint, value, onChange, options }) {
  return html`<label class="field">
    ${label && html`<span class="label">${label}</span>`}
    <select class="input" value=${value ?? ''} onChange=${(e) => onChange(e.target.value)}>
      ${options.map(([key, text]) => html`<option value=${key} selected=${key === (value ?? '')}>${text}</option>`)}
    </select>
    ${hint && html`<span class="hint">${hint}</span>`}
  </label>`;
}

/** Escolha única entre poucas opções: [[valor, texto], ...] */
export function Segmented({ label, hint, options, value, onChange }) {
  const id = useId();
  return html`<div class="field" role="radiogroup" aria-labelledby=${label ? id : null}>
    ${label && html`<span class="label" id=${id}>${label}</span>`}
    <div class="seg">
      ${options.map(([key, text]) => html`<label key=${key}>
        <input type="radio" name=${id} checked=${key === value} onChange=${() => onChange(key)} /><span>${text}</span>
      </label>`)}
    </div>
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

/** Escolha única entre várias opções: [[valor, texto, cor?], ...]. Com cor, a opção ganha uma bolinha. */
export function Chips({ label, hint, options, value, onChange }) {
  const id = useId();
  return html`<div class="field" role="group" aria-labelledby=${label ? id : null}>
    ${label && html`<span class="label" id=${id}>${label}</span>`}
    <div class="chips">
      ${options.map(([key, text, color]) => html`<button type="button" class="chip" key=${key} data-c=${color} aria-pressed=${String(key === value)} onClick=${() => onChange(key)}>${color && html`<i class="dot"></i>`}${text}</button>`)}
    </div>
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

/** Cartões grandes para escolher, com `icon` ou um desenho em `art`. Com `multi`, `value` é uma lista. */
export function Choices({ label, hint, options, value, onChange, multi = false }) {
  const id = useId();
  const on = (key) => (multi ? value.includes(key) : key === value);
  const pick = (key) => onChange(!multi ? key : on(key) ? value.filter((k) => k !== key) : [...value, key]);
  return html`<div class="field" role="group" aria-labelledby=${label ? id : null}>
    ${label && html`<span class="label" id=${id}>${label}</span>`}
    <div class="choices">
      ${options.map(({ key, title, text, icon, art, color }) => html`<button type="button" class="choice" key=${key} data-c=${color} aria-pressed=${String(on(key))} onClick=${() => pick(key)}>
        ${art || (icon && html`<${Tile} icon=${icon} size=${40} />`)}
        <span class="grow"><b>${title}</b>${text && html`<span>${text}</span>`}</span>
        <i class="choice-mark"><${Icon} name="ok" size=${17} /></i>
      </button>`)}
    </div>
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

/** Quadradinhos para escolher a cor de um projeto. */
export function ColorPicker({ label = tr('Cor'), value, onChange }) {
  const id = useId();
  return html`<div class="field" role="group" aria-labelledby=${id}>
    <span class="label" id=${id}>${label}</span>
    <div class="swatches">
      ${Object.entries(COLORS).map(([key, name]) => html`<button type="button" class="swatch" key=${key} data-c=${key} title=${name} aria-label=${name} aria-pressed=${String(key === value)} onClick=${() => onChange(key)}><${Icon} name="ok" size=${20} /></button>`)}
    </div>
  </div>`;
}

export function DayPicker({ label = tr('Dias da semana'), hint, value = [], onChange }) {
  const id = useId();
  const toggle = (day) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day]);
  return html`<div class="field" role="group" aria-labelledby=${id}>
    <span class="label" id=${id}>${label}</span>
    <div class="days">
      ${WEEK_ORDER.map((day) => html`<button type="button" class="day" key=${day} aria-pressed=${String(value.includes(day))} aria-label=${WEEKDAYS[day]} onClick=${() => toggle(day)}>${WEEKDAYS_SHORT[day]}</button>`)}
    </div>
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

export function Stepper({ label, hint, value, onChange, step = 1, min = 0, max = 999, format = String }) {
  const id = useId();
  const set = (next) => onChange(Math.max(min, Math.min(max, Math.round(next * 100) / 100)));
  // Anda até o próximo múltiplo do passo: de 50 com passo 15 vai para 60, não para 65.
  const up = () => set((Math.floor(value / step + 1e-9) + 1) * step);
  const down = () => set((Math.ceil(value / step - 1e-9) - 1) * step);
  return html`<div class="field" role="group" aria-labelledby=${label ? id : null}>
    ${label && html`<span class="label" id=${id}>${label}</span>`}
    <div><div class="stepper">
      <button type="button" aria-label="Diminuir" disabled=${value <= min} onClick=${down}><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h14" /></svg></button>
      <output aria-live="polite">${format(value)}</output>
      <button type="button" aria-label="Aumentar" disabled=${value >= max} onClick=${up}><${Icon} name="novo" size=${20} /></button>
    </div></div>
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

/** Horas em cada dia da semana. `value` tem sete números, começando no domingo. */
export function WeekHours({ label, hint, value, onChange }) {
  const id = useId();
  const set = (day, hours) => onChange(value.map((h, i) => (i === day ? Math.max(0, Math.min(16, hours || 0)) : h)));
  return html`<div class="field" role="group" aria-labelledby=${id}>
    <span class="label" id=${id}>${label}</span>
    <div class="week-hours">${WEEK_ORDER.map((day) => html`<${NumberField} key=${day} label=${WEEKDAYS_SHORT[day]} aria-label=${tr`Horas de ${WEEKDAYS[day]}`} value=${value[day] || null} placeholder="0" onChange=${(hours) => set(day, hours)} />`)}</div>
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

const PRESETS = [15, 30, 45, 60, 90, 120, 180];

/** Duração: atalhos comuns e ajuste fino de 5 em 5 minutos. */
export function DurationField({ label = tr('Duração'), hint, value, onChange, max = 720 }) {
  return html`<div class="field">
    <span class="label">${label}</span>
    <div class="chips">${PRESETS.map((m) => html`<button type="button" class="chip" key=${m} aria-pressed=${String(m === value)} onClick=${() => onChange(m)}>${duration(m)}</button>`)}</div>
    <${Stepper} value=${value} onChange=${onChange} step=${5} min=${5} max=${max} format=${duration} />
    ${hint && html`<span class="hint">${hint}</span>`}
  </div>`;
}

export function Switch({ label, hint, checked, onChange }) {
  return html`<label class="switch">
    <span class="grow"><span class="strong">${label}</span>${hint && html`<span class="hint" style="display:block">${hint}</span>`}</span>
    <input type="checkbox" role="switch" checked=${checked} onChange=${(e) => onChange(e.target.checked)} />
    <span class="track" aria-hidden="true"></span>
  </label>`;
}

/** Botão que abre o seletor de arquivos. */
export function FileButton({ children, accept, onFile, multiple = false, class: extra = 'btn line', capture }) {
  const input = useRef(null);
  return html`<label class=${cls('file', extra)}>
    ${children}
    <input ref=${input} type="file" accept=${accept} multiple=${multiple} capture=${capture}
      onChange=${(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onFile(multiple ? files : files[0]); }} />
  </label>`;
}

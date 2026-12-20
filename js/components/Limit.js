// O limite do dia, explicado do mesmo jeito em tarefas, treinos e projetos.

import { tr } from '../i18n.js';
import { html } from '../ui.js';
import { duration, relativeDay, WEEKDAYS, weekday } from '../domain/dates.js';
import { Icon } from './Icon.js';

/**
 * `fit` vem de checkFit(). Quando não cabe, mostra quanto passou e as saídas possíveis
 * que a tela ofereceu: reduzir o tempo, mudar de dia ou tirar o dia da semana.
 */
export function LimitNote({ fit, repeat = false, onReduce, onMove, freeDay, onDropDays }) {
  if (fit.ok) return html`<p class="fits" data-c="verde"><${Icon} name="ok" size=${18} />Cabe no seu limite</p>`;
  const [first] = fit.problems;
  const names = fit.problems.map((p) => (repeat ? WEEKDAYS[weekday(p.date)] : relativeDay(p.date)));
  const list = names.length > 1 ? tr`${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0];
  return html`<div class="note" data-c="vermelho" role="alert">
    <p class="strong">${names.length > 1 ? tr`Não cabe em ${list}.` : tr`Passa ${duration(first.over)} do seu limite de ${list}.`}</p>
    <div class="row">
      ${onReduce && fit.maxMinutes >= 5 && html`<button type="button" class="btn small line" onClick=${() => onReduce(fit.maxMinutes)}>Reduzir para ${duration(fit.maxMinutes)}</button>`}
      ${onMove && freeDay && html`<button type="button" class="btn small line" onClick=${() => onMove(freeDay)}>Mudar para ${relativeDay(freeDay)}</button>`}
      ${onDropDays && html`<button type="button" class="btn small line" onClick=${() => onDropDays(fit.problems.map((p) => weekday(p.date)))}>Tirar ${list}</button>`}
    </div>
  </div>`;
}

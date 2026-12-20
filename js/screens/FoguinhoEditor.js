// Criar e editar um foguinho: um hábito para manter ou um vício para largar.

import { tr } from '../i18n.js';
import { html, toast, useState } from '../ui.js';
import { db, put, shown } from '../store.js';
import { go, link } from '../router.js';
import { today } from '../domain/dates.js';
import { RULES } from '../domain/streaks.js';
import { SUGGESTED, supportFor } from '../ai/support.js';
import { keptIn } from '../services/account.js';
import { Page } from '../components/Shell.js';
import { Collection, forInput } from '../components/Streak.js';
import { Chips, Choices, DayPicker, NumberField, Select, Stepper, Text } from '../components/Form.js';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const HABIT = { kind: 'habito', name: '', rule: 'manual', target: null, refId: '', days: EVERY_DAY, since: '' };
const QUIT = { kind: 'vicio', name: '', startedAt: '', reasons: '', dailyCost: null, contato: { name: '', phone: '' } };
const KINDS = [
  { key: 'habito', title: tr('Manter um hábito'), text: tr('Conta os dias seguidos'), icon: 'foguinhos', color: 'laranja' },
  { key: 'vicio', title: tr('Largar um vício'), text: tr('Conta o tempo sem, com ajuda'), icon: 'escudo', color: 'violeta' },
];

export function StreakEditor({ streak }) {
  const [kind, setKind] = useState(streak?.kind || (shown('habitos') ? 'habito' : 'vicio'));
  const props = { streak, kind, picker: !streak && html`<${Choices} value=${kind} onChange=${setKind} options=${KINDS} />` };
  return kind === 'vicio' ? html`<${QuitForm} ...${props} />` : html`<${HabitForm} ...${props} />`;
}

function Frame({ streak, kind, picker, footer, children }) {
  const quit = kind === 'vicio';
  return html`<${Page} title=${streak ? tr('Editar foguinho') : tr('Novo foguinho')} back=${streak ? [link('foguinhos', streak.id), streak.name] : [link('foguinhos'), tr('Foguinhos')]}
    lead=${quit ? tr('A chama nasce no primeiro minuto e vira outra a cada mês. Na hora da vontade, um botão abre a ajuda.') : tr('A chama acende no primeiro dia cumprido e muda conforme a sequência cresce. Se apagar, o recorde continua seu.')}
    side=${!streak && html`<${Collection} key=${kind} kind=${kind} level=${-1} title=${quit ? tr('Uma chama por mês') : tr('As treze chamas')} />`}>
    <div class="form">${picker}${children}<div class="row">${footer}</div></div>
  <//>`;
}

function HabitForm({ streak, kind, picker }) {
  const [form, setForm] = useState(() => ({ ...HABIT, since: today(), ...streak }));
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const rule = RULES[form.rule];
  const target = form.target ?? rule.preset;
  const ready = form.name.trim() && form.days.length && form.since && form.since <= today();
  const tasks = db().tasks.filter((t) => t.days?.length && (!t.until || t.until >= today()));

  const save = () => {
    const row = put('streaks', { createdOn: today(), best: 0, ...streak, ...form, kind: 'habito', name: form.name.trim(), target: rule.preset ? target : null, refId: ['projeto', 'tarefa'].includes(form.rule) ? form.refId : '' });
    toast(streak ? tr('Foguinho atualizado') : tr('Foguinho criado'));
    go('foguinhos', row.id);
  };

  return html`<${Frame} streak=${streak} kind=${kind} picker=${picker} footer=${html`<button class="btn" disabled=${!ready} onClick=${save}>${streak ? tr('Salvar mudanças') : tr('Criar foguinho')}</button>`}>
    <${Text} label="Nome" value=${form.name} onChange=${(name) => set({ name })} placeholder="Ler 10 páginas" maxlength="40" />
    <${Select} label="O que conta como feito" value=${form.rule} onChange=${(value) => set({ rule: value, target: null, refId: '' })} options=${Object.entries(RULES).map(([key, r]) => [key, r.label])}
      hint=${rule.auto ? tr('O Habit confere sozinho pelos seus registros.') : tr('Você toca em "Fiz hoje" no dia em que fizer.')} />
    ${form.rule === 'projeto' && html`<${Select} label="Qual projeto" value=${form.refId} onChange=${(refId) => set({ refId })} options=${[['', tr('Qualquer um')], ...db().projects.filter((p) => p.status !== 'concluido').map((p) => [p.id, p.name])]} />`}
    ${form.rule === 'tarefa' && html`<${Select} label="Qual tarefa" value=${form.refId} onChange=${(refId) => set({ refId })} options=${[['', tr('Qualquer uma')], ...tasks.map((t) => [t.id, t.title])]} hint="Aparecem aqui as tarefas que se repetem toda semana." />`}
    ${rule.preset && html`<${Stepper} label=${{ min: tr('Tempo mínimo'), '%': tr('Quanto do dia'), refeições: tr('Refeições por dia') }[rule.unit]} value=${target} onChange=${(value) => set({ target: value })}
      step=${{ min: 10, '%': 10, refeições: 1 }[rule.unit]} min=${{ min: 10, '%': 10, refeições: 1 }[rule.unit]} max=${{ min: 480, '%': 100, refeições: 8 }[rule.unit]} format=${(v) => `${v}${rule.unit === '%' ? '%' : rule.unit === 'min' ? ' min' : ''}`} />`}
    <${DayPicker} label="Dias que contam" value=${form.days} onChange=${(days) => set({ days })} hint="Nos outros dias, não fazer não apaga a chama." />
    <${Text} label="Começou em" type="date" max=${today()} value=${form.since} onChange=${(since) => set({ since })} hint="Se você já vinha fazendo, escolha o dia em que começou. Os dias até hoje entram na conta." />
  <//>`;
}

function QuitForm({ streak, kind, picker }) {
  const [form, setForm] = useState(() => ({ ...QUIT, ...streak, contato: { ...QUIT.contato, ...streak?.contato }, startedAt: forInput(streak ? new Date(streak.startedAt) : new Date()) }));
  const [other, setOther] = useState(Boolean(streak) && !SUGGESTED.includes(streak.name));
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  const { warning } = supportFor({ name: form.name || 'outro' });
  const ready = form.name.trim() && form.startedAt && new Date(form.startedAt) <= new Date();

  const save = () => {
    const row = put('streaks', {
      createdOn: today(), best: 0, history: [], urges: [], seen: 0, ...streak, ...form, kind: 'vicio', name: form.name.trim(),
      startedAt: new Date(form.startedAt).toISOString(), reasons: form.reasons.trim(), contato: { name: form.contato.name.trim(), phone: form.contato.phone.trim() },
    });
    toast(streak ? tr('Foguinho atualizado') : tr('A contagem começou'));
    go('foguinhos', row.id);
  };

  return html`<${Frame} streak=${streak} kind=${kind} picker=${picker} footer=${html`<button class="btn" disabled=${!ready} onClick=${save}>${streak ? tr('Salvar mudanças') : tr('Começar a contar')}</button>`}>
    <${Chips} label="O que você quer largar" value=${other ? tr('Outro') : form.name} onChange=${(name) => { setOther(name === tr('Outro')); set({ name: name === tr('Outro') ? '' : name }); }} options=${[...SUGGESTED, tr('Outro')].map((n) => [n, n])} />
    ${other && html`<${Text} label="Qual" value=${form.name} onChange=${(name) => set({ name })} placeholder="Escreva com as suas palavras" maxlength="40" />`}
    ${warning && html`<div class="note" data-c="vermelho"><p>${warning}</p></div>`}
    <${Text} label="Última vez que aconteceu" type="datetime-local" max=${forInput(new Date())} value=${form.startedAt} onChange=${(startedAt) => set({ startedAt })} />
    <${Text} label="Por que você quer parar" area=${true} rows="3" value=${form.reasons} onChange=${(reasons) => set({ reasons })} placeholder="Quero dormir melhor e ter mais disposição" hint="Na hora da vontade, o Habit mostra isto de volta para você." />
    <${NumberField} label="Quanto você gastava por dia" unit="reais" value=${form.dailyCost} onChange=${(dailyCost) => set({ dailyCost })} hint="Opcional. Serve para somar o que você deixou de gastar." />
    <div class="cols">
      <${Text} label="Pessoa de confiança" value=${form.contato.name} onChange=${(name) => set({ contato: { ...form.contato, name } })} placeholder="Nome" />
      <${Text} label="Telefone dela" type="tel" value=${form.contato.phone} onChange=${(phone) => set({ contato: { ...form.contato, phone } })} placeholder="(11) 91234-5678" />
    </div>
    <p class="hint">Tudo isto fica guardado ${keptIn()}.</p>
  <//>`;
}

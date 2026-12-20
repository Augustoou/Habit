// Criar e editar projeto. A previsão ao lado se refaz a cada mudança; a análise da IA escreve as etapas.

import { tr } from '../i18n.js';
import { html, num, toast, useEffect, useMemo, useRef, useState } from '../ui.js';
import { db, profile, put, uid } from '../store.js';
import { go, link } from '../router.js';
import { nextColor } from '../colors.js';
import { duration, formatBetween, formatDate, today } from '../domain/dates.js';
import { checkFit, EFFORTS } from '../domain/energy.js';
import { estimateLocal, projectStatus, SIZES, SKILLS, totalHours } from '../domain/projects.js';
import { aiInfo, planProject } from '../ai/index.js';
import { Page } from '../components/Shell.js';
import { Panel, Tile } from '../components/Panel.js';
import { Icon } from '../components/Icon.js';
import { LimitNote } from '../components/Limit.js';
import { ColorPicker, DayPicker, GrowText, NumberField, Segmented, Stepper, Text } from '../components/Form.js';

const BLANK = { name: '', description: '', skill: 'pouco', size: 'medio', hoursPerDay: 1, days: [1, 3, 5], start: '', effort: 'medio' };
const withIds = (steps) => steps.map((s) => ({ id: s.id || uid(), name: s.name, hours: s.hours, done: Boolean(s.done), doneOn: s.doneOn || null }));
const options = (map) => Object.entries(map).map(([key, v]) => [key, v.label]);

/** O que a análise leva em conta. Se isso muda depois, as etapas ficaram velhas. */
const aboutOf = (p) => [p.name, p.description, p.size, p.skill].join('\n').trim();

export function ProjectEditor({ project }) {
  const [form, setForm] = useState(() => ({ ...BLANK, color: nextColor(db().projects), ...project }));
  // Etapas vindas da análise, de edições à mão ou do projeto salvo. Enquanto não houver, vale a estimativa instantânea.
  const [plan, setPlan] = useState(project ? { steps: project.steps, note: project.note, by: project.by, about: aboutOf({ ...BLANK, ...project }) } : null);
  const [busy, setBusy] = useState(false);
  const abort = useRef(null);
  const result = useRef(null);
  const set = (changes) => setForm((f) => ({ ...f, ...changes }));
  useEffect(() => () => abort.current?.abort(), []);

  const quick = useMemo(() => {
    const local = estimateLocal(form);
    return { steps: local.steps.map((s, i) => ({ ...s, id: `previa-${i}` })), note: local.note, by: tr('Estimativa do Habit') };
  }, [form.name, form.description, form.size, form.skill]);
  const shown = plan || quick;
  const basic = aiInfo().mode === 'basico';
  const stale = plan && plan.about !== aboutOf(form);
  const fit = form.days.length
    ? checkFit({ days: form.days, minutes: form.hoursPerDay * 60, effort: form.effort, excludeKey: project ? `project:${project.id}` : null }, db(), profile())
    : { ok: true, problems: [], maxMinutes: Infinity };
  const named = form.name.trim().length > 1;
  // Etapa deixada sem nome é descartada ao salvar.
  const steps = shown.steps.filter((s) => s.name.trim());
  const ready = named && form.days.length > 0 && fit.ok && steps.length > 0 && steps.every((s) => s.hours > 0);

  const analyse = async () => {
    abort.current = new AbortController();
    setBusy(true);
    try {
      const answer = await planProject({ ...form, name: form.name.trim() }, { signal: abort.current.signal });
      if (answer.warning) toast(answer.warning);
      // Refazer a análise não apaga o que já foi concluído.
      const done = (plan?.steps || []).filter((s) => s.done);
      setPlan({ steps: withIds([...done, ...answer.steps]), note: answer.note, by: answer.by, about: aboutOf(form) });
      result.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch { /* a pessoa parou a análise */ }
    setBusy(false);
  };

  const save = () => {
    const row = put('projects', {
      status: 'ativo', since: today(), ...project, ...form, name: form.name.trim(), steps: withIds(steps.map((s) => (String(s.id).startsWith('previa-') ? { ...s, id: null } : s))), note: shown.note, by: shown.by,
    });
    toast(project ? tr('Projeto atualizado') : tr('Projeto criado'));
    go('projetos', row.id);
  };

  const side = html`<div class="stack" ref=${result}>
    <${Forecast} form=${form} project=${project} plan=${shown} named=${named} busy=${busy} onStop=${() => abort.current?.abort()} />
    ${named && !busy && html`
      <${Steps} plan=${shown} onChange=${(steps) => setPlan({ about: aboutOf(form), ...shown, steps })} />
      <button class="btn wide" disabled=${!ready} onClick=${save}>${project ? tr('Salvar mudanças') : tr('Salvar projeto')}</button>`}
  </div>`;

  return html`<${Page} color=${form.color} title=${project ? tr('Editar projeto') : tr('Novo projeto')} side=${side} icon=${html`<${Tile} letter=${form.name.trim() || null} icon=${form.name.trim() ? null : 'projetos'} size=${46} />`}
    back=${project ? [link('projetos', project.id), project.name] : [link('projetos'), tr('Projetos')]}>
    <div class="form">
      <${Text} label="O que você quer fazer" value=${form.name} onChange=${(name) => set({ name })} placeholder="Aprender violão" maxlength="80" />
      <${Text} label="Como vai ser quando estiver pronto" area=${true} rows="3" value=${form.description} onChange=${(description) => set({ description })} placeholder="Conte o resultado que você quer ver" hint="Opcional, mas ajuda a acertar as etapas." />
      <${ColorPicker} value=${form.color} onChange=${(color) => set({ color })} />
      <${Segmented} label="Sua experiência com isso" value=${form.skill} onChange=${(skill) => set({ skill })} options=${options(SKILLS)} />
      <${Segmented} label="Tamanho" value=${form.size} onChange=${(size) => set({ size })} options=${options(SIZES)} hint=${tr`Para quem já tem prática, leva ${SIZES[form.size].hint}.`} />
      <div class="cols">
        <${Stepper} label="Tempo por dia" value=${form.hoursPerDay * 60} onChange=${(m) => set({ hoursPerDay: m / 60 })} step=${30} min=${30} max=${720} format=${duration} />
        <${Text} label="Horário" type="time" value=${form.start} onChange=${(start) => set({ start })} />
      </div>
      <${DayPicker} label="Dias da semana" value=${form.days} onChange=${(days) => set({ days })} hint=${form.days.length ? '' : tr('Escolha pelo menos um dia para ter uma data de término.')} />
      <${Segmented} label="Esforço" value=${form.effort} onChange=${(effort) => set({ effort })} options=${options(EFFORTS)} />
      ${form.days.length > 0 && html`<${LimitNote} fit=${fit} repeat=${true}
        onReduce=${fit.maxMinutes >= 30 ? (m) => set({ hoursPerDay: Math.floor(m / 30) * 0.5 }) : null}
        onDropDays=${(days) => set({ days: form.days.filter((d) => !days.includes(d)) })} />`}
      <div class="note">
        <p>${stale ? tr('Você mudou o projeto depois que as etapas foram feitas.') : basic ? html`As etapas seguem um roteiro pronto para esse tipo de projeto. <a href=${link('ajustes', 'ia')}>Ligue uma IA</a> para ter etapas escritas para o seu.` : tr`${aiInfo().name} lê o que você escreveu e monta as etapas.`}</p>
        ${(!basic || stale) && html`<button class="btn" disabled=${!named || busy} onClick=${analyse}><${Icon} name="brilho" size=${20} />${busy ? tr('Analisando') : basic ? tr('Refazer etapas') : plan ? tr('Analisar de novo') : tr('Analisar projeto')}</button>`}
      </div>
    </div>
  <//>`;
}

/** A resposta que a pessoa veio buscar: o dia em que fica pronto. */
function Forecast({ form, project, plan, named, busy, onStop }) {
  if (busy) {
    const info = aiInfo();
    return html`<${Panel} title="Analisando" role="status">
      <div class="row"><span class="spin"></span><span class="grow">${info.name} está dividindo o projeto em etapas.${info.mode === 'aparelho' ? tr(' Na primeira vez, o modelo precisa ser carregado e demora mais.') : ''}</span></div>
      <div><button class="btn line small" onClick=${onStop}>Parar</button></div><//>`;
  }
  if (!named) return html`<${Panel} title="Quando fica pronto"><p>Escreva o projeto e quanto tempo você tem. A data aparece aqui.</p><//>`;
  const status = projectStatus({ id: project?.id || 'novo', ...form, steps: plan.steps, since: project?.since || today() }, db());
  const hours = tr`São ${num(totalHours(plan))} horas de trabalho.`;
  return html`<${Panel} solid=${true} title="Fica pronto perto de" aria-live="polite">
    ${status.finish ? html`<p class="big">${formatDate(status.finish)}</p><p>${hours} O mais provável é ficar ${formatBetween(status.early, status.late)}.</p>` : html`<p>${hours} Escolha os dias da semana para ver a data.</p>`}
  <//>`;
}

function Steps({ plan, onChange }) {
  const { steps, note, by } = plan;
  const change = (index, changes) => onChange(steps.map((s, i) => (i === index ? { ...s, ...changes } : s)));
  return html`<${Panel} plain=${true} title="Etapas" note=${by}>
    ${note && html`<p>${note}</p>`}
    <ol class="step-edit">${steps.map((s, i) => html`<li key=${s.id}>
      <${GrowText} aria-label=${tr`Etapa ${i + 1}`} value=${s.name} onChange=${(name) => change(i, { name: name.replace(/\n/g, ' ') })} />
      <${NumberField} aria-label=${tr`Horas da etapa ${i + 1}`} unit="h" value=${s.hours} onChange=${(hours) => change(i, { hours: hours || 0 })} />
      <button class="iconbtn" aria-label=${tr`Tirar etapa ${s.name}`} disabled=${steps.length < 2} onClick=${() => onChange(steps.filter((_, j) => j !== i))}><${Icon} name="fechar" size=${20} /></button>
    </li>`)}</ol>
    <div><button class="textbtn" onClick=${() => onChange([...steps, { id: uid(), name: '', hours: 1, done: false }])}><${Icon} name="novo" size=${20} />Adicionar etapa</button></div>
  <//>`;
}

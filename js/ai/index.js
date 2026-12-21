// Ponto único de acesso à IA. As telas chamam estas funções e não sabem qual motor respondeu.
//
//   habit     a IA do Habit: Gemini pelo Firebase do site (gemini.js). Grátis, já vem ligada.
//   basico    regras do Habit (coach.js). Sempre funciona, offline.
//   aparelho  modelo aberto no navegador, pela placa de vídeo (webllm.js). Grátis e privado.
//   servico   serviço na nuvem com a chave do usuário (compat.js). Vários têm plano grátis.
//   claude    API da Anthropic com a chave do usuário (claude.js).
//
// Se o motor escolhido falhar, a resposta vem do modo básico com um aviso do que aconteceu.

import { tr } from '../i18n.js';
import { db, device, profile, saveDevice } from '../store.js';
import { estimateLocal, totalHours } from '../domain/projects.js';
import { parsePlan } from '../domain/plan.js';
import { findExercise, plain } from '../domain/workouts.js';
import { ageOf } from '../domain/body.js';
import { AiError } from './errors.js';
import { coachReply, isAboutData } from './coach.js';
import { CRISIS_TEXT, isCrisis, supportReply } from './support.js';
import { cleanFoods, cleanPlan, cleanSheets, cleanSteps, parseJson, splitSuggestions, withoutThinking } from './json.js';
import { chatPrompt, FOOD_SCHEMA, foodPrompt, notePrompt, PLAN_SCHEMA, planPrompt, PROJECT_SCHEMA, projectPrompt, SHEET_SCHEMA, sheetPrompt, SMALL_CHAT, smallState, supportPrompt } from './prompts.js';
import { claudeAsk, CLAUDE_MODELS } from './claude.js';
import { compatAsk, SERVICES } from './compat.js';
import { habitAsk, habitReady } from './gemini.js';
import { LOCAL_MODELS, localAsk, prepareLocal } from './webllm.js';

const DEFAULTS = { mode: 'habit', local: 'gemma', service: 'groq', keys: {}, models: {}, customUrl: '', claudeModel: 'claude-opus-5-5', shareQuit: false };

/**
 * Quem nunca escolheu uma IA de propósito passa a usar a IA do Habit. Isso inclui quem tinha o modelo do
 * aparelho, que no celular derrubava o navegador. A escolha feita depois disso é respeitada (v: 2).
 */
export function aiSettings() {
  const saved = device().ai || {};
  const settings = { ...DEFAULTS, ...saved };
  if (!saved.v && ['basico', 'aparelho'].includes(saved.mode)) settings.mode = 'habit';
  return settings;
}
export const saveAi = (changes) => saveDevice({ ai: { ...aiSettings(), ...changes, v: 2 } });

/** A IA do Habit pode ser usada aqui? `reason`: 'site' (o dono ainda não ligou) ou 'idade' (termos do Google). */
export function habitStatus() {
  if (!habitReady()) return { ok: false, reason: 'site' };
  const age = ageOf(profile());
  if (age != null && age < 18) return { ok: false, reason: 'idade' };
  return { ok: true };
}

export function serviceConfig(settings = aiSettings()) {
  const service = settings.service;
  return { service, url: service === 'outro' ? settings.customUrl : SERVICES[service].url, key: settings.keys[service] || '', model: settings.models[service] || '' };
}

/** Qual IA está ligada, pronta para mostrar na tela. `big` indica um modelo capaz de conversa livre. */
export function aiInfo(settings = aiSettings()) {
  if (settings.mode === 'habit' && habitStatus().ok) return { mode: 'habit', big: true, name: tr('IA do Habit') };
  if (settings.mode === 'claude' && settings.keys.claude) {
    return { mode: 'claude', big: true, name: CLAUDE_MODELS.find((m) => m.id === settings.claudeModel)?.name || 'Claude' };
  }
  if (settings.mode === 'servico') {
    const config = serviceConfig(settings);
    if (config.model && config.url && (config.key || SERVICES[config.service].noKey || config.service === 'outro')) {
      return { mode: 'servico', big: true, name: `${SERVICES[config.service].name}, ${config.model.split('/').pop()}` };
    }
  }
  if (settings.mode === 'aparelho') return { mode: 'aparelho', big: false, name: tr`${LOCAL_MODELS.find((m) => m.id === settings.local)?.name}, neste aparelho` };
  return { mode: 'basico', big: false, name: tr('Modo básico') };
}

async function ask({ system, state, messages, files, schema, onText, signal, effort, maxTokens }) {
  const settings = aiSettings();
  const { mode } = aiInfo(settings);
  if (mode === 'habit') return habitAsk({ system, messages, files, schema, onText, signal, effort, maxTokens });
  if (mode === 'claude') return claudeAsk({ key: settings.keys.claude, model: settings.claudeModel, system, messages, files, schema, onText, signal, effort, ...(maxTokens > 8000 && { maxTokens }) });
  if (mode === 'servico') return compatAsk({ config: serviceConfig(settings), system, messages, files, json: Boolean(schema), onText, signal });
  if (mode === 'aparelho') return localAsk({ model: settings.local, system, state, messages, schema, onText, signal, maxTokens });
  throw new AiError('basico', tr('Nenhuma IA ligada.'));
}

const context = () => ({ db: db(), profile: profile(), now: new Date() });

// ---------- conversa ----------

/** O que aparece enquanto o modelo escreve: sem raciocínio e sem o bloco de tarefas pela metade. */
export const visibleText = (text) => withoutThinking(text).replace(/```habit[\s\S]*$/, '').trimEnd();

/**
 * messages: [{ role: 'user' | 'assistant', content }]. Devolve { text, tasks, links, by, warning }.
 * Frases de risco de vida nunca chegam ao modelo: a resposta é fixa e aponta para ajuda humana.
 */
export async function chat({ messages, onText, signal }) {
  const last = messages.at(-1).content;
  const ctx = context();
  const basic = (warning) => ({ ...coachReply(last, ctx), tasks: [], by: tr('Modo básico'), warning });
  if (isCrisis(last)) return { text: CRISIS_TEXT, links: [], tasks: [], crisis: true, by: 'Habit' };
  const info = aiInfo();
  if (info.mode === 'basico') return basic();
  // "Quanta água falta?" é conta, e a conta do app sai na hora e sem erro. O modelo pequeno fica com o resto.
  if (!info.big && isAboutData(last)) return { ...coachReply(last, ctx), tasks: [], by: tr('Dados do Habit') };

  let seen = '';
  const show = (delta) => { seen += delta; onText?.(visibleText(seen)); };
  try {
    const prompt = info.big ? { system: chatPrompt(ctx, aiSettings().shareQuit) } : { system: SMALL_CHAT, state: smallState(ctx) };
    const { text, cut } = await ask({ ...prompt, messages: messages.slice(-20), onText: show, signal, effort: 'medium', maxTokens: 450 });
    const { text: clean, tasks } = splitSuggestions(withoutThinking(text));
    if (!clean && !tasks.length) throw new AiError('outro', tr('A IA devolveu uma resposta vazia.'));
    return { text: cut ? `${clean}…` : clean, tasks, links: [], by: info.name };
  } catch (error) {
    if (signal?.aborted) return { text: visibleText(seen), tasks: [], links: [], by: info.name, stopped: true };
    return basic(error.message);
  }
}

/** A tela de conversa chama ao abrir, para o modelo do aparelho já estar pronto na primeira pergunta. */
export function prepareChat(history) {
  if (aiInfo().mode === 'aparelho') prepareLocal({ model: aiSettings().local, system: SMALL_CHAT, state: smallState(context()), history }).catch(() => {});
}

/** Conversa na hora da vontade. Só modelos grandes, e só com a permissão dada nos Ajustes. */
export async function supportChat({ streak, messages, onText, signal }) {
  const last = messages.at(-1).content;
  if (isCrisis(last)) return { text: CRISIS_TEXT, crisis: true };
  const turn = messages.filter((m) => m.role === 'user').length - 1;
  const ready = supportReply(last, streak, turn);
  if (!aiInfo().big || !aiSettings().shareQuit) return { text: ready };
  let seen = '';
  try {
    const { text } = await ask({ system: supportPrompt(streak, context()), messages: messages.slice(-12), signal, effort: 'low', onText: (d) => { seen += d; onText?.(visibleText(seen)); } });
    return { text: withoutThinking(text) || ready, by: aiInfo().name };
  } catch (error) {
    return error.kind === 'parado' && seen ? { text: visibleText(seen) } : { text: ready };
  }
}

// ---------- projetos ----------

/** Etapas e horas do projeto. Devolve { steps, note, by, warning }. */
export async function planProject(project, { signal } = {}) {
  const local = estimateLocal(project);
  const expected = totalHours(local);
  const info = aiInfo();
  const fallback = (warning) => ({ steps: local.steps, note: local.note, by: tr('Estimativa do Habit'), warning });
  if (info.mode === 'basico') return fallback();
  try {
    const { system, user } = projectPrompt(project, Math.round(expected));
    const { text } = await ask({ system, messages: [{ role: 'user', content: user }], schema: PROJECT_SCHEMA, signal, effort: 'medium', maxTokens: 800 });
    const plan = cleanSteps(parseJson(text));
    if (!plan) throw new AiError('outro', tr('A IA não devolveu um plano que dê para usar.'));
    // Modelo pequeno erra a conta de horas: ficam as etapas dele, com o total da nossa estimativa.
    const total = totalHours(plan);
    const scale = !info.big ? expected / total : total > expected * 6 ? (expected * 6) / total : 1;
    const steps = plan.steps.map((s) => ({ name: s.name, hours: Math.max(0.5, Math.round(s.hours * scale * 2) / 2) }));
    return { steps, note: info.big && plan.note ? plan.note : local.note, by: info.name };
  } catch (error) {
    if (error.kind === 'parado') throw error;
    return fallback(error.message);
  }
}

// ---------- plano da academia: treino, comida e metas ----------

const count = { sheets: (p) => p.sheets.reduce((total, s) => total + s.exercises.length, 0), meals: (p) => p.meals.length, goals: (p) => Object.keys(p.goals).length };
const isEmpty = (p) => !count.sheets(p) && !count.meals(p) && !count.goals(p);

/** Foto ou vídeo que as regras acharam na linha do exercício e o modelo deixou passar. */
function withMedia(sheets, byRules) {
  const found = byRules.flatMap((s) => s.exercises).filter((e) => e.media?.length);
  return sheets.map((s) => ({ ...s, exercises: s.exercises.map((e) => (e.media.length ? e : { ...e, media: found.find((f) => plain(f.name) === plain(e.name))?.media || [] })) }));
}

/** Exercícios das regras com nome conhecido. Frase solta do texto também vira "exercício" nas regras, mas raramente tem nome conhecido. */
const known = (p) => p.sheets.reduce((total, s) => total + s.exercises.filter((e) => findExercise(e.name)).length, 0);

/**
 * Fica com a leitura do modelo: ele vê a ficha inteira e entende a tabela.
 * As regras só ficam com o treino quando o modelo deixou de fora mais da metade do que elas reconheceram.
 */
const best = (ai, rules) => ({
  sheets: count.sheets(ai) && count.sheets(ai) * 2 >= known(rules) ? withMedia(ai.sheets, rules.sheets) : rules.sheets,
  meals: ai.meals.length ? ai.meals : rules.meals,
  goals: { ...rules.goals, ...ai.goals },
});

/**
 * Lê o plano em texto, fotos ou PDFs. Devolve { sheets, meals, goals, photos, note, text }.
 * `photos` são as imagens recortadas do PDF, que os exercícios citam por número.
 */
export async function importPlan({ text = '', files = [], onStatus }) {
  const info = aiInfo();
  const docs = files.length ? await import('./documents.js') : null;
  const photos = [];
  const read = new Map();
  const open = async (file, options) => { read.set(file, await docs.fileText(file, onStatus, { photos, ...options })); };

  // IA que enxerga recebe o arquivo original: entende tabela, letra de mão e foto torta melhor que o leitor do aparelho.
  const parts = new Map();
  for (const file of files) {
    const part = info.big && await docs.filePart(file, { pdf: ['claude', 'habit'].includes(info.mode) }).catch(() => null);
    if (part) parts.set(file, part);
    // Do PDF também sai o texto, porque o endereço dos vídeos não aparece na página desenhada.
    if (!part) await open(file);
    else if (part.type === 'application/pdf') await open(file, { scan: false }).catch(() => {});
  }
  const content = () => [text, ...read.values()].filter((t) => t?.trim()).join('\n');
  let rules = parsePlan(content());
  const done = (plan, note) => ({ ...plan, photos, note: note + describe(plan), text: content().replace(/\s*\[\[foto:\d+\]\]/g, '') });

  let warning = '';
  if (info.big) {
    const askPlan = async (attached) => {
      onStatus?.(tr`${info.name} está organizando o plano`);
      const source = content();
      const answer = await ask({
        system: planPrompt(), files: attached, schema: PLAN_SCHEMA, effort: 'low', maxTokens: 20000,
        messages: [{ role: 'user', content: source.trim() ? tr`Organize este plano. Texto extraído do arquivo:\n\n${source.slice(0, 30000)}` : tr('Organize o plano deste arquivo.') }],
      });
      const plan = best(cleanPlan(parseJson(answer.text), { source, photos: photos.length }), rules);
      if (answer.cut || isEmpty(plan)) throw new AiError('outro', tr('A IA não conseguiu organizar o arquivo inteiro.'));
      return done(plan, tr`Lido por ${info.name}: `);
    };
    try {
      return await askPlan([...parts.values()]);
    } catch (error) { warning = `${error.message} `; }
    // Modelo que não enxerga imagem: o leitor do aparelho tira o texto e a IA tenta de novo só com ele.
    if (parts.size) {
      for (const file of parts.keys()) if (!read.get(file)?.trim()) await open(file);
      rules = parsePlan(content());
      try { return await askPlan(); } catch (error) { warning = `${error.message} `; }
    }
  } else if (info.mode === 'aparelho' && isEmpty(rules)) {
    // O modelo pequeno só entra quando as regras não acharam nada, e só para o treino.
    try {
      onStatus?.(tr`${info.name} está organizando a ficha`);
      const answer = await ask({ system: sheetPrompt(), messages: [{ role: 'user', content: content().slice(0, 2500) }], schema: SHEET_SCHEMA, effort: 'low', maxTokens: 1200 });
      const sheets = cleanSheets(parseJson(answer.text));
      if (sheets.length) return done({ sheets, meals: [], goals: {} }, tr`Lido por ${info.name}: `);
    } catch (error) { warning = `${error.message} `; }
  }
  return isEmpty(rules) ? { ...done(rules, ''), note: warning } : done(rules, tr`${warning}Encontrei `);
}

function describe(plan) {
  const said = (n, one, many) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
  const list = [...said(count.sheets(plan), tr('exercício'), tr('exercícios')), ...said(count.meals(plan), tr('refeição'), tr('refeições')), ...said(count.goals(plan), tr('meta'), tr('metas'))];
  return `${list.length > 1 ? `${list.slice(0, -1).join(', ')}${tr(' e ')}${list.at(-1)}` : list[0] || ''}.`;
}

// ---------- comida ----------

/** Valor nutricional do que a tabela não conhece, ou de uma foto do prato. Precisa de IA na nuvem. */
export async function estimateFood({ text = '', file }) {
  const info = aiInfo();
  if (!info.big) throw new AiError('basico', tr('Para estimar alimentos fora da tabela, ligue uma IA na nuvem nos Ajustes.'));
  const files = file ? [await (await import('./documents.js')).filePart(file)] : undefined;
  const { text: answer } = await ask({ system: foodPrompt(), messages: [{ role: 'user', content: text || tr('Estime o que está neste prato.') }], files, schema: FOOD_SCHEMA, effort: 'low' });
  const items = cleanFoods(parseJson(answer));
  if (!items.length) throw new AiError('outro', tr('A IA não reconheceu comida aí.'));
  return items;
}

// ---------- comentários sobre o corpo e a semana ----------

/** kind: 'corpo' | 'semana'. `facts` é o texto já calculado pelo app. */
export async function comment(kind, facts, { onText, signal } = {}) {
  const info = aiInfo();
  if (info.mode === 'basico') throw new AiError('basico', tr('Ligue uma IA nos Ajustes para receber uma análise escrita.'));
  let seen = '';
  const { text } = await ask({ system: notePrompt(kind), messages: [{ role: 'user', content: facts }], signal, effort: 'low', maxTokens: 320, onText: (d) => { seen += d; onText?.(visibleText(seen)); } });
  return { text: withoutThinking(text), by: info.name };
}

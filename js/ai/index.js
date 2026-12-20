// Ponto único de acesso à IA. As telas chamam estas funções e não sabem qual motor respondeu.
//
//   basico    regras do Habit (coach.js). Sempre funciona, offline.
//   aparelho  modelo aberto no navegador, pela placa de vídeo (webllm.js). Grátis e privado.
//   servico   serviço na nuvem com a chave do usuário (compat.js). Vários têm plano grátis.
//   claude    API da Anthropic com a chave do usuário (claude.js).
//
// Se o motor escolhido falhar, a resposta vem do modo básico com um aviso do que aconteceu.

import { tr } from '../i18n.js';
import { db, device, profile, saveDevice } from '../store.js';
import { estimateLocal, totalHours } from '../domain/projects.js';
import { parseWorkoutText } from '../domain/workouts.js';
import { AiError } from './errors.js';
import { coachReply, isAboutData } from './coach.js';
import { CRISIS_TEXT, isCrisis, supportReply } from './support.js';
import { cleanFoods, cleanSheets, cleanSteps, parseJson, splitSuggestions, withoutThinking } from './json.js';
import { chatPrompt, FOOD_SCHEMA, foodPrompt, notePrompt, PROJECT_SCHEMA, projectPrompt, SHEET_SCHEMA, sheetPrompt, SMALL_CHAT, smallState, supportPrompt } from './prompts.js';
import { claudeAsk, CLAUDE_MODELS } from './claude.js';
import { compatAsk, SERVICES } from './compat.js';
import { LOCAL_MODELS, localAsk, prepareLocal } from './webllm.js';

const DEFAULTS = { mode: 'basico', local: 'gemma', service: 'groq', keys: {}, models: {}, customUrl: '', claudeModel: 'claude-opus-5-5', shareQuit: false };

export const aiSettings = () => ({ ...DEFAULTS, ...device().ai });
export const saveAi = (changes) => saveDevice({ ai: { ...aiSettings(), ...changes } });

export function serviceConfig(settings = aiSettings()) {
  const service = settings.service;
  return { service, url: service === 'outro' ? settings.customUrl : SERVICES[service].url, key: settings.keys[service] || '', model: settings.models[service] || '' };
}

/** Qual IA está ligada, pronta para mostrar na tela. `big` indica um modelo capaz de conversa livre. */
export function aiInfo(settings = aiSettings()) {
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
  if (mode === 'claude') return claudeAsk({ key: settings.keys.claude, model: settings.claudeModel, system, messages, files, schema, onText, signal, effort });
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

// ---------- fichas de treino ----------

const countExercises = (sheets) => sheets.reduce((total, s) => total + s.exercises.length, 0);

/** Lê uma ficha de texto, foto ou PDF. Devolve { sheets, note, text }. */
export async function importSheet({ text, file, onStatus }) {
  const info = aiInfo();
  let warning = '';

  // IA que enxerga recebe o arquivo original: entende tabela, letra de mão e foto torta melhor que o OCR.
  if (file && info.big) {
    try {
      const part = await filePartFor(file, info.mode);
      if (part) {
        onStatus?.(tr`${info.name} está lendo a ficha`);
        const answer = await ask({ system: sheetPrompt(), messages: [{ role: 'user', content: tr('Transcreva a ficha de treino deste arquivo.') }], files: [part], schema: SHEET_SCHEMA, effort: 'low' });
        const sheets = cleanSheets(parseJson(answer.text));
        if (sheets.length) return { sheets, note: tr`Lida por ${info.name}: ${describe(sheets)}.` };
      }
    } catch (error) { warning = tr`${error.message} Usei o leitor do próprio aparelho. `; }
  }

  let content = text;
  if (file) content = await (await import('./documents.js')).fileText(file, onStatus);
  const byRules = parseWorkoutText(content);

  // Texto: as regras já acertam o formato comum das academias. A IA grande confere; a pequena só entra se nada foi achado.
  if (info.mode !== 'basico' && (info.big || !byRules.length)) {
    try {
      onStatus?.(tr`${info.name} está organizando a ficha`);
      const answer = await ask({ system: sheetPrompt(), messages: [{ role: 'user', content: content.slice(0, info.big ? 12000 : 2500) }], schema: SHEET_SCHEMA, effort: 'low', maxTokens: 1200 });
      const sheets = cleanSheets(parseJson(answer.text));
      if (countExercises(sheets) >= countExercises(byRules) && sheets.length) return { sheets, note: tr`${warning}Lida por ${info.name}: ${describe(sheets)}.`, text: content };
    } catch (error) { warning ||= `${error.message} `; }
  }
  return { sheets: byRules, note: byRules.length ? tr`${warning}Encontrei ${describe(byRules)}.` : warning, text: content };
}

const filePartFor = async (file, mode) => (await import('./documents.js')).filePart(file, { pdf: mode === 'claude' });

function describe(sheets) {
  const total = countExercises(sheets);
  const exercises = `${total} ${total === 1 ? tr('exercício') : tr('exercícios')}`;
  return sheets.length > 1 ? tr`${sheets.length} fichas com ${exercises}` : exercises;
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

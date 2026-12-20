// IA do Habit: o Gemini, do Google, pelo Firebase AI Logic do próprio site. Ninguém precisa de chave nem de conta.
// O App Check, com o reCAPTCHA, confere que o pedido vem mesmo do site do Habit. Assim a cota grátis do projeto
// não pode ser usada por outros sites. Sem `appId` e `recaptchaKey` em config.js, esta IA fica desligada.

import { tr } from '../i18n.js';
import { config } from '../services/account.js';
import { AiError } from './errors.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';

/** O primeiro responde sempre. Quando o limite grátis dele acaba, o segundo tem uma cota separada. */
export const HABIT_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'];

/** O dono do site já ligou a IA do Habit no Firebase? */
export const habitReady = () => Boolean(config.apiKey && config.projectId && config.appId && config.recaptchaKey && !config.emulator);

let connecting = null;
function connect() {
  connecting ??= (async () => {
    const [app, check, ai] = await Promise.all(['firebase-app', 'firebase-app-check', 'firebase-ai'].map((name) => import(`${SDK}${name}.js`)));
    const instance = app.initializeApp({ apiKey: config.apiKey, projectId: config.projectId, appId: config.appId }, 'habit-ia');
    check.initializeAppCheck(instance, { provider: new check.ReCaptchaEnterpriseProvider(config.recaptchaKey), isTokenAutoRefreshEnabled: true });
    return { ai, service: ai.getAI(instance, { backend: new ai.GoogleAIBackend() }) };
  })().catch(() => {
    connecting = null;
    throw new AiError('rede', tr('Não consegui carregar a IA do Habit. Verifique a internet.'));
  });
  return connecting;
}

const THINKING = { low: 'MINIMAL', medium: 'LOW', high: 'MEDIUM' };
const REFUSED = /SAFETY|BLOCKLIST|PROHIBITED|SPII|RECITATION|IMAGE_SAFETY/;

function translate(error, signal) {
  if (error instanceof AiError) return error;
  if (signal?.aborted || error?.name === 'AbortError') return new AiError('parado', tr('Resposta interrompida.'));
  const status = error?.customErrorData?.status;
  const detail = String(error?.message || '');
  if (error?.code === 'api-not-enabled') return new AiError('desligada', tr('A IA do Habit ainda não foi ligada no Firebase deste site.'));
  if (status === 401 || (status === 403 && /app ?check|attestation|token/i.test(detail))) return new AiError('desligada', tr('O Firebase não reconheceu este site. Confira a chave do reCAPTCHA no App Check.'));
  if (status === 403) return new AiError('desligada', tr('O Firebase recusou o pedido. Veja se a IA do Habit está ligada no projeto.'));
  if (status === 429) return new AiError('limite', tr('A IA do Habit chegou ao limite grátis por agora. Tente daqui a pouco ou use a sua própria chave nos Ajustes.'));
  if (status === 404) return new AiError('modelo', tr('O modelo da IA do Habit não está disponível agora.'));
  if (status >= 500) return new AiError('servico', tr('O Gemini está instável agora. Tente de novo em instantes.'));
  if (status === 400) return new AiError('pedido', tr`O Gemini recusou o pedido: ${detail.replace(/^.*\]\s*/, '').slice(0, 180)}`);
  if (error?.code === 'fetch-error' || error instanceof TypeError || /fetch/i.test(detail)) return new AiError('rede', tr('Não consegui falar com a IA do Habit. Verifique a internet.'));
  return new AiError('outro', tr`A IA do Habit falhou: ${detail.slice(0, 180)}`);
}

/** Só o texto da resposta, sem as partes de raciocínio. */
const textOf = (response) => (response?.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');

function ending(response) {
  const reason = response?.candidates?.[0]?.finishReason || '';
  if (response?.promptFeedback?.blockReason || REFUSED.test(reason)) throw new AiError('recusa', tr('O Gemini preferiu não responder a isso. Tente explicar de outro jeito.'));
  return { cut: reason === 'MAX_TOKENS' };
}

/** files: [{ type: 'image/jpeg' | 'application/pdf', data: base64 }]. Vão junto da última mensagem. */
const toContents = (messages, files) => messages.map((m, i) => ({
  role: m.role === 'assistant' ? 'model' : 'user',
  parts: [
    ...(i === messages.length - 1 && files?.length ? files.map((f) => ({ inlineData: { mimeType: f.type, data: f.data } })) : []),
    { text: m.content },
  ],
}));

export async function habitAsk({ system, messages, files, schema, onText, signal, effort = 'low', maxTokens = 8000 }) {
  const { ai, service } = await connect();
  const contents = toContents(messages, files);
  // Tentativas em ordem: o modelo principal, o mesmo sem o formato rígido (se ele recusar o formato) e o reserva.
  const tries = [
    { model: HABIT_MODELS[0], strict: true, think: true },
    ...(schema ? [{ model: HABIT_MODELS[0], strict: false, think: true }] : []),
    { model: HABIT_MODELS[1], strict: Boolean(schema), think: false },
  ];
  let failure = null;
  for (const attempt of tries) {
    if (failure) {
      const looser = failure.kind === 'pedido' && attempt.model === HABIT_MODELS[0] && !attempt.strict;
      const spare = ['limite', 'modelo', 'servico'].includes(failure.kind) && attempt.model !== HABIT_MODELS[0];
      if (!looser && !spare) continue;
    }
    const generationConfig = {
      maxOutputTokens: Math.max(8000, maxTokens),
      ...(schema && { responseMimeType: 'application/json', ...(attempt.strict && { responseJsonSchema: schema }) }),
      ...(attempt.think && { thinkingConfig: { thinkingLevel: THINKING[effort] || 'MINIMAL' } }),
    };
    const model = ai.getGenerativeModel(service, { model: attempt.model, systemInstruction: system, generationConfig });
    const options = { signal, timeout: 180_000 };
    let wrote = false;
    try {
      if (!onText) {
        const { response } = await model.generateContent({ contents }, options);
        const { cut } = ending(response);
        return { text: textOf(response), cut };
      }
      const { stream, response } = await model.generateContentStream({ contents }, options);
      let text = '';
      for await (const chunk of stream) {
        const delta = textOf(chunk);
        if (delta) { text += delta; wrote = true; onText(delta); }
      }
      const { cut } = ending(await response);
      return { text, cut };
    } catch (error) {
      failure = translate(error, signal);
      // Com parte da resposta já na tela, tentar de novo repetiria o começo.
      if (wrote || ['parado', 'recusa', 'rede', 'desligada'].includes(failure.kind)) throw failure;
    }
  }
  throw failure;
}

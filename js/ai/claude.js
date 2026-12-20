// Claude, pelo SDK oficial da Anthropic, com a chave que o próprio usuário colocou.
// A chave fica só neste aparelho e vai direto do navegador para a Anthropic.

import { tr } from '../i18n.js';
import { AiError } from './errors.js';

const SDK = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.23.0/+esm';
let loading = null;
const sdk = () => {
  loading ??= import(SDK).catch(() => { loading = null; throw new AiError('rede', tr('Não consegui carregar o conector da Anthropic. Verifique a internet.')); });
  return loading;
};

/** Preço em dólares por milhão de tokens (entrada, saída), conforme a tabela da Anthropic. */
export const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', price: [4, 20], fallback: true, hint: tr('O mais indicado para conversar e planejar') },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', price: [2, 10], fallback: true, hint: tr('Metade do preço') },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', price: [0.1, 0.5], hint: tr('O mais barato e rápido') },
  { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', price: [8, 40], fallback: true, hint: tr('O mais capaz e o mais caro') },
];

async function connect(key) {
  const { default: Anthropic } = await sdk();
  // Aqui o navegador é o próprio aparelho do dono da chave, por isso a chamada direta é aceitável.
  return { Anthropic, client: new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 }) };
}

function translate(error, Anthropic) {
  if (error instanceof AiError) return error;
  const message = String(error?.message || '');
  if (error instanceof Anthropic.APIUserAbortError) return new AiError('parado', tr('Resposta interrompida.'));
  if (error instanceof Anthropic.AuthenticationError) return new AiError('chave', tr('A Anthropic não aceitou essa chave. Confira se ela foi copiada inteira e se ainda está ativa.'));
  if (/credit balance/i.test(message)) return new AiError('saldo', tr('A conta da Anthropic está sem créditos. Adicione em Billing, no Console.'));
  if (error instanceof Anthropic.PermissionDeniedError) return new AiError('chave', tr('Essa chave não tem permissão para usar este modelo.'));
  if (error instanceof Anthropic.NotFoundError) return new AiError('modelo', tr('Este modelo não está disponível para a sua chave. Escolha outro nos Ajustes.'));
  if (error instanceof Anthropic.RateLimitError) return new AiError('limite', tr('Muitas mensagens em pouco tempo. Espere um minuto.'));
  if (error instanceof Anthropic.APIConnectionError) return new AiError('rede', tr('Não consegui falar com a Anthropic. Verifique a internet.'));
  if (error instanceof Anthropic.APIError && error.status >= 500) return new AiError('servico', tr('A Anthropic está instável agora. Tente de novo em instantes.'));
  return new AiError('outro', tr`A Anthropic recusou o pedido: ${message.slice(0, 200)}`);
}

/** files: [{ type: 'image/png', data: base64 }] ou PDF. Vão junto da última mensagem. */
const withFiles = (messages, files) => messages.map((m, i) => {
  if (i !== messages.length - 1 || !files?.length) return { role: m.role, content: m.content };
  return {
    role: m.role,
    content: [
      ...files.map((f) => ({ type: f.type === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: f.type, data: f.data } })),
      { type: 'text', text: m.content },
    ],
  };
});

export async function claudeAsk({ key, model, system, messages, files, schema, onText, signal, effort = 'low', maxTokens = 8000 }) {
  const { Anthropic, client } = await connect(key);
  const info = CLAUDE_MODELS.find((m) => m.id === model);
  const request = {
    model, max_tokens: maxTokens, system, messages: withFiles(messages, files),
    output_config: { effort, ...(schema && { format: { type: 'json_schema', schema } }) },
  };
  // Se um filtro de segurança recusar por engano, a própria Anthropic repassa o pedido a outro modelo Claude.
  if (info?.fallback) Object.assign(request, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });

  try {
    const api = info?.fallback ? client.beta.messages : client.messages;
    const stream = api.stream(request, { signal });
    if (onText) stream.on('text', (delta) => onText(delta));
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw new AiError('recusa', tr('O Claude preferiu não responder a isso. Tente explicar de outro jeito.'));
    return { text: message.content.filter((b) => b.type === 'text').map((b) => b.text).join(''), cut: message.stop_reason === 'max_tokens' };
  } catch (error) {
    throw translate(error, Anthropic);
  }
}

/** Confere a chave sem gastar créditos: só pede a lista de modelos. */
export async function claudeCheck(key) {
  const { Anthropic, client } = await connect(key);
  try {
    const page = await client.models.list({ limit: 100 });
    return page.data.map((m) => m.id);
  } catch (error) {
    throw translate(error, Anthropic);
  }
}

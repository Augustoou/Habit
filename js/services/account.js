// Conta com email e senha, pelo Firebase Authentication. A senha vai direto para o Google e nunca é guardada aqui:
// o que fica no aparelho é só o passe de acesso, que vale até a pessoa sair ou trocar a senha.

import { locale, tr } from '../i18n.js';
import { device, saveDevice } from '../store.js';

/** Acha o projeto no que estiver em config.js: só o bloco do Firebase ou o código inteiro que o console mostra. */
export function readConfig(text) {
  const code = text.replace(/^\s*\/\/.*$/gm, '');
  return Object.fromEntries(['apiKey', 'projectId', 'appId', 'recaptchaKey', 'emulator'].map((name) => [name, code.match(new RegExp(`\\b${name}["']?\\s*:\\s*["'\`]([^"'\`]+)`))?.[1].trim() || '']));
}

// Lido como texto, e não importado, para um erro ao colar não impedir o site de abrir.
export const config = readConfig(await fetch(new URL('../config.js', import.meta.url), { cache: 'no-cache' }).then((r) => r.text()).catch(() => ''));

/** Onde fica um serviço do Google. Com `emulator: "localhost"` em config.js, vale o emulador do Firebase. */
export const server = (name, emulator) => (config.emulator ? `http://${config.emulator}:${emulator}` : `https://${name}`);

const AUTH = `${server('identitytoolkit.googleapis.com', '9099/identitytoolkit.googleapis.com')}/v1/accounts`;
const TOKEN = `${server('securetoken.googleapis.com', '9099/securetoken.googleapis.com')}/v1/token`;

/** O dono do site já ligou um banco de dados? */
export const hasCloud = () => Boolean(config.apiKey && config.projectId);
/** { uid, email, refresh, since, at, lost }. `lost` diz que o passe venceu e é preciso entrar de novo. */
export const account = () => device().account || null;
export const signedIn = () => Boolean(hasCloud() && account() && !account().lost);
/** Para completar frases como "Isto fica guardado ...". */
export const keptIn = () => (account() ? tr('neste aparelho e na sua conta') : tr('só neste aparelho'));

// ---------- pedidos ----------

const REASONS = {
  EMAIL_EXISTS: tr('Já existe uma conta com esse email. Entre com a sua senha.'),
  INVALID_EMAIL: tr('Confira o email. Ele parece incompleto.'),
  MISSING_EMAIL: tr('Escreva o seu email.'),
  MISSING_PASSWORD: tr('Escreva a sua senha.'),
  WEAK_PASSWORD: tr('Essa senha é curta demais. Use pelo menos 8 caracteres.'),
  PASSWORD_DOES_NOT_MEET_REQUIREMENTS: tr('Essa senha é fraca. Misture letras maiúsculas, minúsculas e números.'),
  INVALID_LOGIN_CREDENTIALS: tr('Email ou senha não conferem.'),
  EMAIL_NOT_FOUND: tr('Email ou senha não conferem.'),
  INVALID_PASSWORD: tr('Email ou senha não conferem.'),
  USER_DISABLED: tr('Esta conta foi bloqueada por quem cuida do site.'),
  TOO_MANY_ATTEMPTS_TRY_LATER: tr('Foram muitas tentativas seguidas. Espere alguns minutos e tente de novo.'),
  RESET_PASSWORD_EXCEED_LIMIT: tr('Já mandamos vários emails para esse endereço. Espere um pouco antes de pedir outro.'),
  ADMIN_ONLY_OPERATION: tr('Este site não está aceitando contas novas.'),
  OPERATION_NOT_ALLOWED: tr('O login por email ainda não foi ligado no Firebase.'),
  PASSWORD_LOGIN_DISABLED: tr('O login por email ainda não foi ligado no Firebase.'),
  CONFIGURATION_NOT_FOUND: tr('O login por email ainda não foi ligado no Firebase.'),
  API_KEY_INVALID: tr('A apiKey que está em js/config.js não vale. Copie de novo do Firebase.'),
};
// Com estes, o passe não serve mais e só a senha resolve.
const GONE = ['TOKEN_EXPIRED', 'INVALID_REFRESH_TOKEN', 'USER_NOT_FOUND', 'USER_DISABLED', 'INVALID_ID_TOKEN'];

export class CloudError extends Error {
  constructor(message, code = '') { super(message); this.code = code; }
}

/** Pede ao Google e devolve a resposta, ou um erro que dá para mostrar na tela. */
export async function ask(url, { body, headers, explain } = {}) {
  const form = body instanceof URLSearchParams;
  let response;
  let answer;
  try {
    response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && !form && { 'Content-Type': 'application/json' }), ...headers },
      body: !body || form ? body : JSON.stringify(body),
      cache: 'no-store',
    });
    answer = await response.json();
  } catch {
    // Sem resposta nenhuma é falta de internet. Com resposta que não dá para ler, o serviço está com problema.
    if (response) throw new CloudError(tr`O banco de dados respondeu com erro ${response.status}. Tente de novo em instantes.`, 'SERVER');
    throw new CloudError(tr('Sem internet agora. Verifique a conexão e tente de novo.'), 'OFFLINE');
  }
  if (response.ok) return answer;
  const { error = {} } = Array.isArray(answer) ? answer[0] || {} : answer;
  const reason = error.details?.find((d) => d.reason)?.reason;
  // O Firebase às vezes completa o código com uma frase: "WEAK_PASSWORD : Password should be..."
  const code = reason === 'API_KEY_INVALID' ? reason : String(error.message || '').split(' ')[0];
  throw new CloudError(REASONS[code] || explain?.(response.status, error) || tr`O banco de dados respondeu com erro ${response.status}. Tente de novo em instantes.`, REASONS[code] || GONE.includes(code) ? code : error.status || String(response.status));
}

const key = `?key=${encodeURIComponent(config.apiKey)}`;
const auth = (action, body, headers) => ask(`${AUTH}:${action}${key}`, { body, headers });

// ---------- entrar ----------

let pass = null;
const keep = (uid, token, seconds) => { pass = { uid, token, until: Date.now() + (Number(seconds) - 120) * 1000 }; };

async function open(action, email, password) {
  const answer = await auth(action, { email: email.trim(), password, returnSecureToken: true });
  keep(answer.localId, answer.idToken, answer.expiresIn);
  return { uid: answer.localId, email: answer.email || email.trim(), refresh: answer.refreshToken };
}
export const signUp = (email, password) => open('signUp', email, password);
export const signIn = (email, password) => open('signInWithPassword', email, password);

/** Passe de uma hora para falar com o banco. Renovado sozinho. */
export async function token() {
  const me = account();
  if (pass?.uid === me.uid && pass.until > Date.now()) return pass.token;
  try {
    const answer = await ask(`${TOKEN}${key}`, { body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: me.refresh }) });
    keep(me.uid, answer.id_token, answer.expires_in);
    if (answer.refresh_token !== me.refresh) saveDevice({ account: { ...account(), refresh: answer.refresh_token } });
    return pass.token;
  } catch (error) {
    if (!GONE.includes(error.code)) throw error;
    saveDevice({ account: { ...account(), lost: true } });
    throw new CloudError(tr('O seu acesso venceu. Entre de novo para continuar salvando na conta.'), 'LOST');
  }
}

/** O Firebase manda o email em português, com o link para escolher outra senha. */
export async function sendReset(email) {
  try {
    await auth('sendOobCode', { requestType: 'PASSWORD_RESET', email: email.trim() }, { 'X-Firebase-Locale': locale });
  } catch (error) {
    // Dizer que o email não existe contaria a estranhos quem usa o site.
    if (error.code !== 'EMAIL_NOT_FOUND') throw error;
  }
}

export const closeAccount = async () => { await auth('delete', { idToken: await token() }); };

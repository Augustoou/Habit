// Guarda na conta o que muda aqui e traz o que mudou nos outros aparelhos (Cloud Firestore, pela API REST).
// O app continua lendo e gravando no aparelho, então abre na hora e funciona sem internet.
//
// Cada registro é um documento em usuarios/{uid}/registros, com a hora do servidor em que chegou (`em`).
// Para baixar, basta pedir o que chegou depois da última vez. Para enviar, existe a fila do store.js.


import { tr } from '../i18n.js';
import { enqueue, enqueueAll, media, outbox, outboxSize, rawRow, reset, saveDevice, setRemoteMedia, settle, wipe, writeRows } from '../store.js';
import { account, ask, closeAccount, CloudError, config, server, signedIn, signIn, signUp, token } from './account.js';
import { mergeRows } from './merge.js';

const ROOT = `projects/${config.projectId}/databases/(default)/documents`;
const API = `${server('firestore.googleapis.com', '8080')}/v1/${ROOT}`;

const PAGE = 500; // documentos por pedido, na descida
const BATCH = 200; // documentos por envio
const WEIGHT = 3_000_000; // letras por envio
const BIGGEST = 1_000_000; // um documento do Firestore vai até 1 MB

// ---------- Firestore ----------

const explain = (status) => ({
  401: tr('O banco de dados não reconheceu o seu acesso. Saia e entre de novo.'),
  403: tr('O banco de dados recusou o acesso. No Firebase, confira se o Firestore foi criado e se as regras de firestore.rules foram publicadas.'),
  404: tr('O banco de dados ainda não foi criado nesse projeto do Firebase.'),
  429: tr('O limite grátis de hoje do banco de dados acabou. Amanhã ele volta sozinho.'),
}[status]);

const firestore = async (path, body) => ask(`${API}${path}`, { body, explain, headers: { Authorization: `Bearer ${await token()}` } });
const commit = (writes) => firestore(':commit', { writes });
const query = (uid, structuredQuery) => firestore(`/usuarios/${uid}:runQuery`, { structuredQuery });

/** Nome do documento. A barra separa pastas no Firestore, então não pode aparecer. */
export const docName = (uid, folder, name) => `${ROOT}/usuarios/${uid}/${folder}/${name.replace(/%/g, '%25').replace(/\//g, '%2F')}`;
const stamped = (name, fields) => ({ update: { name, fields }, updateTransforms: [{ fieldPath: 'em', setToServerValue: 'REQUEST_TIME' }] });

// ---------- descer ----------

/** Traz o que chegou à conta depois de `since`. Devolve os registros por tabela e de onde continuar da próxima vez. */
async function download(uid, since) {
  const rows = {};
  let start = since && { values: [{ timestampValue: since }], before: true };
  let readTime;
  for (;;) {
    const answer = await query(uid, {
      from: [{ collectionId: 'registros' }],
      orderBy: [{ field: { fieldPath: 'em' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      ...(start && { startAt: start }),
      limit: PAGE,
    });
    readTime ??= answer[0]?.readTime;
    const docs = answer.map((a) => a.document).filter(Boolean);
    for (const { fields } of docs) {
      try { (rows[fields.tabela.stringValue] ??= []).push(JSON.parse(fields.dados.stringValue)); } catch { /* documento que não é nosso */ }
    }
    if (docs.length < PAGE) break;
    const last = docs.at(-1);
    start = { values: [last.fields.em, { referenceValue: last.name }], before: false };
  }
  // Volta um minuto: um envio de outro aparelho pode ter começado antes desta leitura e terminado depois.
  return { rows, since: readTime ? new Date(Date.parse(readTime) - 60_000).toISOString() : since };
}

async function pull() {
  const me = account();
  const { rows, since } = await download(me.uid, me.since);
  if (account()?.uid !== me.uid) return;
  const { stale } = await mergeRows(rows, { fromCloud: true });
  // Na primeira vez, o perfil da conta vale mais do que o preenchido às pressas no aparelho novo.
  const ours = !me.since && rows.settings?.find((r) => r?.id === 'main');
  if (ours) await writeRows('settings', [ours], { fromCloud: true });
  const behind = stale.filter(([table]) => !ours || table !== 'settings');
  if (behind.length) await enqueue(behind);
  saveDevice({ account: { ...account(), since } });
}

// ---------- subir ----------

const base64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** O que um item da fila vira no banco, ou nada, quando ele não cabe lá. */
async function writeFor(uid, { table, id }) {
  if (table !== 'media') {
    const row = rawRow(table, id);
    if (!row) return null;
    const dados = JSON.stringify(row);
    if (new Blob([dados]).size > BIGGEST) { console.warn(tr`Grande demais para a conta: ${table}/${id}`); return null; }
    return stamped(docName(uid, 'registros', `${table}.${id}`), { tabela: { stringValue: table }, dados: { stringValue: dados } });
  }
  const photo = await media(id);
  if (!photo) return { delete: docName(uid, 'fotos', id) };
  // Vídeo não cabe no plano grátis. Continua só no aparelho em que foi adicionado.
  if (!photo.type.startsWith('image/') || photo.blob.size > BIGGEST) return null;
  return stamped(docName(uid, 'fotos', id), { nome: { stringValue: photo.name || '' }, tipo: { stringValue: photo.type }, bytes: { bytesValue: await base64(photo.blob) } });
}

async function push() {
  const { uid } = account();
  let writes = [];
  let sent = [];
  let weight = 0;
  const flush = async () => {
    if (writes.length) await commit(writes);
    if (sent.length) await settle(sent);
    writes = [];
    sent = [];
    weight = 0;
  };
  for (const item of await outbox()) {
    const write = await writeFor(uid, item);
    const size = write ? JSON.stringify(write).length : 0;
    if (writes.length >= BATCH || weight + size > WEIGHT) await flush();
    if (account()?.uid !== uid) return;
    if (write) writes.push(write);
    sent.push(item);
    weight += size;
  }
  await flush();
}

/** Foto adicionada em outro aparelho: vem só quando alguém abre o exercício dela. */
async function fetchPhoto(id) {
  if (!signedIn()) return null;
  const { fields } = await firestore(docName(account().uid, 'fotos', id).slice(ROOT.length).split('/').map(encodeURIComponent).join('/'));
  const blob = await (await fetch(`data:${fields.tipo.stringValue};base64,${fields.bytes.bytesValue}`)).blob();
  return { id, name: fields.nome.stringValue, type: fields.tipo.stringValue, blob };
}

// ---------- rotina ----------

let status = { busy: false, error: '', offline: false };
const watchers = new Set();
const tell = (changes) => { status = { ...status, ...changes }; for (const w of watchers) w(); };
export const cloudStatus = () => status;
export const onCloud = (watcher) => { watchers.add(watcher); return () => watchers.delete(watcher); };

let running = null;
let again = false;
let timer = null;
let closing = false; // saindo da conta: nada mais pode subir nem descer

/** Desce, junta e sobe. Nunca dá erro: o que falhar fica em `cloudStatus` e na fila para a próxima vez. */
export function syncNow() {
  if (!signedIn() || closing) return Promise.resolve();
  if (running) { again = true; return running; }
  clearTimeout(timer);
  timer = null;
  running = (async () => {
    tell({ busy: true });
    try {
      do {
        again = false;
        await pull();
        if (signedIn()) await push();
      } while (again && signedIn());
      if (signedIn()) saveDevice({ account: { ...account(), at: Date.now() } });
      tell({ busy: false, error: '', offline: false });
    } catch (error) {
      if (!(error instanceof CloudError)) console.error(error);
      tell({ busy: false, error: error instanceof CloudError ? error.message : tr('Não consegui falar com a sua conta agora.'), offline: error.code === 'OFFLINE' });
    }
    running = null;
  })();
  return running;
}

/** Sincroniza ao abrir, ao voltar para o app, quando a internet volta, pouco depois de cada mudança e a cada minuto com a tela aberta. */
export function startCloud() {
  setRemoteMedia(fetchPhoto);
  document.addEventListener('habit:queued', () => {
    if (!signedIn()) return;
    if (running) { again = true; return; }
    clearTimeout(timer);
    timer = setTimeout(syncNow, 2500);
  });
  const stale = () => Date.now() - (account()?.at || 0) > 20_000;
  document.addEventListener('visibilitychange', () => {
    // Saindo do app com algo na fila: envia já, porque o celular pode fechar a página em seguida.
    if (document.visibilityState === 'hidden' ? timer : stale()) syncNow();
  });
  addEventListener('online', syncNow);
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60_000);
  syncNow();
}

// ---------- entrar e sair ----------

/**
 * Entra ou cria a conta e deixa os dois lados iguais.
 * Com `join`, o que já estava neste aparelho vai para a conta. Sem ele, fica só o que é da conta.
 */
export async function enter({ email, password, create = false, join = true }) {
  const before = account();
  const { uid, ...access } = await (create ? signUp : signIn)(email, password);
  const back = before?.uid === uid;
  if (before && !back) await enqueueAll();
  if (!join) await wipe();
  saveDevice({ account: { uid, ...access, since: back ? before.since : null, at: 0 } });
  await syncNow();
  if (!status.error) return;
  // Entrar pela metade confunde: ou os dados chegaram, ou a pessoa tenta de novo.
  if (!back) saveDevice({ account: null });
  throw new CloudError(status.error);
}

/** Envia o que falta e limpa este aparelho. Sem `force`, desiste e devolve quantas mudanças ficariam para trás. */
export async function leave({ force = false } = {}) {
  await syncNow();
  const left = await outboxSize();
  if (left && !force) return left;
  closing = true;
  await running;
  await reset();
  return 0;
}

/** Apaga tudo: registros, fotos, a conta e a cópia deste aparelho. Pede a senha de novo porque não tem volta. */
export async function eraseAccount(password) {
  const { uid, email } = account();
  await signIn(email, password);
  closing = true;
  try {
    await running;
    for (const folder of ['registros', 'fotos']) {
      for (;;) {
        const answer = await query(uid, { select: { fields: [{ fieldPath: '__name__' }] }, from: [{ collectionId: folder }], limit: BATCH });
        const names = answer.map((a) => a.document?.name).filter(Boolean);
        if (names.length) await commit(names.map((name) => ({ delete: name })));
        if (names.length < BATCH) break;
      }
    }
    await closeAccount();
  } catch (error) { closing = false; throw error; }
  await reset();
}

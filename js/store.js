// Banco de dados local (IndexedDB). A tela sempre lê e grava aqui, com ou sem internet.
// Os registros ficam em memória para a tela ler na hora, e cada mudança é gravada no disco.
// O que muda também entra numa fila (`outbox`), que js/services/cloud.js esvazia quando há uma conta.

const TABLES = ['settings', 'tasks', 'taskLogs', 'workouts', 'sessions', 'projects', 'projectLogs', 'streaks', 'streakLogs', 'meals', 'water', 'sleep', 'measures', 'chats'];

const DB_NAME = 'habit';

const data = Object.fromEntries(TABLES.map((t) => [t, new Map()]));
let cache = {};
let frozen = null;
let connection = null;
let scheduled = false;
const listeners = new Set();
const channel = 'BroadcastChannel' in self ? new BroadcastChannel(DB_NAME) : null;

export const uid = () => crypto.randomUUID();

const request = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

export async function openStore() {
  const opening = indexedDB.open(DB_NAME, 2);
  opening.onupgradeneeded = ({ oldVersion }) => {
    const outbox = opening.result.createObjectStore('outbox', { keyPath: 'key' });
    for (const table of [...TABLES, 'media']) {
      if (!oldVersion) opening.result.createObjectStore(table, { keyPath: 'id' });
      // Quem já usava o Habit antes da conta existir leva tudo na primeira vez que entrar.
      else opening.transaction.objectStore(table).getAllKeys().onsuccess = ({ target }) => { for (const id of target.result) outbox.put(ticket(table, id)); };
    }
  };
  opening.onblocked = () => document.dispatchEvent(new CustomEvent('habit:blocked'));
  connection = await request(opening);
  connection.onversionchange = () => connection.close();
  const tx = connection.transaction(TABLES);
  await Promise.all(TABLES.map(async (table) => {
    for (const row of await request(tx.objectStore(table).getAll())) data[table].set(row.id, row);
  }));
  changed();
  // Pede ao navegador para não apagar os dados quando faltar espaço.
  navigator.storage?.persist?.().catch(() => {});
}

function changed() {
  cache = {};
  frozen = null;
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    for (const listener of listeners) listener();
  });
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Outra aba do Habit mudou algo: atualiza a memória desta sem recarregar.
channel?.addEventListener('message', ({ data: message }) => {
  if (message.reset) { location.reload(); return; }
  for (const row of message.rows) data[message.table].set(row.id, row);
  changed();
});

// ---------- leitura ----------

/** Registros de uma tabela, do mais antigo para o mais novo. */
export const all = (table) => (cache[table] ??= [...data[table].values()].filter((row) => !row.deleted).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));

export function get(table, id) {
  const row = data[table].get(id);
  return row && !row.deleted ? row : undefined;
}

/** Foto de todas as tabelas, no formato que as regras em js/domain recebem. */
export function db() {
  frozen ??= Object.fromEntries(TABLES.filter((t) => t !== 'settings').map((t) => [t, all(t)]));
  return frozen;
}

/** Tudo, inclusive registros apagados. Usado só por backup e conta. */
export const raw = () => Object.fromEntries(TABLES.map((t) => [t, [...data[t].values()]]));
export const rawRow = (table, id) => data[table].get(id);

// ---------- escrita ----------

const finished = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = resolve;
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error);
});

/** Com `fromCloud`, o registro acabou de chegar da conta e não precisa voltar para lá. */
export function writeRows(table, rows, { fromCloud = false } = {}) {
  if (!rows.length) return Promise.resolve();
  for (const row of rows) data[table].set(row.id, row);
  changed();
  channel?.postMessage({ table, rows });
  const tx = connection.transaction([table, 'outbox'], 'readwrite');
  for (const row of rows) {
    tx.objectStore(table).put(row);
    if (fromCloud) tx.objectStore('outbox').delete(`${table}/${row.id}`);
    else tx.objectStore('outbox').put(ticket(table, row.id, row.updatedAt));
  }
  return finished(tx).then(() => { if (!fromCloud) queued(); }, (error) => {
    document.dispatchEvent(new CustomEvent('habit:save-error', { detail: error }));
    throw error;
  });
}

export function put(table, record) {
  const id = record.id || uid();
  // Sempre depois da versão anterior, mesmo que ela tenha vindo de um aparelho com o relógio adiantado.
  const updatedAt = Math.max(Date.now(), (data[table].get(id)?.updatedAt || 0) + 1);
  const row = { createdAt: Date.now(), ...record, id, updatedAt };
  writeRows(table, [row]).catch(() => {});
  return row;
}

export const patch = (table, id, changes) => put(table, { ...data[table].get(id), ...changes, id });

/** Apaga deixando uma marca, para a exclusão também chegar ao outro aparelho. Devolve o "desfazer". */
export function remove(table, id) {
  const before = data[table].get(id);
  if (!before) return () => {};
  put(table, { id, deleted: true });
  return () => put(table, { ...before, deleted: false });
}

/** Esvazia o banco deste aparelho. Chaves de IA e a conta continuam. */
export async function wipe() {
  for (const table of TABLES) data[table].clear();
  const tables = [...TABLES, 'media', 'outbox'];
  const tx = connection.transaction(tables, 'readwrite');
  for (const table of tables) tx.objectStore(table).clear();
  await finished(tx);
  changed();
}

/** Deixa o aparelho como se o Habit nunca tivesse sido usado aqui, e recomeça. */
export async function reset() {
  await wipe();
  localStorage.removeItem(DEVICE_KEY);
  channel?.postMessage({ reset: true });
  location.replace(location.pathname + location.search);
}

// ---------- fila do que falta enviar para a conta ----------

const queued = () => document.dispatchEvent(new CustomEvent('habit:queued'));

/** `stamp` diz qual versão está na fila: se o registro mudar durante o envio, ele continua nela. */
function ticket(table, id, stamp = Date.now()) {
  return { key: `${table}/${id}`, table, id, stamp };
}

export const outbox = () => request(connection.transaction('outbox').objectStore('outbox').getAll());
export const outboxSize = () => request(connection.transaction('outbox').objectStore('outbox').count());

export async function enqueue(pairs) {
  if (!pairs.length) return;
  const tx = connection.transaction('outbox', 'readwrite');
  for (const [table, id] of pairs) tx.objectStore('outbox').put(ticket(table, id));
  await finished(tx);
  queued();
}

export async function enqueueAll() {
  const photos = await request(connection.transaction('media').objectStore('media').getAllKeys());
  await enqueue([...TABLES.flatMap((t) => [...data[t].keys()].map((id) => [t, id])), ...photos.map((id) => ['media', id])]);
}

/** Tira da fila o que já foi enviado, menos o que mudou nesse meio tempo. */
export async function settle(sent) {
  const tx = connection.transaction('outbox', 'readwrite');
  const store = tx.objectStore('outbox');
  for (const { key, stamp } of sent) store.get(key).onsuccess = ({ target }) => { if (target.result?.stamp === stamp) store.delete(key); };
  await finished(tx);
}

// ---------- perfil e preferências ----------

const DEFAULTS = {
  id: 'main', onboarded: false, name: '', birth: '', sex: '', height: null, weight: null,
  goal: 'ganhar', experience: 'iniciante', targetWeight: null, targets: {},
  sleepGoal: 480, wake: '07:00', bed: '23:00', waterGoal: null, kcalGoal: null, proteinGoal: null, mealPlan: [],
  fixedHours: [0, 0, 0, 0, 0, 0, 0], capacityHours: null, theme: 'claro', reminders: false, sound: true, cup: 300, areas: null, guide: true,
};

export const profile = () => ({ ...DEFAULTS, ...data.settings.get('main') });
export const saveProfile = (changes) => put('settings', { ...profile(), ...changes });

// O que a pessoa escolheu acompanhar no cadastro. Com `areas` nulo, tudo aparece.
const NEEDS = {
  treinos: ['treinos'], projetos: ['projetos'], foguinhos: ['foguinhos', 'vicio'], habitos: ['foguinhos'],
  vicio: ['vicio'], comida: ['comida'], sono: ['sono'], corpo: ['treinos', 'comida'],
};

/** A tela faz parte do que a pessoa acompanha? */
export function shown(screen) {
  const { areas } = profile();
  return !areas || !NEEDS[screen] || NEEDS[screen].some((area) => areas.includes(area));
}

// ---------- segredos deste aparelho (chaves de API, acesso à conta) ----------
// Ficam fora do banco de propósito: nunca entram no backup nem na conta.

const DEVICE_KEY = 'habit.device';

export function device() {
  try { return JSON.parse(localStorage.getItem(DEVICE_KEY)) || {}; } catch { return {}; }
}

export function saveDevice(changes) {
  localStorage.setItem(DEVICE_KEY, JSON.stringify({ ...device(), ...changes }));
  changed();
}

// ---------- fotos e vídeos ----------

const urls = new Map();

/** Fotos grandes são reduzidas para caberem no aparelho sem pesar. Vídeos ficam como vieram. */
async function shrink(file, side = 1600) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 600_000) return file;
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob({ type: 'image/webp', quality: 0.82 });
}

export async function saveMedia(file) {
  const blob = await shrink(file).catch(() => file);
  const row = { id: uid(), name: file.name, type: blob.type || file.type, blob };
  await restoreMedia([row]);
  return { id: row.id, type: row.type, name: row.name };
}

export const media = (id) => request(connection.transaction('media').objectStore('media').get(id));
export const allMedia = () => request(connection.transaction('media').objectStore('media').getAll());

// Quem sabe buscar na conta uma foto que foi adicionada em outro aparelho.
let remote = null;
export const setRemoteMedia = (finder) => { remote = finder; };

export async function mediaUrl(id) {
  if (!urls.has(id)) {
    let row = await media(id);
    if (!row && remote) {
      row = await remote(id).catch(() => null);
      if (row) await restoreMedia([row], { fromCloud: true });
    }
    if (!row) return null;
    urls.set(id, URL.createObjectURL(row.blob));
  }
  return urls.get(id);
}

export async function restoreMedia(rows, { fromCloud = false } = {}) {
  if (!rows.length) return;
  const tx = connection.transaction(['media', 'outbox'], 'readwrite');
  for (const row of rows) {
    tx.objectStore('media').put(row);
    if (!fromCloud) tx.objectStore('outbox').put(ticket('media', row.id));
  }
  await finished(tx);
  if (!fromCloud) queued();
}

export function deleteMedia(id) {
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  const tx = connection.transaction(['media', 'outbox'], 'readwrite');
  tx.objectStore('media').delete(id);
  tx.objectStore('outbox').put(ticket('media', id));
  finished(tx).then(queued, () => {});
}

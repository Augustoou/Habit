// Faz o Habit abrir sem internet. Com conexão, os arquivos vêm sempre da rede, então publicar
// uma mudança já basta para todos receberem. Sem conexão, vale a última cópia guardada.

const CACHE = 'habit-v3';
const LIBS = 'https://cdn.jsdelivr.net/';

// Tudo o que precisa estar guardado logo na primeira visita. Arquivo novo entra aqui.
const FILES = [
  './', 'manifest.webmanifest', 'manifest.en.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  ...['base', 'components', 'layout', 'screens'].map((f) => `css/${f}.css`),
  ...['preact', 'hooks', 'htm'].map((f) => `vendor/${f}.mjs`),
  ...['colors', 'config', 'en', 'i18n', 'main', 'router', 'store', 'theme', 'ui'].map((f) => `js/${f}.js`),
  ...['claude', 'coach', 'commands', 'compat', 'documents', 'errors', 'gemini', 'index', 'json', 'prompts', 'support', 'webllm'].map((f) => `js/ai/${f}.js`),
  ...['AiText', 'Bars', 'Care', 'Charts', 'fire', 'Flame', 'Form', 'Icon', 'Lang', 'Limit', 'MealPlan', 'Media', 'Panel', 'Sheet', 'Shell', 'Streak', 'WorkLog'].map((f) => `js/components/${f}.js`),
  ...['body', 'dates', 'energy', 'flames', 'foods', 'plan', 'points', 'projects', 'schedule', 'sleep', 'streaks', 'workouts'].map((f) => `js/domain/${f}.js`),
  ...['Ajustes', 'AjustesIA', 'Comida', 'Conta', 'Conversa', 'Corpo', 'FoguinhoEditor', 'Foguinhos', 'Hoje', 'Importar', 'Inicio', 'ProjetoEditor', 'Projetos', 'Semana', 'Sono', 'Sos', 'Treinar', 'TreinoEditor', 'Treinos'].map((f) => `js/screens/${f}.js`),
  ...['account', 'backup', 'cloud', 'install', 'merge', 'record', 'reminders', 'sound'].map((f) => `js/services/${f}.js`),
  `${LIBS}npm/@fontsource-variable/gabarito@5.3.1/files/gabarito-latin-wght-normal.woff2`,
  `${LIBS}npm/@fontsource-variable/figtree@5.3.1/files/figtree-latin-wght-normal.woff2`,
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.allSettled(FILES.map((file) => cache.add(new Request(file, { cache: 'no-cache' }))))));
});

self.addEventListener('activate', (event) => {
  // Só apaga cópias antigas do próprio Habit: os modelos de IA também moram nos caches deste endereço.
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('habit-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Depois de uma falha ou demora, os próximos pedidos usam a cópia direto por meio minuto.
let trust = 0;

async function fresh(request) {
  const cache = await caches.open(CACHE);
  const saved = () => cache.match(request, { ignoreSearch: true });
  if (Date.now() < trust) {
    const copy = await saved();
    if (copy) return copy;
  }
  // Pergunta ao site se o arquivo mudou (sem mudança, a resposta é curtinha). Sem isso, o navegador
  // reaproveita por 10 minutos a cópia que já tem e mistura arquivos de duas versões do Habit.
  const network = (request.mode === 'navigate' ? fetch(request) : fetch(request, { cache: 'no-cache' })).then((response) => {
    if (response.ok && response.type === 'basic') cache.put(request.url.split(/[?#]/)[0], response.clone());
    return response;
  });
  const slow = new Promise((resolve) => { setTimeout(resolve, 4000); });
  try {
    const first = await Promise.race([network, slow]);
    if (first) return first;
  } catch { /* sem internet */ }
  trust = Date.now() + 30_000;
  network.catch(() => {});
  return (await saved()) || (request.mode === 'navigate' && await cache.match('./')) || network;
}

/**
 * O GitHub Pages manda guardar cada arquivo por 10 minutos, e nesse tempo a página reaproveita a cópia
 * sem passar por aqui, nem ao recarregar. A página recebe o arquivo marcado para conferir sempre.
 */
function recheck(response) {
  if (!response || response.type !== 'basic') return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Bibliotecas e letras têm a versão no endereço e nunca mudam: baixou uma vez, está guardado. */
async function library(request) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(request);
  if (copy) return copy;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (request.url.startsWith(self.registration.scope)) event.respondWith(fresh(request).then((response) => (request.mode === 'navigate' ? response : recheck(response))));
  else if (request.url.startsWith(LIBS)) event.respondWith(library(request));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((windows) => (windows[0] ? windows[0].focus() : self.clients.openWindow('./'))));
});

// Instalar o Habit como aplicativo, no celular ou no PC.

let offer = null;
const watchers = new Set();
const tell = () => { for (const w of watchers) w(); };

addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); offer = event; tell(); });
addEventListener('appinstalled', () => { offer = null; tell(); });

export const onInstall = (watcher) => { watchers.add(watcher); return () => watchers.delete(watcher); };
export const isLocal = () => ['localhost', '127.0.0.1'].includes(location.hostname);

/** 'instalado' | 'pronto' (o navegador oferece) | 'iphone' | 'manual' */
export function installState() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'instalado';
  if (offer) return 'pronto';
  return /iphone|ipad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iphone' : 'manual';
}

export async function install() {
  if (!offer) return;
  offer.prompt();
  await offer.userChoice;
  offer = null;
  tell();
}

// Avisos na hora das tarefas, de dormir e do foguinho que falta. Sem servidor, eles só
// funcionam com o Habit aberto, mesmo que em segundo plano. A tela de Ajustes diz isso.

import { tr } from '../i18n.js';
import { db, device, profile, saveDevice } from '../store.js';
import { duration, toClock, today } from '../domain/dates.js';
import { occurrences } from '../domain/schedule.js';
import { dailyGoals } from '../domain/body.js';
import { dayStatus } from '../domain/streaks.js';

export const canNotify = () => 'Notification' in window;

export async function askPermission() {
  if (!canNotify()) return false;
  return Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted';
}

async function notify(title, body, route) {
  const options = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: title, data: { route } };
  // No Android a notificação precisa sair do service worker. No PC, a página mesma mostra.
  const worker = await navigator.serviceWorker?.getRegistration();
  if (worker) { worker.showNotification(title, options); return; }
  const note = new Notification(title, options);
  note.onclick = () => { focus(); location.hash = route; note.close(); };
}

/** Avisos que caem neste minuto: [[chave, título, texto, rota]]. Conta pura, para poder testar. */
export function dueAt(clock, date, data, me) {
  const list = occurrences(date, data).filter((o) => !o.done && o.start === clock)
    .map((o) => [o.key, o.title, tr`Agora, ${duration(o.minutes)}.`, o.source === 'workout' ? `#/treinar/${o.id}` : '#/hoje']);
  if (clock === me.bed) list.push(['dormir', tr('Hora de dormir'), tr`Para acordar bem às ${me.wake}.`, '#/sono']);
  if (clock === '20:00') {
    const goals = dailyGoals(data, me, date);
    const open = data.streaks.filter((s) => s.kind === 'habito' && dayStatus(s, date, data, goals) === 'pending');
    if (open.length) list.push(['foguinhos', open.length === 1 ? tr`Falta o de hoje: ${open[0].name}` : tr`Faltam ${open.length} foguinhos hoje`, tr('Ainda dá tempo de manter a chama acesa.'), '#/foguinhos']);
  }
  return list;
}

export function startReminders() {
  const tick = () => {
    if (!profile().reminders || !canNotify() || Notification.permission !== 'granted') return;
    const now = new Date();
    const clock = toClock(now.getHours() * 60 + now.getMinutes());
    const stamp = `${today()} ${clock}`;
    // Outra aba aberta já pode ter avisado neste minuto.
    if (device().reminded === stamp) return;
    const due = dueAt(clock, today(), db(), profile());
    if (!due.length) return;
    saveDevice({ reminded: stamp });
    for (const [, title, body, route] of due) notify(title, body, route).catch(() => {});
  };
  tick();
  setInterval(tick, 20000);
}

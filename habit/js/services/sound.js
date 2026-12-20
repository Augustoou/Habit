// Sinal sonoro e vibração do descanso. O som é gerado na hora, sem arquivo de áudio.

import { profile } from '../store.js';

let context = null;

/** Navegadores só liberam áudio depois de um toque: chame isto num clique. */
export function unlockSound() {
  if (!profile().sound) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume();
  } catch { /* aparelho sem áudio */ }
}

function tone(at, frequency, length) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.35, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length + 0.02);
}

export function signal(kind = 'fim') {
  navigator.vibrate?.(kind === 'fim' ? [220, 90, 220] : 60);
  if (!profile().sound || !context || context.state !== 'running') return;
  const now = context.currentTime;
  if (kind === 'fim') [[0, 740], [0.18, 740], [0.36, 988]].forEach(([t, f]) => tone(now + t, f, 0.16));
  else tone(now, 620, 0.07);
}

/** Mantém a tela acesa durante o treino. Devolve a função que libera. */
export function keepAwake() {
  let lock = null;
  let alive = true;
  const ask = async () => {
    if (!alive || document.visibilityState !== 'visible') return;
    try { lock = await navigator.wakeLock?.request('screen'); } catch { /* bateria fraca ou sem suporte */ }
  };
  ask();
  document.addEventListener('visibilitychange', ask);
  return () => { alive = false; document.removeEventListener('visibilitychange', ask); lock?.release?.(); };
}

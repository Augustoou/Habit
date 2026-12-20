// Backup num arquivo só, com fotos e vídeos. Chaves de API e o acesso à conta nunca entram.

import { tr } from '../i18n.js';
import { allMedia, raw, restoreMedia } from '../store.js';
import { toKey } from '../domain/dates.js';
import { mergeRows } from './merge.js';

const asDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export async function downloadBackup() {
  // Montado em pedaços, porque vídeos passariam do tamanho máximo de um texto em memória.
  const parts = [`{"app":"habit","version":1,"date":"${new Date().toISOString()}","data":${JSON.stringify(raw())},"media":[`];
  const media = await allMedia();
  for (const [i, m] of media.entries()) {
    parts.push(`${i ? ',' : ''}${JSON.stringify({ id: m.id, name: m.name, type: m.type, data: await asDataUrl(m.blob) })}`);
  }
  parts.push(']}');
  const url = URL.createObjectURL(new Blob(parts, { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `habit-${toKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { media: media.length };
}

/** Lê o arquivo e junta com o que já existe. Nada daqui é apagado. */
export async function restoreBackup(file) {
  let content;
  try { content = JSON.parse(await file.text()); } catch { throw new Error(tr('Esse arquivo não é um backup do Habit.')); }
  if (content?.app !== 'habit' || typeof content.data !== 'object') throw new Error(tr('Esse arquivo não é um backup do Habit.'));
  const { count } = await mergeRows(content.data);
  const media = [];
  for (const m of Array.isArray(content.media) ? content.media : []) {
    if (typeof m?.id !== 'string' || !/^data:(?:image|video)\//.test(m.data || '')) continue;
    media.push({ id: m.id, name: String(m.name || ''), type: String(m.type || ''), blob: await (await fetch(m.data)).blob() });
  }
  await restoreMedia(media);
  return { count, media: media.length };
}

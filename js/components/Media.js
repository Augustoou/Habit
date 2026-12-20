// Fotos, vídeos do aparelho e vídeos do YouTube, todos tocando dentro do app.

import { tr } from '../i18n.js';
import { html, toast, useEffect, useState } from '../ui.js';
import { deleteMedia, mediaUrl, saveMedia } from '../store.js';
import { parseYouTube } from '../domain/workouts.js';
import { FileButton } from './Form.js';
import { Icon } from './Icon.js';

export function MediaView({ media, name, autoplay = false }) {
  const [url, setUrl] = useState(undefined);
  const [playing, setPlaying] = useState(false);
  const local = media.type !== 'youtube';

  useEffect(() => {
    setPlaying(false);
    if (!local) return undefined;
    // Foto tirada do PDF que ainda não foi salva: está só na memória, durante a conferência.
    if (media.blob) {
      const draft = URL.createObjectURL(media.blob);
      setUrl(draft);
      return () => URL.revokeObjectURL(draft);
    }
    let alive = true;
    setUrl(undefined);
    mediaUrl(media.id).then((u) => alive && setUrl(u), () => alive && setUrl(null));
    return () => { alive = false; };
  }, [media.id]);

  if (!local) {
    if (playing) {
      return html`<div class="media"><iframe title=${tr`Vídeo de ${name}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
        src=${`https://www.youtube-nocookie.com/embed/${media.id}?autoplay=1&rel=0&playsinline=1${media.start ? `&start=${media.start}` : ''}`}></iframe></div>`;
    }
    return html`<button type="button" class="media media-play" aria-label=${tr`Tocar vídeo de ${name}`} onClick=${() => setPlaying(true)}>
      <img src=${`https://i.ytimg.com/vi/${media.id}/hqdefault.jpg`} alt="" loading="lazy" />
      <span><${Icon} name="tocar" size=${36} /></span>
    </button>`;
  }
  if (url === null) return html`<div class="media media-missing"><p class="small">${media.type.startsWith('video/') ? tr('Vídeo gravado fica só no aparelho em que foi adicionado. Para ver em todos, use um link do YouTube.') : tr('Esta foto foi adicionada em outro aparelho e não chegou aqui. Verifique a internet ou adicione de novo.')}</p></div>`;
  if (!url) return html`<div class="media"></div>`;
  return media.type.startsWith('video/')
    ? html`<div class="media"><video src=${url} controls loop playsinline muted autoplay=${autoplay} aria-label=${tr`Vídeo de ${name}`}></video></div>`
    : html`<div class="media"><img src=${url} alt=${tr`Foto de ${name}`} /></div>`;
}

/** Ícones que avisam o que o exercício tem guardado: foto, vídeo ou os dois. */
export const MediaMarks = ({ items = [] }) => ['foto', 'video'].filter((kind) => items?.some((m) => m.type.startsWith('image/') === (kind === 'foto'))).map((kind) => html`<${Icon} key=${kind} name=${kind} />`);

/** Várias mídias do mesmo exercício, uma por vez. */
export function Gallery({ items, name, autoplay }) {
  const [index, setIndex] = useState(0);
  if (!items?.length) return null;
  const current = items[Math.min(index, items.length - 1)];
  return html`<div class="stack-s">
    <${MediaView} key=${current.id} media=${current} name=${name} autoplay=${autoplay} />
    ${items.length > 1 && html`<div class="chips">${items.map((m, i) => html`<button type="button" class="chip" key=${m.id} aria-pressed=${String(m === current)} onClick=${() => setIndex(i)}>
      <${Icon} name=${m.type.startsWith('image/') ? 'foto' : 'video'} size=${18} />${i + 1}</button>`)}</div>`}
  </div>`;
}

export function MediaField({ items = [], name, onChange }) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);

  const addFiles = async (files) => {
    setBusy(true);
    try {
      const saved = [];
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type)) { toast(tr`${file.name} não é foto nem vídeo.`); continue; }
        saved.push(await saveMedia(file));
      }
      onChange([...items, ...saved]);
    } catch {
      toast(tr('Não consegui guardar o arquivo. Pode faltar espaço no aparelho.'));
    }
    setBusy(false);
  };
  const addLink = () => {
    const video = parseYouTube(link);
    if (!video) { toast(tr('Esse link não é de um vídeo do YouTube.')); return; }
    onChange([...items.filter((m) => m.id !== video.id), video]);
    setLink('');
  };
  const drop = (media) => {
    if (media.type !== 'youtube' && !media.blob) deleteMedia(media.id);
    onChange(items.filter((m) => m !== media));
  };

  return html`<div class="field">
    <span class="label">Foto ou vídeo</span>
    ${items.map((media) => html`<div class="media-row" key=${media.id}>
      <${MediaView} media=${media} name=${name || tr('exercício')} />
      <button type="button" class="textbtn" onClick=${() => drop(media)}>Tirar</button>
    </div>`)}
    <div class="row">
      <${FileButton} accept="image/*,video/*" multiple=${true} onFile=${addFiles}><${Icon} name="foto" size=${20} />${busy ? tr('Guardando') : tr('Escolher arquivo')}<//>
    </div>
    <div class="quick slim">
      <label><span class="sr">Link do YouTube</span><input class="input" type="url" inputmode="url" placeholder="Colar link do YouTube" value=${link}
        onInput=${(e) => setLink(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} /></label>
      <button type="button" class="send" aria-label="Adicionar vídeo" disabled=${!link.trim()} onClick=${addLink}><${Icon} name="novo" /></button>
    </div>
  </div>`;
}

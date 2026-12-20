// Lê fotos e PDFs sem sair do aparelho: OCR com tesseract.js e texto de PDF com pdf.js.
// As duas bibliotecas são grandes e só são baixadas quando alguém envia um arquivo.

import { lang, tr } from '../i18n.js';
import { hasSets, parseYouTube, photoMark, repairOcr } from '../domain/workouts.js';
import { AiError } from './errors.js';

const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js';
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/';
const MAX_BYTES = 20_000_000;

const offline = () => { throw new AiError('rede', tr('Para ler fotos e PDFs na primeira vez, o Habit precisa de internet. Se preferir, cole o texto da ficha.')); };

async function toCanvas(source, width, height, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Foto de celular costuma ter sombra e pouco contraste. Deixar em cinza e esticar o contraste ajuda o OCR. */
function cleanForOcr(canvas) {
  const context = canvas.getContext('2d');
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const gray = new Uint8ClampedArray(data.length / 4);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < gray.length; i += 1) {
    gray[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
    histogram[gray[i]] += 1;
  }
  const edge = (from, step) => { let count = 0; let v = from; while (count < gray.length * 0.02 && v >= 0 && v < 256) { count += histogram[v]; v += step; } return v; };
  const low = edge(0, 1);
  const high = edge(255, -1);
  const range = Math.max(30, high - low);
  // Ficha impressa em fundo escuro é invertida: o OCR espera letra escura em papel claro.
  const mean = gray.reduce((a, b) => a + b, 0) / gray.length;
  for (let i = 0; i < gray.length; i += 1) {
    const v = ((gray[i] - low) / range) * 255;
    const out = mean < 100 ? 255 - v : v;
    data[i * 4] = out; data[i * 4 + 1] = out; data[i * 4 + 2] = out;
  }
  eraseRules(data, canvas.width, canvas.height);
  context.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Apaga as linhas da tabela: com elas, o OCR lê a grade como letras e perde o exercício inteiro.
 * Linha é uma sequência longa e fina, mais escura que os dois lados. Letra é curta demais para entrar.
 */
function eraseRules(data, width, height) {
  const side = Math.max(5, Math.round(width / 260));
  const gap = 4;
  const marks = [];
  const scan = (outer, inner, at, shortest) => {
    for (let o = side; o < outer - side; o += 1) {
      let start = -1;
      let last = -1;
      for (let i = 0; i <= inner; i += 1) {
        const v = i < inner ? data[at(o, i)] : 255;
        if (i < inner && data[at(o - side, i)] - v > 28 && data[at(o + side, i)] - v > 28) { if (start < 0) start = i; last = i; }
        else if (start >= 0 && (i - last > gap || i === inner)) {
          if (last - start >= shortest) marks.push([o, start, last, at]);
          start = -1;
        }
      }
    }
  };
  scan(height, width, (y, x) => (y * width + x) * 4, Math.max(90, width * 0.06));
  scan(width, height, (x, y) => (y * width + x) * 4, Math.max(70, width * 0.045));
  for (const [o, start, last, at] of marks) {
    for (let i = start; i <= last; i += 1) {
      const paper = Math.max(data[at(o - side, i)], data[at(o + side, i)]);
      for (let d = -2; d <= 2; d += 1) { const p = at(o + d, i); data[p] = paper; data[p + 1] = paper; data[p + 2] = paper; }
    }
  }
}

async function ocr(canvases, onStatus) {
  onStatus?.(tr('Preparando o leitor de fotos'));
  const module = await import(TESSERACT).catch(offline);
  const { createWorker } = module.default || module;
  let page = 0;
  const worker = await createWorker(lang === 'en' ? 'eng' : 'por', 1, {
    logger: (m) => { if (m.status === 'recognizing text') onStatus?.(tr`Lendo ${canvases.length > 1 ? tr`página ${page} de ${canvases.length}` : tr('a imagem')}: ${Math.round(m.progress * 100)}%`); },
  }).catch(offline);
  try {
    // Modo 6: um bloco de texto em linhas. Sem ele, tabelas de treino viram colunas soltas.
    await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    const texts = [];
    for (const canvas of canvases) {
      page += 1;
      texts.push((await worker.recognize(cleanForOcr(canvas))).data.text);
    }
    return repairOcr(texts.join('\n'));
  } finally {
    await worker.terminate();
  }
}

const join = (row) => row.parts.sort((a, b) => a[0] - b[0]).map((p) => p[1].trim()).join('  ');

/** "Ver vídeo" no PDF é só um texto com um link por baixo. O endereço entra escrito na linha. */
async function addLinks(page, rows) {
  for (const { url, unsafeUrl, rect } of await page.getAnnotations().catch(() => [])) {
    const address = url || unsafeUrl;
    if (!parseYouTube(address)) continue;
    const y = (rect[1] + rect[3]) / 2;
    const near = (list, limit) => list.filter((r) => Math.abs(r.y - y) < limit).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    const row = near(rows.filter((r) => r.sets), 14) || near(rows, 12);
    if (row) row.parts.push([LAST, address]); else rows.push({ y, parts: [[LAST, address]] });
  }
}
const LAST = 1e6; // depois de todas as colunas

const times = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

/** Onde cada imagem foi desenhada na página: [x0, y0, x1, y1]. */
async function imageBoxes({ OPS }, page) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const boxes = [];
  const stack = [];
  let m = [1, 0, 0, 1, 0, 0];
  fnArray.forEach((fn, i) => {
    const args = argsArray[i];
    if (fn === OPS.save) stack.push(m);
    else if (fn === OPS.restore) m = stack.pop() || m;
    else if (fn === OPS.transform) m = times(m, args);
    else if (fn === OPS.paintFormXObjectBegin) { stack.push(m); if (args?.[0]) m = times(m, args[0]); }
    else if (fn === OPS.paintFormXObjectEnd) m = stack.pop() || m;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]];
      const ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]];
      boxes.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
    }
  });
  return boxes;
}

/** Recorta as fotos dos exercícios e marca cada uma na linha mais próxima. Logotipo e fundo ficam de fora. */
async function addPhotos(pdfjs, page, rows, photos, known) {
  const [left, bottom, right, top] = page.view;
  const area = (right - left) * (top - bottom);
  const chosen = [];
  for (const box of await imageBoxes(pdfjs, page)) {
    const [w, h] = [box[2] - box[0], box[3] - box[1]];
    const key = box.map(Math.round).join();
    if (w < 34 || h < 34 || w * h > area * 0.4 || w / h > 4 || h / w > 4 || known.has(key)) continue;
    known.add(key);
    const gap = (r) => Math.max(0, box[1] - r.y, r.y - box[3]);
    const middle = (r) => Math.abs((box[1] + box[3]) / 2 - r.y);
    const row = rows.filter((r) => r.sets && gap(r) < 40).sort((a, b) => gap(a) - gap(b) || middle(a) - middle(b))[0];
    if (row) chosen.push([box, row]);
  }
  if (!chosen.length || photos.length >= 60) return;
  const viewport = page.getViewport({ scale: 2.5 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, viewport }).promise;
  for (const [box, row] of chosen) {
    const [ax, ay] = viewport.convertToViewportPoint(box[0], box[1]);
    const [bx, by] = viewport.convertToViewportPoint(box[2], box[3]);
    const cut = document.createElement('canvas');
    cut.width = Math.round(Math.abs(bx - ax));
    cut.height = Math.round(Math.abs(by - ay));
    cut.getContext('2d').drawImage(canvas, Math.round(Math.min(ax, bx)), Math.round(Math.min(ay, by)), cut.width, cut.height, 0, 0, cut.width, cut.height);
    photos.push(await new Promise((resolve) => { cut.toBlob(resolve, 'image/jpeg', 0.88); }));
    row.parts.push([LAST + photos.length, photoMark(photos.length)]);
  }
}

async function readPdf(file, onStatus, photos, scan) {
  onStatus?.(tr('Abrindo o PDF'));
  const pdfjs = await import(`${PDFJS}pdf.min.mjs`).catch(offline);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
  let document;
  try {
    document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch (error) {
    throw new AiError('outro', /password/i.test(error?.name + error?.message) ? tr('Esse PDF tem senha. Salve uma cópia sem senha e tente de novo.') : tr('Esse PDF está danificado ou não abre no navegador.'));
  }
  const pages = Math.min(document.numPages, 20);
  const lines = [];
  const known = new Set();
  for (let n = 1; n <= pages; n += 1) {
    if (pages > 2) onStatus?.(tr`Lendo a página ${n} de ${pages}`);
    const page = await document.getPage(n);
    const { items } = await page.getTextContent();
    // Junta os pedaços que estão na mesma altura da página: cada linha da tabela vira uma linha de texto.
    const rows = [];
    for (const item of items) {
      if (!item.str.trim()) continue;
      const [, , , , x, y] = item.transform;
      const row = rows.find((r) => Math.abs(r.y - y) < 4);
      if (row) row.parts.push([x, item.str]); else rows.push({ y, parts: [[x, item.str]] });
    }
    for (const row of rows) row.sets = hasSets(join(row));
    await addLinks(page, rows);
    // Sem as fotos, a ficha ainda serve.
    if (photos && rows.some((r) => r.sets)) await addPhotos(pdfjs, page, rows, photos, known).catch((error) => console.warn(error));
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) lines.push(join(row));
  }
  const text = lines.join('\n');
  if (!scan || text.replace(/\s/g, '').length > 40) return text;

  // PDF escaneado: não tem texto, só imagem. Desenha cada página e manda para o OCR.
  const canvases = [];
  for (let n = 1; n <= Math.min(pages, 4); n += 1) {
    const page = await document.getPage(n);
    const viewport = page.getViewport({ scale: 2.2 });
    const canvas = window.document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    canvases.push(canvas);
  }
  return ocr(canvases, onStatus);
}

const openImage = (file) => createImageBitmap(file).catch(() => { throw new AiError('outro', tr('Não consegui abrir essa imagem. Tente em JPG ou PNG.')); });

/**
 * Texto de qualquer arquivo aceito: imagem, PDF ou texto. As fotos que houver no PDF entram em `photos`,
 * e o texto ganha uma marca na linha de cada uma. Sem `scan`, PDF que é só imagem volta vazio.
 */
export async function fileText(file, onStatus, { photos, scan = true } = {}) {
  if (file.size > MAX_BYTES) throw new AiError('outro', tr('O arquivo passa de 20 MB. Envie uma foto menor ou só as páginas da ficha.'));
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return readPdf(file, onStatus, photos, scan);
  if (file.type.startsWith('image/')) {
    const bitmap = await openImage(file);
    const side = Math.max(bitmap.width, bitmap.height);
    return ocr([await toCanvas(bitmap, bitmap.width, bitmap.height, side < 1400 ? Math.min(3, 1800 / side) : Math.min(1, 2400 / side))], onStatus);
  }
  if (/^text\/|json|csv/.test(file.type) || /\.(?:txt|csv|md)$/i.test(file.name)) return file.text();
  throw new AiError('outro', tr('Esse tipo de arquivo não dá para ler. Envie foto, PDF ou texto.'));
}

const base64 = async (blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
};

/** Arquivo pronto para uma IA que enxerga: imagem reduzida em JPEG, ou o PDF inteiro. */
export async function filePart(file, { pdf = false } = {}) {
  if (file.type === 'application/pdf') return pdf && file.size <= MAX_BYTES ? { type: file.type, data: await base64(file) } : null;
  if (!file.type.startsWith('image/')) return null;
  const bitmap = await openImage(file);
  const canvas = await toCanvas(bitmap, bitmap.width, bitmap.height, Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height)));
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.85); });
  return { type: 'image/jpeg', data: await base64(blob) };
}

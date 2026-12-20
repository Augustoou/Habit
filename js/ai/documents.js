// Lê fotos e PDFs sem sair do aparelho: OCR com tesseract.js e texto de PDF com pdf.js.
// As duas bibliotecas são grandes e só são baixadas quando alguém envia um arquivo.

import { lang, tr } from '../i18n.js';
import { repairOcr } from '../domain/workouts.js';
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
  context.putImageData(image, 0, 0);
  return canvas;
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

async function readPdf(file, onStatus) {
  onStatus?.(tr('Abrindo o PDF'));
  const pdfjs = await import(`${PDFJS}pdf.min.mjs`).catch(offline);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
  let document;
  try {
    document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch (error) {
    throw new AiError('outro', /password/i.test(error?.name + error?.message) ? tr('Esse PDF tem senha. Salve uma cópia sem senha e tente de novo.') : tr('Esse PDF está danificado ou não abre no navegador.'));
  }
  const pages = Math.min(document.numPages, 8);
  const lines = [];
  for (let n = 1; n <= pages; n += 1) {
    const { items } = await (await document.getPage(n)).getTextContent();
    // Junta os pedaços que estão na mesma altura da página: cada linha da tabela vira uma linha de texto.
    const rows = [];
    for (const item of items) {
      if (!item.str.trim()) continue;
      const [, , , , x, y] = item.transform;
      const row = rows.find((r) => Math.abs(r.y - y) < 4);
      if (row) row.parts.push([x, item.str]); else rows.push({ y, parts: [[x, item.str]] });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) lines.push(row.parts.sort((a, b) => a[0] - b[0]).map((p) => p[1].trim()).join('  '));
  }
  const text = lines.join('\n');
  if (text.replace(/\s/g, '').length > 40) return text;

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

/** Texto de qualquer arquivo aceito: imagem, PDF ou texto. */
export async function fileText(file, onStatus) {
  if (file.size > MAX_BYTES) throw new AiError('outro', tr('O arquivo passa de 20 MB. Envie uma foto menor ou só as páginas da ficha.'));
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return readPdf(file, onStatus);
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

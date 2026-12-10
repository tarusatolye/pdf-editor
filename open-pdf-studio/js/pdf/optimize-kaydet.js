// "Optimize Edilmiş Olarak Kaydet" uygulama yapıştırıcısı: bayt kaynağı, canvas
// ile JPEG kodlama ve yeni dosyaya yazma. Motor: optimize.js (tarayıcısız).
import { getActiveDocument, state } from '../core/state.js';
import { isTauri, saveFileDialog, writeBinaryFileAtomic } from '../core/platform.js';
import { currentDocumentBytes } from './compress.js';
import { optimizeDocument } from './optimize.js';
import { makeRustReencoder } from './optimize-resim-rust.js';
import i18next from '../i18n/config.js';

function baseName() {
  const doc = state.documents[state.activeDocumentIndex];
  return String(doc?.fileName || 'document').replace(/\.pdf$/i, '');
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

async function canvasBlob(canvas, quality) {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type: 'image/jpeg', quality });
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', quality));
}

async function pixelSource({ kind, data, width, height, channels }) {
  if (kind === 'jpeg') return createImageBitmap(new Blob([data], { type: 'image/jpeg' }));
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, o = 0; i < width * height; i++, o += 4) {
    if (channels === 1) { rgba[o] = rgba[o + 1] = rgba[o + 2] = data[i]; }
    else { rgba[o] = data[i * 3]; rgba[o + 1] = data[i * 3 + 1]; rgba[o + 2] = data[i * 3 + 2]; }
    rgba[o + 3] = 255;
  }
  const full = makeCanvas(width, height);
  full.getContext('2d').putImageData(new ImageData(rgba, width, height), 0, 0);
  return full;
}

/** Resim parçalarını tam sayı piksel dikdörtgenlerine çizip tek JPEG yapar (dikiş izi bırakmaz). */
export async function canvasResimBirlestir({ tiles, width, height, quality }) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (const tile of tiles) {
    const source = await pixelSource(tile);
    ctx.drawImage(source, 0, 0, tile.width, tile.height, tile.dx, tile.dy, tile.dw, tile.dh);
    source.close?.();
  }
  const blob = await canvasBlob(canvas, quality);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height, channels: 3 };
}

/** Tarayıcı kodlayıcı: JPEG baytlarını veya ham pikselleri hedef boyuta indirip JPEG yapar. */
export async function canvasResimYenidenKodla({ kind, data, width, height, channels, targetWidth, targetHeight, quality }) {
  let source;
  if (kind === 'jpeg') {
    source = await createImageBitmap(new Blob([data], { type: 'image/jpeg' }));
  } else {
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0, o = 0; i < width * height; i++, o += 4) {
      if (channels === 1) { rgba[o] = rgba[o + 1] = rgba[o + 2] = data[i]; }
      else { rgba[o] = data[i * 3]; rgba[o + 1] = data[i * 3 + 1]; rgba[o + 2] = data[i * 3 + 2]; }
      rgba[o + 3] = 255;
    }
    const full = makeCanvas(width, height);
    full.getContext('2d').putImageData(new ImageData(rgba, width, height), 0, 0);
    source = full;
  }
  const canvas = makeCanvas(targetWidth, targetHeight);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  source.close?.();
  const blob = await canvasBlob(canvas, quality);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: targetWidth, height: targetHeight, channels: 3 };
}

/**
 * Önce optimize eder (kazanç yoksa dosya sorulmaz), sonra yeni dosyaya yazar.
 * @returns {Promise<null | {cancelled?: true, outputPath: string|null, reason?: string|null,
 *   origSize: number, newSize: number, images?: object, orphansRemoved?: number, thumbsRemoved?: number}>}
 */
export async function optimizeAndSave({ options = {}, onProgress, signal } = {}) {
  const doc = getActiveDocument();
  if (!doc?.pdfDoc || !isTauri()) return null;
  const source = await currentDocumentBytes(doc);
  const result = await optimizeDocument(source, { ...options, onProgress, signal, resimYenidenKodla: makeRustReencoder({ core: window.__TAURI__?.core ?? null, fallback: canvasResimYenidenKodla }), resimBirlestir: canvasResimBirlestir });
  if (!result.bytes) return { ...result, outputPath: null };
  const suffix = i18next.t('optimize.fileSuffix', { ns: 'dialogs' });
  const outputPath = await saveFileDialog(`${baseName()}${suffix}.pdf`, [{ name: 'PDF Files', extensions: ['pdf'] }]);
  if (!outputPath) return { ...result, bytes: null, outputPath: null, cancelled: true };
  if (doc.filePath && outputPath.toLowerCase() === String(doc.filePath).toLowerCase()) {
    throw new Error(i18next.t('compress.samePath', { ns: 'dialogs' }));
  }
  await writeBinaryFileAtomic(outputPath, result.bytes);
  return { ...result, bytes: null, outputPath };
}

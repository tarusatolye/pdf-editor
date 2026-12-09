// "Optimize Edilmiş Olarak Kaydet": metni, vektörü, açıklamaları ve formları
// KORUYARAK dosya boyutunu düşürür (compress.js sayfaları rasterleştirir, bu
// motor rasterleştirmez).
//
//   (a) Resim XObject'leri sayfada gösterildikleri boyuta göre hedef DPI'ye
//       indirilir ve JPEG olarak yeniden sıkıştırılır; yalnız küçülüyorsa
//       değiştirilir. Riskli resimler (SMask, maske, ImageMask, indeksli,
//       CMYK, JPX, Decode dizisi...) atlanır ve sayılır.
//   (b) Hiçbir yerden erişilemeyen (orphan) nesneler atılır.
//   (c) Nesne akışlarıyla (useObjectStreams) kaydedilir.
//   (d) İsteğe bağlı: küçük resim (Thumb) ve sayfa özel verisi (PieceInfo).
//
// Bu dosya tarayıcıya bağımlı değildir: JPEG kodlama `resimYenidenKodla`
// bağımlılığı olarak verilir (uygulamada canvas, testte sahte).
import {
  PDFDocument, PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, PDFHeader,
  decodePDFRawStream,
} from 'pdf-lib';
import { isSignedDocument } from './monochrome-document.js';

export const OPTIMIZE_PRESETS = Object.freeze({
  small: Object.freeze({ dpi: 96, quality: 0.5 }),
  balanced: Object.freeze({ dpi: 150, quality: 0.7 }),
  high: Object.freeze({ dpi: 220, quality: 0.75 }),
  print: Object.freeze({ dpi: 300, quality: 0.65 }),
});

/** Adlı JPEG kalite düzeyleri (0..1). */
export const QUALITY_LEVELS = Object.freeze({ low: 0.5, medium: 0.65, high: 0.8, max: 0.9 });
export const DEFAULT_OPTIMIZE_LEVEL = 'balanced';

const N = (key) => PDFName.of(key);
const checkAbort = (signal) => { if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); };
const refTag = (ref) => `${ref.objectNumber} ${ref.generationNumber}`;

function resolve(context, value) {
  for (let i = 0; value instanceof PDFRef && i < 16; i++) value = context.lookup(value);
  return value instanceof PDFRef ? undefined : value;
}
const nameOf = (v) => (v instanceof PDFName ? v.decodeText() : null);
const numberOf = (v) => (v instanceof PDFNumber ? v.asNumber() : null);

// ---------------------------------------------------------------- saf mantık

/** Bir resmin gösterildiği boyuttaki etkin çözünürlüğü (dpi); en düşük eksen. */
export function effectiveDpi(pixelWidth, pixelHeight, shownWidthPt, shownHeightPt) {
  if (!(shownWidthPt > 0) || !(shownHeightPt > 0) || !(pixelWidth > 0) || !(pixelHeight > 0)) return null;
  return Math.min(pixelWidth / (shownWidthPt / 72), pixelHeight / (shownHeightPt / 72));
}

/** Hedef dpi'nın bu oranının altındaki resim «hedefe yakın» sayılmaz. */
export const NEAR_TARGET_RATIO = 0.98;

/**
 * Resim eşiğin (varsayılan: hedef dpi'nın kendisi) üstündeyse hedef dpi'ye göre
 * yeni piksel boyutu verir. Hedefe eşit veya hedefin %98'i ile hedef arasındaki
 * resim için aynı boyutta yeniden sıkıştırma planı (`recompress: true`) verir;
 * bunun yalnızca küçülürse yazılması motorun işidir. Diğer durumda null.
 */
export function planDownscale({ width, height, dpi }, targetDpi, threshold = targetDpi) {
  if (!dpi || !(targetDpi > 0) || !(width > 0) || !(height > 0)) return null;
  if (dpi > threshold && dpi > targetDpi) {
    const scale = targetDpi / dpi;
    const newWidth = Math.max(1, Math.round(width * scale));
    const newHeight = Math.max(1, Math.round(height * scale));
    if (newWidth >= width && newHeight >= height) return { width, height, scale: 1, recompress: true };
    return { width: newWidth, height: newHeight, scale };
  }
  if (dpi >= targetDpi * NEAR_TARGET_RATIO && dpi <= targetDpi) return { width, height, scale: 1, recompress: true };
  return null;
}

function filterList(dict, context) {
  const f = resolve(context, dict.get(N('Filter')));
  if (f == null) return [];
  if (f instanceof PDFArray) return f.asArray().map((x) => nameOf(resolve(context, x)));
  return [nameOf(f)];
}

/**
 * Resim sözlüğünü sınıflandırır: güvenle yeniden kodlanabilir mi?
 * @returns {{ok: true, kind: 'dct'|'flate', channels: 1|3, width: number, height: number}
 *          | {ok: false, reason: string}}
 */
export function classifyImage(dict, context) {
  const get = (key) => resolve(context, dict.get(N(key)));
  if (get('ImageMask')?.toString() === 'true') return { ok: false, reason: 'stencil' };
  if (dict.get(N('SMask'))) return { ok: false, reason: 'smask' };
  if (dict.get(N('Mask'))) return { ok: false, reason: 'mask' };
  if (dict.get(N('Matte')) || dict.get(N('SMaskInData'))) return { ok: false, reason: 'smask' };
  if (dict.get(N('Decode'))) return { ok: false, reason: 'decode' };
  const width = numberOf(get('Width')), height = numberOf(get('Height'));
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) return { ok: false, reason: 'size' };
  const filters = filterList(dict, context);
  if (filters.length !== 1) return { ok: false, reason: filters.length ? 'filter' : 'unfiltered' };
  const filter = filters[0];
  if (filter === 'JPXDecode') return { ok: false, reason: 'jpx' };
  if (filter !== 'DCTDecode' && filter !== 'FlateDecode') return { ok: false, reason: 'filter' };
  if (numberOf(get('BitsPerComponent')) !== 8) return { ok: false, reason: 'bits' };
  const cs = get('ColorSpace');
  let channels = null;
  const csName = nameOf(cs);
  if (csName === 'DeviceRGB' || csName === 'RGB') channels = 3;
  else if (csName === 'DeviceGray' || csName === 'G') channels = 1;
  else if (csName === 'DeviceCMYK' || csName === 'CMYK') return { ok: false, reason: 'cmyk' };
  else if (cs instanceof PDFArray) {
    const kind = nameOf(resolve(context, cs.get(0)));
    if (kind === 'Indexed' || kind === 'I') return { ok: false, reason: 'indexed' };
    if (kind === 'ICCBased') {
      const profile = resolve(context, cs.get(1));
      const n = profile instanceof PDFStream ? numberOf(resolve(context, profile.dict.get(N('N')))) : null;
      if (n === 3) channels = 3;
      else if (n === 4) return { ok: false, reason: 'cmyk' };
      else return { ok: false, reason: 'colorspace' };
    } else return { ok: false, reason: 'colorspace' };
  } else return { ok: false, reason: 'colorspace' };
  return { ok: true, kind: filter === 'DCTDecode' ? 'dct' : 'flate', channels, width, height };
}

const mul = (m, n) => [
  m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5],
];
const IDENTITY = [1, 0, 0, 1, 0, 0];
const WS = /[\0\t\n\f\r ]/;
const DELIM = /[()<>[\]{}/%\0\t\n\f\r ]/;

/**
 * Bir içerik akışındaki her `Do` için ad ve o andaki CTM'yi verir (q/Q/cm
 * izlenir). Satır içi resimler (BI..EI) ve metin dizgileri atlanır.
 * @returns {Array<{name: string, matrix: number[]}>}
 */
export function parsePlacements(bytes, baseMatrix = IDENTITY) {
  const s = typeof bytes === 'string' ? bytes : Buffer_latin1(bytes);
  const out = [];
  const stack = [];
  let ctm = baseMatrix;
  let operands = [];
  let i = 0;
  const len = s.length;
  while (i < len) {
    const ch = s[i];
    if (WS.test(ch)) { i++; continue; }
    if (ch === '%') { while (i < len && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (ch === '(') {
      let depth = 1; i++;
      while (i < len && depth) {
        if (s[i] === '\\') i += 2;
        else { if (s[i] === '(') depth++; else if (s[i] === ')') depth--; i++; }
      }
      operands.push(null); continue;
    }
    if (ch === '<') {
      if (s[i + 1] === '<') { i += 2; operands.push(null); continue; }
      while (i < len && s[i] !== '>') i++;
      i++; operands.push(null); continue;
    }
    if (ch === '>') { i += s[i + 1] === '>' ? 2 : 1; continue; }
    if (ch === '[' || ch === ']' || ch === '{' || ch === '}') { i++; if (ch === '[') operands.push(null); continue; }
    if (ch === '/') {
      let j = i + 1;
      while (j < len && !DELIM.test(s[j])) j++;
      operands.push({ name: s.slice(i + 1, j).replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) });
      i = j; continue;
    }
    let j = i;
    while (j < len && !DELIM.test(s[j])) j++;
    if (j === i) { i++; continue; }
    const token = s.slice(i, j);
    i = j;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(token)) { operands.push(parseFloat(token)); if (operands.length > 16) operands.shift(); continue; }
    switch (token) {
      case 'q': stack.push(ctm); break;
      case 'Q': if (stack.length) ctm = stack.pop(); break;
      case 'cm': {
        const m = operands.slice(-6);
        if (m.length === 6 && m.every((x) => typeof x === 'number')) ctm = mul(m, ctm);
        break;
      }
      case 'Do': {
        const last = operands[operands.length - 1];
        if (last && typeof last === 'object') out.push({ name: last.name, matrix: ctm });
        break;
      }
      case 'BI': {
        // Satır içi resim: "EI" bulunana dek atla.
        const re = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g;
        re.lastIndex = i;
        const m = re.exec(s);
        i = m ? m.index + m[0].length : len;
        break;
      }
      default: break;
    }
    operands = [];
  }
  return out;
}

function Buffer_latin1(bytes) {
  let out = '';
  const CHUNK = 0x8000;
  for (let k = 0; k < bytes.length; k += CHUNK) out += String.fromCharCode.apply(null, bytes.subarray(k, k + CHUNK));
  return out;
}

/**
 * Kök/Info/Encrypt'ten erişilebilen nesnelerin referans anahtarları. Kök yoksa null.
 * @returns {Set<string>|null}
 */
export function reachableRefs(context) {
  const info = context.trailerInfo || {};
  const roots = [info.Root, info.Info, info.Encrypt].filter(Boolean);
  if (!(info.Root instanceof PDFRef)) return null;
  const seen = new Set();
  const stack = [...roots];
  const visitDirect = (value) => {
    if (value instanceof PDFRef) stack.push(value);
    else if (value instanceof PDFDict) for (const [, v] of value.entries()) visitDirect(v);
    else if (value instanceof PDFStream) visitDirect(value.dict);
    else if (value instanceof PDFArray) for (const v of value.asArray()) visitDirect(v);
  };
  while (stack.length) {
    const value = stack.pop();
    if (value instanceof PDFRef) {
      const tag = refTag(value);
      if (seen.has(tag)) continue;
      seen.add(tag);
      const object = context.lookup(value);
      if (object) visitDirect(object);
    } else visitDirect(value);
  }
  return seen;
}

/** Erişilemeyen nesneleri siler; silinen sayısını verir (kök yoksa 0). */
export function removeOrphans(context) {
  const reachable = reachableRefs(context);
  if (!reachable) return 0;
  let removed = 0;
  for (const [ref] of [...context.enumerateIndirectObjects()]) {
    if (!reachable.has(refTag(ref))) { context.delete(ref); removed++; }
  }
  return removed;
}

// ------------------------------------------------------------ resim yerleşimi

function inheritedResources(context, pageDict) {
  let node = pageDict;
  for (let i = 0; node instanceof PDFDict && i < 32; i++) {
    const res = resolve(context, node.get(N('Resources')));
    if (res instanceof PDFDict) return res;
    node = resolve(context, node.get(N('Parent')));
  }
  return null;
}

function decodedBytes(stream) {
  if (stream instanceof PDFRawStream) return decodePDFRawStream(stream).decode();
  if (stream && typeof stream.getContents === 'function') return stream.getContents();
  return null;
}

function pageContent(context, pageDict) {
  const contents = resolve(context, pageDict.get(N('Contents')));
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => resolve(context, r)) : [contents];
  const parts = [];
  for (const st of streams) {
    if (!(st instanceof PDFStream)) continue;
    try { const b = decodedBytes(st); if (b) { parts.push(b); parts.push(Uint8Array.of(10)); } } catch { /* bozuk akış: atla */ }
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const all = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  return all;
}

/**
 * Her resim XObject'i için sayfalardaki en düşük etkin dpi'yi bulur.
 * @returns {Map<string, {dpi: number, uses: number}>}  anahtar: "obj gen"
 */
export function collectImageDpi(doc, { maxOperations = 400000, signal } = {}) {
  const context = doc.context;
  const result = new Map();
  let budget = maxOperations;

  const walk = (bytes, resources, base, trail, depth) => {
    if (depth > 8 || !resources) return;
    const xobjects = resolve(context, resources.get(N('XObject')));
    if (!(xobjects instanceof PDFDict)) return;
    for (const { name, matrix } of parsePlacements(bytes, base)) {
      if (--budget < 0) return;
      const entry = xobjects.get(N(name));
      const object = resolve(context, entry);
      if (!(object instanceof PDFStream)) continue;
      const subtype = nameOf(resolve(context, object.dict.get(N('Subtype'))));
      if (subtype === 'Image' && entry instanceof PDFRef) {
        const w = numberOf(resolve(context, object.dict.get(N('Width'))));
        const h = numberOf(resolve(context, object.dict.get(N('Height'))));
        const dpi = effectiveDpi(w, h, Math.hypot(matrix[0], matrix[1]), Math.hypot(matrix[2], matrix[3]));
        const tag = refTag(entry);
        const prev = result.get(tag);
        if (dpi == null) { result.set(tag, { dpi: prev?.dpi ?? null, uses: (prev?.uses ?? 0) + 1, unknown: true }); continue; }
        result.set(tag, { dpi: prev?.dpi != null ? Math.min(prev.dpi, dpi) : dpi, uses: (prev?.uses ?? 0) + 1 });
      } else if (subtype === 'Form' && entry instanceof PDFRef) {
        const tag = refTag(entry);
        if (trail.has(tag)) continue;
        let formBytes;
        try { formBytes = decodedBytes(object); } catch { continue; }
        if (!formBytes) continue;
        const fm = resolve(context, object.dict.get(N('Matrix')));
        const arr = fm instanceof PDFArray ? fm.asArray().map((x) => numberOf(resolve(context, x))) : null;
        const formMatrix = arr && arr.length === 6 && arr.every((x) => x != null) ? arr : IDENTITY;
        const formRes = resolve(context, object.dict.get(N('Resources')));
        trail.add(tag);
        walk(formBytes, formRes instanceof PDFDict ? formRes : resources, mul(formMatrix, matrix), trail, depth + 1);
        trail.delete(tag);
      }
    }
  };

  for (const page of doc.getPages()) {
    checkAbort(signal);
    const dict = page.node;
    walk(pageContent(context, dict), inheritedResources(context, dict), IDENTITY, new Set(), 0);
  }
  return result;
}

// ------------------------------------------------------- tahmin süzgeci (predictor)

/**
 * Flate/LZW `Predictor` (TIFF 2 ve PNG 10-15) uygulanmış 8 bit verinin süzgecini
 * geri alır. Desteklenmeyen/bozuk durumda null.
 */
export function undoPredictor(data, { predictor = 1, colors = 1, bpc = 8, columns = 1 } = {}) {
  if (!(predictor >= 2)) return data;
  if (bpc !== 8 || !(colors >= 1) || !(columns >= 1)) return null;
  const bpp = colors;
  const rowBytes = columns * colors;
  if (predictor === 2) {
    if (data.length % rowBytes) return null;
    const out = data.slice();
    for (let r = 0; r < out.length; r += rowBytes) {
      for (let i = bpp; i < rowBytes; i++) out[r + i] = (out[r + i] + out[r + i - bpp]) & 255;
    }
    return out;
  }
  if (predictor < 10) return null;
  const stride = rowBytes + 1;
  if (data.length % stride) return null;
  const rows = data.length / stride;
  const out = new Uint8Array(rows * rowBytes);
  for (let r = 0; r < rows; r++) {
    const type = data[r * stride];
    const src = r * stride + 1;
    const dst = r * rowBytes;
    const up = dst - rowBytes;
    for (let i = 0; i < rowBytes; i++) {
      const x = data[src + i];
      const a = i >= bpp ? out[dst + i - bpp] : 0;
      const b = r ? out[up + i] : 0;
      const c = r && i >= bpp ? out[up + i - bpp] : 0;
      let v;
      switch (type) {
        case 0: v = x; break;
        case 1: v = x + a; break;
        case 2: v = x + b; break;
        case 3: v = x + ((a + b) >> 1); break;
        case 4: {
          const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
          v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default: return null;
      }
      out[dst + i] = v & 255;
    }
  }
  return out;
}

/**
 * Bir resim akışının ham piksel baytlarını (genişlik x yükseklik x kanal) verir;
 * DCT için sıkıştırılmış JPEG baytlarıdır. Çözülemezse null.
 */
export function decodeImageData(stream, info, context) {
  if (info.kind === 'dct') return stream.getContents().slice();
  let data;
  try { data = decodePDFRawStream(stream).decode(); } catch { return null; }
  let parms = resolve(context, stream.dict.get(N('DecodeParms')) ?? stream.dict.get(N('DP')));
  if (parms instanceof PDFArray) parms = resolve(context, parms.get(0));
  if (parms instanceof PDFDict) {
    const num = (key, dflt) => numberOf(resolve(context, parms.get(N(key)))) ?? dflt;
    const predictor = num('Predictor', 1);
    if (predictor > 1) {
      const cfg = { predictor, colors: num('Colors', 1), bpc: num('BitsPerComponent', 8), columns: num('Columns', 1) };
      if (cfg.columns !== info.width || cfg.colors !== info.channels) return null;
      data = undoPredictor(data, cfg);
      if (!data) return null;
    }
  }
  const expected = info.width * info.height * info.channels;
  if (data.length < expected) return null;
  return data.length === expected ? data : data.subarray(0, expected);
}

// ----------------------------------------------------- resim parçalarını birleştir

/**
 * İçerik akışını işleç işleç tarar: her işleç için {op, operands, start, end,
 * ctm} (ctm: işleçten önceki geçerli matris). Metin dizgileri ve satır içi
 * resimler atlanır. Yalnızca `q a b c d e f cm /Ad Do Q` kalıbını bulmak için.
 */
export function scanOperators(s) {
  const ops = [];
  const stack = [];
  let ctm = IDENTITY;
  let operands = [];
  let i = 0;
  const len = s.length;
  while (i < len) {
    const ch = s[i];
    if (WS.test(ch)) { i++; continue; }
    if (ch === '%') { while (i < len && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (ch === '(') {
      let depth = 1; i++;
      while (i < len && depth) {
        if (s[i] === '\\') i += 2;
        else { if (s[i] === '(') depth++; else if (s[i] === ')') depth--; i++; }
      }
      operands.push(null); continue;
    }
    if (ch === '<') {
      if (s[i + 1] === '<') { i += 2; operands.push(null); continue; }
      while (i < len && s[i] !== '>') i++;
      i++; operands.push(null); continue;
    }
    if (ch === '>') { i += s[i + 1] === '>' ? 2 : 1; continue; }
    if (ch === '[' || ch === ']' || ch === '{' || ch === '}') { i++; if (ch === '[') operands.push(null); continue; }
    if (ch === '/') {
      let j = i + 1;
      while (j < len && !DELIM.test(s[j])) j++;
      operands.push({ name: s.slice(i + 1, j).replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) });
      i = j; continue;
    }
    let j = i;
    while (j < len && !DELIM.test(s[j])) j++;
    if (j === i) { i++; continue; }
    const token = s.slice(i, j);
    const start = i;
    i = j;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(token)) { operands.push(parseFloat(token)); continue; }
    const op = { op: token, operands, start, end: j, ctm };
    if (token === 'BI') {
      const re = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g;
      re.lastIndex = i;
      const m = re.exec(s);
      i = m ? m.index + m[0].length : len;
      op.end = i;
    } else if (token === 'q') stack.push(ctm);
    else if (token === 'Q') { if (stack.length) ctm = stack.pop(); }
    else if (token === 'cm' && operands.length === 6 && operands.every((x) => typeof x === 'number')) ctm = mul(operands, ctm);
    ops.push(op);
    operands = [];
  }
  return ops;
}

/** `q a b c d e f cm /Ad Do Q` kalıbındaki resim çağrıları. */
export function findImageStatements(ops) {
  const out = [];
  for (let k = 0; k + 3 < ops.length; k++) {
    const [q, cm, doOp, close] = [ops[k], ops[k + 1], ops[k + 2], ops[k + 3]];
    if (q.op !== 'q' || q.operands.length || cm.op !== 'cm' || doOp.op !== 'Do' || close.op !== 'Q' || close.operands.length) continue;
    if (cm.operands.length !== 6 || !cm.operands.every((x) => typeof x === 'number')) continue;
    if (doOp.operands.length !== 1 || !doOp.operands[0] || typeof doOp.operands[0] !== 'object') continue;
    out.push({ opIndex: k, name: doOp.operands[0].name, matrix: cm.operands, outer: q.ctm, start: q.start, end: close.end });
    k += 3;
  }
  return out;
}

const TILE_ALIGN_PT = 0.5;

function cornersAabb(m) {
  const xs = [m[4], m[4] + m[0], m[4] + m[2], m[4] + m[0] + m[2]];
  const ys = [m[5], m[5] + m[1], m[5] + m[3], m[5] + m[1] + m[3]];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

/**
 * Bitişik yerleşimli resimlerden dikdörtgen bir bütün oluşturanları bulur.
 * @param {Array<{matrix:number[], outer:number[], key:string}>} tiles
 * @returns {Array<{members:number[], matrix:number[], bbox:number[], rects:Array}>}
 *   `rects[i]`: üyenin birleşik resimdeki konumu (yerel eksende x0,x1,y0,y1).
 *   `matrix`: birleşik resmin içerik akışındaki `cm` matrisi (aynı dış matris altında).
 */
export function findTileGroups(tiles, alignPt = TILE_ALIGN_PT) {
  const info = tiles.map((t) => {
    const [a, b, c, d, e, f] = t.matrix;
    const wl = Math.hypot(a, b), hl = Math.hypot(c, d);
    if (!(wl > 1e-9) || !(hl > 1e-9)) return null;
    const ux = [a / wl, b / wl], uy = [c / hl, d / hl];
    if (Math.abs(ux[0] * uy[0] + ux[1] * uy[1]) > 1e-4) return null;
    const scale = Math.sqrt(Math.abs(t.outer[0] * t.outer[3] - t.outer[1] * t.outer[2]));
    if (!(scale > 1e-9)) return null;
    const px = e * ux[0] + f * ux[1], py = e * uy[0] + f * uy[1];
    const key = [t.key, ...ux.map((v) => v.toFixed(4)), ...uy.map((v) => v.toFixed(4)), ...t.outer.map((v) => v.toFixed(6))].join('|');
    return { ux, uy, wl, hl, px, py, key, tol: alignPt / scale };
  });
  const byKey = new Map();
  info.forEach((t, i) => { if (t) { if (!byKey.has(t.key)) byKey.set(t.key, []); byKey.get(t.key).push(i); } });
  const groups = [];
  for (const indices of byKey.values()) {
    if (indices.length < 2) continue;
    const tol = info[indices[0]].tol;
    const parent = new Map(indices.map((i) => [i, i]));
    const find = (i) => { while (parent.get(i) !== i) { parent.set(i, parent.get(parent.get(i))); i = parent.get(i); } return i; };
    for (let x = 0; x < indices.length; x++) {
      for (let y = x + 1; y < indices.length; y++) {
        const A = info[indices[x]], B = info[indices[y]];
        const gapX = Math.max(A.px, B.px) - Math.min(A.px + A.wl, B.px + B.wl);
        const gapY = Math.max(A.py, B.py) - Math.min(A.py + A.hl, B.py + B.hl);
        if (gapX <= tol && gapY <= tol) parent.set(find(indices[x]), find(indices[y]));
      }
    }
    const comps = new Map();
    for (const i of indices) { const r = find(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(i); }
    for (const members of comps.values()) {
      if (members.length < 2) continue;
      const cluster = (values) => {
        const sorted = [...values].sort((p, q) => p - q);
        const reps = [];
        let bucket = [];
        for (const v of sorted) {
          if (bucket.length && v - bucket[bucket.length - 1] > tol) { reps.push(bucket.reduce((p, q) => p + q, 0) / bucket.length); bucket = []; }
          bucket.push(v);
        }
        if (bucket.length) reps.push(bucket.reduce((p, q) => p + q, 0) / bucket.length);
        return reps;
      };
      const nearest = (reps, v) => reps.reduce((best, r, k) => (Math.abs(r - v) < Math.abs(reps[best] - v) ? k : best), 0);
      const xs = cluster(members.flatMap((i) => [info[i].px, info[i].px + info[i].wl]));
      const ys = cluster(members.flatMap((i) => [info[i].py, info[i].py + info[i].hl]));
      const rects = members.map((i) => {
        const t = info[i];
        return { x0: nearest(xs, t.px), x1: nearest(xs, t.px + t.wl), y0: nearest(ys, t.py), y1: nearest(ys, t.py + t.hl) };
      });
      if (rects.some((r) => r.x1 <= r.x0 || r.y1 <= r.y0)) continue;
      let perfect = true;
      for (let xi = 0; xi + 1 < xs.length && perfect; xi++) {
        for (let yi = 0; yi + 1 < ys.length; yi++) {
          const covered = rects.filter((r) => r.x0 <= xi && r.x1 >= xi + 1 && r.y0 <= yi && r.y1 >= yi + 1).length;
          if (covered !== 1) { perfect = false; break; }
        }
      }
      if (!perfect) continue;
      const first = info[members[0]];
      const minX = xs[0], maxX = xs[xs.length - 1], minY = ys[0], maxY = ys[ys.length - 1];
      const W = maxX - minX, H = maxY - minY;
      const ox = minX * first.ux[0] + minY * first.uy[0], oy = minX * first.ux[1] + minY * first.uy[1];
      groups.push({
        members,
        matrix: [W * first.ux[0], W * first.ux[1], H * first.uy[0], H * first.uy[1], ox, oy],
        bbox: [minX, maxX, minY, maxY],
        width: W, height: H,
        rects: rects.map((r, k) => ({
          index: members[k], x0: xs[r.x0], x1: xs[r.x1], y0: ys[r.y0], y1: ys[r.y1],
          wl: info[members[k]].wl, hl: info[members[k]].hl,
        })),
        ptPerUnit: Math.sqrt(Math.abs(tiles[members[0]].outer[0] * tiles[members[0]].outer[3] - tiles[members[0]].outer[1] * tiles[members[0]].outer[2])),
      });
    }
  }
  return groups;
}

const fmtNum = (v) => { const t = v.toFixed(6).replace(/\.?0+$/, ''); return t === '-0' || t === '' ? '0' : t; };

/**
 * Her sayfada art arda çizilen bitişik resim parçalarını tek resimde birleştirir.
 * Yalnızca tek başına `q cm /Ad Do Q` kalıbında çizilen, yalnız bu sayfada
 * kullanılan, maskesiz parçalara dokunur; anlaşılmayan sayfa atlanır.
 */
async function mergeTileImages(doc, { uses, targetDpi, jpegQuality, keepIfNotSmaller, resimBirlestir, signal, images, progress }) {
  const context = doc.context;
  const pages = doc.getPages();
  let counter = 0;
  for (let pi = 0; pi < pages.length; pi++) {
    checkAbort(signal);
    progress('tiles', pi, pages.length);
    const dict = pages[pi].node;
    const resources = inheritedResources(context, dict);
    const xobjects = resources ? resolve(context, resources.get(N('XObject'))) : null;
    if (!(xobjects instanceof PDFDict)) continue;
    const content = pageContent(context, dict);
    if (!content.length) continue;
    const text = Buffer_latin1(content);
    if (!/\bDo\b/.test(text)) continue;
    const ops = scanOperators(text);
    const statements = findImageStatements(ops);
    if (statements.length < 2) continue;

    const usable = [];
    const tiles = [];
    for (let k = 0; k < statements.length; k++) {
      const st = statements[k];
      const ref = xobjects.get(N(st.name));
      const stream = ref instanceof PDFRef ? resolve(context, ref) : null;
      st.ref = ref;
      if (!(stream instanceof PDFRawStream) || nameOf(resolve(context, stream.dict.get(N('Subtype')))) !== 'Image') continue;
      if ((uses.get(refTag(ref))?.uses ?? 0) !== 1) continue;
      const info = classifyImage(stream.dict, context);
      if (!info.ok) continue;
      const cs = stream.dict.get(N('ColorSpace'));
      st.stream = stream; st.info = info;
      usable.push(k);
      tiles.push({ matrix: st.matrix, outer: st.outer, key: `${info.channels}:${info.kind}:${cs ? cs.toString() : ''}` });
    }
    if (tiles.length < 2) continue;
    const groups = findTileGroups(tiles);
    if (!groups.length) continue;

    const edits = [];
    let changed = false;
    for (const group of groups) {
      checkAbort(signal);
      const members = group.members.map((m) => statements[usable[m]]);
      const order = members.map((m) => m.opIndex);
      const first = Math.min(...order), last = Math.max(...order);
      // Aradaki her işleç başka bir resim çağrısına ait olmalı ve birleşik alana değmemeli.
      const covered = new Set();
      for (const st of statements) for (let o = st.opIndex; o < st.opIndex + 4; o++) covered.add(o);
      let safe = true;
      for (let o = first; o <= last + 3 && safe; o++) if (!covered.has(o)) safe = false;
      if (safe) {
        const memberSet = new Set(members);
        const area = group.matrix;
        const [ax0, ax1, ay0, ay1] = cornersAabb(area);
        for (const st of statements) {
          if (memberSet.has(st) || st.opIndex < first || st.opIndex > last) continue;
          const eq = st.outer.every((v, q) => Math.abs(v - members[0].outer[q]) < 1e-6);
          if (!eq) { safe = false; break; }
          const [bx0, bx1, by0, by1] = cornersAabb(st.matrix);
          if (bx0 < ax1 && bx1 > ax0 && by0 < ay1 && by1 > ay0) { safe = false; break; }
        }
      }
      if (!safe) { images.mergeSkipped++; continue; }

      const scale = group.ptPerUnit;
      let densX = 0, densY = 0;
      for (const r of group.rects) {
        const info = statements[usable[r.index]].info;
        densX = Math.max(densX, info.width / (r.wl * scale));
        densY = Math.max(densY, info.height / (r.hl * scale));
      }
      const outDensX = Math.min(targetDpi / 72, densX), outDensY = Math.min(targetDpi / 72, densY);
      const outW = Math.max(1, Math.round(group.width * scale * outDensX));
      const outH = Math.max(1, Math.round(group.height * scale * outDensY));
      if (outW * outH > 80e6) { images.mergeSkipped++; continue; }

      const parts = [];
      let ok = true;
      for (const r of group.rects) {
        const st = statements[usable[r.index]];
        const data = decodeImageData(st.stream, st.info, context);
        if (!data) { ok = false; break; }
        parts.push({
          kind: st.info.kind === 'dct' ? 'jpeg' : 'raw', data, width: st.info.width, height: st.info.height, channels: st.info.channels,
          dx: Math.round((r.x0 - group.bbox[0]) / group.width * outW),
          dy: Math.round((group.bbox[3] - r.y1) / group.height * outH),
          dw: 0, dh: 0,
          dx1: Math.round((r.x1 - group.bbox[0]) / group.width * outW),
          dy1: Math.round((group.bbox[3] - r.y0) / group.height * outH),
        });
      }
      if (!ok) { images.mergeSkipped++; continue; }
      for (const p of parts) { p.dw = p.dx1 - p.dx; p.dh = p.dy1 - p.dy; delete p.dx1; delete p.dy1; }
      if (parts.some((p) => p.dw < 1 || p.dh < 1)) { images.mergeSkipped++; continue; }
      let encoded;
      try {
        encoded = await resimBirlestir({ tiles: parts, width: outW, height: outH, quality: jpegQuality });
      } catch (e) {
        if (e?.name === 'AbortError') throw e;
        images.mergeSkipped++; continue;
      }
      if (!encoded?.bytes?.length) { images.mergeSkipped++; continue; }
      const before = members.reduce((n, m) => n + m.stream.getContentsSize(), 0);
      if (keepIfNotSmaller && encoded.bytes.length >= before) { images.mergeSkipped++; continue; }

      let name;
      do { name = `Tm${++counter}`; } while (xobjects.has(N(name)));
      const merged = context.register(buildReplacement(context, members[0].stream, members[0].info, encoded));
      xobjects.set(N(name), merged);
      const sorted = members.slice().sort((p, q) => p.opIndex - q.opIndex);
      sorted.forEach((st, k) => {
        edits.push({ start: st.start, end: st.end, text: k === 0 ? `q ${group.matrix.map(fmtNum).join(' ')} cm /${name} Do Q` : '' });
        xobjects.delete(N(st.name));
        context.delete(st.ref);
      });
      images.merged++;
      images.mergedTiles += members.length;
      changed = true;
    }
    if (!changed) continue;
    edits.sort((p, q) => q.start - p.start);
    let out = text;
    for (const e of edits) out = `${out.slice(0, e.start)}${e.text}${out.slice(e.end)}`;
    const bytes = new Uint8Array(out.length);
    for (let k = 0; k < out.length; k++) bytes[k] = out.charCodeAt(k) & 255;
    dict.set(N('Contents'), context.register(context.flateStream(bytes)));
  }
  progress('tiles', pages.length, pages.length);
}

// ------------------------------------------------------------------- motor

export const CLEANUP_DEFAULTS = Object.freeze({
  thumbnails: true, orphans: true, metadata: false, annotations: false,
  bookmarks: false, javascript: false, attachments: false,
});
export const IMAGE_DEFAULTS = Object.freeze({ minPixels: 100, keepIfNotSmaller: true, mergeTiles: true });

const isJsAction = (context, action) => {
  const a = resolve(context, action);
  return a instanceof PDFDict && nameOf(resolve(context, a.get(N('S')))) === 'JavaScript';
};

function removeThumbnails(doc) {
  let removed = 0;
  for (const page of doc.getPages()) {
    if (page.node.has(N('Thumb'))) { page.node.delete(N('Thumb')); removed++; }
  }
  return removed;
}

function removeMetadata(doc) {
  const context = doc.context;
  let removed = 0;
  const info = resolve(context, context.trailerInfo?.Info);
  if (info instanceof PDFDict) {
    for (const [key] of [...info.entries()]) { info.delete(key); removed++; }
  }
  if (doc.catalog.has(N('Metadata'))) { doc.catalog.delete(N('Metadata')); removed++; }
  if (doc.catalog.has(N('PieceInfo'))) { doc.catalog.delete(N('PieceInfo')); removed++; }
  for (const page of doc.getPages()) {
    for (const key of ['Metadata', 'PieceInfo']) if (page.node.has(N(key))) { page.node.delete(N(key)); removed++; }
  }
  return removed;
}

// Açıklamalar: AcroForm widget'ları (form alanları) kalır. `onlyAttachments`
// yalnız FileAttachment açıklamalarını atar.
function removeAnnotations(doc, { onlyAttachments = false } = {}) {
  const context = doc.context;
  let removed = 0;
  for (const page of doc.getPages()) {
    const annots = resolve(context, page.node.get(N('Annots')));
    if (!(annots instanceof PDFArray)) continue;
    const keep = [];
    for (const entry of annots.asArray()) {
      const a = resolve(context, entry);
      const subtype = a instanceof PDFDict ? nameOf(resolve(context, a.get(N('Subtype')))) : null;
      const drop = onlyAttachments ? subtype === 'FileAttachment' : subtype !== 'Widget';
      if (drop) removed++; else keep.push(entry);
    }
    if (keep.length === annots.size()) continue;
    if (keep.length) page.node.set(N('Annots'), context.obj(keep));
    else page.node.delete(N('Annots'));
  }
  return removed;
}

function removeBookmarks(doc) {
  if (!doc.catalog.has(N('Outlines'))) return 0;
  doc.catalog.delete(N('Outlines'));
  return 1;
}

function removeJavaScript(doc) {
  const context = doc.context;
  let removed = 0;
  const names = resolve(context, doc.catalog.get(N('Names')));
  if (names instanceof PDFDict && names.has(N('JavaScript'))) { names.delete(N('JavaScript')); removed++; }
  if (doc.catalog.has(N('OpenAction')) && isJsAction(context, doc.catalog.get(N('OpenAction')))) { doc.catalog.delete(N('OpenAction')); removed++; }
  if (doc.catalog.has(N('AA'))) { doc.catalog.delete(N('AA')); removed++; }
  for (const page of doc.getPages()) if (page.node.has(N('AA'))) { page.node.delete(N('AA')); removed++; }
  for (const [, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue;
    const isField = object.has(N('FT')) || nameOf(resolve(context, object.get(N('Subtype')))) === 'Widget'
      || nameOf(resolve(context, object.get(N('Subtype')))) === 'Link';
    if (!isField) continue;
    if (object.has(N('AA'))) { object.delete(N('AA')); removed++; }
    if (object.has(N('A')) && isJsAction(context, object.get(N('A')))) { object.delete(N('A')); removed++; }
  }
  return removed;
}

function removeAttachments(doc) {
  const context = doc.context;
  let removed = 0;
  const names = resolve(context, doc.catalog.get(N('Names')));
  if (names instanceof PDFDict && names.has(N('EmbeddedFiles'))) { names.delete(N('EmbeddedFiles')); removed++; }
  if (doc.catalog.has(N('AF'))) { doc.catalog.delete(N('AF')); removed++; }
  return removed + removeAnnotations(doc, { onlyAttachments: true });
}

function buildReplacement(context, original, info, encoded) {
  const dict = PDFDict.withContext(context);
  const skip = new Set(['Filter', 'DecodeParms', 'DP', 'Length', 'Width', 'Height', 'ColorSpace', 'BitsPerComponent', 'F', 'FFilter', 'FDecodeParms']);
  for (const [key, value] of original.dict.entries()) {
    if (!skip.has(key.decodeText())) dict.set(key, value);
  }
  dict.set(N('Type'), N('XObject'));
  dict.set(N('Subtype'), N('Image'));
  dict.set(N('Width'), PDFNumber.of(encoded.width));
  dict.set(N('Height'), PDFNumber.of(encoded.height));
  dict.set(N('BitsPerComponent'), PDFNumber.of(8));
  const originalCs = original.dict.get(N('ColorSpace'));
  if (encoded.channels === info.channels && originalCs) dict.set(N('ColorSpace'), originalCs);
  else dict.set(N('ColorSpace'), N(encoded.channels === 1 ? 'DeviceGray' : 'DeviceRGB'));
  dict.set(N('Filter'), N('DCTDecode'));
  dict.set(N('Length'), PDFNumber.of(encoded.bytes.length));
  return PDFRawStream.of(dict, encoded.bytes);
}

/**
 * @param {Uint8Array|ArrayBuffer} input  Kaynak baytlar; değiştirilmez.
 * @param {object} options
 * @param {'small'|'balanced'|'high'|'print'} [options.level]
 * @param {number} [options.dpi]       Hedef dpi (ayarı ezer).
 * @param {number} [options.quality]   JPEG kalitesi 0..1 (ayarı ezer).
 * @param {{dpi?: number, threshold?: number, quality?: number, minPixels?: number, keepIfNotSmaller?: boolean, mergeTiles?: boolean}} [options.images]
 * @param {Partial<typeof CLEANUP_DEFAULTS>|false} [options.cleanup]  thumbnails, orphans, metadata, annotations, bookmarks, javascript, attachments
 * @param {boolean} [options.objectStreams=true]
 * @param {(req: {kind: 'jpeg'|'raw', data: Uint8Array, width: number, height: number,
 *          channels: number, targetWidth: number, targetHeight: number, quality: number})
 *          => Promise<{bytes: Uint8Array, width: number, height: number, channels: number}|null>} options.resimYenidenKodla
 * @param {(req: {tiles: Array<{kind: 'jpeg'|'raw', data: Uint8Array, width: number, height: number,
 *          channels: number, dx: number, dy: number, dw: number, dh: number}>, width: number, height: number, quality: number})
 *          => Promise<{bytes: Uint8Array, width: number, height: number, channels: number}|null>} [options.resimBirlestir]
 *          Parçaları (dx,dy,dw,dh piksel dikdörtgenlerine) tek JPEG'de birleştirir.
 * @param {(p: {phase: string, done: number, total: number}) => void} [options.onProgress]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<{bytes: Uint8Array|null, reason: string|null, origSize: number, newSize: number,
 *          dpi: number, quality: number, images: {total: number, replaced: number, skipped: number,
 *          reasons: Record<string, number>}, orphansRemoved: number, thumbsRemoved: number}>}
 *          `bytes` null (reason ile): okunamadı/şifreli/imzalı/daha küçük değil.
 */
export async function optimizeDocument(input, {
  level = DEFAULT_OPTIMIZE_LEVEL, dpi, quality, cleanup: cleanupOption, images: imageOptions, objectStreams = true,
  resimYenidenKodla, resimBirlestir, onProgress, signal,
} = {}) {
  checkAbort(signal);
  const preset = OPTIMIZE_PRESETS[level] || OPTIMIZE_PRESETS[DEFAULT_OPTIMIZE_LEVEL];
  const io = { ...IMAGE_DEFAULTS, ...(imageOptions || {}) };
  const targetDpi = dpi ?? io.dpi ?? preset.dpi;
  const jpegQuality = quality ?? io.quality ?? preset.quality;
  const threshold = io.threshold ?? targetDpi;
  const cleanup = cleanupOption === false ? Object.fromEntries(Object.keys(CLEANUP_DEFAULTS).map((k) => [k, false]))
    : { ...CLEANUP_DEFAULTS, ...(cleanupOption && typeof cleanupOption === 'object' ? cleanupOption : {}) };
  const source = input instanceof Uint8Array ? input : new Uint8Array(input);
  const origSize = source.length;
  const images = { total: 0, replaced: 0, skipped: 0, reasons: {}, merged: 0, mergedTiles: 0, mergeSkipped: 0 };
  const base = { origSize, newSize: origSize, dpi: targetDpi, quality: jpegQuality, images, orphansRemoved: 0, thumbsRemoved: 0, cleaned: {} };
  const refused = (reason) => ({ ...base, bytes: null, reason });
  const skip = (reason) => { images.skipped++; images.reasons[reason] = (images.reasons[reason] || 0) + 1; };
  const progress = (phase, done = 0, total = 0) => onProgress?.({ phase, done, total });

  let doc;
  progress('analyze');
  try {
    doc = await PDFDocument.load(source.slice(), { updateMetadata: false, ignoreEncryption: true, throwOnInvalidObject: false });
  } catch {
    return refused('unreadable');
  }
  checkAbort(signal);
  // Şifreli belgede akış baytları şifrelidir: ne resim ne nesne temizliği güvenli.
  if (doc.isEncrypted) return refused('encrypted');
  const context = doc.context;
  if (isSignedDocument(context)) return refused('signed');

  // (a) resimler
  if (typeof resimYenidenKodla === 'function') {
    const placements = collectImageDpi(doc, { signal });
    checkAbort(signal);
    if (io.mergeTiles !== false && typeof resimBirlestir === 'function') {
      await mergeTileImages(doc, {
        uses: placements, targetDpi, jpegQuality, keepIfNotSmaller: io.keepIfNotSmaller, resimBirlestir, signal, images, progress,
      });
    }
    const candidates = [];
    for (const [ref, object] of context.enumerateIndirectObjects()) {
      if (object instanceof PDFRawStream && nameOf(resolve(context, object.dict.get(N('Subtype')))) === 'Image') candidates.push([ref, object]);
    }
    candidates.sort((a, b) => a[0].objectNumber - b[0].objectNumber);
    images.total = candidates.length;
    for (let i = 0; i < candidates.length; i++) {
      checkAbort(signal);
      progress('images', i, candidates.length);
      const [ref, stream] = candidates[i];
      const info = classifyImage(stream.dict, context);
      if (!info.ok) { skip(info.reason); continue; }
      if (io.minPixels > 0 && Math.max(info.width, info.height) < io.minPixels) { skip('tiny'); continue; }
      const place = placements.get(refTag(ref));
      if (!place || place.dpi == null) { skip('unplaced'); continue; }
      const plan = planDownscale({ width: info.width, height: info.height, dpi: place.dpi }, targetDpi, threshold);
      if (!plan || (plan.recompress && info.kind !== 'dct')) { skip('already-small'); continue; }
      let data;
      try {
        data = decodeImageData(stream, info, context);
      } catch { skip('undecodable'); continue; }
      if (!data) { skip('size'); continue; }
      let encoded;
      try {
        encoded = await resimYenidenKodla({
          kind: info.kind === 'dct' ? 'jpeg' : 'raw', data, width: info.width, height: info.height,
          channels: info.channels, targetWidth: plan.width, targetHeight: plan.height, quality: jpegQuality,
        });
      } catch (e) {
        if (e?.name === 'AbortError') throw e;
        skip('encode-failed'); continue;
      }
      if (!encoded?.bytes?.length) { skip('encode-failed'); continue; }
      if (io.keepIfNotSmaller && encoded.bytes.length >= stream.getContentsSize()) { skip('not-smaller'); continue; }
      context.assign(ref, buildReplacement(context, stream, info, encoded));
      images.replaced++;
    }
    progress('images', candidates.length, candidates.length);
  }

  // (d) temizlik
  const cleaned = base.cleaned;
  if (cleanup.thumbnails) cleaned.thumbnails = removeThumbnails(doc);
  if (cleanup.metadata) cleaned.metadata = removeMetadata(doc);
  if (cleanup.annotations) cleaned.annotations = removeAnnotations(doc);
  if (cleanup.bookmarks) cleaned.bookmarks = removeBookmarks(doc);
  if (cleanup.javascript) cleaned.javascript = removeJavaScript(doc);
  if (cleanup.attachments) cleaned.attachments = removeAttachments(doc);
  base.thumbsRemoved = cleaned.thumbnails || 0;

  // (b) erişilemeyen nesneler
  progress('cleanup');
  if (cleanup.orphans) base.orphansRemoved = removeOrphans(context);

  // (c) kayıt
  checkAbort(signal);
  progress('save');
  const header = String(context.header?.toString?.() ?? '');
  const version = Number((header.match(/%PDF-(\d+\.\d+)/) || [])[1]);
  if (objectStreams && !(version >= 1.5)) context.header = PDFHeader.forVersion(1, 5);
  const out = await doc.save({ useObjectStreams: !!objectStreams, updateFieldAppearances: false, addDefaultPage: false });
  checkAbort(signal);
  if (out.length >= origSize) return { ...refused('not-smaller'), newSize: out.length };
  return { ...base, bytes: out, reason: null, newSize: out.length };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { PDFDocument, PDFName, PDFRawStream, PDFArray, StandardFonts, decodePDFRawStream } from 'pdf-lib';
import * as mupdf from 'mupdf';
import {
  OPTIMIZE_PRESETS, effectiveDpi, planDownscale, classifyImage, parsePlacements, removeOrphans, reachableRefs,
  optimizeDocument, QUALITY_LEVELS, undoPredictor, decodeImageData, scanOperators, findImageStatements, findTileGroups,
} from './optimize.js';

const nums = (a) => a.map((x) => Math.round(x * 100) / 100);

test('ayarlar: küçük, dengeli, yüksek', () => {
  assert.deepEqual({ ...OPTIMIZE_PRESETS.small }, { dpi: 96, quality: 0.5 });
  assert.deepEqual({ ...OPTIMIZE_PRESETS.balanced }, { dpi: 150, quality: 0.7 });
  assert.deepEqual({ ...OPTIMIZE_PRESETS.high }, { dpi: 220, quality: 0.75 });
  assert.deepEqual({ ...OPTIMIZE_PRESETS.print }, { dpi: 300, quality: 0.65 });
});

test('effectiveDpi ve planDownscale', () => {
  assert.equal(effectiveDpi(1200, 1200, 144, 144), 600);
  assert.equal(effectiveDpi(1200, 600, 144, 144), 300);
  assert.equal(effectiveDpi(10, 10, 0, 5), null);
  assert.deepEqual(planDownscale({ width: 1200, height: 600, dpi: 600 }, 150), { width: 300, height: 150, scale: 0.25 });
  assert.equal(planDownscale({ width: 1200, height: 600, dpi: null }, 150), null);
});

test('kalite düzeyleri: Düşük/Orta/Yüksek/Maksimum', () => {
  assert.deepEqual({ ...QUALITY_LEVELS }, { low: 0.5, medium: 0.65, high: 0.8, max: 0.9 });
});

test('planDownscale: eşik varsayılan olarak hedef dpi; hedefe yakın resim aynı boyutta yeniden kodlanır', () => {
  const img = { width: 1200, height: 600 };
  // hedefin üstü: küçült
  assert.equal(planDownscale({ ...img, dpi: 230 }, 150).width, 783);
  assert.equal(planDownscale({ ...img, dpi: 160 }, 150).width, 1125);
  assert.equal(planDownscale({ ...img, dpi: 150.01 }, 150).recompress, true, 'yuvarlama boyutu değiştirmiyor: aynı boyutta yeniden kodla');
  // hedefe eşit / %98 ve üstü: aynı boyut
  assert.deepEqual(planDownscale({ ...img, dpi: 150 }, 150), { width: 1200, height: 600, scale: 1, recompress: true });
  assert.equal(planDownscale({ ...img, dpi: 147 }, 150).recompress, true);
  assert.equal(planDownscale({ ...img, dpi: 146.9 }, 150), null, '%98 sınırının altı: dokunma');
  assert.equal(planDownscale({ ...img, dpi: 96 }, 150), null);
  // özel (yüksek) eşik: hedef ile eşik arası bırakılır
  assert.equal(planDownscale({ ...img, dpi: 230 }, 150, 300), null);
  assert.equal(planDownscale({ ...img, dpi: 350 }, 150, 300).width, 514);
});

test('parsePlacements: q/Q/cm, metin dizgileri, satır içi resim', () => {
  const content = [
    'q 100 0 0 50 10 20 cm /Im1 Do Q',
    'BT (fake /Im9 Do ) Tj ET',
    'q 2 0 0 2 0 0 cm 50 0 0 25 5 5 cm /Im2 Do Q',
    'BI /W 1 /H 1 /CS /G /BPC 8 ID \u0000 EI',
    '/Im3 Do',
  ].join('\n');
  const p = parsePlacements(content);
  assert.deepEqual(p.map((x) => x.name), ['Im1', 'Im2', 'Im3']);
  assert.deepEqual(nums(p[0].matrix), [100, 0, 0, 50, 10, 20]);
  assert.deepEqual(nums(p[1].matrix), [100, 0, 0, 50, 10, 10]);
  assert.deepEqual(nums(p[2].matrix), [1, 0, 0, 1, 0, 0]);
});

async function makeDoc({ withOrphan = true } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([300, 300]);
  page.drawText('Merhaba optimize', { x: 20, y: 250, size: 18, font });
  const W = 600, H = 600;
  const px = new Uint8Array(W * H * 3);
  for (let i = 0; i < px.length; i++) px[i] = (i * 31 + ((i / 7) | 0)) & 255;
  const dict = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: W, Height: H, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'FlateDecode' });
  const imgRef = doc.context.register(PDFRawStream.of(dict, deflateSync(px, { level: 1 })));
  // maskeli resim: atlanmalı
  const maskDict = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: 4, Height: 4, BitsPerComponent: 8, ColorSpace: 'DeviceGray', Filter: 'FlateDecode' });
  const smask = doc.context.register(PDFRawStream.of(maskDict, deflateSync(new Uint8Array(16)))) ;
  const dict2 = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: 400, Height: 400, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'FlateDecode', SMask: smask });
  const img2 = doc.context.register(PDFRawStream.of(dict2, deflateSync(new Uint8Array(400 * 400 * 3), { level: 1 })));
  const res = page.node.normalizedEntries().Resources;
  const xo = doc.context.obj({ Im1: imgRef, Im2: img2 });
  res.set(PDFName.of('XObject'), xo);
  const ops = 'q 100 0 0 100 20 20 cm /Im1 Do Q q 50 0 0 50 240 240 cm /Im2 Do Q\n';
  const cs = doc.context.stream(ops);
  page.node.Contents().push(doc.context.register(cs));
  if (withOrphan) {
    doc.context.register(doc.context.stream(new Uint8Array(20000).map((_, i) => (i * 13) & 255)));
    const thumb = doc.context.register(doc.context.stream(new Uint8Array(5000).map((_, i) => (i * 17) & 255)));
    page.node.set(PDFName.of('Thumb'), thumb);
  }
  return doc;
}

const fakeEncoder = async ({ targetWidth, targetHeight, channels }) => ({
  bytes: new Uint8Array(2000).fill(7), width: targetWidth, height: targetHeight, channels,
});

function pageText(bytes) {
  const d = mupdf.Document.openDocument(bytes, 'application/pdf');
  return { pages: d.countPages(), text: d.loadPage(0).toStructuredText().asText() };
}

test('classifyImage: riskli resimler atlanır', async () => {
  const doc = await makeDoc({ withOrphan: false });
  const kinds = [];
  for (const [, o] of doc.context.enumerateIndirectObjects()) {
    if (o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')) kinds.push(classifyImage(o.dict, doc.context));
  }
  assert.ok(kinds.some((k) => k.ok && k.kind === 'flate' && k.channels === 3));
  assert.ok(kinds.some((k) => !k.ok && k.reason === 'smask'));
});

test('removeOrphans: erişilemeyen nesneyi siler, erişilebilenleri korur', async () => {
  const doc = await makeDoc();
  const before = [...doc.context.enumerateIndirectObjects()].length;
  const removed = removeOrphans(doc.context);
  assert.ok(removed >= 1);
  assert.equal([...doc.context.enumerateIndirectObjects()].length, before - removed);
  assert.ok(reachableRefs(doc.context).size > 0);
});

test('motor: boyut azalır, sayfa ve metin aynı, yeniden açılır', async () => {
  const source = await (await makeDoc()).save();
  const seen = [];
  const r = await optimizeDocument(source, { level: 'balanced', resimYenidenKodla: fakeEncoder, onProgress: (p) => seen.push(p.phase) });
  assert.equal(r.reason, null);
  assert.ok(r.bytes && r.newSize < r.origSize / 2, `${r.origSize} -> ${r.newSize}`);
  assert.equal(r.images.replaced, 1);
  assert.equal(r.images.reasons.smask, 1);
  assert.ok(r.orphansRemoved >= 1);
  assert.equal(r.thumbsRemoved, 1);
  assert.ok(seen.includes('images') && seen.includes('save'));
  const before = pageText(source), after = pageText(r.bytes);
  assert.equal(after.pages, before.pages);
  assert.equal(after.text, before.text);
  assert.match(after.text, /Merhaba optimize/);
  const reopened = await PDFDocument.load(r.bytes);
  assert.equal(reopened.getPageCount(), 1);
  // ikinci tur: yeni dosya da sorunsuz optimize edilir/açılır
  const again = await optimizeDocument(r.bytes, { resimYenidenKodla: fakeEncoder });
  assert.ok(again.reason === 'not-smaller' || again.bytes);
});

test('motor: resim zaten hedefin altındaysa değiştirmez; encoder büyük dönerse atlar', async () => {
  const source = await (await makeDoc({ withOrphan: false })).save();
  const low = await optimizeDocument(source, { dpi: 1000, resimYenidenKodla: fakeEncoder });
  assert.equal(low.images.replaced, 0);
  assert.equal(low.images.reasons['already-small'], 1);
  const big = async ({ targetWidth, targetHeight }) => ({ bytes: new Uint8Array(5e6), width: targetWidth, height: targetHeight, channels: 3 });
  const r = await optimizeDocument(source, { resimYenidenKodla: big });
  assert.equal(r.images.reasons['not-smaller'], 1);
});

test('motor: okunamayan girdi reddedilir', async () => {
  const r = await optimizeDocument(new Uint8Array([1, 2, 3]), { resimYenidenKodla: fakeEncoder });
  assert.equal(r.bytes, null);
  assert.equal(r.reason, 'unreadable');
});

// ---- temizlik seçenekleri
const N = (k) => PDFName.of(k);

async function makeRichDoc() {
  const doc = await PDFDocument.create();
  doc.setTitle('Gizli başlık'); doc.setAuthor('Yazar Adı');
  const page = doc.addPage([300, 300]);
  const form = doc.getForm();
  const tf = form.createTextField('ad');
  tf.setText('Ayse');
  tf.addToPage(page, { x: 20, y: 20, width: 120, height: 24 });
  const ctx = doc.context;
  const note = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Text', Rect: [10, 100, 30, 120], Contents: 'not' }));
  const fileSpec = ctx.register(ctx.obj({ Type: 'Filespec', F: 'ek.txt', EF: { F: ctx.register(ctx.stream(new Uint8Array(3000).fill(65))) } }));
  const attach = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'FileAttachment', Rect: [40, 100, 60, 120], FS: fileSpec }));
  const link = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [70, 100, 90, 120] }));
  const annots = page.node.Annots();
  annots.push(note); annots.push(attach); annots.push(link);
  // yer imi
  const outItem = ctx.nextRef();
  const outlines = ctx.register(ctx.obj({ Type: 'Outlines', First: outItem, Last: outItem, Count: 1 }));
  ctx.assign(outItem, ctx.obj({ Title: 'Bölüm', Parent: outlines, Dest: [page.ref, 'Fit'] }));
  doc.catalog.set(N('Outlines'), outlines);
  // JavaScript ve ekler
  const js = ctx.register(ctx.obj({ S: 'JavaScript', JS: 'app.alert(1)' }));
  const names = ctx.obj({
    JavaScript: ctx.obj({ Names: ['a', js] }),
    EmbeddedFiles: ctx.obj({ Names: [ctx.obj('ek.txt') , fileSpec] }),
  });
  doc.catalog.set(N('Names'), names);
  doc.catalog.set(N('OpenAction'), js);
  doc.catalog.set(N('Metadata'), ctx.register(ctx.stream('<x:xmpmeta/>', { Type: 'Metadata', Subtype: 'XML' })));
  return doc;
}

const NONE = { thumbnails: false, orphans: false, metadata: false, annotations: false, bookmarks: false, javascript: false, attachments: false };
async function run(cleanup, extra = {}) {
  const src = await (await makeRichDoc()).save();
  const r = await optimizeDocument(src, { cleanup: { ...NONE, ...cleanup }, objectStreams: false, ...extra });
  const out = r.bytes ?? src; // kazanç yoksa kaynak: özellik yine de denetlenebilir
  return { r, doc: await PDFDocument.load(out, { updateMetadata: false }), forced: !r.bytes };
}
async function runForced(cleanup) {
  // Her seçenek tek başına küçültmeyebilir: temizlenmiş belgeyi doğrudan almak için orphans açık.
  const src = await (await makeRichDoc()).save();
  const r = await optimizeDocument(src, { cleanup: { ...NONE, orphans: true, ...cleanup }, objectStreams: true });
  assert.ok(r.bytes, `kazanç beklenir: ${r.reason}`);
  return { r, doc: await PDFDocument.load(r.bytes, { updateMetadata: false }) };
}
const annotSubtypes = (doc) => {
  const a = doc.getPage(0).node.Annots();
  return a ? a.asArray().map((x) => doc.context.lookup(x).get(N('Subtype')).decodeText()) : [];
};

test('temizlik: hepsi kapalıyken hiçbir şey kaybolmaz', async () => {
  const { doc } = await run({});
  assert.ok(doc.catalog.get(N('Outlines')));
  assert.ok(doc.catalog.get(N('OpenAction')));
  assert.ok(doc.catalog.get(N('Metadata')));
  assert.equal(doc.getTitle(), 'Gizli başlık');
  assert.deepEqual(annotSubtypes(doc).sort(), ['FileAttachment', 'Link', 'Text', 'Widget']);
});

test('temizlik: yer imleri', async () => {
  const { doc } = await runForced({ bookmarks: true });
  assert.equal(doc.catalog.get(N('Outlines')), undefined);
  assert.ok(doc.catalog.get(N('Names')));
});

test('temizlik: JavaScript (OpenAction, adlar, alan eylemleri); form alanları kalır', async () => {
  const { doc } = await runForced({ javascript: true });
  assert.equal(doc.catalog.get(N('OpenAction')), undefined);
  assert.equal(doc.context.lookup(doc.catalog.get(N('Names'))).get(N('JavaScript')), undefined);
  assert.ok(doc.context.lookup(doc.catalog.get(N('Names'))).get(N('EmbeddedFiles')), 'ekler dokunulmadı');
  assert.equal(doc.getForm().getTextField('ad').getText(), 'Ayse');
});

test('temizlik: gömülü dosyalar ve FileAttachment açıklamaları', async () => {
  const { r, doc } = await runForced({ attachments: true });
  assert.equal(doc.context.lookup(doc.catalog.get(N('Names'))).get(N('EmbeddedFiles')), undefined);
  assert.ok(!annotSubtypes(doc).includes('FileAttachment'));
  assert.ok(annotSubtypes(doc).includes('Text'), 'diğer açıklamalar kalır');
  assert.ok(r.cleaned.attachments >= 2);
});

test('temizlik: meta veri (Info + XMP)', async () => {
  const { doc } = await runForced({ metadata: true });
  assert.equal(doc.getTitle(), undefined);
  assert.equal(doc.getAuthor(), undefined);
  assert.equal(doc.catalog.get(N('Metadata')), undefined);
});

test('temizlik: açıklamalar silinir, form alanı (widget) korunur', async () => {
  const { doc } = await runForced({ annotations: true });
  assert.deepEqual(annotSubtypes(doc), ['Widget']);
  const f = doc.getForm().getTextField('ad');
  assert.equal(f.getText(), 'Ayse');
  assert.equal(doc.getForm().getFields().length, 1);
});

test('temizlik: kullanılmayan nesneler seçenekle kapatılabilir', async () => {
  const src = await (await makeDoc()).save();
  const on = await optimizeDocument(src, { cleanup: { ...NONE, orphans: true }, resimYenidenKodla: fakeEncoder });
  const off = await optimizeDocument(src, { cleanup: { ...NONE }, resimYenidenKodla: fakeEncoder });
  assert.ok(on.orphansRemoved >= 1);
  assert.equal(off.orphansRemoved, 0);
  assert.ok(on.newSize < off.newSize);
  const thumbOn = await optimizeDocument(src, { cleanup: { ...NONE, thumbnails: true }, resimYenidenKodla: fakeEncoder });
  assert.equal(thumbOn.thumbsRemoved, 1);
  assert.equal(off.thumbsRemoved, 0);
});

test('resim seçenekleri: eşik, küçük resim, küçülmüyorsa bırak, nesne akışı', async () => {
  const src = await (await makeDoc({ withOrphan: false })).save();
  const high = await optimizeDocument(src, { images: { dpi: 150, threshold: 1000 }, resimYenidenKodla: fakeEncoder });
  assert.equal(high.images.replaced, 0);
  const tiny = await optimizeDocument(src, { images: { dpi: 150, minPixels: 5000 }, resimYenidenKodla: fakeEncoder });
  assert.equal(tiny.images.reasons.tiny, 2);
  const big = async ({ targetWidth, targetHeight }) => ({ bytes: new Uint8Array(5e6), width: targetWidth, height: targetHeight, channels: 3 });
  const forced = await optimizeDocument(src, { images: { keepIfNotSmaller: false }, resimYenidenKodla: big });
  assert.equal(forced.images.replaced, 1);
  const plain = await optimizeDocument(src, { objectStreams: false, resimYenidenKodla: fakeEncoder });
  assert.ok(plain.bytes);
  assert.ok(!Buffer.from(plain.bytes).includes('/ObjStm'));
  const packed = await optimizeDocument(src, { objectStreams: true, resimYenidenKodla: fakeEncoder });
  assert.ok(Buffer.from(packed.bytes).includes('/ObjStm'));
});

// ------------------------------------------------- predictor, eşik, parça birleştirme

const setContent = (doc, page, text) => page.node.set(PDFName.of('Contents'), doc.context.register(doc.context.stream(text)));

const pngRows = (rows, rowBytes, types) => {
  // rows: gerçek veri; her satır `types[r]` süzgeciyle kodlanır
  const bpp = 3;
  const out = new Uint8Array(rows.length * (rowBytes + 1));
  for (let r = 0; r < rows.length; r++) {
    const t = types[r % types.length];
    out[r * (rowBytes + 1)] = t;
    for (let i = 0; i < rowBytes; i++) {
      const x = rows[r][i];
      const a = i >= bpp ? rows[r][i - bpp] : 0, b = r ? rows[r - 1][i] : 0, c = r && i >= bpp ? rows[r - 1][i - bpp] : 0;
      let pred = 0;
      if (t === 1) pred = a; else if (t === 2) pred = b; else if (t === 3) pred = (a + b) >> 1;
      else if (t === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[r * (rowBytes + 1) + 1 + i] = (x - pred) & 255;
    }
  }
  return out;
};

test('undoPredictor: PNG süzgeçleri 0-4 ve TIFF 2', () => {
  const W = 5, rowBytes = W * 3;
  const rows = [];
  for (let r = 0; r < 10; r++) rows.push(Uint8Array.from({ length: rowBytes }, (_, i) => (i * 37 + r * 91 + ((i * r) % 7)) & 255));
  const encoded = pngRows(rows, rowBytes, [0, 1, 2, 3, 4]);
  const back = undoPredictor(encoded, { predictor: 15, colors: 3, columns: W });
  assert.deepEqual([...back], rows.flatMap((r) => [...r]));
  // TIFF
  const tiff = new Uint8Array(rowBytes * 2);
  rows.slice(0, 2).forEach((r, k) => { for (let i = 0; i < rowBytes; i++) tiff[k * rowBytes + i] = (r[i] - (i >= 3 ? r[i - 3] : 0)) & 255; });
  assert.deepEqual([...undoPredictor(tiff, { predictor: 2, colors: 3, columns: W })], rows.slice(0, 2).flatMap((r) => [...r]));
  assert.equal(undoPredictor(new Uint8Array(7), { predictor: 15, colors: 3, columns: W }), null, 'satır uzunluğu uymuyor');
  assert.equal(undoPredictor(Uint8Array.of(9, 1, 2, 3), { predictor: 15, colors: 3, columns: 1 }), null, 'bilinmeyen süzgeç');
  const same = Uint8Array.of(1, 2, 3);
  assert.equal(undoPredictor(same, { predictor: 1 }), same);
});

test('motor: PNG predictor\'lı Flate resim «size» ile atlanmaz, çözülüp yeniden kodlanır', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 300]);
  const W = 300, H = 300, rowBytes = W * 3;
  const rows = Array.from({ length: H }, (_, r) => Uint8Array.from({ length: rowBytes }, (_, i) => (i * 5 + r * 3) & 255));
  const dict = doc.context.obj({
    Type: 'XObject', Subtype: 'Image', Width: W, Height: H, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'FlateDecode',
    DecodeParms: { Predictor: 15, Colors: 3, Columns: W },
  });
  const ref = doc.context.register(PDFRawStream.of(dict, deflateSync(pngRows(rows, rowBytes, [1, 2, 4]), { level: 1 })));
  page.node.set(PDFName.of('Resources'), doc.context.obj({ XObject: doc.context.obj({ Im1: ref }) }));
  setContent(doc, page, 'q 72 0 0 72 10 10 cm /Im1 Do Q\n');
  const stream = doc.context.lookup(ref);
  const info = classifyImage(stream.dict, doc.context);
  const decoded = decodeImageData(stream, info, doc.context);
  assert.deepEqual([...decoded], rows.flatMap((r) => [...r]));
  let got = null;
  const enc = async (req) => { got = req; return { bytes: new Uint8Array(500).fill(3), width: req.targetWidth, height: req.targetHeight, channels: 3 }; };
  const r = await optimizeDocument(await doc.save(), { dpi: 72, cleanup: false, resimYenidenKodla: enc });
  assert.equal(r.images.replaced, 1);
  assert.equal(r.images.reasons.size, undefined);
  assert.equal(got.data.length, W * H * 3);
});

test('motor: hedefe eşit JPEG aynı boyutta yeniden kodlanır; yalnız küçülürse yazılır', async () => {
  const build = async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([300, 300]);
    const dict = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: 300, Height: 300, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'DCTDecode' });
    const ref = doc.context.register(PDFRawStream.of(dict, new Uint8Array(40000).map((_, i) => (i * 7) & 255)));
    page.node.set(PDFName.of('Resources'), doc.context.obj({ XObject: doc.context.obj({ Im1: ref }) }));
    // 300 px / (72 pt) = 300 dpi
    setContent(doc, page, 'q 72 0 0 72 10 10 cm /Im1 Do Q\n');
    return doc.save();
  };
  const src = await build();
  let req = null;
  const small = async (r) => { req = r; return { bytes: new Uint8Array(3000), width: r.targetWidth, height: r.targetHeight, channels: 3 }; };
  const r = await optimizeDocument(src, { dpi: 300, cleanup: false, resimYenidenKodla: small });
  assert.equal(r.images.replaced, 1);
  assert.equal(req.targetWidth, 300);
  assert.equal(req.kind, 'jpeg');
  const big = async (r2) => ({ bytes: new Uint8Array(90000), width: r2.targetWidth, height: r2.targetHeight, channels: 3 });
  const r2 = await optimizeDocument(src, { dpi: 300, cleanup: false, resimYenidenKodla: big });
  assert.equal(r2.images.replaced, 0);
  assert.equal(r2.images.reasons['not-smaller'], 1);
  const r3 = await optimizeDocument(src, { dpi: 350, cleanup: false, resimYenidenKodla: small });
  assert.equal(r3.images.reasons['already-small'], 1, '%98 sınırının altı: dokunma');
});

test('scanOperators/findImageStatements: yalnız tam kalıp', () => {
  const s = 'q 0.1 0 0 0.1 0 0 cm\nq 10 0 0 20 5 6 cm /A Do Q\nq 1 0 0 1 0 0 cm /B Do 3 w Q\nq 2 0 0 2 0 0 cm /C Do Q\nQ';
  const st = findImageStatements(scanOperators(s));
  assert.deepEqual(st.map((x) => x.name), ['A', 'C']);
  assert.deepEqual(nums(st[0].outer), [0.1, 0, 0, 0.1, 0, 0]);
  assert.equal(s.slice(st[0].start, st[0].end), 'q 10 0 0 20 5 6 cm /A Do Q');
});

test('findTileGroups: döndürülmüş bitişik şeritler tek grup; boşluk, uyumsuz ızgara ve tek parça birleşmez', () => {
  const outer = [0.1, 0, 0, 0.1, 0, 0];
  const t = (e, f, w, key = 'k') => ({ matrix: [0, 2269.2, -w, 0, e, f], outer, key });
  // 3 bitişik şerit: x aralıkları [3951.6,4659.6] [4659.6,5367.6] [5367.6,5653.2]
  const g = findTileGroups([t(4659.6, 680.3, 708), t(5367.6, 680.3, 708), t(5653.2, 680.3, 285.6)]);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].members.slice().sort(), [0, 1, 2]);
  assert.ok(Math.abs(g[0].width - 2269.2) < 1e-6 && Math.abs(g[0].height - 1701.6) < 1e-6);
  // birleşik matris: aynı yön, birleşik uzunluk
  assert.ok(Math.abs(g[0].matrix[2] + 1701.6) < 1e-6);
  assert.ok(Math.abs(g[0].matrix[4] - 5653.2) < 1e-6 && Math.abs(g[0].matrix[5] - 680.3) < 1e-6);
  // 12,6 pt boşluklu gruplar ayrı kalır (tek parçalık bileşen birleşmez)
  assert.equal(findTileGroups([t(4659.6, 680.3, 708), t(5367.6 + 126, 680.3, 708)]).length, 0);
  // renk uzayı anahtarı farklı: birleşmez
  assert.equal(findTileGroups([t(4659.6, 680.3, 708), t(5367.6, 680.3, 708, 'z')]).length, 0);
  // L biçimli (dikdörtgen olmayan) bütün: birleşmez
  const upright = (e, f, w, h) => ({ matrix: [w, 0, 0, h, e, f], outer: [1, 0, 0, 1, 0, 0], key: 'k' });
  assert.equal(findTileGroups([upright(0, 0, 100, 50), upright(100, 0, 100, 50), upright(0, 50, 100, 50)]).length, 0);
  // 2x2 ızgara: birleşir
  const grid = findTileGroups([upright(0, 0, 100, 50), upright(100, 0, 100, 50), upright(0, 50, 100, 50), upright(100, 50, 100, 50)]);
  assert.equal(grid.length, 1);
  assert.deepEqual(nums(grid[0].matrix), [200, 0, 0, 100, 0, 0]);
  // üst üste binen: birleşmez
  assert.equal(findTileGroups([upright(0, 0, 100, 50), upright(40, 0, 100, 50)]).length, 0);
});

async function makeTileDoc({ mask = false, gap = false, shared = false } = {}) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 400]);
  const page2 = shared ? doc.addPage([400, 400]) : null;
  const xo = {};
  const lines = ['q 0.1 0 0 0.1 0 0 cm'];
  const widths = [708, 708, 285.6];
  let x = 4000;
  for (let k = 0; k < 3; k++) {
    const px = 1600, py = Math.round(widths[k] / 3.54);
    const dict = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: px, Height: py, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'DCTDecode' });
    if (mask && k === 1) {
      const sm = doc.context.register(PDFRawStream.of(doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: 2, Height: 2, BitsPerComponent: 8, ColorSpace: 'DeviceGray', Filter: 'FlateDecode' }), deflateSync(new Uint8Array(4))));
      dict.set(PDFName.of('SMask'), sm);
    }
    const ref = doc.context.register(PDFRawStream.of(dict, new Uint8Array(6000).fill(k + 1)));
    xo[`R${k}`] = ref;
    x += widths[k] + (gap && k === 2 ? 126 : 0);
    lines.push(`q 0 2269.2 -${widths[k]} 0 ${x} 680.305 cm`, `/R${k} Do`, 'Q');
  }
  lines.push('Q', '');
  page.node.set(PDFName.of('Resources'), doc.context.obj({ XObject: doc.context.obj(xo) }));
  setContent(doc, page, lines.join('\n'));
  if (page2) {
    page2.node.set(PDFName.of('Resources'), doc.context.obj({ XObject: doc.context.obj({ R0: xo.R0 }) }));
    setContent(doc, page2, 'q 10 0 0 10 0 0 cm /R0 Do Q\n');
  }
  return doc.save();
}

const mergeEncoder = (calls) => async (req) => { calls.push(req); return { bytes: new Uint8Array(1500).fill(5), width: req.width, height: req.height, channels: 3 }; };
const noSingle = async ({ targetWidth, targetHeight }) => ({ bytes: new Uint8Array(100000), width: targetWidth, height: targetHeight, channels: 3 });

async function pageDo(bytes) {
  const d = await PDFDocument.load(bytes);
  return d.getPages().map((page) => {
    const c = page.node.Contents();
    const streams = c instanceof PDFArray ? c.asArray().map((r) => d.context.lookup(r)) : [c];
    return streams.map((st) => Buffer.from(decodePDFRawStream(st).decode()).toString('latin1')).join('\n');
  });
}

test('parça birleştirme: üç bitişik şerit tek resme iner, içerik akışı yeniden yazılır', async () => {
  const src = await makeTileDoc();
  const calls = [];
  const r = await optimizeDocument(src, { dpi: 150, resimYenidenKodla: noSingle, resimBirlestir: mergeEncoder(calls) });
  assert.equal(r.images.merged, 1);
  assert.equal(r.images.mergedTiles, 3);
  assert.equal(calls.length, 1);
  const tiles = calls[0].tiles;
  assert.equal(tiles.length, 3);
  // şeritler resmin yükseklik ekseninde art arda dizilir: boşluksuz, örtüşmesiz
  assert.equal(tiles.reduce((n, t) => n + t.dh, 0), calls[0].height);
  assert.ok(tiles.every((t) => t.dx === 0 && t.dw === calls[0].width));
  const sorted = tiles.slice().sort((p, q) => p.dy - q.dy);
  sorted.forEach((t, k) => assert.equal(t.dy, k ? sorted[k - 1].dy + sorted[k - 1].dh : 0));
  // içerik: tek Do kaldı
  const d = await PDFDocument.load(r.bytes);
  const content = (await pageDo(r.bytes))[0];
  assert.equal((content.match(/\bDo\b/g) || []).length, 1);
  assert.match(content, /\/Tm1 Do/);
  const images = [...d.context.enumerateIndirectObjects()].filter(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
  assert.equal(images.length, 1, 'parçalar silindi');
  // mupdf ile açılır
  assert.equal(mupdf.Document.openDocument(r.bytes, 'application/pdf').countPages(), 1);
});

test('parça birleştirme: kapalıysa, boşluk varsa, maske varsa, başka sayfada da kullanılıyorsa dokunmaz', async () => {
  const calls = [];
  const off = await optimizeDocument(await makeTileDoc(), { images: { mergeTiles: false }, resimYenidenKodla: noSingle, resimBirlestir: mergeEncoder(calls) });
  assert.equal(off.images.merged, 0);
  const gap = await optimizeDocument(await makeTileDoc({ gap: true }), { resimYenidenKodla: noSingle, resimBirlestir: mergeEncoder(calls) });
  assert.equal(gap.images.merged, 1, 'son parça ayrık: yalnız bitişik iki parça birleşir');
  assert.equal(gap.images.mergedTiles, 2);
  const masked = await optimizeDocument(await makeTileDoc({ mask: true }), { resimYenidenKodla: noSingle, resimBirlestir: mergeEncoder(calls) });
  assert.equal(masked.images.merged, 0, 'maskeli parçaya dokunulmaz; kalan iki parça bitişik değil');
  const shared = await optimizeDocument(await makeTileDoc({ shared: true }), { resimYenidenKodla: noSingle, resimBirlestir: mergeEncoder(calls) });
  assert.equal(shared.images.merged, 1, 'başka sayfada da kullanılan parçaya dokunulmaz; kalan iki parça birleşir');
  assert.equal(shared.images.mergedTiles, 2);
  assert.match((await pageDo(shared.bytes))[0], /\/R0 Do/);
  const none = await optimizeDocument(await makeTileDoc(), { resimYenidenKodla: noSingle });
  assert.equal(none.images.merged, 0, 'birleştirici yoksa atlanır');
});

test('parça birleştirme: birleşik resim küçülmüyorsa özgünler kalır', async () => {
  const bigMerge = async (req) => ({ bytes: new Uint8Array(500000), width: req.width, height: req.height, channels: 3 });
  const r = await optimizeDocument(await makeTileDoc(), { resimYenidenKodla: noSingle, resimBirlestir: bigMerge });
  assert.equal(r.images.merged, 0);
  assert.equal(r.images.mergeSkipped, 1);
});

// Turkish stamps through the real saver and loader: the appearance shows
// İ Ğ Ş ı ğ ş (not I G S ...), as any reader extracts it, and the stamp comes
// back with its own name and text. English stamps stay as they were.

import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument, PDFName } from 'pdf-lib';
import { leegBlad, opslaan, laad, woordenboeken } from './rondgang.testhulp.mjs';
import { BUILT_IN_STAMPS } from '../annotations/stamp-defaults.js';
import {
  BUILTIN_DYNAMIC_TEMPLATES, createDynamicStamp, applyDynamicStampToAnnotation,
} from '../annotations/dynamic-stamp.js';
import { naturalStampSize } from '../annotations/dynamic-stamp-layout.js';

const CTX = { now: new Date(2026, 9, 28, 9, 5), locale: 'tr', user: 'Ayşe Işık', page: 1, pages: 3, filename: 'plan.pdf', title: '' };

function metinStempel(naam) {
  const s = BUILT_IN_STAMPS.find((x) => x.name === naam);
  return {
    id: `s-${naam}`, type: 'stamp', page: 1, x: 100, y: 100, width: 220, height: 50, rotation: 0, opacity: 0.85,
    author: 'Ayşe', locked: false, readOnly: false, printable: true,
    stampName: s.name, stampText: s.text, stampColor: s.color, color: s.color, strokeColor: s.color,
  };
}

function dinamikStempel(id, given = {}) {
  const t = BUILTIN_DYNAMIC_TEMPLATES.find((x) => x.id === id);
  const ds = createDynamicStamp(t, CTX, given);
  return applyDynamicStampToAnnotation({
    id: `d-${id}`, type: 'stamp', page: 1, x: 120, y: 300, ...naturalStampSize(ds.template, ds.values),
    rotation: 0, opacity: 1, author: 'Ayşe', locked: false, readOnly: false, printable: true, dynamicStamp: ds,
  });
}

async function apTekst(bytes) {
  const doc = await PDFDocument.load(bytes);
  const ctx = doc.context;
  const annots = doc.getPage(0).node.Annots()?.asArray() || [];
  const sayfalar = [];
  for (const ref of annots) {
    const dict = ctx.lookup(ref);
    if (dict.get(PDFName.of('Subtype'))?.toString() !== '/Stamp') continue;
    const n = ctx.lookup(dict.get(PDFName.of('AP'))).get(PDFName.of('N'));
    const blad = doc.addPage([600, 400]);
    blad.node.set(PDFName.of('Resources'), ctx.obj({ XObject: ctx.obj({ S0: n }) }));
    blad.node.set(PDFName.of('Contents'), ctx.register(ctx.stream('q 1 0 0 1 20 20 cm /S0 Do Q')));
    sayfalar.push(doc.getPageCount());
  }
  const plat = await doc.save();
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: plat, isEvalSupported: false, verbosity: 0 }).promise;
  const uit = [];
  for (const nr of sayfalar) {
    const inhoud = await (await pdf.getPage(nr)).getTextContent();
    uit.push(inhoud.items.map((i) => i.str).filter((s) => s.trim()).join('|'));
  }
  await pdf.loadingTask.destroy();
  return uit;
}

test('text stamps: Turkish letters in the appearance, name and text come back', async () => {
  const namen = ['Reddedildi', 'Gizli', 'Nihai', 'İnceleme İçin', 'Geçersiz', 'Olduğu Gibi', 'Revize Edildi'];
  const bytes = await opslaan(await leegBlad(), namen.map(metinStempel));
  const teksten = await apTekst(bytes);
  assert.deepEqual(teksten, ['REDDEDİLDİ', 'GİZLİ', 'NİHAİ', 'İNCELEME İÇİN', 'GEÇERSİZ', 'OLDUĞU GİBİ', 'REVİZE EDİLDİ']);
  const terug = await laad(bytes);
  const stempels = terug.filter((a) => a.type === 'stamp');
  assert.deepEqual(stempels.map((a) => a.stampText).sort(), ['REDDEDİLDİ', 'GİZLİ', 'NİHAİ', 'İNCELEME İÇİN', 'GEÇERSİZ', 'OLDUĞU GİBİ', 'REVİZE EDİLDİ'].sort());
  assert.deepEqual(stempels.map((a) => a.stampName).sort(), [...namen].sort());
});

test('English stamps: appearance and encoding as before (no /Differences)', async () => {
  const bytes = await opslaan(await leegBlad(), [metinStempel('Approved'), metinStempel('For Review')]);
  assert.deepEqual(await apTekst(bytes), ['APPROVED', 'FOR REVIEW']);
  const doc = await PDFDocument.load(bytes);
  assert.ok(!Buffer.from(bytes).toString('latin1').includes('Differences'), 'no encoding changes for English text');
  assert.ok(doc.getPageCount() >= 1);
  const terug = (await laad(bytes)).filter((a) => a.type === 'stamp');
  assert.deepEqual(terug.map((a) => a.stampName).sort(), ['Approved', 'For Review']);
  const { dict } = (await woordenboeken(bytes)).find(({ dict: d }) => d.get(PDFName.of('Subtype'))?.toString() === '/Stamp');
  assert.ok(dict.get(PDFName.of('OPS_StampName')));
});

test('Turkish templates with fields: appearance with the right letters, template comes back', async () => {
  const bytes = await opslaan(await leegBlad(), [
    dinamikStempel('builtin-tr-reviewed'),
    dinamikStempel('builtin-tr-received'),
    dinamikStempel('builtin-tr-approved-by', { Onaylayan: 'Gülşen Öztürk', 'Proje no': 'P-İ1' }),
  ]);
  const [a, b, c] = await apTekst(bytes);
  assert.ok(a.startsWith('İNCELENDİ|'), a);
  assert.ok(a.includes('Ayşe Işık'), a);
  assert.ok(b.startsWith('TESLİM ALINDI|'), b);
  assert.equal(c, ['ONAYLANDI', 'Onaylayan: Gülşen Öztürk', 'Proje no: P-İ1', 'Tarih: 28.10.2026'].join('|'));
  const terug = (await laad(bytes)).filter((x) => x.dynamicStamp);
  assert.equal(terug.length, 3);
  assert.ok(terug.some((x) => x.dynamicStamp.template.name === 'Onaylayan' && x.dynamicStamp.values['Proje no'] === 'P-İ1'));
});

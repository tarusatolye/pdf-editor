// Turkish stamp set: capitals, key mapping, old (English) identities kept,
// order per UI language.

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILT_IN_STAMPS, BUILT_IN_STAMPS_EN, BUILT_IN_STAMPS_TR, trBuyukHarf, stempelTaal, stempelNaamNaarTekst,
} from './stamp-defaults.js';
import { BUILTIN_DYNAMIC_TEMPLATES, BUILTIN_DYNAMIC_TEMPLATES_EN, BUILTIN_DYNAMIC_TEMPLATES_TR } from './dynamic-stamp.js';
import { stempelKiezerInhoud, taalGroepen, sjablonenVoorTaal } from './stamp-picker-filter.js';
import { eigenTekststempel, tekststempelKleur } from '../pdf/loader/stempel-tekst.js';
import { heeftTurksTeken, turksNaarBasis, winAnsiLiteralTr } from '../pdf/saver/pdf-text.js';
import { winAnsiLiteral } from '../pdf/saver/pdf-text.js';

test('Turkish capitals: i -> İ, ı -> I', () => {
  assert.equal(trBuyukHarf('reddedildi'), 'REDDEDİLDİ');
  assert.equal(trBuyukHarf('ılık'), 'ILIK');
  assert.equal(trBuyukHarf('olduğu gibi şçöü'), 'OLDUĞU GİBİ ŞÇÖÜ');
  assert.equal(stempelTaal('tr'), 'tr');
  assert.equal(stempelTaal('tr-TR'), 'tr');
  assert.equal(stempelTaal('en'), 'en');
  assert.equal(stempelTaal(undefined), 'en');
});

test('the ten Turkish stamps: right text and the colour of their English counterpart', () => {
  const verwacht = ['ONAYLANDI', 'REDDEDİLDİ', 'TASLAK', 'GİZLİ', 'NİHAİ', 'İNCELEME İÇİN',
    'ONAYLANMADI', 'GEÇERSİZ', 'OLDUĞU GİBİ', 'REVİZE EDİLDİ'];
  assert.deepEqual(BUILT_IN_STAMPS_TR.map((s) => s.text), verwacht);
  for (const s of BUILT_IN_STAMPS_TR) assert.equal(s.text, trBuyukHarf(s.name), s.name);
  assert.equal(BUILT_IN_STAMPS_TR.length, BUILT_IN_STAMPS_EN.length);
  BUILT_IN_STAMPS_TR.forEach((s, i) => assert.equal(s.color, BUILT_IN_STAMPS_EN[i].color, s.name));
});

test('old English identities are unchanged; new names do not collide', () => {
  assert.deepEqual(BUILT_IN_STAMPS_EN.map((s) => [s.name, s.text]), [
    ['Approved', 'APPROVED'], ['Rejected', 'REJECTED'], ['Draft', 'DRAFT'], ['Confidential', 'CONFIDENTIAL'],
    ['Final', 'FINAL'], ['For Review', 'FOR REVIEW'], ['Not Approved', 'NOT APPROVED'], ['Void', 'VOID'],
    ['As Is', 'AS IS'], ['Revised', 'REVISED'],
  ]);
  assert.deepEqual(BUILT_IN_STAMPS.slice(0, 10).map((s) => s.name), BUILT_IN_STAMPS_EN.map((s) => s.name));
  assert.equal(new Set(BUILT_IN_STAMPS.map((s) => s.name)).size, 20);
  const ids = BUILTIN_DYNAMIC_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, 8);
  assert.deepEqual(ids.slice(0, 4), ['builtin-approved-dated', 'builtin-received', 'builtin-reviewed', 'builtin-approved-by']);
  assert.deepEqual(BUILTIN_DYNAMIC_TEMPLATES_EN.map((t) => t.name), ['Approved (date, user)', 'Received', 'Reviewed', 'Approved by']);
});

test('Turkish templates: names, labels and colours', () => {
  assert.deepEqual(BUILTIN_DYNAMIC_TEMPLATES_TR.map((t) => t.name), ['Onaylandı (tarih, kullanıcı)', 'Teslim alındı', 'İncelendi', 'Onaylayan']);
  BUILTIN_DYNAMIC_TEMPLATES_TR.forEach((t, i) => {
    const en = BUILTIN_DYNAMIC_TEMPLATES_EN[i];
    assert.equal(t.color, en.color);
    assert.equal(t.border, en.border);
    assert.equal(t.lines.length, en.lines.length);
    assert.equal(t.lang, 'tr');
    assert.equal(t.scope, 'builtin');
    assert.ok(t.id.startsWith('builtin-tr-'));
  });
  assert.deepEqual(BUILTIN_DYNAMIC_TEMPLATES_TR[3].lines.map((l) => l.text),
    ['ONAYLANDI', 'Onaylayan: {Onaylayan}', 'Proje no: {Proje no}', 'Tarih: {date}']);
  assert.deepEqual(BUILTIN_DYNAMIC_TEMPLATES_TR.map((t) => t.lines[0].text),
    ['ONAYLANDI', 'TESLİM ALINDI', 'İNCELENDİ', 'ONAYLANDI']);
});

test('loading an old file: names map to text and colour, Turkish ones too', () => {
  assert.deepEqual(eigenTekststempel({ stampName: 'Approved', beeldBron: null }), { stampText: 'APPROVED' });
  assert.deepEqual(eigenTekststempel({ stampName: 'Reddedildi', beeldBron: null }), { stampText: 'REDDEDİLDİ' });
  assert.equal(tekststempelKleur({ stampName: 'Revize Edildi' }), '#8b5cf6');
  assert.equal(tekststempelKleur({ stampName: 'Revised' }), '#8b5cf6');
  assert.equal(stempelNaamNaarTekst('İnceleme İçin'), 'İNCELEME İÇİN');
  assert.equal(stempelNaamNaarTekst('Confidential'), 'CONFIDENTIAL');
  assert.equal(stempelNaamNaarTekst('Whatever'), 'WHATEVER');
});

test('picker content per language: Turkish first in Turkish, English only in English', () => {
  const sjablonen = [
    ...BUILTIN_DYNAMIC_TEMPLATES.map((t) => ({ ...t })),
    { id: 'p1', name: 'Mine', scope: 'personal' },
  ];
  const tr = stempelKiezerInhoud({ builtInStamps: BUILT_IN_STAMPS, templates: sjablonen, taal: 'tr' });
  assert.equal(tr.builtInStamps.length, 20);
  assert.equal(tr.builtInStamps[0].name, 'Onaylandı');
  assert.equal(tr.builtInStamps[10].name, 'Approved');
  assert.deepEqual(tr.templates.map((t) => t.id).slice(0, 3), ['builtin-tr-approved-dated', 'builtin-tr-received', 'builtin-tr-reviewed']);
  assert.equal(tr.templates[4].id, 'builtin-approved-dated');
  assert.equal(tr.templates.at(-1).id, 'p1');
  assert.equal(tr.templates.length, 9);

  const en = stempelKiezerInhoud({ builtInStamps: BUILT_IN_STAMPS, templates: sjablonen, taal: 'en' });
  assert.deepEqual(en.builtInStamps.map((s) => s.name), BUILT_IN_STAMPS_EN.map((s) => s.name));
  assert.deepEqual(en.templates.map((t) => t.id), ['builtin-approved-dated', 'builtin-received', 'builtin-reviewed', 'builtin-approved-by', 'p1']);

  assert.deepEqual(taalGroepen(tr.builtInStamps, 'tr').map((g) => [g.lang, g.stamps.length]), [['tr', 10], ['en', 10]]);
  assert.deepEqual(taalGroepen(en.builtInStamps, 'en').map((g) => [g.lang, g.stamps.length]), [['en', 10]]);
  assert.equal(sjablonenVoorTaal(sjablonen, 'en').length, 5);
});

test('"hide built-in stamps" still hides both sets', () => {
  const sjablonen = [...BUILTIN_DYNAMIC_TEMPLATES, { id: 'p1', name: 'Mine', scope: 'personal' }];
  const r = stempelKiezerInhoud({ hideBuiltIn: true, builtInStamps: BUILT_IN_STAMPS, templates: sjablonen, taal: 'tr' });
  assert.equal(r.builtInStamps.length, 0);
  assert.deepEqual(r.templates.map((t) => t.id), ['p1']);
});

test('PDF text: Turkish letters get their own code, other text is unchanged', () => {
  assert.equal(heeftTurksTeken('REDDEDİLDİ'), true);
  assert.equal(heeftTurksTeken('APPROVED ÇÖÜ'), false);
  assert.equal(turksNaarBasis('OLDUĞU GİBİ ŞıĞ'), 'OLDUGU GIBI SiG');
  assert.equal(winAnsiLiteralTr('İ'), '\\217');
  assert.equal(winAnsiLiteralTr('Ğ'), '\\201');
  assert.equal(winAnsiLiteralTr('ş'), '\\235');
  assert.equal(winAnsiLiteralTr('ı'), '\\177');
  for (const s of ['APPROVED', 'Date: 28-10-2026 (a)', 'Ö Ü É € ÇÖÜ']) {
    assert.equal(winAnsiLiteralTr(s), winAnsiLiteral(s), s);
  }
});

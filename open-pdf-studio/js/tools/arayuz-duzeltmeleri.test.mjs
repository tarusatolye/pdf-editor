// Interface-testbevindingen (tPDF): vertaalde statusmeldingen en
// typ-hints, Metin Seç in het paginamenu, focus van de notitieballon, geen
// documentsneltoetsen achter een open dialoog, en een statusbalk die niet
// breder wordt dan zijn vak. De app-bestanden laden niet in node; ze worden op
// de bron gecontroleerd.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const lees = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const json = (taal) => JSON.parse(lees(`../i18n/locales/${taal}/statusbar.json`));

const SLEUTELS = [
  'tools.parametricSymbol',
  'messages.imageAdded', 'messages.stampPlaced', 'messages.annotationPasted',
  'messages.annotationsPasted', 'messages.annotationPastedInPlace', 'messages.annotationsPastedInPlace',
  'messages.annotationCopied', 'messages.annotationsCopied', 'messages.imagePasted', 'messages.clickToPlaceStamp',
  'messages.noStampData', 'messages.stampRenderFailed', 'messages.stampNamePlaced', 'messages.stampDefaultName',
  'messages.stampImageLoadFailed', 'messages.customStampPlaced', 'messages.openPdfFirstImages', 'messages.imageAddFailed',
  'typeLength.enlarge', 'typeLength.stretch', 'typeLength.offset', 'typeLength.width',
  'typeLength.length', 'typeLength.value',
  'stickyPopup.reply', 'stickyPopup.user', 'stickyPopup.options', 'stickyPopup.locked', 'stickyPopup.unlocked',
];
const pad = (o, k) => k.split('.').reduce((a, d) => a?.[d], o);

test('nieuwe sleutels staan in tr en en, en tr is vertaald', () => {
  for (const taal of ['tr', 'en']) {
    for (const k of SLEUTELS) assert.equal(typeof pad(json(taal), k), 'string', `${taal} ${k}`);
  }
  for (const k of SLEUTELS.filter((s) => !s.startsWith('tools.'))) {
    assert.notEqual(pad(json('tr'), k), pad(json('en'), k), k);
  }
  const iconen = Object.keys(json('en').stickyPopup.icons);
  assert.deepEqual(Object.keys(json('tr').stickyPopup.icons), iconen);
  for (const i of iconen) assert.notEqual(json('tr').stickyPopup.icons[i] === undefined, true, i);
});

test('de tijdelijke aanduidingen blijven in beide talen gelijk', () => {
  for (const k of SLEUTELS.filter((s) => s.startsWith('messages.'))) {
    const vars = (s) => (s.match(/\{\{\w+\}\}/g) || []).sort().join();
    assert.equal(vars(pad(json('tr'), k)), vars(pad(json('en'), k)), k);
  }
});

test('statusmeldingen en hints gebruiken i18n, geen vaste Engelse tekst', () => {
  const eisen = {
    '../annotations/clipboard.js': [/statusbar:messages\.annotationPasted/, /statusbar:messages\.annotationsPasted'/, /annotationsPastedInPlace/],
    '../annotations/stamps.js': [/statusbar:messages\.stampPlaced/],
    '../annotations/dynamic-stamp-place.js': [/statusbar:messages\.stampPlaced/],
    '../annotations/image-drop.js': [/statusbar:messages\.imageAdded/],
    '../solid/components/TypeLengthHUD.jsx': [/statusbar:typeLength\./],
    '../solid/components/StickyNotePopup.jsx': [/stickyPopup\.reply/, /stickyPopup\.user/],
  };
  for (const [bestand, patronen] of Object.entries(eisen)) {
    const src = lees(bestand);
    for (const p of patronen) assert.match(src, p, `${bestand} ${p}`);
  }
  for (const b of ['clipboard', 'stamps', 'image-drop', 'dynamic-stamp-place']) {
    assert.doesNotMatch(lees(`../annotations/${b}.js`), /updateStatusMessage\((?:'|`)/, b);
  }
  assert.doesNotMatch(lees('../solid/components/TypeLengthHUD.jsx'), /'type (length|value|width|distance)/);
  assert.doesNotMatch(lees('../solid/components/StickyNotePopup.jsx'), />Reply</);
});

test('Metin Seç in het paginamenu kiest het selectiegereedschap met paginatekst', () => {
  const menu = lees('../solid/components/ContextMenu.jsx');
  assert.doesNotMatch(menu, /setTool\('selectText'\)/);
  assert.match(menu, /label=\{t\('page\.selectText'\)\}[^\n]*setTool\('select'\)/);
});

test('de notitieballon vraagt de focus ook na de muisdruk die hem opent', () => {
  const src = lees('../solid/components/StickyNotePopup.jsx');
  assert.match(src, /focusTextarea/);
  assert.match(src, /addEventListener\('mouseup'/);
  assert.match(src, /setTimeout\(focusTextarea/);
});

test('een open dialoog houdt documentsneltoetsen tegen', () => {
  const src = lees('./keyboard-handlers.js');
  const i = src.indexOf('if (dialoogOpen && (ctrl || e.altKey)) return;');
  assert.ok(i > 0);
  // Voor de standaardtoetsen (Ctrl+Z e.d.) en voor de gereedschapstoetsen.
  assert.ok(i < src.indexOf('return voerStandaardToetsUit(e)'));
  assert.ok(i < src.indexOf('_activeTool.onKeyDown'));
});

test('de statusmelding rechts wordt afgekapt in plaats van het midden te verschuiven', () => {
  const css = lees('../../styles/status-bar.css');
  assert.match(css, /\.status-bar-right\s*\{[^}]*min-width:\s*0[^}]*overflow:\s*hidden/);
  assert.match(css, /\.status-message-text\s*\{[^}]*text-overflow:\s*ellipsis/);
  assert.match(css, /\.status-message-text\s*\{[^}]*white-space:\s*nowrap/);
  const jsx = lees('../solid/components/StatusBar.jsx');
  assert.match(jsx, /class="status-message-text" title=/);
});

test('het veelhoek-pictogram is geen ster', () => {
  const src = lees('../solid/data/ribbonIcons.js');
  const m = src.match(/export const polygonIcon = `[^`]*?d="([^"]+)"/);
  assert.ok(m);
  // De ster had tien punten met breuken als 3.09; de zeshoek (eerste pad) heeft er zes.
  assert.ok(!m[1].includes('3.09'));
  assert.equal((m[1].match(/[MlLvVhHz]/g) || []).length, 6);
});

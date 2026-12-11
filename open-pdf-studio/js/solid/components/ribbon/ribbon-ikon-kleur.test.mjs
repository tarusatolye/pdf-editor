// Lintpictogrammen: sobere vaste set (styles/ribbon-icon-colors.css).
// Controleert: elk pictogram bestaat en gebruikt alleen klassen uit het palet,
// vaste kleuren staan alleen in de --ik-* paletvariabelen, en lichaam, accent
// en betekeniskleuren halen >= 3:1 op de lintachtergronden (donker/licht/blauw).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(hier, '../../../..');
const lees = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const kleurCss = lees('styles/ribbon-icon-colors.css');
const THEMES = lees('styles/themes.css');
const TARUS = lees('styles/tarus-red.css');

function blok(css, begin) {
  const i = css.indexOf(begin);
  assert.ok(i >= 0, `blok niet gevonden: ${begin}`);
  const a = css.indexOf('{', i);
  const b = css.indexOf('\n}', a);
  return css.slice(a + 1, b);
}
const variabele = (b, naam) => (b.match(new RegExp(`--${naam}:\\s*([^;]+);`)) || [])[1]?.trim();

function parseKleur(v) {
  let m = /^#([0-9a-f]{6})$/i.exec(v);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4), 16), a: 1 };
  m = /^rgba?\(([^)]+)\)$/.exec(v);
  if (m) { const [r, g, b, a = 1] = m[1].split(',').map(Number); return { r, g, b, a }; }
  return null;
}
const over = (f, bg) => ({ r: f.r * f.a + bg.r * (1 - f.a), g: f.g * f.a + bg.g * (1 - f.a), b: f.b * f.a + bg.b * (1 - f.a), a: 1 });
const lum = ({ r, g, b }) => {
  const c = [r, g, b].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const meng = (a, b, deel) => ({ r: a.r * deel + b.r * (1 - deel), g: a.g * deel + b.g * (1 - deel), b: a.b * deel + b.b * (1 - deel), a: 1 });

// ---- pictogrammen -------------------------------------------------------
const PIJLEN = new Set(['screenshotDropdownArrow', 'themeDropdownArrow', 'styleMoreArrow', 'colorDropdownArrow', 'dropdownArrowSmall']);
function alleIconen() {
  const bestanden = [path.join(root, 'js/solid/data/ribbonIcons.js'),
    ...fs.readdirSync(hier).filter((f) => /\.(jsx|js)$/.test(f)).map((f) => path.join(hier, f))];
  const lijst = [];
  for (const f of bestanden) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/const (\w+) = `(<svg[\s\S]*?<\/svg>)`/g)) lijst.push({ f: path.basename(f), naam: m[1], svg: m[2] });
  }
  return lijst;
}

test('elk lintpictogram is een ik-pictogram met alleen paletklassen', () => {
  const iconen = alleIconen().filter((i) => !PIJLEN.has(i.naam));
  assert.ok(iconen.length >= 190, `te weinig pictogrammen: ${iconen.length}`);
  const bekend = new Set([...kleurCss.matchAll(/\.([a-z]{2,3})\b(?=[ ,{])/g)].map((m) => m[1]).concat(['ik']));
  for (const { f, naam, svg } of iconen) {
    assert.ok(/^<svg class="ik" viewBox="0 0 32 32" fill="none">/.test(svg), `${f}:${naam} is geen ik-pictogram`);
    for (const m of svg.matchAll(/class="([^"]+)"/g)) {
      for (const k of m[1].split(' ')) assert.ok(k === 'ik-d' || bekend.has(k), `${f}:${naam}: onbekende klasse ${k}`);
    }
    assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(|stroke=|fill="(?!none")|opacity|<text/i.test(svg.replace('fill="none"', '')), `${f}:${naam}: vaste kleur/tekst in pictogram`);
  }
});

test('de bekende kernpictogrammen van elke tab bestaan', () => {
  const namen = new Set(alleIconen().map((i) => i.naam));
  for (const n of ['handIcon', 'selectTextIcon', 'zoomInIcon', 'insertPageIcon', 'deletePageIcon', 'alignLeftIcon', 'flipHIcon', 'redactionIcon', 'measureDistanceIcon', 'aboutIcon', 'fullscreenIcon', 'filletIcon', 'snapCenterIcon', 'reorderIcon']) {
    assert.ok(namen.has(n), `ontbreekt: ${n}`);
  }
});

test('vaste kleuren staan alleen in de paletvariabelen (--ik-*)', () => {
  for (const [i, regel] of kleurCss.split('\n').entries()) {
    if (/#[0-9a-f]{3,8}\b|rgba?\(/i.test(regel) && !/^\s*--ik-[a-z-]+:/.test(regel) && !/^\s*\/?\*/.test(regel)) {
      assert.fail(`regel ${i + 1} heeft een vaste kleur buiten het palet: ${regel.trim()}`);
    }
  }
});

test('hoog contrast is eenkleurig', () => {
  const hc = blok(kleurCss, '[data-theme="highContrast"] {');
  for (const v of ['ik-gv', 'ik-ok', 'ik-er', 'ik-ye']) assert.equal(variabele(hc, v), 'var(--theme-ribbon-icon-stroke)', v);
});

test('contrast >= 3:1: lichaam, accent en betekeniskleuren op alle lintachtergronden', () => {
  const donker = blok(kleurCss, ':root {');
  const licht = blok(kleurCss, '[data-theme="light"] {');
  const blauw = `${blok(kleurCss, '[data-theme="blue"] {')}\n${donker}`;
  const griDonker = parseKleur(variabele(donker, 'ik-gri-acik'));
  const griLicht = parseKleur(variabele(licht, 'ik-gri-acik'));
  const wit = parseKleur(variabele(donker, 'ik-wit'));
  const thema = (css, begin) => blok(css, begin);
  const sets = [
    ['rood donker', blok(TARUS, '[data-theme="dark"] {'), donker, false],
    ['rood licht', blok(TARUS, '[data-theme="light"] {'), licht, false],
    ['blauw', thema(THEMES, '[data-theme="blue"] {'), blauw, true],
    ['amber-navy', thema(THEMES, '[data-theme="amber-navy"] {'), donker, false],
    ['warm-ember', thema(THEMES, '[data-theme="warm-ember"] {'), donker, false],
  ];
  const fouten = [];
  for (const [naam, themaBlok, palet, lichterAccent] of sets) {
    const bgs = [];
    for (const v of ['theme-ribbon-bg-start', 'theme-ribbon-bg-end']) {
      const k = parseKleur(variabele(themaBlok, v));
      assert.ok(k, `${naam}: ${v}`);
      bgs.push(k);
    }
    const hover = parseKleur(variabele(themaBlok, 'theme-ribbon-btn-hover'));
    if (hover) bgs.push(over(hover, bgs[0]));
    const actief = parseKleur(variabele(themaBlok, 'theme-active'));
    assert.ok(actief, `${naam}: theme-active`);
    // accent: zelfde formule als de CSS (70% thema + licht grijs; blauw 50% + wit)
    const accent = lichterAccent ? meng(actief, wit, 0.5) : meng(actief, palet === licht ? griLicht : griDonker, 0.7);
    const tinten = { gv: parseKleur(variabele(palet, 'ik-gv')), ok: parseKleur(variabele(palet, 'ik-ok')), er: parseKleur(variabele(palet, 'ik-er')), ye: parseKleur(variabele(palet, 'ik-ye')), accent };
    for (const [t, f] of Object.entries(tinten)) {
      assert.ok(f, `${naam}/${t}`);
      for (const bg of bgs) {
        const c = contrast(f, over(bg, { r: 0, g: 0, b: 0, a: 1 }));
        if (c < 3) fouten.push(`${naam}/${t}: ${c.toFixed(2)} < 3`);
      }
    }
  }
  assert.deepEqual(fouten, []);
});

test('contextmenu, linkerpaneel en Bestand-menu gebruiken dezelfde ik-set', () => {
  const bekend = new Set([...kleurCss.matchAll(/\.([a-z]{2,3})\b(?=[ ,{])/g)].map((m) => m[1]).concat(['ik', 'ik-d']));
  const bronnen = [
    ['js/solid/data/contextMenuIcons.js', /export const (\w+) = `(<svg[\s\S]*?<\/svg>)`/g, 50],
    ['js/solid/data/leftPanelIcons.js', /export const (\w+) = `(<svg[\s\S]*?<\/svg>)`/g, 15],
    ['js/solid/components/app-menu/AppMenu.jsx', /^\s{2}(\w+): '(<svg[\s\S]*?<\/svg>)'/gm, 15],
  ];
  for (const [bestand, re, min] of bronnen) {
    const lijst = [...lees(bestand).matchAll(re)];
    assert.ok(lijst.length >= min, `${bestand}: te weinig pictogrammen (${lijst.length})`);
    for (const [, naam, svg] of lijst) {
      assert.ok(/^<svg class="ik"[^>]* viewBox="0 0 32 32" fill="none">/.test(svg), `${bestand}:${naam} is geen ik-pictogram`);
      for (const m of svg.matchAll(/class="([^"]+)"/g)) for (const k of m[1].split(' ')) assert.ok(bekend.has(k), `${bestand}:${naam}: onbekende klasse ${k}`);
      assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(|stroke=|opacity|<text|currentColor/i.test(svg), `${bestand}:${naam}: vaste kleur of currentColor`);
    }
  }
});

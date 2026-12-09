// Built-in symbol names are translated for Turkish: every symbol of the
// built-in groups has a key, and no key is left without a symbol.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { NL_CATEGORIES } from './nlSymbolLibrary.js';
import { NAMES } from './nen1414-metadata.js';
import { symbolLabel, symbolNameKey } from './symbolLocales.js';

const tr = JSON.parse(readFileSync(new URL('../../i18n/locales/tr/ribbon.json', import.meta.url), 'utf8')).symbolPalette.symbolNames;
const symbols = [
  ...NL_CATEGORIES.flatMap((c) => c.symbols),
  ...Object.keys(NAMES).map((id) => ({ id: `nen1414-${id}`, name: NAMES[id] })),
];
const sleutel = (s) => symbolNameKey(s).replace('symbolPalette.symbolNames.', '');

test('every built-in symbol has a Turkish name', () => {
  const ontbreekt = symbols.filter((s) => !tr[sleutel(s)]).map((s) => s.id);
  assert.deepEqual(ontbreekt, []);
});

test('no Turkish symbol name is left without a symbol', () => {
  const bekend = new Set(symbols.map(sleutel));
  assert.deepEqual(Object.keys(tr).filter((k) => !bekend.has(k)), []);
});

test('symbolLabel: translation, fallback to the original name, custom groups untouched', () => {
  const t = (k, o) => (k.endsWith('param-puntlast') ? 'Tekil yük' : o.defaultValue);
  assert.equal(symbolLabel(t, { id: 'param-puntlast', name: 'Puntlast' }, { builtin: true }), 'Tekil yük');
  assert.equal(symbolLabel(t, { id: 'x', name: 'Eigen' }, { builtin: true }), 'Eigen');
  assert.equal(symbolLabel(t, { id: 'param-puntlast', name: 'Mijn symbool' }, { builtin: false }), 'Mijn symbool');
  assert.equal(symbolNameKey({ id: 'nen1414-Tb1.001' }), 'symbolPalette.symbolNames.nen1414-Tb1_001');
});

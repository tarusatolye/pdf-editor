import test from 'node:test';
import assert from 'node:assert/strict';
import {
  presetSettings, normalizeSettings, toEngineOptions, normalizeUserPresets, upsertUserPreset, deleteUserPreset,
  settingsEqual, loadUserPresets, saveUserPresets, BUILTIN_IDS, qualityLevelOf, QUALITY_LEVEL_VALUES,
} from './optimize-ayarlar.js';

test('hazır ayarlar: 4 adet, eşik hedefin kendisi', () => {
  assert.deepEqual(BUILTIN_IDS, ['small', 'balanced', 'high', 'print']);
  const b = presetSettings('balanced');
  assert.equal(b.dpi, 150); assert.equal(b.threshold, 150); assert.equal(b.quality, 70);
  assert.equal(b.mergeTiles, true);
  assert.equal(presetSettings('small').quality, 50); assert.equal(presetSettings('high').quality, 75); assert.equal(presetSettings('print').quality, 65);
  assert.equal(presetSettings('print').dpi, 300);
  assert.deepEqual(
    { ...b.cleanup },
    { thumbnails: true, orphans: true, metadata: false, annotations: false, bookmarks: false, javascript: false, attachments: false },
  );
  assert.equal(b.objectStreams, true);
});

test('toEngineOptions: motor biçimi', () => {
  const o = toEngineOptions({ ...presetSettings('small'), skipTiny: false });
  assert.deepEqual(o.images, { dpi: 96, threshold: 96, quality: 0.5, minPixels: 0, keepIfNotSmaller: true, mergeTiles: true });
  assert.equal(o.objectStreams, true);
  assert.equal(o.cleanup.thumbnails, true);
});

test('normalizeSettings: bozuk değerler düzelir', () => {
  const s = normalizeSettings({ dpi: 'x', quality: 500, threshold: 10, cleanup: { metadata: 'evet' } });
  assert.equal(s.dpi, 150); assert.equal(s.quality, 100); assert.equal(s.threshold, 150);
  assert.equal(s.cleanup.metadata, false);
});

test('kullanıcı ayarları: ekle, aynı ad üzerine yaz, sil; hazır ayar listede değil', () => {
  let list = [];
  list = upsertUserPreset(list, '  Arsiv ', { ...presetSettings('high') });
  list = upsertUserPreset(list, 'Eposta', { ...presetSettings('small') });
  assert.equal(list.length, 2);
  list = upsertUserPreset(list, 'arsiv', { ...presetSettings('print') });
  assert.equal(list.length, 2);
  assert.equal(list[0].settings.dpi, 300);
  assert.equal(upsertUserPreset(list, '   ', presetSettings('small')).length, 2);
  assert.deepEqual(deleteUserPreset(list, 'EPOSTA').map((p) => p.name), ['arsiv']);
  assert.equal(normalizeUserPresets('x').length, 0);
  assert.equal(normalizeUserPresets([{ name: 'a' }, { name: 'A' }, {}]).length, 1);
});

test('kalıcılık: kaydedilen liste geri okunur', () => {
  const list = upsertUserPreset([], 'Benim', { ...presetSettings('high'), dpi: 200 });
  saveUserPresets(list);
  const back = loadUserPresets();
  assert.equal(back.length, 1);
  assert.equal(back[0].settings.dpi, 200);
  assert.ok(settingsEqual(back[0].settings, list[0].settings));
  assert.ok(!settingsEqual(back[0].settings, presetSettings('high')));
});

test('kalite düzeyleri ve eski kayıtlı ayarlar', () => {
  assert.deepEqual({ ...QUALITY_LEVEL_VALUES }, { low: 50, medium: 65, high: 80, max: 90 });
  assert.equal(qualityLevelOf(65), 'medium'); assert.equal(qualityLevelOf(90), 'max'); assert.equal(qualityLevelOf(72), null);
  // eski kayıtta mergeTiles yok: varsayılan açık; eski eşik (1,5 kat) korunur
  const old = normalizeSettings({ dpi: 150, threshold: 225, quality: 72 });
  assert.equal(old.threshold, 225); assert.equal(old.quality, 72); assert.equal(old.mergeTiles, true);
  assert.equal(normalizeSettings({ mergeTiles: false }).mergeTiles, false);
});

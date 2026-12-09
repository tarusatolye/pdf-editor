// Optimize penceresinin ayarları: hazır ayarlar, kullanıcı ayarları ("Benim
// ayarlarım") ve motor seçeneklerine çeviri. Saf mantık; kalıcılık yalnız
// core/opslag.js üzerinden (tek anahtar altında JSON liste).
import { OPTIMIZE_PRESETS, CLEANUP_DEFAULTS } from './optimize.js';
import { leesOpslagJson, schrijfOpslagJson } from '../core/opslag.js';

export const USER_PRESETS_KEY = 'tpdfOptimizeKullaniciAyarlari';
export const BUILTIN_IDS = ['small', 'balanced', 'high', 'print'];
export const DEFAULT_PRESET_ID = 'balanced';

export const autoThreshold = (dpi) => Math.round(dpi);

/** Adlı JPEG kalite düzeyleri (yüzde). */
export const QUALITY_LEVEL_IDS = ['low', 'medium', 'high', 'max'];
export const QUALITY_LEVEL_VALUES = Object.freeze({ low: 50, medium: 65, high: 80, max: 90 });

/** Yüzde değeri adlı bir düzeye eşitse adı, değilse null. */
export function qualityLevelOf(quality) {
  return QUALITY_LEVEL_IDS.find((id) => QUALITY_LEVEL_VALUES[id] === Math.round(Number(quality))) || null;
}

/** Hazır bir ayarın tam değer kümesi. */
export function presetSettings(id) {
  const p = OPTIMIZE_PRESETS[id] || OPTIMIZE_PRESETS[DEFAULT_PRESET_ID];
  return {
    dpi: p.dpi,
    threshold: autoThreshold(p.dpi),
    quality: Math.round(p.quality * 100),
    skipTiny: true,
    keepIfNotSmaller: true,
    mergeTiles: true,
    cleanup: { ...CLEANUP_DEFAULTS },
    objectStreams: true,
  };
}

const clamp = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

/** Bozuk/eksik değerleri düzeltip tam bir ayar kümesi verir. */
export function normalizeSettings(raw) {
  const base = presetSettings(DEFAULT_PRESET_ID);
  const r = raw && typeof raw === 'object' ? raw : {};
  const dpi = Math.round(clamp(r.dpi, 36, 1200, base.dpi));
  const cleanup = {};
  for (const k of Object.keys(CLEANUP_DEFAULTS)) cleanup[k] = typeof r.cleanup?.[k] === 'boolean' ? r.cleanup[k] : CLEANUP_DEFAULTS[k];
  return {
    dpi,
    threshold: Math.round(clamp(r.threshold, dpi, 4800, autoThreshold(dpi))),
    quality: Math.round(clamp(r.quality, 10, 100, base.quality)),
    skipTiny: typeof r.skipTiny === 'boolean' ? r.skipTiny : base.skipTiny,
    keepIfNotSmaller: typeof r.keepIfNotSmaller === 'boolean' ? r.keepIfNotSmaller : base.keepIfNotSmaller,
    mergeTiles: typeof r.mergeTiles === 'boolean' ? r.mergeTiles : base.mergeTiles,
    cleanup,
    objectStreams: typeof r.objectStreams === 'boolean' ? r.objectStreams : base.objectStreams,
  };
}

/** Pencere ayarlarını optimizeDocument seçeneklerine çevirir. */
export function toEngineOptions(settings) {
  const s = normalizeSettings(settings);
  return {
    images: {
      dpi: s.dpi, threshold: s.threshold, quality: s.quality / 100,
      minPixels: s.skipTiny ? 100 : 0, keepIfNotSmaller: s.keepIfNotSmaller, mergeTiles: s.mergeTiles,
    },
    cleanup: { ...s.cleanup },
    objectStreams: s.objectStreams,
  };
}

const sameName = (a, b) => String(a).trim().toLocaleLowerCase('tr') === String(b).trim().toLocaleLowerCase('tr');

/** Saklanan listeyi temizler: [{name, settings}]. */
export function normalizeUserPresets(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!name || out.some((p) => sameName(p.name, name))) continue;
    out.push({ name, settings: normalizeSettings(item.settings) });
  }
  return out;
}

/** Aynı ad (büyük/küçük harf fark etmez) üzerine yazar; yoksa sona ekler. */
export function upsertUserPreset(list, name, settings) {
  const clean = String(name ?? '').trim();
  if (!clean) return list;
  const entry = { name: clean, settings: normalizeSettings(settings) };
  const i = list.findIndex((p) => sameName(p.name, clean));
  if (i < 0) return [...list, entry];
  const next = list.slice();
  next[i] = entry;
  return next;
}

export function deleteUserPreset(list, name) {
  return list.filter((p) => !sameName(p.name, name));
}

/** İki ayar kümesi aynı mı? (seçimin «özel»e düşmesi için) */
export function settingsEqual(a, b) {
  return JSON.stringify(normalizeSettings(a)) === JSON.stringify(normalizeSettings(b));
}

export function loadUserPresets() {
  return normalizeUserPresets(leesOpslagJson(USER_PRESETS_KEY, []));
}

export function saveUserPresets(list) {
  schrijfOpslagJson(USER_PRESETS_KEY, list);
}

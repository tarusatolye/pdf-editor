import i18next from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { leesOpslag } from '../core/opslag.js';
import { initialLanguage } from './initial-language.js';

// Naam van de opgeslagen taalkeuze in de browseropslag (core/opslag.js).
const TAAL_NAAM = 'i18nextLng';

// Locale bundles are loaded on demand, one language at a time, instead of
// statically importing every language into the entry chunk. Only English (the fallback) and the active language are fetched at
// startup; switching language fetches that language's 8 namespace files on
// first use. This keeps the main bundle small and startup parse/init fast.
const localeModules = import.meta.glob('./locales/*/*.json');

const ns = ['common', 'ribbon', 'preferences', 'dialogs', 'appMenu', 'properties', 'context', 'statusbar'];

export const LANGUAGES = [
  { code: 'auto', name: 'Auto-detect', englishName: 'Auto-detect' },
  { code: 'en', name: 'English', englishName: 'English' },
  { code: 'tr', name: 'Türkçe', englishName: 'Turkish' },
];

export const RTL_LANGUAGES = [];

export function isRTL(lang) {
  return RTL_LANGUAGES.includes(lang);
}

function isKnownLanguage(lng) {
  return LANGUAGES.some((l) => l.code === lng);
}

// Fetch all 8 namespace bundles for one language. Missing files are skipped
// (same effect as the language simply not providing that namespace).
async function fetchLocale(lng) {
  const bundles = {};
  await Promise.all(ns.map(async (n) => {
    const importer = localeModules[`./locales/${lng}/${n}.json`];
    if (!importer) return;
    const mod = await importer();
    bundles[n] = mod.default || mod;
  }));
  return bundles;
}

const loadedLanguages = new Set();

// Load a language into i18next on demand. Idempotent; unknown codes no-op.
export async function loadLocale(lng) {
  const base = (lng || '').split('-')[0];
  if (!base || loadedLanguages.has(base) || !isKnownLanguage(base)) return;
  const bundles = await fetchLocale(base);
  Object.entries(bundles).forEach(([n, data]) => {
    i18next.addResourceBundle(base, n, data, true, true);
  });
  loadedLanguages.add(base);
}

const supportedLngs = LANGUAGES.filter(l => l.code !== 'auto').map(l => l.code);

// Resolve browser preferences once: preloading and init must agree even when
// navigator.languages and navigator.language differ.
function detectInitialLanguage() {
  let stored;
  try {
    stored = leesOpslag(TAAL_NAAM);
  } catch (_) { /* storage unavailable */ }
  return initialLanguage(stored, typeof navigator === 'undefined' ? undefined : navigator, supportedLngs);
}

const initialResources = { en: await fetchLocale('en') };
loadedLanguages.add('en');

const initialLng = detectInitialLanguage();
if (initialLng !== 'en' && isKnownLanguage(initialLng)) {
  initialResources[initialLng] = await fetchLocale(initialLng);
  loadedLanguages.add(initialLng);
}

// De detector leest de opgeslagen taal via core/opslag.js (met voorvoegsel,
// #547) in plaats van rechtstreeks uit localStorage.
const taalDetector = new LanguageDetector();
taalDetector.addDetector({
  name: 'opdsOpslag',
  lookup: () => leesOpslag(TAAL_NAAM) || undefined,
  cacheUserLanguage: () => {},
});

i18next
  .use(taalDetector)
  .init({
    resources: initialResources,
    lng: initialLng,
    supportedLngs,
    load: 'languageOnly',
    ns,
    defaultNS: 'common',
    fallbackLng: 'en',
    showSupportNotice: false,
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['opdsOpslag', 'navigator'],
      caches: []
    }
  });

export default i18next;

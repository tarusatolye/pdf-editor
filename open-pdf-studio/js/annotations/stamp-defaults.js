// Centrale standaard-plaatsingsgroottes voor stempels (app-annotatie-
// coördinaten, scale=1). Deze waarden gelden ALLEEN bij het plaatsen van een
// NIEUW stempel; bestaande, reeds geplaatste stempels blijven ongewijzigd en
// de gebruiker kan na plaatsing vrij schalen/slepen.
//
// Aspect-verhouding per stempel blijft behouden.

// Symbool-/bibliotheek-stempels (SymbolPalette selectSymbol -> toolOverrides ->
// placeOverrideStamp), het pad dat de stempels van ALLE taalgebieden gebruiken.
//
// Een stempel uit het palet is een ANNOTATIESYMBOOL (brandveiligheid,
// elektra, GD&T, ...): op papier altijd even groot, los van de tekeningschaal,
// zoals tekst (#983). De hoogte staat daarom in papiermillimeters; de
// omrekening naar paginaeenheden rekent met de /UserUnit van de pagina
// (svg-real-size.js). Een vaste maat in paginapunten (eerst 40, later 400 =
// 141 mm papier) kwam op een A3-plattegrond 1:50 als blok van zeven meter
// binnen. Symbolen op werkelijke maat (staalprofielen, palen, meubilair) zijn
// parametrische symbolen met een realSizeMm (symbols/real-size.js), of een
// SVG die zelf een echte maat declareert; die volgen wel de tekeningschaal.
export const SYMBOL_PAPER_HEIGHT_MM = 10;

// Ingebouwde tekst-stempels (APPROVED, DRAFT, ...) via de stamp-picker, in
// paginapunten: 78 x 18 mm op papier. De tekst wordt op de halve kaderhoogte
// getekend met een bovengrens van 24 punten (rendering.js; 22 in saver.js);
// de hoogte past daarbij, de breedte bij de langste tekst (CONFIDENTIAL).
// Een tijd lang was dit 1600x500: een kader van 56 cm met een woord van
// 24 punten erin, een overblijfsel van de tienvoudige vergroting die voor de
// symbolen uit het palet al is teruggedraaid (#983).
export const BUILTIN_STAMP_DEFAULT_WIDTH = 220;
export const BUILTIN_STAMP_DEFAULT_HEIGHT = 50;

// Fallback-hoogte voor override-stempels zonder expliciete grootte
// (bv. extensie-stempels). Was 80, nu 10x = 800. Breedte volgt uit aspect.
export const OVERRIDE_STAMP_DEFAULT_HEIGHT = 800;

// Turkish capitals: i -> İ and ı -> I (the default rules give I and I).
// Text that is derived from a name goes through this, never plain toUpperCase.
export function trBuyukHarf(text) {
  return String(text ?? '').toLocaleUpperCase('tr');
}

/**
 * Text of a stamp that only has its name: the text of the built-in stamp with
 * that name (Turkish names get Turkish capitals), else the name in capitals.
 */
export function stempelNaamNaarTekst(name) {
  const s = String(name ?? '');
  const ingebouwd = [...BUILT_IN_STAMPS_EN, ...BUILT_IN_STAMPS_TR].find((x) => x.name === s);
  return ingebouwd ? ingebouwd.text : s.toUpperCase();
}

/** Stamp language for a UI language code: 'tr' for Turkish, else 'en'. */
export function stempelTaal(lng) {
  return String(lng || '').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

// Ingebouwde tekststempels: naam, kleur en tekst. De naam is de sleutel die
// in het PDF-bestand (/Subj, OPS_StampName) komt; de Engelse namen en teksten
// blijven daarom ongewijzigd (bestaande bestanden), de Turkse hebben eigen
// namen. `lang` zegt bij welke taalset een stempel hoort.
export const BUILT_IN_STAMPS_EN = [
  { name: 'Approved', color: '#22c55e', text: 'APPROVED', lang: 'en' },
  { name: 'Rejected', color: '#ef4444', text: 'REJECTED', lang: 'en' },
  { name: 'Draft', color: '#3b82f6', text: 'DRAFT', lang: 'en' },
  { name: 'Confidential', color: '#ef4444', text: 'CONFIDENTIAL', lang: 'en' },
  { name: 'Final', color: '#22c55e', text: 'FINAL', lang: 'en' },
  { name: 'For Review', color: '#f59e0b', text: 'FOR REVIEW', lang: 'en' },
  { name: 'Not Approved', color: '#ef4444', text: 'NOT APPROVED', lang: 'en' },
  { name: 'Void', color: '#6b7280', text: 'VOID', lang: 'en' },
  { name: 'As Is', color: '#6b7280', text: 'AS IS', lang: 'en' },
  { name: 'Revised', color: '#8b5cf6', text: 'REVISED', lang: 'en' }
];

// Turkse set: zelfde kleuren als de Engelse tegenhanger, op dezelfde plek.
export const BUILT_IN_STAMPS_TR = [
  { name: 'Onaylandı', color: '#22c55e', text: 'ONAYLANDI', lang: 'tr' },
  { name: 'Reddedildi', color: '#ef4444', text: 'REDDEDİLDİ', lang: 'tr' },
  { name: 'Taslak', color: '#3b82f6', text: 'TASLAK', lang: 'tr' },
  { name: 'Gizli', color: '#ef4444', text: 'GİZLİ', lang: 'tr' },
  { name: 'Nihai', color: '#22c55e', text: 'NİHAİ', lang: 'tr' },
  { name: 'İnceleme İçin', color: '#f59e0b', text: 'İNCELEME İÇİN', lang: 'tr' },
  { name: 'Onaylanmadı', color: '#ef4444', text: 'ONAYLANMADI', lang: 'tr' },
  { name: 'Geçersiz', color: '#6b7280', text: 'GEÇERSİZ', lang: 'tr' },
  { name: 'Olduğu Gibi', color: '#6b7280', text: 'OLDUĞU GİBİ', lang: 'tr' },
  { name: 'Revize Edildi', color: '#8b5cf6', text: 'REVİZE EDİLDİ', lang: 'tr' }
];

// Alle sets achter elkaar (Engels eerst: volgorde van vroeger blijft). De
// zoekacties op naam (stempel-tekst.js) vinden zo ook de Turkse stempels.
export const BUILT_IN_STAMPS = [...BUILT_IN_STAMPS_EN, ...BUILT_IN_STAMPS_TR];

// Mahal listesinin uygulamaya bağlanan kısmı: etkin belgeden toplama ve
// dosyaya yazma. Mantık mahal-toplama.js / mahal-aktar.js / mahal-kurallari.js'te.
import { getActiveDocument, state } from '../core/state.js';
import { saveFileDialog, writeBinaryFileAtomic } from '../core/platform.js';
import { findMeasureScale } from '../annotations/measurement.js';
import { mahalListesiTopla } from './mahal-toplama.js';
import { mahalCsv, mahalXlsx, mahalDosyaAdi } from './mahal-aktar.js';

/** Etkin belgenin mahal listesi (tüm sayfalar). Alan: sayfa ölçeği yoksa null. */
export function belgeMahalListesi() {
  const doc = getActiveDocument();
  return mahalListesiTopla(doc?.annotations ?? [], (sayfa, x, y) => findMeasureScale(sayfa, x, y));
}

function belgeAdi() {
  const doc = state.documents[state.activeDocumentIndex];
  return doc?.fileName || 'belge';
}

/**
 * Listeyi yazar. `bicim`: 'xlsx' | 'csv'.
 * @returns {Promise<string|null>} yazılan yol; kullanıcı vazgeçtiyse null
 */
export async function mahalListesiKaydet(bicim, satirlar, basliklar, denetimMetinleri) {
  const xlsx = bicim === 'xlsx';
  const yol = await saveFileDialog(
    mahalDosyaAdi(belgeAdi(), xlsx ? 'xlsx' : 'csv'),
    xlsx ? [{ name: 'Excel', extensions: ['xlsx'] }] : [{ name: 'CSV', extensions: ['csv'] }],
  );
  if (!yol) return null;
  const bayt = xlsx
    ? mahalXlsx(satirlar, basliklar, denetimMetinleri)
    : new TextEncoder().encode(mahalCsv(satirlar, basliklar, denetimMetinleri));
  await writeBinaryFileAtomic(yol, bayt);
  return yol;
}

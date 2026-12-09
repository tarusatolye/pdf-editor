// Belgedeki mahal (IfcSpace) sembollerinden mahal listesi çıkarır.
//
// Saf: açıklama listesini ve bir ölçek bulucuyu dışarıdan alır; uygulama
// durumuna bağlı değildir (belgeye bağlayan kısım mahal-belge.js'te).

import { rekenOm } from '../quantities/eenheid-omrekening.js';
import { denetleMahalListesi, kisaltmaBul } from './mahal-kurallari.js';

export const MAHAL_SEMBOL_ID = 'ifc-space';

/** Bu açıklama bir mahal (IfcSpace) sembolü mü? */
export function mahalSembolu(a) {
  return a?.type === 'parametricSymbol'
    && (a.symbolId === MAHAL_SEMBOL_ID || a.parametricId === MAHAL_SEMBOL_ID);
}

/**
 * Sembol çerçevesinin alanı, m² olarak.
 * @param {{width?: number, height?: number}} kutu  sayfa noktası cinsinden çerçeve
 * @param {{pixelsPerUnit: number, unit: string}|null} olcek  nokta başına birim
 * @returns {number|null} ölçek yoksa ya da metre'ye çevrilemiyorsa null
 */
export function cerceveAlaniM2(kutu, olcek) {
  const w = Math.abs(Number(kutu?.width));
  const h = Math.abs(Number(kutu?.height));
  const ppu = Number(olcek?.pixelsPerUnit);
  if (!(w > 0) || !(h > 0) || !(ppu > 0) || !olcek?.unit) return null;
  const birimKare = (w * h) / (ppu * ppu);
  return rekenOm(birimKare, `${olcek.unit}²`, 'm²');
}

/**
 * Mahal satırlarını toplar (sayfa sırasıyla) ve denetler.
 * @param {Array<object>} aciklamalar  belgenin açıklamaları
 * @param {(sayfa: number, x: number, y: number) => ({pixelsPerUnit: number, unit: string}|null)} [olcekBul]
 * @returns {{satirlar: Array<{id: any, sayfa: number, no: string, ad: string, kisaltma: string|null,
 *   alan: number|null, uygun: boolean, uyarilar: Array<{kod: string, params?: object}>}>,
 *   ozet: {toplam: number, uygun: number, uyari: number}}}
 */
export function mahalListesiTopla(aciklamalar, olcekBul = () => null) {
  const ham = (Array.isArray(aciklamalar) ? aciklamalar : [])
    .filter(mahalSembolu)
    .map((a, sira) => ({ a, sira }))
    .sort((p, q) => (Number(p.a.page) || 0) - (Number(q.a.page) || 0) || p.sira - q.sira)
    .map(({ a }) => {
      const sayfa = Number(a.page) || 1;
      const cx = (Number(a.x) || 0) + (Number(a.width) || 0) / 2;
      const cy = (Number(a.y) || 0) + (Number(a.height) || 0) / 2;
      let olcek = null;
      try { olcek = olcekBul(sayfa, cx, cy) ?? null; } catch { olcek = null; }
      const ad = String(a.params?.naam ?? '').trim();
      return {
        id: a.id ?? null,
        sayfa,
        no: String(a.params?.nummer ?? '').trim(),
        ad,
        kisaltma: kisaltmaBul(ad),
        alan: cerceveAlaniM2(a, olcek),
      };
    });
  const denetim = denetleMahalListesi(ham);
  const satirlar = ham.map((s, i) => ({ ...s, uygun: denetim[i].uygun, uyarilar: denetim[i].uyarilar }));
  const uygun = satirlar.filter((s) => s.uygun).length;
  return { satirlar, ozet: { toplam: satirlar.length, uygun, uyari: satirlar.length - uygun } };
}

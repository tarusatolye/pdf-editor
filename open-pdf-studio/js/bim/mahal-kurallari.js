// Mahal numarası denetimi: BIM Kural Kitabı EK-3 (Tablo 3.1 ve 3.2) ve
// EK-2 Tablo 2.14 (kat kodları).
//
// Numara = Kat_Bölüm_Sıra: alt tireyle, boşluksuz.
//   Kat     3 karakter: B01..B99, K00..K99 ya da kattan bağımsız NNN
//   Bölüm   3 karakter (proje müellifi belirler)
//   Sıra    3 haneli sayı, her kat+bölüm için 001'den başlar
// "Saat yönünde artar" kuralı denetlenmez (sembol konumundan güvenilir çıkmaz).
//
// Saf mantık: uygulama durumu yok. Uyarılar kodla döner ({kod, params});
// metinler dil dosyasında (dialogs: mahalListesi.kod.<kod>).

import { MAHAL_TABLOSU } from './mahal-tablo.js';

export { MAHAL_TABLOSU };

/** Uyarı kodları; metinler dialogs.json'da mahalListesi.kod.<kod> altında. */
export const UYARI_KODLARI = Object.freeze([
  'bos-numara', 'bicim', 'bosluk', 'kat-uzunluk', 'kat-gecersiz', 'bolum-uzunluk',
  'bolum-gecersiz', 'sira-gecersiz', 'tekrar', 'ad-bos', 'ad-tabloda-yok', 'sira-atlama',
]);

/** Kat kodu: B01..B99 (bodrum), K00..K99 (zemin ve üst katlar), NNN (kattan bağımsız). */
export function katKoduGecerli(kod) {
  return typeof kod === 'string' && (kod === 'NNN' || /^B(0[1-9]|[1-9]\d)$/.test(kod) || /^K\d\d$/.test(kod));
}

/** "K1" -> "K01", "B2" -> "B02"; öneri çıkmazsa null. */
export function katKoduOner(kod) {
  const m = /^([BK])(\d{1,2})$/i.exec(String(kod ?? '').trim());
  if (!m) return null;
  const oneri = m[1].toUpperCase() + m[2].padStart(2, '0');
  return katKoduGecerli(oneri) ? oneri : null;
}

/**
 * Bir numarayı parçalar.
 * @param {unknown} no
 * @returns {{bos: boolean, bosluk: boolean, parcaSayisi: number,
 *   kat: string|null, bolum: string|null, sira: string|null, temiz: string}}
 */
export function parseMahalNo(no) {
  const ham = typeof no === 'string' ? no : (no == null ? '' : String(no));
  const temiz = ham.trim();
  if (!temiz) return { bos: true, bosluk: false, parcaSayisi: 0, kat: null, bolum: null, sira: null, temiz };
  const parcalar = temiz.split('_');
  return {
    bos: false,
    bosluk: /\s/.test(temiz),
    parcaSayisi: parcalar.length,
    kat: parcalar[0] ?? null,
    bolum: parcalar.length > 1 ? parcalar[1] : null,
    sira: parcalar.length > 2 ? parcalar[2] : null,
    temiz,
  };
}

/** Karşılaştırma için ad: küçük harf (tr), boşluklar sadeleşmiş. */
export function adAnahtari(ad) {
  return String(ad ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');
}

const TABLO_ANAHTAR = new Map(MAHAL_TABLOSU.map(([ad, kisa]) => [adAnahtari(ad), { ad, kisaltma: kisa }]));

/** Tablo 3.2'deki kayıt ({ad, kisaltma}) ya da null. */
export function tablodaBul(ad) {
  return TABLO_ANAHTAR.get(adAnahtari(ad)) ?? null;
}

/** Tablo 3.2'de olmayan bir ada en yakın kayıt (biri ötekini içeriyorsa), yoksa null. */
export function tabloOneri(ad) {
  const a = adAnahtari(ad);
  if (a.length < 3) return null;
  let en = null;
  for (const [anahtar, kayit] of TABLO_ANAHTAR) {
    if (a.includes(anahtar) || anahtar.includes(a)) {
      if (!en || anahtar.length > en.uzunluk) en = { uzunluk: anahtar.length, kayit };
    }
  }
  return en ? en.kayit : null;
}

/** Mahal adının Tablo 3.2 kısaltması; tabloda yoksa null. */
export function kisaltmaBul(ad) {
  return tablodaBul(ad)?.kisaltma ?? null;
}

function numaraUyarilari(p) {
  const w = [];
  if (p.bos) return [{ kod: 'bos-numara' }];
  if (p.bosluk) w.push({ kod: 'bosluk' });
  if (p.parcaSayisi !== 3) { w.push({ kod: 'bicim', params: { sayi: p.parcaSayisi } }); return w; }
  const harfSayi = /^[\p{L}\p{N}]+$/u;
  if (!katKoduGecerli(p.kat)) {
    if (p.kat.length !== 3) w.push({ kod: 'kat-uzunluk', params: { kat: p.kat, oneri: katKoduOner(p.kat) ?? '' } });
    else w.push({ kod: 'kat-gecersiz', params: { kat: p.kat } });
  }
  if (p.bolum.length !== 3) w.push({ kod: 'bolum-uzunluk', params: { bolum: p.bolum } });
  else if (!harfSayi.test(p.bolum)) w.push({ kod: 'bolum-gecersiz', params: { bolum: p.bolum } });
  if (!/^\d{3}$/.test(p.sira)) w.push({ kod: 'sira-gecersiz', params: { sira: p.sira } });
  return w;
}

/** Numarası kat/bölüm/sıra olarak tam geçerli mi (sıra denetimine girebilir mi)? */
function tamGecerli(p) {
  return !p.bos && !p.bosluk && p.parcaSayisi === 3 && katKoduGecerli(p.kat)
    && p.bolum.length === 3 && /^[\p{L}\p{N}]+$/u.test(p.bolum) && /^\d{3}$/.test(p.sira);
}

/**
 * Bir mahal listesini denetler.
 * @param {Array<{no?: string, ad?: string}>} satirlar
 * @returns {Array<{uygun: boolean, uyarilar: Array<{kod: string, params?: object}>}>}
 *   girdiyle aynı sırada, her satır için bir sonuç
 */
export function denetleMahalListesi(satirlar) {
  const liste = Array.isArray(satirlar) ? satirlar : [];
  const ayrik = liste.map((s) => parseMahalNo(s?.no));
  const sonuc = liste.map((s, i) => {
    const w = numaraUyarilari(ayrik[i]);
    const ad = String(s?.ad ?? '').trim();
    if (!ad) w.push({ kod: 'ad-bos' });
    else if (!tablodaBul(ad)) {
      const oneri = tabloOneri(ad);
      w.push({ kod: 'ad-tabloda-yok', params: { ad, oneri: oneri ? `${oneri.ad} - ${oneri.kisaltma}` : '' } });
    }
    return { uygun: true, uyarilar: w };
  });

  // Tekrar: aynı numara ikinci kez (ve sonrası) kullanılırsa o satır uyarılır.
  const gorulen = new Set();
  ayrik.forEach((p, i) => {
    if (p.bos) return;
    const anahtar = p.temiz.toLocaleUpperCase('tr');
    if (gorulen.has(anahtar)) sonuc[i].uyarilar.push({ kod: 'tekrar', params: { no: p.temiz } });
    else gorulen.add(anahtar);
  });

  // Sıra atlaması (hafif): her kat+bölüm için sıralar 001'den boşluksuz gitmeli.
  const gruplar = new Map();
  ayrik.forEach((p, i) => {
    if (!tamGecerli(p)) return;
    const k = `${p.kat}_${p.bolum}`;
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push({ i, n: Number(p.sira) });
  });
  for (const [k, uyeler] of gruplar) {
    const sirali = [...uyeler].sort((a, b) => a.n - b.n || a.i - b.i);
    let beklenen = 1;
    for (const u of sirali) {
      if (u.n > beklenen) {
        sonuc[u.i].uyarilar.push({
          kod: 'sira-atlama',
          params: { grup: k, beklenen: String(beklenen).padStart(3, '0') },
        });
      }
      if (u.n >= beklenen) beklenen = u.n + 1;
    }
  }

  for (const r of sonuc) r.uygun = r.uyarilar.length === 0;
  return sonuc;
}

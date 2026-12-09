import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  MAHAL_TABLOSU, parseMahalNo, denetleMahalListesi, katKoduGecerli, katKoduOner, kisaltmaBul, tabloOneri,
} from './mahal-kurallari.js';
import { mahalListesiTopla, cerceveAlaniM2, mahalSembolu } from './mahal-toplama.js';
import { mahalCsv, mahalXlsx, mahalDosyaAdi } from './mahal-aktar.js';
import { unzip } from '../bcf/bcf-zip.js';

const kodlar = (r) => r.uyarilar.map((u) => u.kod);

test('Tablo 3.2: 152 kayıt, kısaltmalar benzersiz ve 3 harf', () => {
  assert.equal(MAHAL_TABLOSU.length, 152);
  const kisa = MAHAL_TABLOSU.map(([, k]) => k);
  assert.equal(new Set(kisa).size, 152);
  for (const k of kisa) assert.match(k, /^[A-ZÇĞİÖŞÜ]{3}$|^[A-Z]{3}$/);
  const adlar = MAHAL_TABLOSU.map(([a]) => a.toLocaleLowerCase('tr'));
  assert.equal(new Set(adlar).size, 152);
});

test('Tablo 3.2: kitap metnindeki kayıt sayısıyla uyumlu (metin varsa)', (t) => {
  const yol = 'C:/temp/tpdf/kitap.txt';
  if (!fs.existsSync(yol)) return t.skip('kitap.txt yok');
  const satir = fs.readFileSync(yol, 'utf8').split('\n');
  const bas = satir.findIndex((l) => l.startsWith('Tablo 3.2 Mahal'));
  let n = 0;
  for (const l of satir.slice(bas + 2)) {
    if (l.startsWith('EK-4')) break;
    const m = /^(.*\S)\s+(\S{3})$/.exec(l.trim());
    if (m && !/^=====|^\[\d+\]$/.test(l.trim())) {
      n++;
      assert.equal(kisaltmaBul(m[1]), m[2], m[1]);
    }
  }
  assert.equal(n, MAHAL_TABLOSU.length);
});

test('bilinen kısaltmalar', () => {
  assert.equal(kisaltmaBul('Salon'), 'SLN');
  assert.equal(kisaltmaBul('  kat   holü '), 'KHL');
  assert.equal(kisaltmaBul('Bekçi Kulübesi / Odası'), 'BKO');
  assert.equal(kisaltmaBul('Depo odası'), null);
  assert.equal(tabloOneri('Depo odası').kisaltma, 'DEP');
});

test('kat kodu', () => {
  for (const k of ['B03', 'B01', 'K00', 'K01', 'K99', 'NNN']) assert.ok(katKoduGecerli(k), k);
  for (const k of ['K1', 'K001', 'B00', 'k01', 'X01', '', 'ZEM']) assert.ok(!katKoduGecerli(k), k);
  assert.equal(katKoduOner('K1'), 'K01');
  assert.equal(katKoduOner('b2'), 'B02');
  assert.equal(katKoduOner('ZEM'), null);
});

test('parseMahalNo', () => {
  assert.deepEqual(
    (({ kat, bolum, sira, parcaSayisi, bos }) => ({ kat, bolum, sira, parcaSayisi, bos }))(parseMahalNo('K00_DAI_001')),
    { kat: 'K00', bolum: 'DAI', sira: '001', parcaSayisi: 3, bos: false });
  assert.equal(parseMahalNo('').bos, true);
  assert.equal(parseMahalNo(null).bos, true);
  assert.equal(parseMahalNo('K00_DAI').parcaSayisi, 2);
  assert.equal(parseMahalNo('K00 _DAI_001').bosluk, true);
});

test('denetim: uygun, kat, boş, ad, tekrar, sıra atlaması', () => {
  const r = denetleMahalListesi([
    { no: 'K00_DAI_001', ad: 'Salon' },
    { no: 'K00_DAI_002', ad: 'Mutfak' },
    { no: 'K00_DAI_002', ad: 'WC' },
    { no: 'K1_DAI_001', ad: 'Salon' },
    { no: 'K01_DAI_001', ad: 'Depo odası' },
    { no: '', ad: 'Banyo' },
    { no: 'K01_DAI_004', ad: 'Hol' },
  ]);
  assert.deepEqual(kodlar(r[0]), []);
  assert.equal(r[0].uygun, true);
  assert.deepEqual(kodlar(r[1]), []);
  assert.deepEqual(kodlar(r[2]), ['tekrar']);
  assert.deepEqual(kodlar(r[3]), ['kat-uzunluk']);
  assert.equal(r[3].uyarilar[0].params.oneri, 'K01');
  assert.deepEqual(kodlar(r[4]), ['ad-tabloda-yok']);
  assert.match(r[4].uyarilar[0].params.oneri, /DEP/);
  assert.deepEqual(kodlar(r[5]), ['bos-numara']);
  assert.deepEqual(kodlar(r[6]), ['sira-atlama']);
  assert.equal(r[6].uyarilar[0].params.beklenen, '002');
  assert.equal(r[6].uygun, false);
});

test('denetim: biçim, bölüm, sıra, kat geçersiz, ad boş', () => {
  const r = denetleMahalListesi([
    { no: 'K00_DAI', ad: 'Salon' },
    { no: 'K00_DA_001', ad: 'Salon' },
    { no: 'K00_DAI_01', ad: 'Salon' },
    { no: 'ZEM_DAI_001', ad: 'Salon' },
    { no: 'K00_D-I_001', ad: 'Salon' },
    { no: 'K00_DAI_005', ad: '' },
    { no: 'K00 _DAI_006', ad: 'Salon' },
  ]);
  assert.deepEqual(kodlar(r[0]), ['bicim']);
  assert.deepEqual(kodlar(r[1]), ['bolum-uzunluk']);
  assert.deepEqual(kodlar(r[2]), ['sira-gecersiz']);
  assert.deepEqual(kodlar(r[3]), ['kat-gecersiz']);
  assert.deepEqual(kodlar(r[4]), ['bolum-gecersiz']);
  assert.ok(kodlar(r[5]).includes('ad-bos'));
  assert.ok(kodlar(r[6]).includes('bosluk'));
});

test('sıra atlaması: grup başına ve ilk numara 001 değilse', () => {
  const r = denetleMahalListesi([
    { no: 'K00_DAI_002', ad: 'Salon' },
    { no: 'K00_DEP_001', ad: 'Depo' },
    { no: 'K00_DEP_002', ad: 'Depo' },
  ]);
  assert.deepEqual(kodlar(r[0]), ['sira-atlama']);
  assert.deepEqual(kodlar(r[1]), []);
  assert.deepEqual(kodlar(r[2]), []);
  assert.deepEqual(denetleMahalListesi([]), []);
});

const mahal = (id, page, naam, nummer, ekstra = {}) => ({
  id, type: 'parametricSymbol', symbolId: 'ifc-space', page, x: 100, y: 100, width: 200, height: 100,
  params: { naam, nummer }, ...ekstra,
});

test('toplama: yalnız IfcSpace, sayfa sırası, alan ve kısaltma', () => {
  const acik = [
    { id: 'x', type: 'rectangle', page: 1 },
    mahal('b', 2, 'Mutfak', 'K00_DAI_002'),
    { id: 'y', type: 'parametricSymbol', symbolId: 'stramien', page: 1 },
    mahal('a', 1, 'Salon', 'K00_DAI_001', { symbolId: undefined, parametricId: 'ifc-space' }),
    mahal('c', 2, 'Depo odası', ' K00_DAI_003 '),
  ];
  assert.equal(mahalSembolu(acik[0]), false);
  const olcek = () => ({ pixelsPerUnit: 0.1, unit: 'mm' }); // 1 pt = 10 mm
  const { satirlar, ozet } = mahalListesiTopla(acik, olcek);
  assert.deepEqual(satirlar.map((s) => s.id), ['a', 'b', 'c']);
  assert.deepEqual(satirlar.map((s) => s.sayfa), [1, 2, 2]);
  assert.equal(satirlar[0].kisaltma, 'SLN');
  assert.equal(satirlar[2].kisaltma, null);
  assert.equal(satirlar[2].no, 'K00_DAI_003');
  assert.ok(Math.abs(satirlar[0].alan - 2) < 1e-9); // 2000 mm x 1000 mm = 2 m²
  assert.deepEqual(ozet, { toplam: 3, uygun: 2, uyari: 1 });
});

test('alan: ölçek yoksa null, metre cinsinden hesap', () => {
  assert.equal(cerceveAlaniM2({ width: 100, height: 100 }, null), null);
  assert.equal(cerceveAlaniM2({ width: 100, height: 100 }, { pixelsPerUnit: 1, unit: 'px' }), null);
  assert.equal(cerceveAlaniM2({ width: 0, height: 100 }, { pixelsPerUnit: 1, unit: 'mm' }), null);
  // 1 nokta = 1 mm: 1000 x 2000 mm = 2 m2
  const a = cerceveAlaniM2({ width: 1000, height: 2000 }, { pixelsPerUnit: 1, unit: 'mm' });
  assert.ok(Math.abs(a - 2) < 1e-9);
  const { satirlar } = mahalListesiTopla([mahal('a', 1, 'Salon', 'K00_DAI_001')]);
  assert.equal(satirlar[0].alan, null);
});

test('dışa aktarma: CSV ve XLSX', async () => {
  const satirlar = [
    { sayfa: 1, no: 'K00_DAI_001', ad: 'Salon; "büyük"', kisaltma: null, alan: 24.6 },
    { sayfa: 2, no: '', ad: 'Banyo', kisaltma: 'BAN', alan: null },
  ];
  const baslik = ['Sayfa', 'Mahal No', 'Mahal Adı', 'Kısaltma', 'Alan', 'Denetim'];
  const csv = mahalCsv(satirlar, baslik, ['', 'Numara boş']);
  assert.ok(csv.startsWith('\uFEFFSayfa;Mahal No'));
  assert.ok(csv.includes('1;K00_DAI_001;"Salon; ""büyük""";;24,60;'));
  assert.ok(csv.includes('2;;Banyo;BAN;;Numara boş'));
  const zip = await unzip(mahalXlsx(satirlar, baslik, ['', 'a & b']));
  const adlar = [...zip.keys()];
  for (const n of ['[Content_Types].xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/styles.xml']) {
    assert.ok(adlar.includes(n), n);
  }
  const al = (n) => new TextDecoder().decode(zip.get(n));
  const sheet = al('xl/worksheets/sheet1.xml');
  assert.ok(sheet.includes('<v>24.6</v>'));
  assert.ok(sheet.includes('a &amp; b'));
  assert.equal(mahalDosyaAdi('Plan A.pdf', 'xlsx'), 'Plan A_MHL.xlsx');
});

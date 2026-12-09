// Mahal listesini CSV ve XLSX olarak yazar. Saf: bayt/metin üretir, dosyaya
// yazmaz (yazma mahal-belge.js'te). XLSX, bcf-zip.js'in zip yazıcısıyla
// elle kurulan en küçük geçerli çalışma kitabıdır (satır içi metinler).

import { zipStore } from '../bcf/bcf-zip.js';

/** Dosya adı önerisi: `<ad>_MHL.<uzantı>` (EK-2 dosya tipi MHL). */
export function mahalDosyaAdi(belgeAdi, uzanti) {
  const ad = String(belgeAdi || 'belge').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'belge';
  return `${ad}_MHL.${uzanti}`;
}

const trSayi = (n) => (n == null ? '' : n.toFixed(2).replace('.', ','));

function csvHucre(v) {
  const s = String(v ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * @param {Array<{sayfa:number,no:string,ad:string,kisaltma:string|null,alan:number|null}>} satirlar
 * @param {string[]} basliklar  6 başlık: sayfa, no, ad, kısaltma, alan, denetim
 * @param {string[]} denetimMetinleri  satır başına denetim metni ('' = uygun)
 * @returns {string} UTF-8 BOM ile, ';' ayraçlı, CRLF satır sonlu
 */
export function mahalCsv(satirlar, basliklar, denetimMetinleri = []) {
  const satir = [basliklar.map(csvHucre).join(';')];
  satirlar.forEach((s, i) => {
    satir.push([s.sayfa, s.no, s.ad, s.kisaltma ?? '', trSayi(s.alan), denetimMetinleri[i] ?? ''].map(csvHucre).join(';'));
  });
  return '\uFEFF' + satir.join('\r\n') + '\r\n';
}

const xmlKacis = (s) => String(s ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function sutun(i) { return String.fromCharCode(65 + i); }

const metinHucre = (ref, v, stil = 0) =>
  `<c r="${ref}" t="inlineStr"${stil ? ` s="${stil}"` : ''}><is><t xml:space="preserve">${xmlKacis(v)}</t></is></c>`;
const sayiHucre = (ref, v, stil = 0) => `<c r="${ref}"${stil ? ` s="${stil}"` : ''}><v>${v}</v></c>`;

/**
 * XLSX çalışma kitabı baytları.
 * @param {Array<{sayfa:number,no:string,ad:string,kisaltma:string|null,alan:number|null}>} satirlar
 * @param {string[]} basliklar
 * @param {string[]} denetimMetinleri
 * @param {string} [sayfaAdi]
 * @returns {Uint8Array}
 */
export function mahalXlsx(satirlar, basliklar, denetimMetinleri = [], sayfaAdi = 'Mahal Listesi') {
  const satirXml = [];
  satirXml.push(`<row r="1">${basliklar.map((b, c) => metinHucre(`${sutun(c)}1`, b, 1)).join('')}</row>`);
  satirlar.forEach((s, i) => {
    const r = i + 2;
    const h = [
      sayiHucre(`A${r}`, Number(s.sayfa) || 0),
      metinHucre(`B${r}`, s.no),
      metinHucre(`C${r}`, s.ad),
      metinHucre(`D${r}`, s.kisaltma ?? ''),
    ];
    if (s.alan != null && Number.isFinite(s.alan)) h.push(sayiHucre(`E${r}`, s.alan, 2));
    h.push(metinHucre(`F${r}`, denetimMetinleri[i] ?? ''));
    satirXml.push(`<row r="${r}">${h.join('')}</row>`);
  });
  const genislik = [8, 18, 28, 12, 12, 60];
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + `<cols>${genislik.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${satirXml.join('')}</sheetData></worksheet>`;
  const dosyalar = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '</Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '</Relationships>' },
    { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + `<sheets><sheet name="${xmlKacis(sayfaAdi).slice(0, 31)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>' },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
      + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
      + '<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
      + '</styleSheet>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
  ];
  return zipStore(dosyalar);
}

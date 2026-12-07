import { PDFDocument } from 'pdf-lib';
import { getActiveDocument } from '../core/state.js';
import { isTauri, saveFileDialog, writeBinaryFileAtomic } from '../core/platform.js';

/**
 * Belirli metin eşleşmelerini ve/veya sayfadaki siyah/kutu anotasyonlarını
 * geri döndürülemez biçimde sayfa rasterına yakarak kalıcı redaksiyon uygular.
 */
export async function applyPermanentRedaction({
  searchText = '',
  caseSensitive = false,
  includeBoxAnnotations = true,
  fillColor = '#000000',
  dpi = 200,
} = {}) {
  const doc = getActiveDocument();
  if (!doc || !doc.pdfDoc) {
    throw new Error('Açık PDF belgesi bulunamadı.');
  }

  const query = searchText.trim();
  const totalPages = doc.pdfDoc.numPages;
  const scale = dpi / 72;

  const outPdf = await PDFDocument.create();
  let redactedCount = 0;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const pdfPage = await doc.pdfDoc.getPage(pageNum);
    const viewport = pdfPage.getViewport({ scale });
    const rects = [];

    // 1. Metin aramasıyla redaksiyon kutuları
    if (query) {
      const content = await pdfPage.getTextContent();
      const needle = caseSensitive ? query : query.toLowerCase();
      for (const item of content.items || []) {
        const str = item.str || '';
        const hay = caseSensitive ? str : str.toLowerCase();
        if (!hay.includes(needle)) continue;
        const tx = item.transform;
        const x = tx[4] * scale;
        const fontSize = Math.hypot(tx[2], tx[3]) || (item.height || 12);
        const yBottom = viewport.height - tx[5] * scale;
        const h = fontSize * scale * 1.2;
        const w = Math.max(8, (item.width || str.length * fontSize * 0.5) * scale);
        rects.push({ x, y: yBottom - h * 0.85, w, h });
      }
    }

    // 2. Sayfadaki işaretli kutu/dikdörtgen anotasyonları
    if (includeBoxAnnotations && Array.isArray(doc.annotations)) {
      for (const ann of doc.annotations) {
        if (ann.page !== pageNum) continue;
        if (ann.type !== 'box' && ann.type !== 'rect' && ann.type !== 'highlight') continue;
        const isBlackOrRedact =
          ann.color === '#000000' ||
          ann.fillColor === '#000000' ||
          ann.subject === 'Redaction' ||
          ann.type === 'box';
        if (!isBlackOrRedact) continue;
        const x = (ann.x ?? 0) * scale;
        const y = (ann.y ?? 0) * scale;
        const w = (ann.width ?? 0) * scale;
        const h = (ann.height ?? 0) * scale;
        if (w > 1 && h > 1) {
          rects.push({ x, y, w, h });
        }
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    await pdfPage.render({ canvasContext: ctx, viewport }).promise;

    if (rects.length > 0) {
      ctx.save();
      ctx.fillStyle = fillColor;
      for (const r of rects) {
        ctx.fillRect(r.x, r.y, r.w, r.h);
        redactedCount++;
      }
      ctx.restore();
    }

    const pngDataUrl = canvas.toDataURL('image/png');
    const pngBytes = Uint8Array.from(atob(pngDataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const embedded = await outPdf.embedPng(pngBytes);
    const ptW = viewport.width / scale;
    const ptH = viewport.height / scale;
    const pageOut = outPdf.addPage([ptW, ptH]);
    pageOut.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
  }

  if (redactedCount === 0) {
    return { cancelled: false, redactedCount: 0 };
  }

  const outBytes = await outPdf.save();
  const baseName = (doc.fileName || 'belge').replace(/\.pdf$/i, '');
  const defaultName = `${baseName}_redakte.pdf`;

  if (isTauri()) {
    const outputPath = await saveFileDialog(defaultName, [
      { name: 'PDF', extensions: ['pdf'] },
    ]);
    if (!outputPath) return { cancelled: true, redactedCount };
    await writeBinaryFileAtomic(outputPath, outBytes);
    return { cancelled: false, redactedCount, outputPath };
  }

  const blob = new Blob([outBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return { cancelled: false, redactedCount, outputPath: defaultName };
}

import { getActiveDocument } from '../core/state.js';
import { isTauri, saveFileDialog, writeBinaryFileAtomic } from '../core/platform.js';
import { getCachedPdfBytes } from './loader.js';

/**
 * Etkin PDF sayfasını (vektör yolları ve metinleriyle birlikte) SVG dosyası olarak dışa aktarır.
 */
export async function exportCurrentPageAsSvg() {
  const doc = getActiveDocument();
  if (!doc || !doc.pdfDoc) {
    throw new Error('Açık PDF belgesi bulunamadı.');
  }

  const pageNum = doc.currentPage || 1;
  const cached = getCachedPdfBytes(doc.filePath) || getCachedPdfBytes(`__memory__${doc.id}`);
  const bytes = cached ? new Uint8Array(cached) : new Uint8Array(await doc.pdfDoc.getData());

  const mupdf = await import('mupdf');
  const muDoc = mupdf.Document.openDocument(bytes, 'application/pdf');
  const page = muDoc.loadPage(Math.max(0, pageNum - 1));
  const svg = page.toSVG();
  const svgBytes = new TextEncoder().encode(svg);

  const baseName = (doc.fileName || 'belge').replace(/\.pdf$/i, '');
  const defaultName = `${baseName}_s${pageNum}.svg`;

  if (isTauri()) {
    const outputPath = await saveFileDialog(defaultName, [
      { name: 'SVG Vektör', extensions: ['svg'] },
    ]);
    if (!outputPath) return { cancelled: true };
    await writeBinaryFileAtomic(outputPath, svgBytes);
    return { cancelled: false, outputPath };
  }

  const blob = new Blob([svgBytes], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return { cancelled: false, outputPath: defaultName };
}

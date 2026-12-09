// Page actions that both the Home and the Organize tab offer: one source.
import { getActiveDocument } from '../../../core/state.js';
import { openDialog } from '../../stores/dialogStore.js';

export const compressIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="M9.5 14.5L12 12l2.5 2.5"/></svg>`;
// Eén blad dat in twee delen uiteenvalt (Document splitsen, #381).
export const splitDocumentIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M4 3h7v7H4z"/><path d="M13 14h7v7h-7z"/><path d="M11 6.5h3.5a2 2 0 012 2V12" stroke-linecap="round"/><path d="M14.5 10l2 2 2-2" stroke-linecap="round"/></svg>`;

const pagina = () => {
  const doc = getActiveDocument();
  return { totalPages: doc?.pdfDoc?.numPages, currentPage: doc?.currentPage || 1 };
};

export function openOcr() {
  openDialog('ocr-language', { totalPages: pagina().totalPages });
}

export function openDeletePages() {
  openDialog('delete-pages', pagina());
}

export async function openCompress() {
  const { getCurrentDocumentSize } = await import('../../../pdf/compress.js');
  openDialog('compress', { currentSize: getCurrentDocumentSize() });
}

// Page actions that both the Home and the Organize tab offer: one source.
import { getActiveDocument } from '../../../core/state.js';
import { openDialog } from '../../stores/dialogStore.js';

export const compressIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M12 3H20a2 2 0 0 1 2 2V27a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M18 29V6H22V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M12 3H20a2 2 0 0 1 2 2V27a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="sa" d="M13.5 12H18.5"/><path class="sa" d="M13.5 16H18.5"/><path class="sa" d="M13.5 20H18.5"/><path class="xa" d="M2.5 10L9 16L2.5 22Z"/><path class="xa" d="M29.5 10L23 16L29.5 22Z"/></svg>`;
// Eén blad dat in twee delen uiteenvalt (Document splitsen, #381).
export const splitDocumentIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M6 4H14V28H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fq" d="M11 4H14V28H11Z"/><path class="sk" d="M6 4H14V28H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fp" d="M18 4H22.5L28 9.5V26a2 2 0 0 1-2 2H18Z"/><path class="fq" d="M24 9.5H28V26a2 2 0 0 1-2 2H24Z"/><path class="sk" d="M18 4H22.5L28 9.5V26a2 2 0 0 1-2 2H18Z"/><path class="fa sk" d="M22.5 4V7.5a2 2 0 0 0 2 2H28Z"/><path class="sa" d="M7 13H11"/><path class="sa" d="M7 17H11"/><g class="ik-d"><path class="sa" d="M20 16H24"/><path class="sa" d="M20 20H24"/></g><path class="xs" d="M16 1.5V30.5" stroke-dasharray="2.6 2.6"/></svg>`;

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

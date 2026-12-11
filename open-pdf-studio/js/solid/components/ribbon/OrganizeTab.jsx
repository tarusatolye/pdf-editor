import { startScanTextTool } from '../../../tools/tools/scan-text-tool.js';
import RibbonGroup from './RibbonGroup.jsx';
import AdaptiveGroups from './AdaptiveGroups.jsx';
import RibbonButton from './RibbonButton.jsx';
import RibbonButtonStack from './RibbonButtonStack.jsx';
import { insertPageIcon, deletePageIcon, extractPagesIcon, mergePdfsIcon, watermarkIcon, headerFooterIcon, manageWatermarksIcon, editTextIcon, addTextIcon, ocrIcon, cropMarginsIcon, straightenIcon, shiftPageIcon, resizePagesIcon, rotateLeftIcon, rotateRightIcon } from '../../data/ribbonIcons.js';
import { state, noPdf, getActiveDocument } from '../../../core/state.js';
import { isPdfAReadOnly } from '../../../pdf/loader.js';
import { showInsertPageDialog, showExtractPagesDialog, showMergePdfsDialog, showSecurityDialog } from '../../../ui/chrome/dialogs.js';
import { draaiVanafKnop } from '../../../pdf/pagina-draaien.js';
import { setTool } from '../../../tools/manager.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { openDialog } from '../../stores/dialogStore.js';
import { compareActive, exitCompare } from '../../../compare/compare-store.js';
import { compressIcon, splitDocumentIcon, openOcr, openDeletePages, openCompress } from './pagina-acties.js';

const reorderIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M4.5 3H8.5a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H4.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M6.5 15V6H10.5V13a2 2 0 0 1-2 2Z"/><path class="sk" d="M4.5 3H8.5a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H4.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fp" d="M14 3H18a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M16 15V6H20V13a2 2 0 0 1-2 2Z"/><path class="sk" d="M14 3H18a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fp" d="M23.5 3H27.5a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H23.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M25.5 15V6H29.5V13a2 2 0 0 1-2 2Z"/><path class="sk" d="M23.5 3H27.5a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H23.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><g class="ik-d"><path class="sa" d="M4.5 7H8.5M14 7H18M23.5 7H27.5"/></g><path class="xdk" d="M7 23.5C7 30 25 30 25 23.5"/><path class="xda" d="M7 23.5C7 30 25 30 25 23.5"/><path class="xa" d="M3.5 24H10.5L7 19Z"/><path class="xa" d="M21.5 24H28.5L25 19Z"/></svg>`;
// Edit Pages (#764): a grid of pages with a pencil — the visual page organizer.
const editPagesIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 3H12L15 6V13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M11 15V7H15V13a2 2 0 0 1-2 2Z"/><path class="sk" d="M5 3H12L15 6V13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M12 3V4a2 2 0 0 0 2 2H15Z"/><path class="fp" d="M19 3H26L29 6V13a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M25 15V7H29V13a2 2 0 0 1-2 2Z"/><path class="sk" d="M19 3H26L29 6V13a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M26 3V4a2 2 0 0 0 2 2H29Z"/><path class="fp" d="M5 18H12L15 21V28a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V20a2 2 0 0 1 2-2Z"/><path class="fq" d="M11 30V22H15V28a2 2 0 0 1-2 2Z"/><path class="sk" d="M5 18H12L15 21V28a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V20a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M12 18V19a2 2 0 0 0 2 2H15Z"/><g class="ik-d"><path class="sa" d="M6 8H11"/><path class="sa" d="M20 8H25"/><path class="sa" d="M6 23H11"/></g><g transform="translate(23 23) rotate(40) scale(.8)"><path class="fa sk" d="M-4 -10H4V3H-4Z"/><path class="xa" d="M-4 -10H4V-6.5H-4Z"/><path class="fp sk" d="M-4 3H4L2.4 11H-2.4Z"/><path class="xf" d="M-1 8H1L0 11Z"/><g class="ik-d"><path class="sl" d="M-2.1 -4.5V1.5"/></g></g></svg>`;


// Een slot: documentbeveiliging (#378).
const securityIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M10.5 14V10.5a5.5 5.5 0 0 1 11 0V14"/><path class="da" d="M10.5 14V10.5a5.5 5.5 0 0 1 11 0V14"/><path class="fa" d="M7 14H25a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V16a2 2 0 0 1 2-2Z"/><path class="fk" d="M20 14H25a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H20Z"/><path class="sk" d="M7 14H25a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V16a2 2 0 0 1 2-2Z"/><g class="ik-d"><path class="sl" d="M7.5 16.5V25"/></g><circle class="xf" cx="16" cy="19.5" r="2.3"/><path class="xs" d="M16 20V24"/></svg>`;

const scanTextIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 10V5a2 2 0 0 1 2-2h5"/><path class="da" d="M3 10V5a2 2 0 0 1 2-2h5"/><path class="dk" d="M22 3h5a2 2 0 0 1 2 2v5"/><path class="da" d="M22 3h5a2 2 0 0 1 2 2v5"/><path class="dk" d="M29 22v5a2 2 0 0 1-2 2h-5"/><path class="da" d="M29 22v5a2 2 0 0 1-2 2h-5"/><path class="dk" d="M10 29H5a2 2 0 0 1-2-2v-5"/><path class="da" d="M10 29H5a2 2 0 0 1-2-2v-5"/><path class="xdk" d="M10.5 11H21.5M16 11V22"/><path class="xda" d="M10.5 11H21.5M16 11V22"/></svg>`;

// Scanner en map-OCR (#382).
const scanIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M10 3H19L24 8V20a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M20 22V9H24V20a2 2 0 0 1-2 2Z"/><path class="sk" d="M10 3H19L24 8V20a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M19 3V6a2 2 0 0 0 2 2H24Z"/><g class="ik-d"><path class="sa" d="M12 10H20"/><path class="sa" d="M12 14H18"/></g><path class="fa" d="M3 20a2 2 0 0 1 2-2H27a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fk" d="M3 24H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M3 20a2 2 0 0 1 2-2H27a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="xdk" d="M7 21.5H25"/><path class="xda" d="M7 21.5H25"/><g class="ik-d"><path class="sl" d="M5 20A1 1 0 0 1 6 19.5H12"/></g></svg>`;
const batchOcrIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fk sk" d="M3 8a2 2 0 0 1 2-2H12L15 9H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fp" d="M10 7H22a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path class="fq" d="M20 21V10H24V19a2 2 0 0 1-2 2Z"/><path class="sk" d="M10 7H22a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><g class="ik-d"><path class="sa" d="M11 11H21"/></g><path class="fa" d="M3 14a2 2 0 0 1 2-2H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fk" d="M3 22H29V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M3 14a2 2 0 0 1 2-2H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="xdk" d="M11 23L16 14L21 23M12.8 19.5H19.2"/><path class="xda" d="M11 23L16 14L21 23M12.8 19.5H19.2"/></svg>`;
const batesIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M21 29V10H25V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M19 3V7a2 2 0 0 0 2 2H25Z"/><path class="sa" d="M9 12H21"/><path class="sa" d="M9 16H18"/><path class="xa" d="M12 21H24a1.5 1.5 0 0 1 1.5 1.5V25a1.5 1.5 0 0 1-1.5 1.5H12A1.5 1.5 0 0 1 10.5 25V22.5A1.5 1.5 0 0 1 12 21Z"/><path class="sb" d="M13 23.8H15M17 23.8H19M21 23.8H22.5"/></svg>`;
const redactIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M21 29V10H25V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M19 3V7a2 2 0 0 0 2 2H25Z"/><path class="sa" d="M9 9H17"/><path class="fk sk" d="M8 13H24V19H8Z"/><path class="sa" d="M9 24H16"/><circle class="ea" cx="24" cy="24" r="6"/><path class="el" d="M20.3 22.7A3.9 3.9 0 0 1 23.5 20.1"/><path class="sb" d="M21.624 21.624L26.376 26.376M26.376 21.624L21.624 26.376"/></svg>`;

export default function OrganizeTab() {
  const { t } = useTranslation('ribbon');
  const ro = () => noPdf() || isPdfAReadOnly();

  // Pagina-rotatie bewerkt het document (undo-baar, wordt opgeslagen) en
  // hoort daarom bij de pagina-bewerkingen — verplaatst uit de Beeld-groep
  // van de Start-tab (#200). Draait de geselecteerde miniaturen, of anders de
  // huidige pagina (#464).
  const rotateCurrentPage = (delta) => draaiVanafKnop(delta);

  // Opens the page organizer: a thumbnail grid in which pages are dragged
  // into a new order (#763). Switching the left panel to its thumbnails was
  // all this did before, and those are already showing by default.
  function openPageReorder() {
    if (!getActiveDocument()?.pdfDoc) return;
    openDialog('page-organizer', {});
  }

  // Edit Pages (#764): the same organizer, the primary entry point — there
  // pages are also rotated, deleted, extracted, inserted and split.
  function openEditPages() {
    if (!getActiveDocument()?.pdfDoc) return;
    openDialog('page-organizer', {});
  }

  return (
    <div class="ribbon-content active" id="tab-organize">
      <AdaptiveGroups>
        {/* Edit group — moved here from the Home tab */}
        <RibbonGroup label={t('home.edit')} fam="edit">
          <RibbonButton id="ep-edit-text" title={t('home.editText')} icon={editTextIcon} label={t('home.editText')}
            disabled={ro()} active={state.currentTool === 'editText'} onClick={() => setTool('editText')} />
          <RibbonButton id="ep-add-text" title={t('home.addText')} icon={addTextIcon} label={t('home.addText')}
            disabled={ro()} onClick={() => setTool('text')} />
          <RibbonButton id="ep-scan-text" title={t('organize.scanText')} icon={scanTextIcon} label={t('organize.scanText')}
            disabled={ro()} active={state.currentTool === 'scanText'} onClick={() => startScanTextTool()} />
          <RibbonButton id="ep-ocr" title={t('organize.ocr')} icon={ocrIcon} label={t('organize.ocr')}
            disabled={ro()} onClick={openOcr} />
          <RibbonButton id="ep-crop-margins" title={t('home.cropMargins')} icon={cropMarginsIcon} label={t('home.crop')}
            disabled={ro()} onClick={() => {
              const doc = getActiveDocument();
              openDialog('crop-margins', { totalPages: doc?.pdfDoc?.numPages, currentPage: doc?.currentPage || 1 });
            }} />
          <RibbonButton id="ep-straighten" title={t('organize.straighten')} icon={straightenIcon} label={t('organize.straighten')}
            disabled={ro()} onClick={async () => {
              const { startStraightenPage } = await import('../../../tools/straighten-select.js');
              startStraightenPage();
            }} />
          <RibbonButton id="ep-shift-page" title={t('organize.shiftPage')} icon={shiftPageIcon} label={t('organize.shiftPage')}
            disabled={ro()} onClick={() => {
              const doc = getActiveDocument();
              openDialog('shift-page', { totalPages: doc?.pdfDoc?.numPages || 1, currentPage: doc?.currentPage || 1 });
            }} />
          <RibbonButton id="ep-resize-pages" title={t('home.resizePages')} icon={resizePagesIcon} label={t('home.resize')}
            disabled={ro()} onClick={() => {
              const doc = getActiveDocument();
              openDialog('resize-pages', { totalPages: doc?.pdfDoc?.numPages, currentPage: doc?.currentPage || 1 });
            }} />
          <RibbonButton id="ep-compress-pdf" title={t('organize.compressPdf')} icon={compressIcon} label={t('organize.compressLabel')}
            disabled={noPdf()} onClick={openCompress} />
          {/* Grote knoppen: draaien is een van de meest gebruikte paginabewerkingen. */}
          <RibbonButton id="rotate-left" title={t('home.rotateLeft')} icon={rotateLeftIcon} label={t('home.rotateLeft')}
            disabled={ro()} onClick={() => rotateCurrentPage(-90)} />
          <RibbonButton id="rotate-right" title={t('home.rotateRight')} icon={rotateRightIcon} label={t('home.rotateRight')}
            disabled={ro()} onClick={() => rotateCurrentPage(90)} />
        </RibbonGroup>

        <RibbonGroup label={t('organize.pages')} fam="page">
          <RibbonButton id="edit-pages" title={t('organize.editPagesTitle')} icon={editPagesIcon} label={t('organize.editPages')}
            disabled={ro()} onClick={openEditPages} />
          <RibbonButton id="insert-page" title={t('organize.insertPage')} icon={insertPageIcon} label={t('organize.insert')}
            disabled={noPdf() || isPdfAReadOnly()} onClick={() => showInsertPageDialog()} />
          <RibbonButton id="delete-page" title={t('organize.deletePage')} icon={deletePageIcon} label={t('organize.deleteLabel')}
            disabled={noPdf() || isPdfAReadOnly()}
            onClick={openDeletePages} />
          <RibbonButton id="extract-pages" title={t('organize.extractPages')} icon={extractPagesIcon} label={t('organize.extractLabel')}
            disabled={noPdf() || isPdfAReadOnly()} onClick={() => showExtractPagesDialog()} />
          <RibbonButton id="split-document" title={t('organize.splitDocument')} icon={splitDocumentIcon} label={t('organize.splitLabel')}
            disabled={noPdf()} onClick={() => openDialog('split-document', {})} />
          <RibbonButton id="reorder-pages"
            title={t('organize.reorderPagesTitle') || 'Open thumbnails to drag pages into a new order'}
            icon={reorderIcon}
            label={t('organize.reorderPages') || 'Reorder'}
            disabled={ro()} onClick={openPageReorder} />
        </RibbonGroup>

        <RibbonGroup label={t('organize.scanGroup')} fam="doc">
          <RibbonButton id="ep-scan" title={t('organize.scanTitle')} icon={scanIcon} label={t('organize.scan')}
            onClick={() => openDialog('scan', {})} />
          <RibbonButton id="ep-batch-ocr" title={t('organize.batchOcrTitle')} icon={batchOcrIcon} label={t('organize.batchOcr')}
            onClick={() => openDialog('batch-ocr', {})} />
        </RibbonGroup>

        <RibbonGroup label={t('organize.combine')} fam="page">
          <RibbonButton id="merge-pdfs" title={t('organize.mergePdfs')} icon={mergePdfsIcon} label={t('organize.mergeLabel')}
            disabled={noPdf() || isPdfAReadOnly()} onClick={() => showMergePdfsDialog()} />
          {/* Zelfde knop als op het Beeld-tabblad (ribbon-compare); hier met
              een eigen id zodat beide instanties onafhankelijk in de
              knoppen-rooktest meetellen. */}
          <RibbonButton id="organize-compare"
            title={t('compare.title') || 'Compare PDFs'}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M4 5H10L14 9V25a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fq" d="M10 27V10H14V25a2 2 0 0 1-2 2Z"/><path class="sk" d="M4 5H10L14 9V25a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M10 5V7a2 2 0 0 0 2 2H14Z"/><path class="fp" d="M20 5H26L30 9V25a2 2 0 0 1-2 2H20a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fq" d="M26 27V10H30V25a2 2 0 0 1-2 2Z"/><path class="sk" d="M20 5H26L30 9V25a2 2 0 0 1-2 2H20a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M26 5V7a2 2 0 0 0 2 2H30Z"/><path class="sa" d="M5 14H10"/><path class="sa" d="M5 18H10"/><path class="sa" d="M5 22H10"/><path class="sa" d="M21 14H26"/><path class="sa" d="M21 18H26"/><path class="xs" d="M21 22H26"/><path class="xs" d="M14.4 18H17.6"/></svg>`}
            label={t('compare.title') || 'Compare'}
            disabled={(state.documents?.length || 0) < 1}
            active={compareActive()}
            onClick={() => {
              if (compareActive()) exitCompare();
              else openDialog('compare', {});
            }} />
        </RibbonGroup>

        {/* Three small buttons with their names under each other: narrower
            than three large ones, so the names still fit on a window where
            this group used to fall back to icons only. */}
        <RibbonGroup label={t('organize.watermark')} fam="markup">
          <RibbonButtonStack>
            <RibbonButton size="small" id="add-watermark" title={t('organize.addWatermark')} icon={watermarkIcon} label={t('organize.watermarkLabel')}
              disabled={noPdf() || isPdfAReadOnly()} onClick={async () => { const { showWatermarkDialog } = await import('../../../watermark/watermark-dialog.js'); showWatermarkDialog(); }} />
            <RibbonButton size="small" id="add-header-footer" title={t('organize.addHeaderFooter')} icon={headerFooterIcon} label={t('organize.headerFooter')}
              disabled={noPdf() || isPdfAReadOnly()} onClick={async () => { const { showHeaderFooterDialog } = await import('../../../watermark/watermark-dialog.js'); showHeaderFooterDialog(); }} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="add-bates-number" title="Bates Numaralandırma" icon={batesIcon} label="Bates"
              disabled={noPdf() || isPdfAReadOnly()} onClick={async () => { const { showHeaderFooterDialog } = await import('../../../watermark/watermark-dialog.js'); showHeaderFooterDialog(); }} />
            <RibbonButton size="small" id="manage-watermarks" title={t('organize.manageWatermarks')} icon={manageWatermarksIcon} label={t('organize.manage')}
              disabled={noPdf() || isPdfAReadOnly()} onClick={async () => { const { showManageWatermarksDialog } = await import('../../../watermark/watermark-dialog.js'); showManageWatermarksDialog(); }} />
          </RibbonButtonStack>
        </RibbonGroup>

        {/* Documentbeveiliging (#378): ook voor een alleen-lezen beveiligd
            document, want daar wordt de beveiliging juist vervangen. */}
        <RibbonGroup label={t('organize.protect')} fam="secure">
          <RibbonButton id="document-security" title={t('organize.securityTitle')} icon={securityIcon} label={t('organize.security')}
            disabled={noPdf()} onClick={() => showSecurityDialog()} />
          <RibbonButton id="permanent-redaction" title="Kalıcı Redaksiyon (Hassas verileri kalıcı olarak sil)" icon={redactIcon} label="Redaksiyon"
            disabled={noPdf() || isPdfAReadOnly()} onClick={() => openDialog('redaction', {})} />
        </RibbonGroup>
      </AdaptiveGroups>
    </div>
  );
}

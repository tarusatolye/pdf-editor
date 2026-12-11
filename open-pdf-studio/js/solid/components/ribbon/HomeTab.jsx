import RibbonGroup from './RibbonGroup.jsx';
import AdaptiveGroups from './AdaptiveGroups.jsx';
import RibbonButton from './RibbonButton.jsx';
import RibbonButtonStack from './RibbonButtonStack.jsx';
import SplitButton from './SplitButton.jsx';
import { setTool } from '../../../tools/manager.js';
import { state, noPdf } from '../../../core/state.js';
import { zoomIn, zoomOut, fitWidth, fitPage, actualSize } from '../../../pdf/renderer.js';
import { openFindBar } from '../../../search/find-bar.js';
import { highlightMode, highlightActive, kiesMarkering, markeringKnop } from '../../../tools/highlight-mode.js';
import {
  handIcon, selectTextIcon, screenshotIcon,
  zoomInIcon, zoomOutIcon, fitWidthIcon, actualSizeIcon, fitPageIcon, findIcon,
  highlightIcon, textHighlightIcon, textboxIcon, noteIcon, stampIcon, signatureIcon,
  editTextIcon, ocrIcon, insertPageIcon, deletePageIcon, extractPagesIcon, mergePdfsIcon,
  rotateLeftIcon, rotateRightIcon
} from '../../data/ribbonIcons.js';
import { openDialog } from '../../stores/dialogStore.js';
import { lastCaptureAvailable } from '../../stores/screenshotStore.js';
import { showInsertPageDialog, showExtractPagesDialog, showMergePdfsDialog } from '../../../ui/chrome/dialogs.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { draaiVanafKnop } from '../../../pdf/pagina-draaien.js';
import { isPdfAReadOnly } from '../../../pdf/loader.js';
import { compressIcon, splitDocumentIcon, openOcr, openDeletePages, openCompress } from './pagina-acties.js';

const newDocIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 4H15L21 10V27a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fq" d="M17 29V11H21V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M5 4H15L21 10V27a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M15 4V8a2 2 0 0 0 2 2H21Z"/><path class="sa" d="M7 16H15"/><path class="sa" d="M7 20H17"/><path class="xa" d="M24 2L26.2 7.8L32 10L26.2 12.2L24 18L21.8 12.2L16 10L21.8 7.8Z"/></svg>`;
const emailIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 7H27a2 2 0 0 1 2 2V24a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path class="fq" d="M3 20H29V24a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M5 7H27a2 2 0 0 1 2 2V24a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path class="xf" d="M3 9a2 2 0 0 1 2-2H27a2 2 0 0 1 2 2L16 18.5Z"/><path class="sk" d="M3.4 8.2L16 18.5L28.6 8.2"/><g class="ik-d"><path class="sk" d="M4 24.5L12 17M28 24.5L20 17"/><path class="sl" d="M5 9.5L14 16.8"/></g></svg>`;

export default function HomeTab() {
  const { t } = useTranslation('ribbon');
  const ro = () => noPdf() || isPdfAReadOnly();

  return (
    <div class="ribbon-content active" id="tab-home">
      <AdaptiveGroups>
        <RibbonGroup label={t('home.tools')} fam="nav">
          <RibbonButton id="tool-hand" title={t('home.handTool')} icon={handIcon} label={t('home.hand')}
            disabled={noPdf()} active={state.currentTool === 'hand'} onClick={() => setTool('hand')} />
          <RibbonButton id="tool-select" title={t('home.select') || 'Select'} icon={selectTextIcon} label={t('home.select') || 'Select'}
            disabled={noPdf()} active={state.currentTool === 'select' && !state.textHighlightMode} onClick={() => {
              setTool('select');
              state.armedMarquee = true;
            }} />
          <RibbonButton id="ribbon-find" title={t('home.findCtrlF')} icon={findIcon} label={t('home.find')}
            disabled={noPdf()} onClick={() => openFindBar()} />
          <SplitButton
            id="screenshot-split-btn"
            mainIcon={screenshotIcon}
            mainLabel={t('home.screenshot')}
            mainTitle={t('home.captureRegionTitle')}
            dropdownTitle={t('home.screenshotOptions')}
            disabled={noPdf()}
            onMainClick={async () => {
              const { startRegionScreenshot } = await import('../../../tools/screenshot.js');
              startRegionScreenshot();
            }}
          >
            <button class="ribbon-split-btn-menu-item" id="screenshot-menu-region"
              onClick={async () => {
                const { startRegionScreenshot } = await import('../../../tools/screenshot.js');
                startRegionScreenshot();
              }}>
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="14" height="14">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4"/>
                <rect x="8" y="8" width="8" height="8" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" stroke-dasharray="2 2"/>
              </svg>
              {t('home.region')}
            </button>
            <button class="ribbon-split-btn-menu-item" id="screenshot-menu-page"
              onClick={async () => {
                const { screenshotFullPage } = await import('../../../tools/screenshot.js');
                screenshotFullPage();
              }}>
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="14" height="14">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
                <circle cx="12" cy="13" r="3" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>
              </svg>
              {t('home.fullPage')}
            </button>
            <button class="ribbon-split-btn-menu-item" id="screenshot-menu-quick-copy"
              title={t('home.quickCopyTitle')}
              onClick={async () => {
                const { startRegionScreenshot } = await import('../../../tools/screenshot.js');
                startRegionScreenshot({ snelKopieren: true });
              }}>
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="14" height="14">
                <rect x="8" y="8" width="12" height="12" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>
              </svg>
              {t('home.quickCopy')}
            </button>
            <button class="ribbon-split-btn-menu-item" id="screenshot-menu-overlay"
              title={t('home.placeAsOverlayTitle')}
              disabled={!lastCaptureAvailable()}
              onClick={async () => {
                const { placeLastScreenshotAsOverlay } = await import('../../../tools/screenshot.js');
                placeLastScreenshotAsOverlay();
              }}>
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="14" height="14">
                <rect x="4" y="4" width="12" height="12" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>
                <rect x="9" y="9" width="11" height="11" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" opacity="0.55"/>
              </svg>
              {t('home.placeAsOverlay')}
            </button>
          </SplitButton>
        </RibbonGroup>

        <RibbonGroup label={t('home.view')} fam="nav">
          <RibbonButtonStack>
            <RibbonButton size="small" id="zoom-in-ribbon" title={t('home.zoomIn')} icon={zoomInIcon} label={t('home.zoomIn')}
              disabled={noPdf()} onClick={() => zoomIn()} />
            <RibbonButton size="small" id="zoom-out-ribbon" title={t('home.zoomOut')} icon={zoomOutIcon} label={t('home.zoomOut')}
              disabled={noPdf()} onClick={() => zoomOut()} />
            <RibbonButton size="small" id="actual-size-ribbon" title={t('home.actualSize')} icon={actualSizeIcon} label={t('home.hundredPercent')}
              disabled={noPdf()} onClick={() => actualSize()} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="fit-width" title={t('home.fitWidth')} icon={fitWidthIcon} label={t('home.fitWidth')}
              disabled={noPdf()} onClick={() => fitWidth()} />
            <RibbonButton size="small" id="fit-page-ribbon" title={t('home.fitPage')} icon={fitPageIcon} label={t('home.fitPageLabel')}
              disabled={noPdf()} onClick={() => fitPage()} />
          </RibbonButtonStack>
        </RibbonGroup>

        {/* Everyday markup, text and page actions: the same functions as on the
            Comment and Organize tabs. */}
        <RibbonGroup label={t('home.markup')} fam="markup">
          <SplitButton
            id="home-highlight-split"
            dropdownTitle={t('comment.highlightMode')}
            disabled={ro()}
            main={
              <RibbonButton id="home-highlight"
                title={highlightMode() === 'text'
                  ? `${t('comment.textHighlight')}: ${t('comment.textHighlightTitle')}`
                  : t('comment.areaHighlightTitle')}
                icon={highlightMode() === 'text' ? textHighlightIcon : highlightIcon} label={t('comment.highlight')}
                disabled={ro()} active={highlightActive()} onClick={markeringKnop} />
            }
          >
            <button class="ribbon-split-btn-menu-item" id="home-highlight-menu-area"
              title={t('comment.areaHighlightTitle')}
              classList={{ active: highlightMode() === 'area' }}
              onClick={() => kiesMarkering('area')}>
              <span class="ribbon-split-btn-menu-icon" innerHTML={highlightIcon}></span>
              {t('comment.areaHighlight')}
            </button>
            <button class="ribbon-split-btn-menu-item" id="home-highlight-menu-text"
              title={t('comment.textHighlightTitle')}
              classList={{ active: highlightMode() === 'text' }}
              onClick={() => kiesMarkering('text')}>
              <span class="ribbon-split-btn-menu-icon" innerHTML={textHighlightIcon}></span>
              {t('comment.textHighlight')}
            </button>
          </SplitButton>
          <RibbonButton id="home-textbox" title={t('comment.textBox')} icon={textboxIcon} label={t('comment.textBox')}
            disabled={ro()} active={state.currentTool === 'textbox'} onClick={() => setTool('textbox')} />
          <RibbonButton id="home-note" title={t('comment.note')} icon={noteIcon} label={t('comment.note')}
            disabled={ro()} active={state.currentTool === 'comment'} onClick={() => setTool('comment')} />
          <RibbonButton id="home-stamp" title={t('comment.stamp')} icon={stampIcon} label={t('comment.stamp')}
            disabled={ro()} active={state.currentTool === 'stamp'} onClick={() => setTool('stamp')} />
          <RibbonButton id="home-signature" title={t('comment.signature')} icon={signatureIcon} label={t('comment.signature')}
            disabled={ro()} active={state.currentTool === 'signature'} onClick={() => setTool('signature')} />
        </RibbonGroup>

        <RibbonGroup label={t('comment.text')} fam="edit">
          <RibbonButton id="home-edit-text" title={t('home.editText')} icon={editTextIcon} label={t('home.editText')}
            disabled={ro()} active={state.currentTool === 'editText'} onClick={() => setTool('editText')} />
          <RibbonButton id="home-ocr" title={t('organize.ocr')} icon={ocrIcon} label={t('organize.ocr')}
            disabled={ro()} onClick={openOcr} />
        </RibbonGroup>

        <RibbonGroup label={t('organize.pages')} fam="page">
          <RibbonButton id="home-insert-page" title={t('organize.insertPage')} icon={insertPageIcon} label={t('organize.insert')}
            disabled={ro()} onClick={() => showInsertPageDialog()} />
          <RibbonButton id="home-delete-page" title={t('organize.deletePage')} icon={deletePageIcon} label={t('organize.deleteLabel')}
            disabled={ro()} onClick={openDeletePages} />
          <RibbonButton id="home-extract-pages" title={t('organize.extractPages')} icon={extractPagesIcon} label={t('organize.extractLabel')}
            disabled={ro()} onClick={() => showExtractPagesDialog()} />
          <RibbonButton id="home-split-document" title={t('organize.splitDocument')} icon={splitDocumentIcon} label={t('organize.splitLabel')}
            disabled={noPdf()} onClick={() => openDialog('split-document', {})} />
          <RibbonButton id="home-merge-pdfs" title={t('organize.mergePdfs')} icon={mergePdfsIcon} label={t('organize.mergeLabel')}
            disabled={ro()} onClick={() => showMergePdfsDialog()} />
          <RibbonButtonStack>
            <RibbonButton size="small" id="home-rotate-left" title={t('home.rotateLeft')} icon={rotateLeftIcon} label={t('home.rotateLeft')}
              disabled={ro()} onClick={() => draaiVanafKnop(-90)} />
            <RibbonButton size="small" id="home-rotate-right" title={t('home.rotateRight')} icon={rotateRightIcon} label={t('home.rotateRight')}
              disabled={ro()} onClick={() => draaiVanafKnop(90)} />
          </RibbonButtonStack>
        </RibbonGroup>

        <RibbonGroup label={t('home.document') || 'Document'} fam="doc">
          <RibbonButtonStack>
            <RibbonButton size="small" id="btn-home-new" title={t('home.newDocument') || 'Yeni Belge'}
              icon={newDocIcon} label={t('home.new') || 'Yeni'}
              onClick={() => openDialog('new-doc')} />
            <RibbonButton size="small" id="home-compress-pdf" title={t('organize.compressPdf')} icon={compressIcon} label={t('organize.compressLabel')}
              disabled={noPdf()} onClick={openCompress} />
            <RibbonButton size="small" id="btn-home-email" title={t('home.emailPdf')}
              icon={emailIcon} label="E-mail" disabled={noPdf()}
              onClick={async () => {
                const m = await import('../../../pdf/email-pdf.js');
                m.emailCurrentPdf();
              }} />
          </RibbonButtonStack>
        </RibbonGroup>
      </AdaptiveGroups>
    </div>
  );
}

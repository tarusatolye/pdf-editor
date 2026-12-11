import { Show, For } from 'solid-js';
import RibbonGroup from './RibbonGroup.jsx';
import AdaptiveGroups from './AdaptiveGroups.jsx';
import RibbonButton from './RibbonButton.jsx';
import RibbonButtonStack from './RibbonButtonStack.jsx';
import ThemePicker from './ThemePicker.jsx';
import WorkspaceMenu from './WorkspaceMenu.jsx';
import SplitButton from './SplitButton.jsx';
import { singlePageIcon, continuousIcon, bookViewIcon, facingPagesIcon, navigationIcon, propertiesIcon, annotationsListIcon, toolPaletteIcon, fullscreenIcon, fullscreenExitIcon, elementVisibilityIcon, annotationLayersIcon, rotateLeftIcon, rotateRightIcon } from '../../data/ribbonIcons.js';
import { isFullscreen } from '../../stores/ribbonStore.js';
import { toggleFullscreen } from '../../../ui/chrome/fullscreen.js';
import { toggleSymbolPalette } from '../SymbolPalette.jsx';
import { paletteVisible, toggleToolPalette } from '../ToolPalette.jsx';
import { symbolPaletteVisible } from '../../stores/symbolStore.js';
import { toggleKeystrokeOverlay, keystrokeOverlayVisible } from '../KeystrokeOverlay.jsx';
import { setViewMode } from '../../../pdf/renderer.js';
import { toggleLeftPanel } from '../../../ui/panels/left-panel.js';
import { toggleAnnotationsListPanel } from '../../../ui/panels/annotations-list.js';
import { togglePropertiesPanel } from '../../../ui/panels/properties-panel.js';
import { panelVisible, panelCollapsed } from '../../stores/propertiesStore.js';
import { panelVisible as elementVisibilityPanelVisible, toggleElementVisibilityPanel } from '../../stores/elementVisibilityStore.js';
import { panelVisible as annotationLayersPanelVisible, toggleAnnotationLayersPanel } from '../../stores/annotationLayersStore.js';
import { collapsed as leftPanelCollapsed } from '../../stores/leftPanelStore.js';
import { state, noPdf, getActiveDocument } from '../../../core/state.js';
import { draaiWeergave } from '../../../pdf/weergave-draaien.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { openDialog, showMessage } from '../../stores/dialogStore.js';
import { readerTrackingPath } from '../../../core/reader-mode-tracking.js';
import { setReaderTracking } from '../../../pdf/reader-mode-view.js';
import { compareActive, compareFocused, exitCompare } from '../../../compare/compare-store.js';
import { status as readAloudStatus } from '../../stores/readAloudStore.js';
import { activeTab as leftPanelTab } from '../../stores/leftPanelStore.js';
import { splitsWeergave, hefSplitsingOp, zetSplitSync, openDocumentInSplit } from '../../../pdf/split-view/split-view.js';
import { sneltoetsVoor } from '../../stores/keybindingStore.js';
import { titleWithShortcut } from '../../../core/keybindings/labels.js';

export default function ViewTab() {
  const { t } = useTranslation('ribbon');
  const { t: tCommon } = useTranslation('common');

  // Weergave draaien (#200): alleen het beeld draait, het document niet.
  // Geen bewerking, dus ook bij een alleen-lezen (PDF/A-)document beschikbaar
  // en niet ongedaan te maken. Pagina's echt draaien (opgeslagen, ongedaan
  // te maken) staat op het tabblad Bewerken & combineren.
  const rotateView = (delta) => draaiWeergave(delta);

  // Gesplitste weergave (#715): per document, staat op doc.splitView.
  const splitView = () => state.documents[state.activeDocumentIndex]?.splitView || null;
  const splitDisabled = () => noPdf() || compareFocused();
  // De andere geopende documenten, voor "Open in Split View" in het menu.
  const andereDocumenten = () => {
    const actief = state.documents[state.activeDocumentIndex];
    return state.documents
      .map((d, index) => ({ index, id: d?.id, naam: d?.fileName || '' }))
      .filter((d) => d.index !== state.activeDocumentIndex && d.naam && d.id !== actief?.id);
  };
  const splitVerticalIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 5H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fq" d="M16 5H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H16Z"/><path class="sk" d="M5 5H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="xdk" d="M16 5V27"/><path class="xda" d="M16 5V27"/><g class="ik-d"><path class="sa" d="M6.5 11H12.5"/><path class="sa" d="M6.5 16H12.5"/></g></svg>`;
  const splitSyncIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 5H12a1 1 0 0 1 1 1V26a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fp" d="M20 5H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H20a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path class="sk" d="M5 5H12a1 1 0 0 1 1 1V26a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="sk" d="M20 5H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H20a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path class="xdk" d="M13 12.5H19M17 10.5L19 12.5L17 14.5"/><path class="xda" d="M13 12.5H19M17 10.5L19 12.5L17 14.5"/><path class="xdk" d="M19 19.5H13M15 17.5L13 19.5L15 21.5"/><path class="xda" d="M19 19.5H13M15 17.5L13 19.5L15 21.5"/><g class="ik-d"><path class="sa" d="M5.5 10H9.5"/><path class="sa" d="M22.5 10H26.5"/></g></svg>`;

  return (
    <div class="ribbon-content active" id="tab-view">
      <AdaptiveGroups>
        <RibbonGroup label={t('view.pageDisplay')} fam="nav">
          <RibbonButton id="single-page" title={t('view.singlePage')} icon={singlePageIcon} label={t('view.single')}
            disabled={noPdf()} active={(state.documents[state.activeDocumentIndex]?.viewMode || 'single') === 'single'}
            onClick={() => setViewMode('single')} />
          <RibbonButton id="continuous" title={t('view.continuousTitle')} icon={continuousIcon} label={t('view.continuous')}
            active={(state.documents[state.activeDocumentIndex]?.viewMode || 'single') === 'continuous'
              && !state.documents[state.activeDocumentIndex]?.bookSpread
              && !state.documents[state.activeDocumentIndex]?.facingSpread}
            disabled={noPdf()} onClick={() => setViewMode('continuous')} />
          {/* Boekweergave bouwt op het doorlopende pad (grid-layout via
              bookSpread); nu dat pad weer werkt, is ook deze knop actief. */}
          <RibbonButton id="book-view" title={t('view.bookTitle')} icon={bookViewIcon} label={t('view.book')}
            active={(state.documents[state.activeDocumentIndex]?.viewMode === 'continuous')
              && !!state.documents[state.activeDocumentIndex]?.bookSpread
              && !state.documents[state.activeDocumentIndex]?.facingSpread}
            disabled={noPdf()} onClick={() => setViewMode('book')} />
          {/* Facing (issue #164): twee pagina's naast elkaar als één spread
              tegelijk, niet-doorlopend — bladert per spread. Intern ook
              continuous, maar met facingSpread i.p.v. bookSpread. */}
          <RibbonButton id="facing-view" title={t('view.facingTitle')} icon={facingPagesIcon} label={t('view.facing')}
            active={(state.documents[state.activeDocumentIndex]?.viewMode === 'continuous')
              && !!state.documents[state.activeDocumentIndex]?.facingSpread}
            disabled={noPdf()} onClick={() => setViewMode('facing')} />
          <RibbonButtonStack>
            <RibbonButton size="small" id="view-rotate-left" title={t('view.rotateViewLeftTitle')} icon={rotateLeftIcon} label={t('view.rotateViewLeft')}
              disabled={noPdf()} onClick={() => rotateView(-90)} />
            <RibbonButton size="small" id="view-rotate-right" title={t('view.rotateViewRightTitle')} icon={rotateRightIcon} label={t('view.rotateViewRight')}
              disabled={noPdf()} onClick={() => rotateView(90)} />
          </RibbonButtonStack>
        </RibbonGroup>

        <RibbonGroup label={t('view.splitGroup')} fam="nav">
          <SplitButton
            id="split-view-btn"
            mainIcon={splitVerticalIcon}
            mainLabel={t('view.split')}
            mainTitle={t('view.splitTitle')}
            dropdownTitle={t('view.splitOptions')}
            disabled={splitDisabled()}
            onMainClick={() => { if (splitView()) hefSplitsingOp(); else splitsWeergave('vertical'); }}
          >
            <button class="ribbon-split-btn-menu-item" id="split-menu-vertical"
              title={titleWithShortcut(t('view.splitVertical'), sneltoetsVoor('view.splitVertical'))}
              classList={{ active: splitView()?.richting === 'vertical' }}
              onClick={() => splitsWeergave('vertical')}>
              <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" width="14" height="14"><rect x="3" y="4" width="18" height="16"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
              {t('view.splitVertical')}
            </button>
            <button class="ribbon-split-btn-menu-item" id="split-menu-horizontal"
              title={titleWithShortcut(t('view.splitHorizontal'), sneltoetsVoor('view.splitHorizontal'))}
              classList={{ active: splitView()?.richting === 'horizontal' }}
              onClick={() => splitsWeergave('horizontal')}>
              <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" width="14" height="14"><rect x="3" y="4" width="18" height="16"/><line x1="3" y1="12" x2="21" y2="12"/></svg>
              {t('view.splitHorizontal')}
            </button>
            <button class="ribbon-split-btn-menu-item" id="split-menu-unsplit"
              title={titleWithShortcut(t('view.unsplit'), sneltoetsVoor('view.unsplit'))}
              disabled={!splitView()}
              onClick={() => hefSplitsingOp()}>
              <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" width="14" height="14"><rect x="3" y="4" width="18" height="16"/></svg>
              {t('view.unsplit')}
            </button>
            {/* Een ander geopend document in het tweede paneel (#893, #1316):
                stond alleen in het menu van een tabblad. */}
            <Show when={andereDocumenten().length > 0}>
              <div class="ribbon-split-btn-menu-sep" role="separator"></div>
              <For each={andereDocumenten()}>{(d) => (
                <button class="ribbon-split-btn-menu-item split-menu-document"
                  title={`${tCommon('tabs.openInSplitView')}: ${d.naam}`}
                  onClick={() => openDocumentInSplit(d.index)}>
                  <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" width="14" height="14"><rect x="2" y="5" width="8" height="14"/><rect x="14" y="5" width="8" height="14"/></svg>
                  {`${tCommon('tabs.openInSplitView')}: ${d.naam}`}
                </button>
              )}</For>
            </Show>
          </SplitButton>
          <RibbonButton id="split-view-sync" title={t('view.splitSyncTitle')} icon={splitSyncIcon} label={t('view.splitSync')}
            disabled={splitDisabled() || !splitView()}
            active={!!splitView()?.sync}
            onClick={() => zetSplitSync(!splitView()?.sync)} />
        </RibbonGroup>

        <RibbonGroup label={t('view.display') || 'Display'} fam="nav">
          <RibbonButton id="thin-lines-toggle"
            title={t('view.thinLines') || 'Thin Lines'}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="sa" d="M3 7H29" stroke-width="1"/><path class="sa" d="M3 25H29" stroke-width="1"/><path class="xdk" d="M3 16H29"/><path class="xda" d="M3 16H29"/></svg>`}
            label={t('view.thinLines') || 'Thin Lines'}
            disabled={noPdf()}
            active={state.preferences?.thinLines}
            onClick={() => {
              // Thin Lines (#595): preference + page re-render in the new line
              // mode (all render paths and caches, see pdf/thin-lines.js).
              import('../../../pdf/thin-lines.js').then(m => m.toggleThinLines());
            }} />
          <RibbonButton id="reader-mode-toggle"
            title={t('view.readerModeTip') || 'Remember this PDF\'s page, scroll position and zoom across closing and reopening it. While switched on, a small file is kept next to this PDF, so it also appears in cloud-synced folders (OneDrive, Dropbox, etc.); switching it off removes that file.'}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M16 6H7a3 3 0 0 0-3 3V25H16Z"/><path class="fp" d="M16 6H25a3 3 0 0 1 3 3V25H16Z"/><path class="fq" d="M24 6H25a3 3 0 0 1 3 3V25H24Z"/><path class="sk" d="M16 6H7a3 3 0 0 0-3 3V25H16Z"/><path class="sk" d="M16 6H25a3 3 0 0 1 3 3V25H16Z"/><path class="xdk" d="M16 6V25"/><path class="xda" d="M16 6V25"/><path class="xa" d="M20.5 5.5H24.5V13L22.5 11.2L20.5 13Z"/><g class="ik-d"><path class="sa" d="M7 12H12"/><path class="sa" d="M7 16H12"/><path class="sa" d="M7 20H12"/><path class="sa" d="M19 17H25"/><path class="sa" d="M19 21H25"/></g></svg>`}
            label={t('view.readerMode') || 'Reader Mode'}
            disabled={noPdf() || !readerTrackingPath(getActiveDocument()) || !!getActiveDocument()?._isLoading}
            active={!!getActiveDocument()?.readerModeActive}
            onClick={async () => {
              // Per-document, not global — see loader.js's Reader Mode
              // restore block. Nothing to confirm on turning off: positions
              // live as sidecar files next to each PDF, not a central list
              // that needs a "clear all" step. The sidecar follows the
              // toggle at once (written when switched on, removed when
              // switched off), see setReaderTracking. A document without a
              // file of its own (untitled, never saved) has nowhere to put
              // one, so the button is disabled there — and while the
              // document is still loading, because only then is it known
              // whether the file already has a stored position.
              const doc = getActiveDocument();
              if (!doc) return;
              const ok = await setReaderTracking(doc, !doc.readerModeActive);
              if (!ok) showMessage(t('view.readerModeSaveFailed'));
            }} />
        </RibbonGroup>

        <RibbonGroup label={t('view.panels')} fam="doc">
          <RibbonButton id="ribbon-nav-panel" title={t('view.navigationPanel')} icon={navigationIcon} label={t('view.navigation')}
            disabled={noPdf()} active={!leftPanelCollapsed()} onClick={() => toggleLeftPanel()} />
          <RibbonButton id="ribbon-properties-panel" title={t('view.propertiesPanel')} icon={propertiesIcon} label={t('view.propertiesLabel')}
            disabled={noPdf()}
            active={panelVisible() && !panelCollapsed()}
            onClick={togglePropertiesPanel} />
          <RibbonButton id="ribbon-annotations-list" title={t('view.annotationsList')} icon={annotationsListIcon} label={t('view.annotationsLabel')}
            disabled={noPdf()} onClick={() => toggleAnnotationsListPanel()} />
          <RibbonButton id="ribbon-element-visibility" title={t('elementVisibility.buttonTitle')} icon={elementVisibilityIcon} label={t('elementVisibility.buttonLabel')}
            disabled={noPdf()} active={elementVisibilityPanelVisible()} onClick={toggleElementVisibilityPanel} />
          <RibbonButton id="ribbon-annotation-layers" title={t('annotationLayers.buttonTitle')} icon={annotationLayersIcon} label={t('annotationLayers.buttonLabel')}
            disabled={noPdf()} active={annotationLayersPanelVisible()} onClick={toggleAnnotationLayersPanel} />
          <RibbonButton id="ribbon-drawing-toolbar" title={t('view.drawingToolbar')} icon={toolPaletteIcon} label={t('view.drawingToolbar')}
            active={paletteVisible()} pressed={paletteVisible()} onClick={toggleToolPalette} />
          <RibbonButton id="ribbon-symbol-palette" title={t('view.toolPalette')} icon={toolPaletteIcon} label={t('view.toolPaletteLabel')}
            active={symbolPaletteVisible()} onClick={toggleSymbolPalette} />
          {/* Werkruimten en interfacegrootte (#932). */}
          <WorkspaceMenu />
        </RibbonGroup>

        {/* Read aloud and the structure tags (#384). */}
        <RibbonGroup label={t('view.accessibilityGroup')} fam="help">
          <RibbonButton id="ribbon-read-aloud"
            title={t('view.readAloudTitle')}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M3 12H8L15 6V26L8 20H3Z"/><path class="fk" d="M3 12H8L8 20H3Z"/><path class="sk" d="M3 12H8L15 6V26L8 20H3Z"/><g class="ik-d"><path class="sl" d="M5.2 14V18"/></g><path class="xdk" d="M19.5 11.5A6 6 0 0 1 19.5 20.5"/><path class="xda" d="M19.5 11.5A6 6 0 0 1 19.5 20.5"/><path class="xdk" d="M23.5 7A12 12 0 0 1 23.5 25"/><path class="xda" d="M23.5 7A12 12 0 0 1 23.5 25"/></svg>`}
            label={readAloudStatus() === 'playing' ? t('view.readAloudPause') : t('view.readAloud')}
            disabled={noPdf()}
            active={readAloudStatus() !== 'idle'}
            onClick={() => import('../../../accessibility/read-aloud.js').then((m) => {
              if (m.isReading()) m.togglePauseReadAloud();
              else m.startReadAloud();
            })} />
          <RibbonButtonStack>
            <RibbonButton size="small" id="ribbon-tags-panel" title={t('view.tagsPanelTitle')}
              icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M5 4H14L28 18L18 28L4 14V5a1 1 0 0 1 1-1Z"/><path class="fk" d="M18 28L28 18L23 12.7L11.5 24.2Z"/><path class="sk" d="M5 4H14L28 18L18 28L4 14V5a1 1 0 0 1 1-1Z"/><circle class="fp sk" cx="10" cy="10" r="2.4"/><circle class="xf" cx="10" cy="10" r="1.1"/><g class="ik-d"><path class="sl" d="M6.4 7V12"/></g></svg>`}
              label={t('view.tagsPanel')}
              disabled={noPdf()}
              active={!leftPanelCollapsed() && leftPanelTab() === 'tags'}
              onClick={() => import('../../../ui/panels/left-panel.js').then((m) => m.switchLeftPanelTab('tags'))} />
            <RibbonButton size="small" id="ribbon-accessibility-check" title={t('view.accessibilityCheckTitle')}
              icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M6 5H22a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="fq" d="M20 28V8H24V26a2 2 0 0 1-2 2Z"/><path class="sk" d="M6 5H22a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path class="sa" d="M8 20H16"/><path class="sa" d="M8 24H14"/><path class="xdk" d="M9 14L14 19L28 5"/><path class="xda" d="M9 14L14 19L28 5"/></svg>`}
              label={t('view.accessibilityCheck')}
              disabled={noPdf()}
              onClick={() => openDialog('accessibility-report')} />
          </RibbonButtonStack>
        </RibbonGroup>

        <RibbonGroup label={t('view.appearance')} fam="help">
          <ThemePicker />
        </RibbonGroup>

        <RibbonGroup label={t('view.compareGroup') || 'Compare'} fam="markup">
          <RibbonButton id="ribbon-compare"
            title={t('compare.title') || 'Compare PDFs'}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 4H11L15 8V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fq" d="M11 28V9H15V26a2 2 0 0 1-2 2Z"/><path class="sk" d="M5 4H11L15 8V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M11 4V6a2 2 0 0 0 2 2H15Z"/><path class="fp" d="M19 4H25L29 8V26a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fq" d="M25 28V9H29V26a2 2 0 0 1-2 2Z"/><path class="sk" d="M19 4H25L29 8V26a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M25 4V6a2 2 0 0 0 2 2H29Z"/><path class="yl" d="M19.5 14H27V19H19.5Z"/><path class="sa" d="M6 12H9"/><path class="sa" d="M6 16H12"/><path class="sa" d="M6 20H11"/><path class="sa" d="M20 12H24"/><g class="ik-d"><path class="sa" d="M6 24H10"/><path class="sa" d="M20 24H26"/></g></svg>`}
            label={t('compare.title') || 'Compare'}
            disabled={(state.documents?.length || 0) < 1}
            active={compareActive()}
            onClick={() => {
              if (compareActive()) exitCompare();
              else openDialog('compare', {});
            }} />
        </RibbonGroup>

        <RibbonGroup label={t('view.window') || 'Window'} fam="doc">
          <RibbonButton id="ribbon-fullscreen"
            title={t('view.fullscreen') || 'Fullscreen'}
            icon={isFullscreen() ? fullscreenExitIcon : fullscreenIcon}
            label={t('view.fullscreen') || 'Fullscreen'}
            active={isFullscreen()}
            onClick={() => toggleFullscreen()} />
          <RibbonButton id="ribbon-keystroke-overlay"
            title={t('view.keystrokesHint')}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M5 7H27a2 2 0 0 1 2 2V23a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path class="fk" d="M3 20H29V23a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M5 7H27a2 2 0 0 1 2 2V23a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path class="fp" d="M6 10.5H9.5V14H6Z"/><path class="fp" d="M11.5 10.5H15V14H11.5Z"/><path class="fp" d="M17 10.5H20.5V14H17Z"/><path class="fp" d="M22.5 10.5H26V14H22.5Z"/><path class="xf" d="M9 17.5H23V20.5H9Z"/><g class="ik-d"><path class="sl" d="M6.4 13V11.2"/></g></svg>`}
            label={t('view.keystrokes')}
            active={keystrokeOverlayVisible()}
            onClick={toggleKeystrokeOverlay} />
        </RibbonGroup>
      </AdaptiveGroups>
    </div>
  );
}

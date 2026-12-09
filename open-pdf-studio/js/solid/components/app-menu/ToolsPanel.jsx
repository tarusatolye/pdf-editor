import { Show } from 'solid-js';
import { closeAppMenu } from '../../stores/appMenuStore.js';
import { openDialog } from '../../stores/dialogStore.js';
import { selectPrintArea } from '../../../ui/chrome/dialogs.js';
import { isTauri } from '../../../core/platform.js';
import { useTranslation } from '../../../i18n/useTranslation.js';

// "Belge Araçları": the office tools that used to be six separate rows in
// the File menu, plus print-area. One entry in the menu, one panel here.
export default function ToolsPanel() {
  const { t } = useTranslation('appMenu');
  return (
    <div class="bs-export-panel">
      <h2 class="bs-export-title">{t('documentTools')}</h2>
      <div class="bs-export-cards">
        <div class="bs-export-card" id="tools-workflows" onClick={() => { closeAppMenu(); openDialog('document-workflows'); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M8 13h8M8 17h5"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('workflows')}</h3>
          </div>
        </div>

        <div class="bs-export-card" id="tools-drawing-sets" onClick={() => { closeAppMenu(); openDialog('drawing-sets'); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M7 13h10M7 17h6"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('drawingSets')}</h3>
          </div>
        </div>

        <div class="bs-export-card" id="tools-sheet-links" onClick={() => { closeAppMenu(); openDialog('sheet-links'); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M9 13h6M9 17h6"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('sheetLinks')}</h3>
          </div>
        </div>

        <div class="bs-export-card" id="tools-approval" onClick={() => { closeAppMenu(); openDialog('approval-routing'); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M9 15l2 2 4-4"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('approvalRouting')}</h3>
          </div>
        </div>

        <div class="bs-export-card" id="tools-shared-review" onClick={() => { closeAppMenu(); openDialog('shared-review'); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M8 13h8M8 17h5"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('sharedReview')}</h3>
          </div>
        </div>

        <Show when={isTauri()}>
        <div class="bs-export-card" id="tools-central-review" onClick={() => { closeAppMenu(); openDialog('central-review'); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M8 13h8M8 17h5"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('dialogs:centralReview.title')}</h3>
          </div>
        </div>
        </Show>

        <div class="bs-export-card" id="tools-print-area" onClick={() => { closeAppMenu(); selectPrintArea(); }}>
          <div class="bs-export-card-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <path d="M14 2v6h6"/>
              <path d="M7 14h10v4H7z"/>
            </svg>
          </div>
          <div class="bs-export-card-info">
            <h3>{t('dialogs:print.selectArea')}</h3>
          </div>
        </div>

      </div>
    </div>
  );
}

import { createSignal, onMount, onCleanup, Show, For } from 'solid-js';
import Dialog from '../Dialog.jsx';
import WhatsNewPanel from './WhatsNewDialog.jsx';
import { closeDialog } from '../../stores/dialogStore.js';
import { getAppVersion, isTauri } from '../../../core/platform.js';
import { state } from '../../../core/state.js';
import { savePreferences } from '../../../core/preferences.js';
import { resetWhatsNewList } from '../../../help/whats-new-trigger.js';
import { openVirusscannerMelding } from '../../../help/virusscanner-melding.js';
import { openExtern } from '../../../core/extern-openen.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import appIcoon from '/icon.png';

// The one About window: tab "About" and tab "What's new". Every way of opening
// the release notes (ribbon, start-up check) opens this window on the second
// tab: openDialog('about', { tab: 'whats-new' }), see stores/whatsNewStore.js.
const TABS = ['about', 'whats-new'];

function AboutPanel() {
  const { t } = useTranslation('appMenu');
  const [version, setVersion] = createSignal(t('aboutPanel.version'));

  onMount(async () => {
    const v = await getAppVersion();
    if (v) setVersion(`${t('aboutPanel.version')} ${String(v).replace(/^v/i, '')}`);
  });

  return (
      <div class="bs-about-panel">
        <div class="bs-about-app">
          <div class="bs-about-logo">
            <img src={appIcoon} alt="tPDF" />
          </div>
          <div class="bs-about-app-info">
            <h1 class="bs-about-app-name">{t('aboutPanel.appName')}</h1>
            <p class="bs-about-version">{version()}</p>
            <p class="bs-about-tagline">{t('aboutPanel.tagline')}</p>
          </div>
        </div>

        <p class="bs-about-description">
          {t('aboutPanel.description')}
        </p>

        <div class="bs-about-features">
          <div class="bs-about-feature">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            <span>{t('aboutPanel.featureFree')}</span>
          </div>
          <div class="bs-about-feature">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
            <span>{t('aboutPanel.featureOpen')}</span>
          </div>
          <div class="bs-about-feature">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <span>{t('aboutPanel.featureNoLock')}</span>
          </div>
        </div>

        <div class="bs-about-company">
          <h3 class="bs-about-company-name">{t('aboutPanel.companyName')}</h3>
          <p class="bs-about-company-desc">
            {t('aboutPanel.companyDescription')}
          </p>
        </div>

        <div class="bs-about-links">
          <a href="#" class="bs-about-link" onClick={(e) => { e.preventDefault(); openExtern('https://tarus.tr/'); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            {t('aboutPanel.website')}
          </a>
          <a href="#" class="bs-about-link" onClick={(e) => { e.preventDefault(); openExtern('https://github.com/tarusatolye/pdf-editor'); }}>
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
            </svg>
            GitHub
          </a>
          <a href="#" class="bs-about-link" onClick={(e) => { e.preventDefault(); openExtern('mailto:yazilim@tarus.tr'); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
              <polyline points="22,6 12,13 2,6"/>
            </svg>
            {t('aboutPanel.contact')}
          </a>
          <Show when={isTauri()}>
            <a href="#" id="about-virus-warning" class="bs-about-link" onClick={(e) => { e.preventDefault(); closeDialog('about'); openVirusscannerMelding(); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/>
              </svg>
              {t('dialogs:virusNotice.menu')}
            </a>
          </Show>
          <a href="#" class="bs-about-link" onClick={(e) => { e.preventDefault(); import('../../../ui/chrome/updater.js').then((m) => m.checkForUpdates(false)); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
            Güncellemeleri Denetle
          </a>
        </div>

        <div class="bs-about-footer">
          <p class="bs-about-copyright">{t('aboutPanel.copyright')}</p>
          <p class="bs-about-license">{t('aboutPanel.license')}</p>
        </div>
      </div>
  );
}

export default function AboutDialog(props) {
  const { t } = useTranslation('appMenu');
  const [tab, setTab] = createSignal(props.data?.tab === 'whats-new' ? 'whats-new' : 'about');
  // The notes are only mounted (and fetched) once their tab has been shown.
  const [notesShown, setNotesShown] = createSignal(tab() === 'whats-new');
  const [dontShow, setDontShow] = createSignal(true);

  const selectTab = (id) => {
    setTab(id);
    if (id === 'whats-new') setNotesShown(true);
  };

  // A new opening starts its release list afresh.
  onCleanup(resetWhatsNewList);

  const close = async () => {
    // Looking at the notes and leaving the box ticked marks this version as seen.
    if (notesShown() && dontShow()) {
      try {
        const v = await getAppVersion();
        if (v) {
          state.preferences.lastSeenReleaseVersion = v;
          savePreferences();
        }
      } catch {
        /* ignore */
      }
    }
    closeDialog('about');
  };

  const tabLabel = (id) => (id === 'about' ? t('aboutPanel.title') : t('whatsNew.title'));

  // The footer is the same on both tabs so the Close button never moves; the
  // checkbox only has a meaning on the notes tab and is invisible on the other.
  const footer = (
    <>
      <label class="wn-dont-show" classList={{ 'is-hidden': tab() !== 'whats-new' }}>
        <input
          type="checkbox"
          checked={dontShow()}
          disabled={tab() !== 'whats-new'}
          onChange={(e) => setDontShow(e.currentTarget.checked)}
        />
        {t('whatsNew.dontShowAgain')}
      </label>
      <button type="button" class="wn-close-btn" onClick={close}>
        {t('whatsNew.close')}
      </button>
    </>
  );

  return (
    <Dialog
      title={t('aboutPanel.title')}
      dialogClass="about-dialog whats-new-dialog"
      onClose={close}
      footer={footer}
      footerClass="whats-new-footer"
      bodyClass="whats-new-body"
    >
      <div class="optimize-tabs" role="tablist">
        <For each={TABS}>
          {(id) => (
            <button
              type="button"
              id={`about-tab-${id}`}
              class="optimize-tab"
              classList={{ 'is-active': tab() === id }}
              role="tab"
              aria-selected={tab() === id}
              onClick={() => selectTab(id)}
            >{tabLabel(id)}</button>
          )}
        </For>
      </div>
      <div class="about-pane about-pane-scroll" id="about-pane-about" role="tabpanel" hidden={tab() !== 'about'}>
        <AboutPanel />
      </div>
      <Show when={notesShown()}>
        <div class="about-pane" id="about-pane-whats-new" role="tabpanel" hidden={tab() !== 'whats-new'}>
          <WhatsNewPanel onClose={close} />
        </div>
      </Show>
    </Dialog>
  );
}

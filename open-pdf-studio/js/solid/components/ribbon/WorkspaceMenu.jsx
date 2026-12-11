// Werkruimten en interfacegrootte op het tabblad Beeld (#932): een knop met
// een menu om een opgeslagen indeling te kiezen, de huidige te bewaren, terug
// te gaan naar de standaardindeling en de bediening kleiner of groter te
// maken.

import { createSignal, onMount, onCleanup, For, Show } from 'solid-js';
import { state } from '../../../core/state.js';
import { savePreferences } from '../../../core/preferences.js';
import { normaliseerWerkruimten, leesLayout, zelfdeLayout } from '../../../core/werkruimte.js';
import { UI_SCALES, normalizeUiScale } from '../../../core/ui-scale.js';
import { openDialog } from '../../stores/dialogStore.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { autoShrinkLabel } from './autoShrinkLabel.js';
import { volgPopup } from './ribbon-popup.js';

export const WERKRUIMTE_ICOON = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 4H27a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="fa" d="M3 6a2 2 0 0 1 2-2H10V28H5a2 2 0 0 1-2-2Z"/><path class="fq" d="M22 4H27a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H22Z"/><path class="sk" d="M5 4H27a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path class="sk" d="M10 4V28M22 4V28"/><path class="sk" d="M10 11H22"/><path class="xs" d="M13 7.5H19"/><g class="ik-d"><path class="sa" d="M13 16H19"/><path class="sa" d="M13 20H19"/></g></svg>`;

const toepassen = () => import('../../../ui/panels/werkruimte-toepassen.js');

export default function WorkspaceMenu() {
  const { t } = useTranslation('ribbon');
  const [open, setOpen] = createSignal(false);
  let containerRef;
  let knopRef;
  let menuRef;
  volgPopup(() => menuRef, () => knopRef, open);

  onMount(() => {
    const handler = (e) => {
      if (containerRef && !containerRef.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', handler);
    onCleanup(() => document.removeEventListener('click', handler));
  });

  const lijst = () => normaliseerWerkruimten(state.preferences.workspaces);
  // Een werkruimte is "actief" zolang de indeling er nog precies zo uitziet.
  const isHuidig = (w) => zelfdeLayout(w.layout, leesLayout(state.preferences));
  const schaal = () => normalizeUiScale(state.preferences.uiScale);

  const kies = (naam) => { setOpen(false); toepassen().then(m => m.kiesWerkruimte(naam)); };
  const standaard = () => { setOpen(false); toepassen().then(m => m.herstelStandaardIndeling()); };
  const beheer = () => { setOpen(false); openDialog('workspaces', {}); };
  const zetSchaal = (waarde) => {
    state.preferences.uiScale = normalizeUiScale(waarde);
    savePreferences();
  };

  return (
    <div class="workspace-menu" id="ribbon-workspace" ref={containerRef}>
      <button class="ribbon-btn" id="ribbon-workspace-btn" ref={knopRef} type="button"
        title={t('workspace.buttonTitle')} aria-haspopup="menu" aria-expanded={open()}
        onClick={(e) => { e.stopPropagation(); setOpen(!open()); }}>
        <div class="ribbon-btn-icon" ref={el => { el.innerHTML = WERKRUIMTE_ICOON; }}></div>
        <span class="ribbon-btn-label" ref={el => autoShrinkLabel(el)}>{t('workspace.button')}</span>
        <svg class="workspace-menu-arrow" fill="none" stroke="currentColor" viewBox="0 0 24 24" width="8" height="8" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M6 9l6 6 6-6"/>
        </svg>
      </button>
      <div class={`ribbon-split-btn-menu${open() ? ' show' : ''}`} ref={menuRef} role="menu">
        <div class="ribbon-split-btn-menu-header">{t('workspace.saved')}</div>
        <Show when={lijst().length} fallback={<div class="ribbon-split-btn-menu-empty">{t('workspace.none')}</div>}>
          <For each={lijst()}>
            {(w) => (
              <button class="ribbon-split-btn-menu-item" role="menuitemradio" aria-checked={isHuidig(w)}
                classList={{ active: isHuidig(w) }} onClick={() => kies(w.naam)}>
                {w.naam}
              </button>
            )}
          </For>
        </Show>
        <div class="ribbon-split-btn-menu-sep" role="separator"></div>
        <button class="ribbon-split-btn-menu-item" id="ribbon-workspace-save" role="menuitem" onClick={beheer}>
          {t('workspace.manage')}
        </button>
        <button class="ribbon-split-btn-menu-item" id="ribbon-workspace-reset" role="menuitem" onClick={standaard}>
          {t('workspace.reset')}
        </button>
        <div class="ribbon-split-btn-menu-sep" role="separator"></div>
        <div class="ribbon-split-btn-menu-header">{t('workspace.interfaceSize')}</div>
        <div class="workspace-menu-scales">
          <For each={UI_SCALES}>
            {(waarde) => (
              <button class="ribbon-split-btn-menu-item workspace-menu-scale" role="menuitemradio"
                aria-checked={schaal() === waarde} classList={{ active: schaal() === waarde }}
                onClick={(e) => { e.stopPropagation(); zetSchaal(waarde); }}>
                {`${waarde}%`}
              </button>
            )}
          </For>
        </div>
      </div>
    </div>
  );
}

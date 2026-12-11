import { Show, Switch, Match, onMount, onCleanup, lazy } from 'solid-js';
import { isAppMenuOpen, closeAppMenu, getActivePanel, setActivePanel } from '../../stores/appMenuStore.js';
import { openDialog } from '../../stores/dialogStore.js';
// De panelen van het Bestand-menu laden pas als het menu voor het eerst
// opengaat, als eigen chunk (#454).
const ImportPanel = lazy(() => import('./ImportPanel.jsx'));
const ExportPanel = lazy(() => import('./ExportPanel.jsx'));
const OpenPanel = lazy(() => import('./OpenPanel.jsx'));
const ToolsPanel = lazy(() => import('./ToolsPanel.jsx'));
import { openPDFFile } from '../../../pdf/loader.js';
import { savePDF, savePDFAs } from '../../../pdf/save-commands.js';
import { showPreferencesDialog } from '../../../core/preferences.js';
import { showDocPropertiesDialog, showNewDocDialog, showPrintDialog } from '../../../ui/chrome/dialogs.js';
import { hasUnsavedChanges, getUnsavedDocumentNames } from '../../../ui/chrome/tabs.js';
import { closeWindow, isTauri } from '../../../core/platform.js';
import { meldSchoonAfsluiten } from '../../../herstel/haken.js';
import { aanbod as herstelAanbod, toonHerstelVenster } from '../../../herstel/herstel.js';
import { knopUit, meldingTekst } from '../../../core/webfuncties.js';
import i18next from '../../../i18n/config.js';
import { state } from '../../../core/state.js';
import { persistAllReaderPositions } from '../../../pdf/reader-mode-view.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import {
  annotationsListIcon, annotationLayersIcon, facingPagesIcon, stampIcon,
} from '../../data/ribbonIcons.js';
import { sneltoetsVoor } from '../../stores/keybindingStore.js';
import { kanAllesSluiten } from '../../../ui/chrome/tabs-sluiten-model.js';
import { compareActive } from '../../../compare/compare-store.js';

function MenuItem(props) {
  // Zelfde regel als bij de lintknoppen: wat de webversie niet kan staat uit
  // en draagt de ene melding (#456); als gast ook wat een andere host
  // aanspreekt (#548). Zie js/core/webfuncties.js.
  const geenWebvariant = () => knopUit(props.id, { inTauri: isTauri() });
  return (
    <button
      class={`app-menu-item${props.active ? ' active' : ''}`}
      id={props.id}
      title={geenWebvariant() ? meldingTekst(i18next.t.bind(i18next), props.label) : undefined}
      disabled={geenWebvariant() || props.disabled === true}
      onClick={props.onClick}
    >
      <span class="app-menu-item-icon" innerHTML={props.icon} />
      <span class="app-menu-item-label">{props.label}</span>
      {/* Nog niet beschikbaar: "Binnenkort" waar anders de sneltoets staat. */}
      <span class="app-menu-item-shortcut">{props.shortcut || ''}</span>
    </button>
  );
}

function Divider() {
  return <div class="app-menu-divider" />;
}

// Ribbon icons at the size of the other menu icons.
const menuSized = (svg) => svg.replace('<svg ', '<svg width="20" height="20" ');

const ICONS = {
  new: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fp" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M21 29V10H25V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M19 3V7a2 2 0 0 0 2 2H25Z"/><g class="ik-d"><path class="sa" d="M9 12H17"/><path class="sa" d="M9 16H15"/></g><circle class="oa" cx="23" cy="23" r="6.5"/><path class="ol" d="M18.9 21.5A4.4 4.4 0 0 1 22.4 18.6"/><path class="sb" d="M20.14 23H25.86M23 20.14V25.86"/></svg>',
  open: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fk sk" d="M3 7a2 2 0 0 1 2-2H12L15 8H25a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fp" d="M9 8H21a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z"/><path class="fq" d="M19 20V11H23V18a2 2 0 0 1-2 2Z"/><path class="sk" d="M9 8H21a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z"/><g class="ik-d"><path class="sa" d="M10 12H20"/></g><path class="fa" d="M9 13H29.500a1.500 1.500 0 0 1 1.400 2L27.600 26a2 2 0 0 1-1.900 1.500H3L6.800 14.500A2 2 0 0 1 9 13Z"/><path class="fk" d="M4.800 22H29L27.600 26a2 2 0 0 1-1.900 1.500H3Z"/><path class="sk" d="M9 13H29.500a1.500 1.500 0 0 1 1.400 2L27.600 26a2 2 0 0 1-1.900 1.500H3L6.800 14.500A2 2 0 0 1 9 13Z"/><g class="ik-d"><path class="sl" d="M9.500 15.500H17"/></g></svg>',
  save: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M5 3H22L28 9V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fk" d="M24 5.5L28 9V26a2 2 0 0 1-2 2H22V6Z"/><path class="sk" d="M5 3H22L28 9V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fp sk" d="M9 3H20V10H9Z"/><path class="xa" d="M16.5 4.8H18.4V8.2H16.5Z"/><path class="fp sk" d="M8 17H23V28H8Z"/><g class="ik-d"><path class="sa" d="M10.5 21H20.5"/><path class="sa" d="M10.5 24.5H17"/></g></svg>',
  pdfa: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fp" d="M7 3H21L27 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M23 29V10H27V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M7 3H21L27 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M21 3V7a2 2 0 0 0 2 2H27Z"/><g class="ik-d"><path class="sa" d="M9 10H15"/></g><path class="xdk" d="M10 19L14 23L22 14"/><path class="xda" d="M10 19L14 23L22 14"/></svg>',
  saveAs: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M5 3H22L28 9V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fk" d="M24 5.5L28 9V26a2 2 0 0 1-2 2H22V6Z"/><path class="sk" d="M5 3H22L28 9V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fp sk" d="M9 3H20V10H9Z"/><path class="xa" d="M16.500 4.800H18.400V8.200H16.500Z"/><path class="fp sk" d="M8 17H21V28H8Z"/><g class="ik-d"><path class="sa" d="M10.5 21H18.5"/></g><g transform="translate(25 24) rotate(40) scale(.75)"><path class="fa sk" d="M-4 -10H4V3H-4Z"/><path class="xa" d="M-4 -10H4V-6.500H-4Z"/><path class="fp sk" d="M-4 3H4L2.400 11H-2.400Z"/><path class="xf" d="M-1 8H1L0 11Z"/></g></svg>',
  cloud: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M9 25a6 6 0 0 1-1-11.900A8 8 0 0 1 23.200 11.500A6.800 6.800 0 0 1 23 25Z"/><path class="fk" d="M24.600 12.200A6.800 6.800 0 0 1 23 25H13Z"/><path class="sk" d="M9 25a6 6 0 0 1-1-11.900A8 8 0 0 1 23.200 11.500A6.800 6.800 0 0 1 23 25Z"/><g class="ik-d"><path class="sl" d="M9.500 13.500A6.500 6.500 0 0 1 14 8.500"/></g><path class="xdk" d="M16 22.500V16.500"/><path class="xda" d="M16 22.500V16.500"/><path class="xa" d="M11.500 17.500L16 12.500L20.500 17.500Z"/></svg>',
  print: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fp" d="M11 3H21a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M19 14V6H23V12a2 2 0 0 1-2 2Z"/><path class="sk" d="M11 3H21a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><g class="ik-d"><path class="sa" d="M12 7H20"/></g><path class="fa" d="M5 12H27a2 2 0 0 1 2 2V21a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z"/><path class="fk" d="M3 19H29V21a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M5 12H27a2 2 0 0 1 2 2V21a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z"/><circle class="xf" cx="24.5" cy="15.5" r="1.3"/><path class="fp" d="M11 19H21a2 2 0 0 1 2 2V27a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V21a2 2 0 0 1 2-2Z"/><path class="fq" d="M19 29V22H23V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M11 19H21a2 2 0 0 1 2 2V27a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V21a2 2 0 0 1 2-2Z"/><g class="ik-d"><path class="sa" d="M12 23H20"/></g></svg>',
  import: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M3 18H9L11 22H21L23 18H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fk" d="M3 24H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M3 18H9L11 22H21L23 18H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><g class="ik-d"><path class="sl" d="M5 20.2H8"/></g><path class="xdk" d="M16 3V10"/><path class="xda" d="M16 3V10"/><path class="xa" d="M10.500 9.500H21.500L16 16Z"/></svg>',
  export: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M3 18H9L11 22H21L23 18H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fk" d="M3 24H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M3 18H9L11 22H21L23 18H29V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><g class="ik-d"><path class="sl" d="M5 20.2H8"/></g><path class="xdk" d="M16 16V9"/><path class="xda" d="M16 16V9"/><path class="xa" d="M10.500 9.500H21.500L16 3Z"/></svg>',
  docProperties: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fp" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M21 29V10H25V27a2 2 0 0 1-2 2Z"/><path class="sk" d="M7 3H19L25 9V27a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M19 3V7a2 2 0 0 0 2 2H25Z"/><path class="sa" d="M9 14H21"/><path class="sa" d="M9 18H21"/><path class="sa" d="M9 22H21"/><path class="xs" d="M9 10H13"/></svg>',
  preferences: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M13.7 6.1L14.2 2.9L17.8 2.9L18.3 6.1L21.4 7.3L23.9 5.5L26.5 8.1L24.7 10.6L25.9 13.7L29.1 14.2L29.1 17.8L25.9 18.3L24.7 21.4L26.5 23.9L23.9 26.5L21.4 24.7L18.3 25.9L17.8 29.1L14.2 29.1L13.7 25.9L10.6 24.7L8.1 26.5L5.5 23.9L7.3 21.4L6.1 18.3L2.9 17.8L2.9 14.2L6.1 13.7L7.3 10.6L5.5 8.1L8.1 5.5L10.6 7.3Z"/><path class="fk" d="M24 25.500C20 30 10 28 5.500 22L7 25L16 29.500L24 26Z"/><path class="sk" d="M13.7 6.1L14.2 2.9L17.8 2.9L18.3 6.1L21.4 7.3L23.9 5.5L26.5 8.1L24.7 10.6L25.9 13.7L29.1 14.2L29.1 17.8L25.9 18.3L24.7 21.4L26.5 23.9L23.9 26.5L21.4 24.7L18.3 25.9L17.8 29.1L14.2 29.1L13.7 25.9L10.6 24.7L8.1 26.5L5.5 23.9L7.3 21.4L6.1 18.3L2.9 17.8L2.9 14.2L6.1 13.7L7.3 10.6L5.5 8.1L8.1 5.5L10.6 7.3Z"/><circle class="fp sk" cx="16" cy="16" r="4.6"/><circle class="xf" cx="16" cy="16" r="1.7"/><g class="ik-d"><path class="sl" d="M9 8.500A9 9 0 0 1 14 6.500"/></g></svg>',
  about: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><circle class="fa sk" cx="16" cy="16" r="13"/><path class="fk" d="M28.200 11.500A13 13 0 0 1 11.600 28.200A19 19 0 0 0 28.200 11.500Z"/><circle class="sk" cx="16" cy="16" r="13"/><g class="ik-d"><path class="sl" d="M6.200 11A11 11 0 0 1 11 6.200"/></g><circle class="xf" cx="16" cy="9.8" r="1.7"/><path class="xdk" d="M16 14.500V23"/><path class="xda" d="M16 14.500V23"/></svg>',
  closeAll: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fp" d="M13 3H23L28 8V20a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fq" d="M24 22V9H28V20a2 2 0 0 1-2 2Z"/><path class="sk" d="M13 3H23L28 8V20a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M23 3V6a2 2 0 0 0 2 2H28Z"/><path class="fp" d="M6 9H16L21 14V26a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z"/><path class="fq" d="M17 28V15H21V26a2 2 0 0 1-2 2Z"/><path class="sk" d="M6 9H16L21 14V26a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z"/><path class="fa sk" d="M16 9V12a2 2 0 0 0 2 2H21Z"/><g class="ik-d"><path class="sa" d="M8 16H16"/><path class="sa" d="M8 20H14"/></g><circle class="ea" cx="22.5" cy="23" r="6.5"/><path class="el" d="M18.4 21.5A4.4 4.4 0 0 1 21.9 18.6"/><path class="sb" d="M19.926000000000002 20.426000000000002L25.073999999999998 25.573999999999998M25.073999999999998 20.426000000000002L19.926000000000002 25.573999999999998"/></svg>',
  exit: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa" d="M15 3H7a2 2 0 0 0-2 2V27a2 2 0 0 0 2 2H15"/><path class="sk" d="M15 3H7a2 2 0 0 0-2 2V27a2 2 0 0 0 2 2H15"/><path class="dk" d="M15 3H7a2 2 0 0 0-2 2V27a2 2 0 0 0 2 2H15"/><path class="da" d="M15 3H7a2 2 0 0 0-2 2V27a2 2 0 0 0 2 2H15"/><path class="xdk" d="M11 16H25"/><path class="xda" d="M11 16H25"/><path class="xa" d="M23 10.500L30 16L23 21.500Z"/></svg>',
  extensions: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><g transform="translate(17 15) rotate(45)"><path class="fa sk" d="M-2.700 -4H2.700V10.200a2.700 2.700 0 0 1-5.400 0Z"/><path class="fk" d="M-2.700 4H2.700V10.200a2.700 2.700 0 0 1-5.400 0Z"/><path class="sk" d="M-2.700 -4H2.700V10.200a2.700 2.700 0 0 1-5.400 0Z"/><circle class="xf" cx="0" cy="10" r="1.1"/><path class="fa" d="M-3.200 -14.200A7 7 0 1 0 3.200 -14.200V-9.600H-3.200Z"/><path class="fk" d="M3.200 -14.200A7 7 0 0 1 -3.200 -1.900A7 7 0 0 0 7 -8.200Z"/><path class="sk" d="M-3.200 -14.200A7 7 0 1 0 3.200 -14.200V-9.600H-3.200Z"/><g class="ik-d"><path class="sl" d="M-5.600 -10A5.500 5.500 0 0 0 -3.500 -4.500"/></g></g></svg>',
  annotateScreenshot: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fk sk" d="M11 6.500L12.500 4H19.500L21 6.500Z"/><path class="fa" d="M5 6.500H27a2 2 0 0 1 2 2V24a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.500a2 2 0 0 1 2-2Z"/><path class="fk" d="M3 20H29V24a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M5 6.500H27a2 2 0 0 1 2 2V24a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.500a2 2 0 0 1 2-2Z"/><circle class="fk sk" cx="16" cy="15.5" r="6"/><circle class="fp sk" cx="16" cy="15.5" r="4.2"/><circle class="xf" cx="16" cy="15.5" r="1.8"/><path class="xa" d="M23.500 9.500H26V11.500H23.500Z"/><g class="ik-d"><path class="sl" d="M5.500 9.500H9"/></g></svg>',
  workflows: menuSized(annotationsListIcon),
  drawingSets: menuSized(annotationLayersIcon),
  sheetLinks: menuSized(facingPagesIcon),
  approvalRouting: menuSized(stampIcon),
  sharedReview: '<svg class="ik" width="20" height="20" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M3 7a2 2 0 0 1 2-2H12L15 8H25a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="fk" d="M3 16H27V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path class="sk" d="M3 7a2 2 0 0 1 2-2H12L15 8H25a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle class="fp sk" cx="11.5" cy="14" r="2.8"/><path class="fp sk" d="M6 25a5.500 5.500 0 0 1 11 0Z"/><circle class="xf" cx="20.5" cy="14" r="2.8"/><path class="xf" d="M15 25a5.500 5.500 0 0 1 11 0Z"/><g class="ik-d"><path class="sl" d="M5 8.500H11"/></g></svg>',
};

function actionAndClose(fn) {
  closeAppMenu();
  fn();
}

export default function AppMenu() {
  const { t } = useTranslation('appMenu');
  const { t: tDialogs } = useTranslation('dialogs');

  async function handleExit() {
    closeAppMenu();
    if (hasUnsavedChanges()) {
      const names = getUnsavedDocumentNames().join(', ');
      const message = tDialogs('unsavedChanges.message', { names });
      const title = tDialogs('unsavedChanges.title');
      let result = false;
      if (window.__TAURI__?.dialog?.ask) {
        result = await window.__TAURI__.dialog.ask(
          message,
          { title: title, kind: 'warning' }
        );
      } else {
        result = confirm(message);
      }
      if (!result) return;
    }
    // closeWindow() destroys the window: no close-requested event, so the
    // per-tab close that normally saves the Reader Mode positions never
    // runs. Save them here, for the documents whose tracking is on.
    await persistAllReaderPositions();
    // Likewise the last view of every open file (#1245).
    try {
      (await import('../../../pdf/last-view-app.js')).rememberAllLastViews();
    } catch (e) {
      console.warn('[last-view] not stored:', e);
    }
    // De gebruiker koos afsluiten (en verwerpt wat niet is opgeslagen): een
    // nette afsluiting, de herstelmomentopnamen mogen weg.
    await meldSchoonAfsluiten();
    closeWindow();
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && isAppMenuOpen()) {
      closeAppMenu();
    }
  };

  onMount(() => document.addEventListener('keydown', handleKeyDown));
  onCleanup(() => document.removeEventListener('keydown', handleKeyDown));

  const handleContentClick = (e) => {
    if (e.target === e.currentTarget) {
      closeAppMenu();
    }
  };

  return (
    <Show when={isAppMenuOpen()}>
      <div class="app-menu-overlay visible">
        <div class="app-menu-sidebar">
          <button class="app-menu-back" onClick={closeAppMenu}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            <span>{t('file')}</span>
          </button>
          <div class="app-menu-items">
            <MenuItem icon={ICONS.new} label={t('new')} shortcut={sneltoetsVoor('file.new')} onClick={() => actionAndClose(showNewDocDialog)} />
            <MenuItem icon={ICONS.open} label={t('open')} shortcut={sneltoetsVoor('file.open')} active={getActivePanel() === 'open'} onClick={() => setActivePanel('open')} />
            {/* Alleen-lezen van de site (een oudere versie, #712): opslaan staat uit, Opslaan als (een download) niet. */}
            <MenuItem icon={ICONS.save} label={t('save')} shortcut={sneltoetsVoor('file.save')} disabled={state.documents[state.activeDocumentIndex]?.hostAlleenLezen === true} onClick={() => actionAndClose(savePDF)} />
            <MenuItem icon={ICONS.saveAs} label={t('saveAs')} shortcut={sneltoetsVoor('file.saveAs')} onClick={() => actionAndClose(savePDFAs)} />
            <MenuItem id="menu-save-optimized" icon={ICONS.saveAs} label={t('saveOptimized')} disabled={!state.documents[state.activeDocumentIndex]?.pdfDoc} onClick={() => actionAndClose(() => openDialog('optimize'))} />
            <MenuItem id="menu-print" icon={ICONS.print} label={t('print')} shortcut={sneltoetsVoor('file.print')} onClick={() => actionAndClose(showPrintDialog)} />
            <Divider />
            <MenuItem icon={ICONS.import} label={t('import')} active={getActivePanel() === 'import'} onClick={() => setActivePanel('import')} />
            <MenuItem icon={ICONS.export} label={t('export')} active={getActivePanel() === 'export'} onClick={() => setActivePanel('export')} />
            <Divider />
            <MenuItem id="menu-extensions" icon={ICONS.extensions} label={t('extensions')} onClick={() => { closeAppMenu(); openDialog('extensions'); }} />
            <Divider />
            <MenuItem icon={ICONS.docProperties} label={t('docProperties')} shortcut={sneltoetsVoor('file.properties')} onClick={() => actionAndClose(showDocPropertiesDialog)} />
            <MenuItem id="menu-tools" icon={ICONS.workflows} label={t('documentTools')} active={getActivePanel() === 'tools'} onClick={() => setActivePanel('tools')} />
            {/* Niet-opgeslagen werk dat nog bewaard is: hier terug te vinden nadat het venster is uitgesteld. */}
            <Show when={herstelAanbod().length > 0}>
              <MenuItem id="menu-recover-unsaved" icon={ICONS.about} label={t('dialogs:recovery.menu', { count: herstelAanbod().length })} onClick={() => actionAndClose(toonHerstelVenster)} />
            </Show>
            <Divider />
            <MenuItem icon={ICONS.preferences} label={t('preferences')} shortcut={sneltoetsVoor('app.preferences')} onClick={() => actionAndClose(showPreferencesDialog)} />
            <Divider />
            <MenuItem icon={ICONS.about} label={t('about')} onClick={() => actionAndClose(() => openDialog('about'))} />
            <Divider />
            {/* Alle tabbladen sluiten (#1156): de app blijft open. */}
            <MenuItem id="menu-close-all" icon={ICONS.closeAll} label={t('closeAll')} shortcut={sneltoetsVoor('file.closeAll')} disabled={!kanAllesSluiten({ aantalTabItems: state.documents.length, vergelijkActief: compareActive() })} onClick={() => actionAndClose(() => import('../../../ui/chrome/tabs-sluiten.js').then((m) => m.sluitAlleTabs()).catch((e) => console.warn('[tabs] alles sluiten mislukt:', e)))} />
            <MenuItem icon={ICONS.exit} label={t('exit')} shortcut="Alt+F4" onClick={handleExit} />
          </div>
        </div>
        <div class="app-menu-content" onClick={handleContentClick}>
          <Switch>
            <Match when={getActivePanel() === 'open'}>
              <OpenPanel />
            </Match>
            <Match when={getActivePanel() === 'import'}>
              <ImportPanel />
            </Match>
            <Match when={getActivePanel() === 'export'}>
              <ExportPanel />
            </Match>
            <Match when={getActivePanel() === 'tools'}>
              <ToolsPanel />
            </Match>
          </Switch>
        </div>
      </div>
    </Show>
  );
}

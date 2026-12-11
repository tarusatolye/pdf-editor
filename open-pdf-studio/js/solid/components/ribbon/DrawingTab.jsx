import { Show } from 'solid-js';
import RibbonGroup from './RibbonGroup.jsx';
import AdaptiveGroups from './AdaptiveGroups.jsx';
import RibbonButton from './RibbonButton.jsx';
import RibbonButtonStack from './RibbonButtonStack.jsx';
import { setTool } from '../../../tools/manager.js';
import { startRemoveImageTool } from '../../../tools/tools/remove-image-tool.js';
import { startOffsetTool } from '../../../tools/tools/offset-tool.js';
import { startExtendTool } from '../../../tools/tools/extend-tool.js';
import { startStretchTool } from '../../../tools/tools/stretch-tool.js';
import { startEnlargeTool } from '../../../tools/tools/enlarge-tool.js';
import { startFilletTool, startChamferTool } from '../../../tools/tools/corner-tools.js';
import { startSpotCoordTool } from '../../../tools/tools/spot-coord-tool.js';
import { startWallOpeningTool } from '../../../tools/tools/wall-opening-tool.js';
import { tryStartGMove } from '../../../tools/g-move-mode.js';
import { updateStatusMessage } from '../../../ui/chrome/status-bar.js';
import i18next from '../../../i18n/config.js';
import { state, getActiveDocument, noPdf } from '../../../core/state.js';
import { savePreferences } from '../../../core/preferences.js';
import { isPdfAReadOnly } from '../../../pdf/loader.js';
import { clearSelection, selectAllOnPage } from '../../../core/stores/selection-helpers.js';
import { toggleFindBar } from '../../../search/find-bar.js';
import { contextualTabsVisible } from '../../stores/ribbonStore.js';
import { copyAnnotation, copyAnnotations, pasteFromClipboard, pasteAnnotationsInPlace, duplicateAnnotation } from '../../../annotations/clipboard.js';
import { flipHorizontal, flipVertical, rotateAnnotation } from '../../../annotations/z-order.js';
import { cloneAnnotation } from '../../../annotations/factory.js';
import { recordBulkModify } from '../../../core/undo-manager.js';
import { alignLeft } from '../../../annotations/alignment.js';
import { explodeSelection, joinSelection, createCollection, explodeCollection } from '../../../annotations/segment-ops.js';
import {
  handIcon, selectCommentsIcon, findIcon,
  lineIcon, arrowIcon, drawIcon, eraserIcon, rectIcon, polylineIcon, textboxIcon, noteIcon, ellipseIcon, circleIcon, countIcon,
  calloutIcon, cloudIcon, cloudPolylineIcon,
  measureDistanceIcon, measureAngleIcon, measurePerimeterIcon, measureAreaIcon,
  alignLeftIcon, alignTopIcon, alignBottomIcon,
  flipHIcon, flipVIcon, rotateCwIcon,
  clearAllIcon, calibrateIcon
} from '../../data/ribbonIcons.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { createFullPageScaleRegion, invalidateScaleRegionCache } from '../../../annotations/scale-region.js';
import { redrawAnnotations, redrawContinuous } from '../../../annotations/rendering.js';
import { openDialog } from '../../../bridge.js';
import CountGroupRibbonControls from './CountGroupRibbonControls.jsx';
import WallRibbonControls from './WallRibbonControls.jsx';
import { startNewCount } from '../../stores/countStore.js';

// Nieuwe telling (#1004): het telpictogram met een plusteken.
const countNewIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M5 5V21M10 5V21M15 5V21"/><path class="da" d="M5 5V21M10 5V21M15 5V21"/><path class="xdk" d="M2.5 22L18 4"/><path class="xda" d="M2.5 22L18 4"/><circle class="oa" cx="24" cy="24" r="6.5"/><path class="ol" d="M19.9 22.5A4.4 4.4 0 0 1 23.4 19.6"/><path class="sb" d="M21.14 24H26.86M24 21.14V26.86"/></svg>`;

// Schaalcontrole (#629): een maatlijn met een vinkje.
const scaleCheckIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M3 6H25V16H3Z"/><g class="ik-d"><path class="sa" d="M7 6V11M11 6V13M15 6V11M19 6V13"/><path class="sl" d="M4.5 7.5H10"/></g><circle class="oa" cx="23" cy="23" r="7"/><path class="sb" d="M19.85 23.2L22.3 26.5L26.5 20.2"/></svg>`;

// Generic placeholder icons for buttons without a dedicated icon
const placeholderIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M5 5H27V27H5Z"/><path class="xs" d="M5 5H27V27H5Z" stroke-dasharray="3 2.5"/><path class="sa" d="M11 11L21 21M21 11L11 21"/></svg>`;
const wallIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M3 10H29V22H3Z"/><path class="sa" d="M3 16L9 10M3 22L15 10M10 22L22 10M17 22L29 10M24 22L29 17"/><path class="sk" d="M3 10H29V22H3Z"/></svg>`;
// Door and window hosted by a wall (#1229): the wall with a gap, the door leaf
// with its swing, the window as a frame with glass.
const wallDoorIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M2 22H9V29H2Z"/><path class="fa sk" d="M23 22H30V29H23Z"/><path class="xs" d="M9 6A20 20 0 0 1 27 22" stroke-dasharray="3 2.5"/><path class="xdk" d="M9 25.5V6"/><path class="xda" d="M9 25.5V6"/></svg>`;
const wallWindowIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M2 11H9V21H2Z"/><path class="fa sk" d="M23 11H30V21H23Z"/><path class="fp" d="M9 11H23V21H9Z"/><path class="sk" d="M9 11H23V21H9Z"/><path class="xdk" d="M9 16H23"/><path class="xda" d="M9 16H23"/></svg>`;
const arcIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M4 27A12 12 0 0 1 28 27"/><path class="da" d="M4 27A12 12 0 0 1 28 27"/><path class="xa" d="M1.7999999999999998 24.8h4.4v4.4h-4.4Z"/><path class="xa" d="M25.8 24.8h4.4v4.4h-4.4Z"/><path class="xa" d="M13.8 12.8h4.4v4.4h-4.4Z"/></svg>`;
const splineIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M4 25C6 3 14 3 15 16S24 30 28 7"/><path class="da" d="M4 25C6 3 14 3 15 16S24 30 28 7"/><path class="xa" d="M1.7999999999999998 22.8h4.4v4.4h-4.4Z"/><path class="xa" d="M25.8 4.8h4.4v4.4h-4.4Z"/><circle class="xf" cx="15" cy="16" r="2.2"/></svg>`;
const splineArrowIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M4 25C7 14 14 9 23 11"/><path class="da" d="M4 25C7 14 14 9 23 11"/><path class="xa" d="M20 5L29.5 12L21 19.5Z"/></svg>`;
const hatchIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M4 4H28V28H4Z"/><path class="xs" d="M4 13L13 4M4 22L22 4M7 28L28 7M16 28L28 16M25 28L28 25"/><path class="sk" d="M4 4H28V28H4Z"/></svg>`;
const imageIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M4 6H28V26H4Z"/><path class="xf" d="M5 26L13.120000000000001 14L19.6 21L22.72 18L27 26Z"/><circle class="xf" cx="22" cy="11.600000000000001" r="2.3"/><path class="sk" d="M4 6H28V26H4Z"/></svg>`;
const removeImageIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M3 4H22V20H3Z"/><path class="xf" d="M4 20L10.219999999999999 10.4L15.35 16L17.82 13.6L21 20Z"/><circle class="xf" cx="17.25" cy="8.48" r="2.3"/><path class="sk" d="M3 4H22V20H3Z"/><circle class="ea" cx="23" cy="23" r="7"/><path class="el" d="M18.4 21.3A4.9 4.9 0 0 1 22.3 18.1"/><path class="sb" d="M20.228 20.228L25.772 25.772M25.772 20.228L20.228 25.772"/></svg>`;
const moveIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M16 8V24M8 16H24"/><path class="da" d="M16 8V24M8 16H24"/><path class="xa" d="M16 2.5L21.5 9H10.5Z"/><path class="xa" d="M16 29.5L21.5 23H10.5Z"/><path class="xa" d="M2.5 16L9 10.5V21.5Z"/><path class="xa" d="M29.5 16L23 10.5V21.5Z"/></svg>`;
const spotCoordIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M4 28L15.8 16.2"/><path class="da" d="M4 28L15.8 16.2"/><path class="dk" d="M3 29H13"/><path class="da" d="M3 29H13"/><path class="fp sk" d="M26 12a6 6 0 1 0-12 0a6 6 0 1 0 12 0"/><path class="xs" d="M20 2.5V7M20 17V21.5M10 12H14.5M25.5 12H30"/><circle class="xf" cx="20" cy="12" r="1.6"/></svg>`;
const filletIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M4 27H15"/><path class="da" d="M4 27H15"/><path class="dk" d="M25 17V4"/><path class="da" d="M25 17V4"/><g class="ik-d"><path class="sa" d="M15 27H25V17" stroke-dasharray="3 2.5"/></g><path class="xdk" d="M15 27A10 10 0 0 0 25 17"/><path class="xda" d="M15 27A10 10 0 0 0 25 17"/></svg>`;
const chamferIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M4 27H11"/><path class="da" d="M4 27H11"/><path class="dk" d="M25 13V4"/><path class="da" d="M25 13V4"/><g class="ik-d"><path class="sa" d="M11 27H25V13" stroke-dasharray="3 2.5"/></g><path class="xdk" d="M11 27L25 13"/><path class="xda" d="M11 27L25 13"/></svg>`;
const copyAnnIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fl sk" d="M11 4H27V20H11Z"/><path class="fa sk" d="M4 11H20V27H4Z"/><g class="ik-d"><path class="sl" d="M6 13V25"/></g></svg>`;
const arrayIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M3 3H14V14H3Z"/><path class="fl sk" d="M18 3H29V14H18Z"/><path class="fl sk" d="M3 18H14V29H3Z"/><path class="fl sk" d="M18 18H29V29H18Z"/></svg>`;
const trimIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 10H15"/><path class="da" d="M3 10H15"/><path class="dk" d="M3 22H15"/><path class="da" d="M3 22H15"/><g class="ik-d"><path class="sa" d="M15 10H29M15 22H29" stroke-dasharray="3 2.5"/></g><path class="xdk" d="M16 3V29"/><path class="xda" d="M16 3V29"/></svg>`;
const extendIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 10H13"/><path class="da" d="M3 10H13"/><path class="dk" d="M3 22H13"/><path class="da" d="M3 22H13"/><path class="xs" d="M13 10H22M13 22H22" stroke-dasharray="3 2.5"/><path class="xa" d="M21 6.5L26 10L21 13.5Z"/><path class="xa" d="M21 18.5L26 22L21 25.5Z"/><path class="xdk" d="M28 3V29"/><path class="xda" d="M28 3V29"/></svg>`;
const pasteIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M5 6H27V29H5Z"/><path class="fp" d="M9 10H23V25H9Z"/><path class="fq" d="M23 10V25H9"/><path class="sk" d="M9 10H23V25H9Z"/><path class="fk sk" d="M11 3H21V9H11Z"/><g class="ik-d"><path class="sa" d="M12 15H20"/><path class="sa" d="M12 19H18"/></g></svg>`;
// Plakken op plaats: klembord-icoon met richtkruis (exacte positie).
const pasteInPlaceIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M5 6H27V29H5Z"/><path class="fp sk" d="M9 10H23V25H9Z"/><path class="fk sk" d="M11 3H21V9H11Z"/><circle class="fp" cx="16" cy="17.5" r="3.5"/><path class="xs" d="M16 17.5m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0"/><g class="ik-d"><path class="xs" d="M16 11.5V13.5M16 21.5V23.5M10.5 17.5H12.5M19.5 17.5H21.5"/></g></svg>`;
const cutIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M11.5 21L25 4"/><path class="da" d="M11.5 21L25 4"/><path class="dk" d="M20.5 21L7 4"/><path class="da" d="M20.5 21L7 4"/><path class="fa sk" d="M13 24.5a4 4 0 1 0-8 0a4 4 0 1 0 8 0"/><path class="fa sk" d="M27 24.5a4 4 0 1 0-8 0a4 4 0 1 0 8 0"/><circle class="xf" cx="16" cy="15.2" r="1.9"/></svg>`;
const deleteIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M8 9H24L22.8 27a2 2 0 0 1-2 2H11.2a2 2 0 0 1-2-2Z"/><path class="fk" d="M24 9L22.8 27a2 2 0 0 1-2 2H18L19.5 9Z"/><path class="sk" d="M8 9H24L22.8 27a2 2 0 0 1-2 2H11.2a2 2 0 0 1-2-2Z"/><path class="fa sk" d="M12 3.5H20V6.5H12Z"/><path class="dk" d="M4.5 8H27.5"/><path class="da" d="M4.5 8H27.5"/><path class="sa" d="M13 13.5V24M19 13.5V24"/><g class="ik-d"><path class="sl" d="M10.4 12V22"/></g></svg>`;
const tableIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M4 6H28V26H4Z"/><path class="fa" d="M4 6H28V12H4Z"/><path class="sa" d="M4 18.5H28M12 6V26M20 6V26"/><path class="sk" d="M4 6H28V26H4Z"/><path class="sk" d="M4 12H28"/></svg>`;
const knipselIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M11 10H28V28H11Z"/><path class="fq" d="M24 10H28V28H24Z"/><path class="sk" d="M11 10H28V28H11Z"/><g class="ik-d"><path class="sa" d="M15 19H24"/><path class="sa" d="M15 23H22"/></g><path class="xs" d="M3 4H19V18H3Z" stroke-dasharray="3 2.5"/><circle class="xf" cx="3" cy="4" r="1.5"/><circle class="xf" cx="19" cy="18" r="1.5"/></svg>`;
const knipselPlakIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M4 8H21V29H4Z"/><path class="fk sk" d="M8.5 5H16.5V10H8.5Z"/><path class="fp" d="M7.5 12H17.5V25H7.5Z"/><path class="sk" d="M7.5 12H17.5V25H7.5Z"/><path class="xdk" d="M16 22H24"/><path class="xda" d="M16 22H24"/><path class="xa" d="M23 16.5L30 22L23 27.5Z"/></svg>`;
const scaleRegionIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="xs" d="M3 5H29V27H3Z" stroke-dasharray="3 2.5"/><path class="fa sk" d="M7 12H25V21H7Z"/><g class="ik-d"><path class="sa" d="M11 12V16M15 12V18M19 12V16M23 12V18"/></g><path class="sl" d="M8.5 13.5H14"/></svg>`;
const labelIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M3 16L11.5 7.5A2 2 0 0 1 13 7H26a2 2 0 0 1 2 2V23a2 2 0 0 1-2 2H13a2 2 0 0 1-1.5-.5Z"/><path class="fk" d="M28 17V23a2 2 0 0 1-2 2H13a2 2 0 0 1-1.5-.5L9 22Z"/><path class="sk" d="M3 16L11.5 7.5A2 2 0 0 1 13 7H26a2 2 0 0 1 2 2V23a2 2 0 0 1-2 2H13a2 2 0 0 1-1.5-.5Z"/><circle class="fp" cx="11" cy="16" r="2.2"/><circle class="sk" cx="11" cy="16" r="2.2"/><g class="ik-d"><path class="sl" d="M16 12.5H24"/></g><path class="sa" d="M16 17H24"/></svg>`;
// L-shape outline tool
const lShapeIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M6 4H17V16H28V28H6Z"/><path class="fk" d="M17 16H28V28H6V24H17Z"/><path class="sk" d="M6 4H17V16H28V28H6Z"/><g class="ik-d"><path class="sl" d="M8.4 6V26M18.6 18.4H26"/></g><path class="xa" d="M14.8 13.8h4.4v4.4h-4.4Z"/></svg>`;
// Radius dimension: circle with a centre-to-rim line and 'R'
const radiusIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M5 19a10 10 0 1 0 20 0a10 10 0 1 0-20 0"/><path class="da" d="M5 19a10 10 0 1 0 20 0a10 10 0 1 0-20 0"/><path class="xdk" d="M15 19L22.1 11.9"/><path class="xda" d="M15 19L22.1 11.9"/><circle class="xf" cx="15" cy="19" r="2"/><g class="ik-d"><path class="sa" d="M3.5 3.5V11.5M3.5 3.5H7A2.7 2.7 0 0 1 7 8.9H3.5M7.2 8.9L10 11.5"/></g></svg>`;
// Diameter dimension: circle with a through line and diameter glyph
const diameterIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M6 16a10 10 0 1 0 20 0a10 10 0 1 0-20 0"/><path class="da" d="M6 16a10 10 0 1 0 20 0a10 10 0 1 0-20 0"/><path class="xdk" d="M8.9 23.1L23.1 8.9"/><path class="xda" d="M8.9 23.1L23.1 8.9"/><circle class="xf" cx="8.9" cy="23.1" r="2.2"/><circle class="xf" cx="23.1" cy="8.9" r="2.2"/></svg>`;
// Explode: a shape bursting into separate segments
const explodeIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="xdk" d="M4 4L11 11"/><path class="xda" d="M4 4L11 11"/><path class="xdk" d="M28 4L21 11"/><path class="xda" d="M28 4L21 11"/><path class="xdk" d="M4 28L11 21"/><path class="xda" d="M4 28L11 21"/><path class="xdk" d="M28 28L21 21"/><path class="xda" d="M28 28L21 21"/><path class="fa sk" d="M12 12H20V20H12Z"/><g class="ik-d"><path class="sl" d="M13.5 14.5H16.5"/></g></svg>`;
// Join: two segments merging into one at a node
const joinIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 8L16 21L29 8"/><path class="da" d="M3 8L16 21L29 8"/><circle class="xa" cx="16" cy="21" r="3.6"/><g class="ik-d"><path class="xs" d="M16 9V14" stroke-dasharray="3 2.5"/></g></svg>`;
// Split: a line divided at a mid node
const splitIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 22H14"/><path class="da" d="M3 22H14"/><path class="dk" d="M18 22H29"/><path class="da" d="M18 22H29"/><path class="xs" d="M16 6V27" stroke-dasharray="3 2.5"/><circle class="xa" cx="16" cy="22" r="3"/></svg>`;
// Break: a line with a removed middle span (gap)
const breakIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 16H11"/><path class="da" d="M3 16H11"/><path class="dk" d="M21 16H29"/><path class="da" d="M21 16H29"/><path class="xs" d="M11 9V23M21 9V23"/><g class="ik-d"><path class="sa" d="M13 16H19" stroke-dasharray="3 2.5"/></g></svg>`;
// Lengthen: a line with a double arrow along its axis
const lengthenIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M8 16H24"/><path class="da" d="M8 16H24"/><path class="xa" d="M2.5 16L9 10.5V21.5Z"/><path class="xa" d="M29.5 16L23 10.5V21.5Z"/><g class="ik-d"><path class="sa" d="M16 11V21"/></g></svg>`;
// Offset: two parallel lines with an arrow between them
const offsetIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 8H29"/><path class="da" d="M3 8H29"/><path class="xdk" d="M3 25H29"/><path class="xda" d="M3 25H29"/><path class="xs" d="M16 11.5V19"/><path class="xa" d="M11.5 17.5L16 23L20.5 17.5Z"/></svg>`;
// Stretch: a solid box being pulled into a dashed box
const stretchIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M3 9H18V23H3Z"/><path class="xs" d="M18 9H29V23H18" stroke-dasharray="3 2.5"/><path class="xs" d="M11 16H21"/><path class="xa" d="M20 11.5L28 16L20 20.5Z"/><g class="ik-d"><path class="sl" d="M5 11V21"/></g></svg>`;
// Enlarge: small square growing into a big square
const enlargeIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M3 18H13V28H3Z"/><path class="xs" d="M14 3H29V18H14Z" stroke-dasharray="3 2.5"/><path class="xs" d="M9 23L19 13"/><path class="xa" d="M23 9L15.8 11.2L20.8 16.2Z"/></svg>`;
// Collection create: group objects into a bracketed set
const collectionCreateIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="xs" d="M14 9H23V18" stroke-dasharray="3 2.5"/><path class="fa sk" d="M3 3H14V15H3Z"/><path class="fl sk" d="M18 18H29V29H18Z"/><circle class="xf" cx="23" cy="9" r="2.2"/></svg>`;
// Collection explode: dissolve a group back into loose objects
const collectionExplodeIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa sk" d="M3 3H13V13H3Z"/><path class="fa sk" d="M19 3H29V13H19Z"/><path class="fa sk" d="M11 19H21V29H11Z"/><g class="ik-d"><path class="xs" d="M15 8H17M16 14V17"/></g></svg>`;

function copySelected() {
  const sel = getActiveDocument()?.selectedAnnotations || [];
  if (sel.length === 0) return;
  if (sel.length > 1) copyAnnotations(sel);
  else copyAnnotation(sel[0]);
}

function cutSelected() {
  const sel = getActiveDocument()?.selectedAnnotations || [];
  if (sel.length === 0) return;
  if (sel.length > 1) copyAnnotations(sel);
  else copyAnnotation(sel[0]);
  // Then delete via synthetic Delete event
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
}

function deleteSelected() {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
}

function flipSelectedH() {
  const anns = [...(getActiveDocument()?.selectedAnnotations || [])];
  if (!anns.length) return;
  const originals = anns.map(a => cloneAnnotation(a));
  for (const ann of anns) flipHorizontal(ann);
  recordBulkModify(anns, originals);
}

function flipSelectedV() {
  const anns = [...(getActiveDocument()?.selectedAnnotations || [])];
  if (!anns.length) return;
  const originals = anns.map(a => cloneAnnotation(a));
  for (const ann of anns) flipVertical(ann);
  recordBulkModify(anns, originals);
}

function rotateSelected() {
  // Rotate the current selection 90° clockwise — same operation the Arrange
  // (Schikken) tab exposes, wired here for the Modify group.
  const anns = [...(getActiveDocument()?.selectedAnnotations || [])];
  if (!anns.length) return;
  const originals = anns.map(a => cloneAnnotation(a));
  for (const ann of anns) rotateAnnotation(ann, 90);
  recordBulkModify(anns, originals);
}

// Pictogrammen van de snapmodi: de lijn of vorm in de lijnkleur, de
// snapmarkering erop zoals die bij het tekenen verschijnt.
const snapMasterIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fa" d="M6 4H13V15a3 3 0 0 0 6 0V4H26V15a10 10 0 0 1-20 0Z"/><path class="fk" d="M26 15a10 10 0 0 1-10 10V18a3 3 0 0 0 3-3V4H26Z"/><path class="sk" d="M6 4H13V15a3 3 0 0 0 6 0V4H26V15a10 10 0 0 1-20 0Z"/><path class="xa" d="M6 4H13V10H6Z"/><path class="xa" d="M19 4H26V10H19Z"/><g class="ik-d"><path class="sl" d="M8.5 11V17"/></g><path class="xs" d="M16 28.5V30"/></svg>`;
const snapEndpointIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 29L20 12"/><path class="da" d="M3 29L20 12"/><path class="xa" d="M19 4H28V13H19Z"/></svg>`;
const snapMidpointIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 29L29 3"/><path class="da" d="M3 29L29 3"/><path class="xa" d="M16 8L24 22H8Z"/></svg>`;
const snapVertexIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M3 29L12.5 15"/><path class="da" d="M3 29L12.5 15"/><path class="dk" d="M29 29L19.5 15"/><path class="da" d="M29 29L19.5 15"/><path class="xa" d="M16 3L24 11L16 19L8 11Z"/></svg>`;
const snapStartPointIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="dk" d="M12 20L29 3"/><path class="da" d="M12 20L29 3"/><circle class="xa" cx="9" cy="23" r="6"/><circle class="fp" cx="9" cy="23" r="1.8"/></svg>`;
const snapCenterIcon = `<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="sa" d="M5 16a11 11 0 1 0 22 0a11 11 0 1 0-22 0" stroke-dasharray="3 2.5"/><circle class="xa" cx="16" cy="16" r="3.6"/><g class="ik-d"><path class="xs" d="M16 8V11.5M16 20.5V24M8 16H11.5M20.5 16H24"/></g></svg>`;

// Eén snapmodus in de lintgroep 'Snap': een aan/uit-knop die de
// bijbehorende voorkeur schakelt en meteen bewaart (net als de
// voorkeuren-dialog). Zonder de hoofdschakelaar staat de knop uit.
function SnapOption(props) {
  const on = () => state.preferences[props.prefKey] !== false && state.preferences.enableObjectSnap === true;
  const toggle = () => { state.preferences[props.prefKey] = !on(); savePreferences(); };
  return (
    <RibbonButton size="small" id={props.id} title={props.label} label={props.label} icon={props.icon}
      extraClass="snap-knop" active={on()} pressed={on() ? 'true' : 'false'}
      disabled={state.preferences.enableObjectSnap !== true} onClick={toggle} />
  );
}

function moveSelected() {
  // CAD-stijl verplaatsen met basispunt (de 'mv'-flow uit g-move-mode):
  // klik 1 kiest het basispunt, slepen óf een getypte verplaatsing (50,0)
  // plaatst de selectie. Beide klikken object-snappen naar bestaande punten.
  if (tryStartGMove({ basePoint: true })) {
    updateStatusMessage(
      i18next.t('drawing.moveBase', {
        ns: 'ribbon',
        defaultValue: 'Move: click the base point, then the destination — or type a displacement like 50,0 + Enter',
      }),
      5000,
    );
  } else {
    updateStatusMessage(
      i18next.t('drawing.moveNoSelection', {
        ns: 'ribbon',
        defaultValue: 'Move: select an object first',
      }),
      5000,
    );
  }
}

// The drawing groups are exported as a standalone fragment so the merged
// "Tekenen & annotatie" tab (AnnotateTab) can compose them alongside the
// comment groups inside a single AdaptiveGroups container.
export function DrawingGroups() {
  const { t } = useTranslation('ribbon');
  const { t: tProperties } = useTranslation('properties');
  const ro = () => noPdf() || isPdfAReadOnly();
  const cs = t('common.comingSoon') || 'Coming soon';

  return (
    <>

        {/* SELECTION */}
        <RibbonGroup label={t('drawing.selection')} fam="nav">
          <RibbonButton id="dr-select" title={t('home.select')} icon={selectCommentsIcon} label={t('home.select')}
            disabled={noPdf()} active={state.currentTool === 'select' && !state.textHighlightMode} onClick={() => setTool('select')} />
          <RibbonButton id="dr-pan" title={t('home.handTool')} icon={handIcon} label={t('home.hand')}
            disabled={noPdf()} active={state.currentTool === 'hand'} onClick={() => setTool('hand')} />
          <RibbonButtonStack>
            {/* selectAllOnPage/clearSelection zetten alleen state; zonder
                redraw blijven selectiehandvatten en de contextuele tabs
                (Opmaak/Schikken) achter op de werkelijke selectie. */}
            <RibbonButton size="small" id="dr-select-all" title={t('drawing.selectAll')} icon={selectCommentsIcon} label={t('drawing.selectAll')}
              disabled={noPdf()} onClick={() => {
                selectAllOnPage();
                if (getActiveDocument()?.viewMode === 'continuous') redrawContinuous();
                else redrawAnnotations();
              }} />
            <RibbonButton size="small" id="dr-deselect" title={t('drawing.deselect')} icon={selectCommentsIcon} label={t('drawing.deselect')}
              disabled={noPdf()} onClick={() => {
                clearSelection();
                if (getActiveDocument()?.viewMode === 'continuous') redrawContinuous();
                else redrawAnnotations();
              }} />
            <RibbonButton size="small" id="dr-find" title={t('drawing.findReplace')} icon={findIcon} label={t('drawing.findReplace')}
              disabled={noPdf()} onClick={() => toggleFindBar()} />
          </RibbonButtonStack>
        </RibbonGroup>

        {/* DRAW — uniform grid of small icon-only buttons (CAD toolbar style).
            All buttons are 26×26 size=small; the compact group's flex-wrap CSS
            wraps them into rows. */}
        <RibbonGroup label={t('drawing.draw')} compact fam="measure">
          {/* Row 1 */}
          <RibbonButton size="small" id="dr-line" title={t('comment.line')} icon={lineIcon}
            disabled={ro()} active={state.currentTool === 'line'} onClick={() => setTool('line')} />
          <RibbonButton size="small" id="dr-polyline" title={`${t('comment.polylineTitle')} — ${t('drawing.dimHint')}`} icon={polylineIcon}
            disabled={ro()} active={state.currentTool === 'polyline'} onClick={() => setTool('polyline')} />
          <RibbonButton size="small" id="dr-wall" title={tProperties('quantities.type.wall')} icon={wallIcon}
            disabled={ro()} active={state.currentTool === 'wall'} onClick={() => {
              // Palette walls keep their overrides; the ribbon starts with the standard wall.
              state.toolOverrides = null;
              setTool('wall');
            }} />
          <RibbonButton size="small" id="dr-wall-door" title={t('drawing.wallDoor')} icon={wallDoorIcon}
            disabled={ro()} active={state.currentTool === 'wallDoor'} onClick={() => startWallOpeningTool('door')} />
          <RibbonButton size="small" id="dr-wall-window" title={t('drawing.wallWindow')} icon={wallWindowIcon}
            disabled={ro()} active={state.currentTool === 'wallWindow'} onClick={() => startWallOpeningTool('window')} />
          <RibbonButton size="small" id="dr-arrow" title={t('comment.arrow')} icon={arrowIcon}
            disabled={ro()} active={state.currentTool === 'arrow'} onClick={() => setTool('arrow')} />
          <RibbonButton size="small" id="dr-spline-arrow" title={t('comment.splineArrowTitle')} icon={splineArrowIcon}
            disabled={ro()} active={state.currentTool === 'splineArrow'} onClick={() => setTool('splineArrow')} />
          <RibbonButton size="small" id="dr-draw" title={t('comment.freehand')} icon={drawIcon}
            disabled={ro()} active={state.currentTool === 'draw'} onClick={() => setTool('draw')} />
          <RibbonButton size="small" id="dr-eraser" title={t('drawing.eraser')} icon={eraserIcon}
            disabled={ro()} active={state.currentTool === 'eraser'} onClick={() => setTool('eraser')} />
          <RibbonButton size="small" id="dr-rect" title={`${t('comment.rectangle')} — ${t('drawing.dimHint')}`} icon={rectIcon}
            disabled={ro()} active={state.currentTool === 'box'} onClick={() => setTool('box')} />
          <RibbonButton size="small" id="dr-arc" title={t('drawing.arc')} icon={arcIcon}
            disabled={ro()} active={state.currentTool === 'arc'} onClick={() => setTool('arc')} />
          <RibbonButton size="small" id="dr-hatch" title={t('comment.filledArea')} icon={hatchIcon}
            disabled={ro()} active={state.currentTool === 'filledArea'} onClick={() => setTool('filledArea')} />
          <RibbonButton size="small" id="dr-text" title={t('comment.textBox')} icon={textboxIcon}
            disabled={ro()} active={state.currentTool === 'textbox'} onClick={() => setTool('textbox')} />
          <RibbonButton size="small" id="dr-note" title={t('comment.note')} icon={noteIcon}
            disabled={ro()} active={state.currentTool === 'comment'} onClick={() => setTool('comment')} />
          {/* Row 2 */}
          <RibbonButton size="small" id="dr-spline" title={t('comment.splineTitle')} icon={splineIcon}
            disabled={ro()} active={state.currentTool === 'spline'} onClick={() => setTool('spline')} />
          <RibbonButton size="small" id="dr-circle" title={`${t('format.circle') || 'Circle'} — ${t('drawing.dimHint')}`} icon={circleIcon}
            disabled={ro()} active={state.currentTool === 'circle'} onClick={() => setTool('circle')} />
          <RibbonButton size="small" id="dr-ellipse" title={`${t('comment.ellipse') || 'Ellipse'} — ${t('drawing.dimHint')}`} icon={ellipseIcon}
            disabled={ro()} active={state.currentTool === 'ellipse'} onClick={() => setTool('ellipse')} />
          <RibbonButton size="small" id="dr-count" title={t('drawing.count')} icon={countIcon}
            disabled={ro()} active={state.currentTool === 'count'} onClick={() => setTool('count')} />
          <RibbonButton size="small" id="dr-l-shape" title={`${t('drawing.lShape')} — ${t('drawing.dimHint')}`} icon={lShapeIcon}
            disabled={ro()} active={state.currentTool === 'lshape'} onClick={() => setTool('lshape')} />
          <RibbonButton size="small" id="dr-image" title={t('drawing.image')} icon={imageIcon}
            disabled={ro()}
            onClick={() => import('../../../annotations/image-drop.js').then((m) => m.kiesEnPlaatsAfbeelding())} />
          <RibbonButton size="small" id="dr-remove-image" title={t('drawing.removeImage')} icon={removeImageIcon}
            disabled={ro()} active={state.currentTool === 'removeImage'} onClick={() => startRemoveImageTool()} />
        </RibbonGroup>

        {/* SNAP — object-snap-modi direct naast de tekeninstrumenten.
            Zelfde voorkeuren als het Voorkeuren-dialog, zodat het engine-
            gedeelte (snap-engine.js) ze bij elke muisbeweging leest. */}
        <RibbonGroup label={t('drawing.snapGroup')} fam="measure">
          <RibbonButton id="dr-snap-master" title={t('drawing.snapObjectSnapTip')} label={t('drawing.snapObjectSnap')}
            icon={snapMasterIcon} extraClass="snap-knop" active={state.preferences.enableObjectSnap === true}
            pressed={state.preferences.enableObjectSnap === true ? 'true' : 'false'}
            onClick={() => { state.preferences.enableObjectSnap = state.preferences.enableObjectSnap !== true; savePreferences(); }} />
          <div class="ribbon-snap-options">
            <SnapOption id="dr-snap-endpoint" prefKey="snapToEndpoints" label={t('drawing.snapEndpoint')} icon={snapEndpointIcon} />
            <SnapOption id="dr-snap-midpoint" prefKey="snapToMidpoints" label={t('drawing.snapMidpoint')} icon={snapMidpointIcon} />
            <SnapOption id="dr-snap-vertex" prefKey="snapToVertices" label={t('drawing.snapVertex')} icon={snapVertexIcon} />
            <SnapOption id="dr-snap-startpoint" prefKey="snapToStartPoints" label={t('drawing.snapStartPoint')} icon={snapStartPointIcon} />
            <SnapOption id="dr-snap-center" prefKey="snapToCenters" label={t('drawing.snapCenter')} icon={snapCenterIcon} />
          </div>
        </RibbonGroup>

        {/* LIJN-OPTIES — alleen zichtbaar bij het lijn-gereedschap. Bevat het
            'Doorlopend'-vinkje dat de doorlopende (keten) tekenmodus schakelt.
            Deelt exact dezelfde preference (state.preferences.lineContinue) als
            het vinkje in het eigenschappen-paneel — één bron van waarheid. */}
        <Show when={state.currentTool === 'line'}>
          <RibbonGroup label={t('comment.line') || 'Lijn'} fam="measure">
            <label class="ribbon-checkbox-option" title={t('drawing.lineContinueTip') || 'Elke klik verbindt het volgende segment met het vorige'}>
              <input
                type="checkbox"
                checked={state.preferences.lineContinue === true}
                onChange={(e) => { state.preferences.lineContinue = e.currentTarget.checked; savePreferences(); }}
              />
              <span>{t('drawing.lineContinue') || 'Doorlopend'}</span>
            </label>
          </RibbonGroup>
        </Show>

        {/* WAND-OPTIES — alleen bij het wandgereedschap (#1230): de dikte van
            de volgende wand (Amerikaanse maten op een blad in voet of inch,
            metrische op een metrisch blad) en de locatielijn die de klikken
            volgen: hartlijn, linkervlak of rechtervlak. */}
        <Show when={state.currentTool === 'wall'}>
          <RibbonGroup label={tProperties('quantities.type.wall')} fam="measure">
            <WallRibbonControls />
          </RibbonGroup>
        </Show>

        <Show when={state.currentTool === 'cloud' || state.currentTool === 'cloudPolyline'}>
          <RibbonGroup label={t('comment.cloud')} fam="measure">
            <label class="ribbon-checkbox-option">
              <input type="checkbox" checked={state.preferences.cloudAttachNote === true}
                onChange={(e) => { state.preferences.cloudAttachNote = e.currentTarget.checked; savePreferences(); }} />
              <span>{t('drawing.cloudAttachNote')}</span>
            </label>
          </RibbonGroup>
        </Show>

        {/* TELGROEP — alleen bij het telgereedschap (#935): de groep waar
            nieuwe markeringen in komen, met het totaal per groep, de kleur
            van de hele groep en een nieuwe groep aanmaken. Nieuwe telling
            (#1004) begint met één klik een volgende groep (eigen naam en
            kleur, nummering weer vanaf 1); Enter doet hetzelfde. */}
        <Show when={state.currentTool === 'count'}>
          <RibbonGroup label={t('drawing.countGroup')} fam="measure">
            <RibbonButton id="dr-count-new" title={t('drawing.countNewTip')} icon={countNewIcon}
              label={t('drawing.countNew')} disabled={ro()} onClick={() => startNewCount()} />
            <CountGroupRibbonControls />
          </RibbonGroup>
        </Show>

        {/* VECTORKNIPSEL — een gebied uit deze tekening knippen en elders
            vectorieel plakken. Zie js/pdf/vector-embed.js. */}
        <RibbonGroup label={t('drawing.snippetGroup') || 'Knipsel'} fam="measure">
          <RibbonButton id="btn-vector-snippet"
            title={t('drawing.vectorSnippetTitle') || 'Knip een gebied uit deze tekening; het blijft vector'}
            icon={knipselIcon}
            label={t('drawing.vectorSnippet') || 'Vectorknipsel'}
            disabled={ro()}
            active={state.currentTool === 'vectorSnippet'}
            onClick={() => setTool('vectorSnippet')} />
          <RibbonButton id="btn-vector-snippet-paste"
            title={t('drawing.vectorSnippetPasteTitle') || 'Plak het geknipte gebied hier, met behoud van vectordata'}
            icon={knipselPlakIcon}
            label={t('drawing.vectorSnippetPaste') || 'Plak knipsel'}
            disabled={ro()}
            onClick={async () => {
              const { plakKnipsel, heeftKnipsel } = await import('../../../annotations/vector-snippet-clipboard.js');
              if (!heeftKnipsel()) {
                const { default: i18next } = await import('../../../i18n/config.js');
                const { updateStatusMessage } = await import('../../../ui/chrome/status-bar.js');
                updateStatusMessage(i18next.t('vectorSnippet.clipboardEmpty'));
                return;
              }
              const ann = plakKnipsel({});
              if (!ann) return;
              const { redrawAnnotations, redrawContinuous } = await import('../../../annotations/rendering.js');
              const doc = state.documents[state.activeDocumentIndex];
              if (doc?.viewMode === 'continuous') redrawContinuous(); else redrawAnnotations();
            }} />
        </RibbonGroup>

        {/* SCHAAL — moved here from the Opmerkingen tab: full labelled buttons
            for Schaalgebied + Schaalgebied op pagina. */}
        <RibbonGroup label={t('measure.scaleGroup') || 'Schaal'} fam="measure">
          {/* Documentschaal: referentielijn of een standaardschaal, metrisch
              en imperiaal (#972). Was alleen via het contextmenu van een
              meting bereikbaar. */}
          <RibbonButton id="btn-calibrate-scale"
            title={t('comment.calibrateTitle') || 'Scale Calibration'}
            icon={calibrateIcon}
            label={t('comment.calibrate') || 'Calibrate'}
            disabled={ro()}
            onClick={() => openDialog('calibration', { referencePixelLength: null })} />
          <RibbonButton id="btn-create-scale-region"
            title={t('comment.scaleRegion') || 'Draw a scale region with its own calibration'}
            icon={scaleRegionIcon}
            label={t('comment.scaleRegion') || 'Schaalgebied'}
            disabled={ro()}
            active={state.currentTool === 'scaleRegion'}
            onClick={() => setTool('scaleRegion')} />
          <RibbonButton id="btn-create-scale-region-full-page"
            title={t('comment.scaleRegionFullPageTitle') || 'Place a scale region covering the whole page'}
            icon={`<svg class="ik" viewBox="0 0 32 32" fill="none"><path class="fp" d="M8 5H24V27H8Z"/><path class="sk" d="M8 5H24V27H8Z"/><path class="xs" d="M3 3H29V29H3Z" stroke-dasharray="3 2.5"/><path class="sa" d="M12 14V18M16 14V20M20 14V18"/></svg>`}
            label={t('comment.scaleRegionFullPage') || 'Schaalgebied op pagina'}
            disabled={ro()}
            onClick={() => {
              const ann = createFullPageScaleRegion();
              if (!ann) return;
              invalidateScaleRegionCache();
              const doc = getActiveDocument();
              if (doc?.viewMode === 'continuous') redrawContinuous();
              else redrawAnnotations();
              openDialog('scale-region', { annotationId: ann.id, pageNum: ann.page, isNew: true });
            }} />
          {/* Schaalcontrole (#629): een tweede bekende maat nameten. */}
          <RibbonButton id="btn-scale-check"
            title={t('measure.scaleCheckTitle')}
            icon={scaleCheckIcon}
            label={t('measure.scaleCheck')}
            disabled={ro()}
            onClick={() => openDialog('scale-check', {})} />
        </RibbonGroup>

        {/* De stavenreeks staat bewust NIET op de ribbon maar in het
            toolpalette (NL IFC Bouw), bij de andere constructieve objecten. */}

        {/* ANNOTATE */}
        <RibbonGroup label={t('drawing.annotate')} fam="markup">
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-area" title={t('measure.measureArea') || 'Oppervlakte meten'} icon={measureAreaIcon} label={t('drawing.area') || 'Oppervlakte'}
              disabled={ro()} active={state.currentTool === 'measureArea'} onClick={() => setTool('measureArea')} />
            <RibbonButton size="small" id="dr-length" title={t('measure.measureDistance')} icon={measureDistanceIcon} label={t('drawing.length') || 'Lengte'}
              disabled={ro()} active={state.currentTool === 'measureDistance'} onClick={() => setTool('measureDistance')} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            {/* "Uitgelijnd" + "Lineair" merged into a single Maatlijn button —
                both fired the same measureDistance tool anyway. */}
            <RibbonButton size="small" id="dr-dimension" title={t('measure.measureDistance')} icon={measureDistanceIcon} label={t('drawing.dimension') || 'Maatlijn'}
              disabled={ro()} active={state.currentTool === 'measureDistance'} onClick={() => setTool('measureDistance')} />
            <RibbonButton size="small" id="dr-angular" title={t('measure.measureAngle')} icon={measureAngleIcon} label={t('drawing.angular')}
              disabled={ro()} active={state.currentTool === 'measureAngle'} onClick={() => setTool('measureAngle')} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            {/* Spot Coord — één klik labelt de X,Y-coördinaten van een punt */}
            <RibbonButton size="small" id="dr-spot-coord" title={t('drawing.spotCoord')} icon={spotCoordIcon} label={t('drawing.spotCoord')}
              disabled={ro()} active={state.currentTool === 'spotCoord'} onClick={() => startSpotCoordTool()} />
            {/* Radius — 2-click radius dimension (centre → rim) */}
            <RibbonButton size="small" id="dr-radius" title={t('drawing.radius')} icon={radiusIcon} label={t('drawing.radius')}
              disabled={ro()} active={state.currentTool === 'radius'} onClick={() => setTool('radius')} />
            {/* Diameter — 2-click diameter dimension (side → side) */}
            <RibbonButton size="small" id="dr-diameter" title={t('drawing.diameter')} icon={diameterIcon} label={t('drawing.diameter')}
              disabled={ro()} active={state.currentTool === 'diameter'} onClick={() => setTool('diameter')} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            {/* Nulpunt van de coördinaatlabels van dit blad */}
            <RibbonButton size="small" id="dr-coord-origin" title={t('drawing.coordOrigin')} icon={spotCoordIcon} label={t('drawing.coordOrigin')}
              disabled={ro()} active={state.currentTool === 'coordOrigin'} onClick={() => openDialog('coord-origin', {})} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-leader" title={t('comment.callout')} icon={calloutIcon} label={t('drawing.leader')}
              disabled={ro()} active={state.currentTool === 'callout'} onClick={() => setTool('callout')} />
            <RibbonButton size="small" id="dr-label" title={t('drawing.label')} icon={labelIcon} label={t('drawing.label')}
              disabled={ro()} active={state.currentTool === 'textbox'} onClick={() => setTool('textbox')} />
            {/* Table — no scheduleTable tool registered; deferred */}
            <RibbonButton size="small" id="dr-table" title={cs} icon={tableIcon} label={t('drawing.table')}
              disabled={true} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-cloud" title={t('comment.cloud')} icon={cloudIcon} label={t('comment.cloud')}
              disabled={ro()} active={state.currentTool === 'cloud'} onClick={() => setTool('cloud')} />
            <RibbonButton size="small" id="dr-cloud-polyline" title={t('comment.cloudPolyline')} icon={cloudPolylineIcon} label={t('comment.cloudPolyline')}
              disabled={ro()} active={state.currentTool === 'cloudPolyline'} onClick={() => setTool('cloudPolyline')} />
            <RibbonButton size="small" id="dr-measure" title={t('measure.measurePerimeter')} icon={measurePerimeterIcon} label={t('drawing.measure')}
              disabled={ro()} active={state.currentTool === 'measurePerimeter'} onClick={() => setTool('measurePerimeter')} />
          </RibbonButtonStack>
        </RibbonGroup>

        {/* MODIFY — icon-only buttons (issue #278: "Wijzigen" toont alleen
            iconen; volledige naam blijft als tooltip beschikbaar). */}
        <RibbonGroup label={t('drawing.modify')} iconOnly fam="edit">
          {/* Bloksgewijs: 3 kolommen × 2 kleine iconen zodat de groep een
              net, gelijkmatig blok vormt i.p.v. een mix van grote losse
              knoppen en een kleine stapel. */}
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-move" title={t('drawing.moveBasePoint')} icon={moveIcon} label={t('drawing.move')}
              disabled={ro()} onClick={moveSelected} />
            <RibbonButton size="small" id="dr-copy" title={t('drawing.copy')} icon={copyAnnIcon} label={t('drawing.copy')}
              disabled={ro()} onClick={() => duplicateAnnotation()} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-mirror-h" title={t('arrange.flipHorizontally')} icon={flipHIcon} label={t('drawing.mirrorH')}
              disabled={ro()} onClick={flipSelectedH} />
            <RibbonButton size="small" id="dr-mirror-v" title={t('arrange.flipVertically')} icon={flipVIcon} label={t('drawing.mirrorV')}
              disabled={ro()} onClick={flipSelectedV} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-array" title={t('drawing.array')} icon={arrayIcon} label={t('drawing.array')}
              disabled={ro()} active={state.currentTool === 'array'} onClick={() => setTool('array')} />
            {/* Rotate — roteer de selectie 90° CW (zelfde operatie als de Schikken-tab) */}
            <RibbonButton size="small" id="dr-rotate" title={t('drawing.rotate')} icon={rotateCwIcon} label={t('drawing.rotate')}
              disabled={ro()} onClick={rotateSelected} />
          </RibbonButtonStack>
        </RibbonGroup>

        {/* EDIT — modify-gereedschappen (Inkorten, Verlengen, Uitlijnen, …).
            Deze werken uitsluitend op bestaande geometrie / een geselecteerd
            object, dus de hele groep is alleen zichtbaar zodra er een selectie
            actief is. Hergebruikt hetzelfde reactieve signaal dat de
            contextuele tabs (Opmaak/Schikken) toont: contextualTabsVisible()
            == selectedAnnotations.length > 0. Bij deselectie verdwijnt de
            volledige RibbonGroup (geen lege groep-kop). (issue #280) */}
        <Show when={contextualTabsVisible()}>
        <RibbonGroup label={t('drawing.edit')} fam="edit">
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-trim" title={t('drawing.trim')} icon={trimIcon} label={t('drawing.trim')}
              disabled={ro()} active={state.currentTool === 'trim'} onClick={() => setTool('trim')} />
            <RibbonButton size="small" id="dr-extend" title={t('drawing.extend')} icon={extendIcon} label={t('drawing.extend')}
              disabled={ro()} active={state.currentTool === 'extend'} onClick={() => startExtendTool()} />
            <RibbonButton size="small" id="dr-offset" title={t('drawing.offset')} icon={offsetIcon} label={t('drawing.offset')}
              disabled={ro()} active={state.currentTool === 'offset'} onClick={() => startOffsetTool()} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-fillet" title={t('drawing.fillet')} icon={filletIcon} label={t('drawing.fillet')}
              disabled={ro()} active={state.currentTool === 'fillet'} onClick={() => startFilletTool()} />
            <RibbonButton size="small" id="dr-chamfer" title={t('drawing.chamfer')} icon={chamferIcon} label={t('drawing.chamfer')}
              disabled={ro()} active={state.currentTool === 'chamfer'} onClick={() => startChamferTool()} />
            <RibbonButton size="small" id="dr-stretch" title={t('drawing.stretch')} icon={stretchIcon} label={t('drawing.stretch')}
              disabled={ro()} active={state.currentTool === 'stretch'} onClick={() => startStretchTool()} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            {/* Vergroten/verkleinen (CAD-stijl schalen) rond een basispunt */}
            <RibbonButton size="small" id="dr-enlarge" title={t('drawing.enlarge')} icon={enlargeIcon} label={t('drawing.enlarge')}
              disabled={ro()} active={state.currentTool === 'enlarge'} onClick={() => startEnlargeTool()} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-split" title={t('drawing.split')} icon={splitIcon} label={t('drawing.split')}
              disabled={ro()} active={state.currentTool === 'split'} onClick={() => setTool('split')} />
            <RibbonButton size="small" id="dr-align" title={t('arrange.alignLeft')} icon={alignLeftIcon} label={t('drawing.align')}
              disabled={ro()} onClick={() => alignLeft()} />
            <RibbonButton size="small" id="dr-explode" title={t('drawing.explode')} icon={explodeIcon} label={t('drawing.explode')}
              disabled={ro()} onClick={() => explodeSelection()} />
          </RibbonButtonStack>
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-break" title={t('drawing.break')} icon={breakIcon} label={t('drawing.break')}
              disabled={ro()} active={state.currentTool === 'break'} onClick={() => setTool('break')} />
            <RibbonButton size="small" id="dr-join" title={t('drawing.join')} icon={joinIcon} label={t('drawing.join')}
              disabled={ro()} onClick={() => joinSelection()} />
            <RibbonButton size="small" id="dr-lengthen" title={t('drawing.lengthen')} icon={lengthenIcon} label={t('drawing.lengthen')}
              disabled={ro()} active={state.currentTool === 'lengthen'} onClick={() => setTool('lengthen')} />
          </RibbonButtonStack>
        </RibbonGroup>
        </Show>

        {/* CLIPBOARD */}
        <RibbonGroup label={t('drawing.clipboard')} fam="doc">
          <RibbonButton id="dr-paste" title={t('drawing.paste')} icon={pasteIcon} label={t('drawing.paste')}
            disabled={ro()} onClick={() => pasteFromClipboard()} />
          <RibbonButton id="dr-paste-in-place" title={t('drawing.pasteInPlace')} icon={pasteInPlaceIcon} label={t('drawing.pasteInPlace')}
            disabled={ro()} onClick={() => pasteAnnotationsInPlace()} />
          {/* Knippen / Kopiëren / Verwijderen — icon-only (issue #278);
              de naam blijft als tooltip beschikbaar. */}
          <RibbonButtonStack>
            <RibbonButton size="small" iconOnly id="dr-cut" title={t('drawing.cut')} icon={cutIcon} label={t('drawing.cut')}
              disabled={ro()} onClick={cutSelected} />
            <RibbonButton size="small" iconOnly id="dr-clip-copy" title={t('drawing.copy')} icon={copyAnnIcon} label={t('drawing.copy')}
              disabled={ro()} onClick={copySelected} />
            <RibbonButton size="small" iconOnly id="dr-delete" title={t('drawing.delete')} icon={deleteIcon} label={t('drawing.delete')}
              disabled={ro()} onClick={deleteSelected} />
          </RibbonButtonStack>
        </RibbonGroup>

        {/* COLLECTION */}
        <RibbonGroup label={t('drawing.collection')} fam="doc">
          <RibbonButtonStack>
            <RibbonButton size="small" id="dr-coll-create" title={t('drawing.collectionCreate')} icon={collectionCreateIcon} label={t('drawing.collectionCreate')}
              disabled={ro()} onClick={() => createCollection()} />
            <RibbonButton size="small" id="dr-coll-explode" title={t('drawing.collectionExplode')} icon={collectionExplodeIcon} label={t('drawing.collectionExplode')}
              disabled={ro()} onClick={() => explodeCollection()} />
          </RibbonButtonStack>
        </RibbonGroup>

    </>
  );
}

export default function DrawingTab() {
  return (
    <div class="ribbon-content active" id="tab-drawing">
      <AdaptiveGroups>
        <DrawingGroups />
      </AdaptiveGroups>
    </div>
  );
}

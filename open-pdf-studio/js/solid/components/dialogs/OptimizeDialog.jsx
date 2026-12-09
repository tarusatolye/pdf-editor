import { createSignal, For, Show } from 'solid-js';
import Dialog from '../Dialog.jsx';
import { closeDialog } from '../../stores/dialogStore.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { formatBytes, getCurrentDocumentSize } from '../../../pdf/compress.js';
import {
  BUILTIN_IDS, DEFAULT_PRESET_ID, presetSettings, normalizeSettings, toEngineOptions, autoThreshold,
  loadUserPresets, saveUserPresets, upsertUserPreset, deleteUserPreset, qualityLevelOf,
} from '../../../pdf/optimize-ayarlar.js';

const CLEANUP_KEYS = ['thumbnails', 'orphans', 'metadata', 'annotations', 'bookmarks', 'javascript', 'attachments'];

export default function OptimizeDialog() {
  const { t } = useTranslation('dialogs');
  const { t: tCommon } = useTranslation('common');

  const currentSize = getCurrentDocumentSize();
  const [settings, setSettings] = createSignal(presetSettings(DEFAULT_PRESET_ID));
  // 'b:<id>' hazır, 'u:<ad>' kullanıcı ayarı, 'custom' değer elle değişti
  const [selected, setSelected] = createSignal(`b:${DEFAULT_PRESET_ID}`);
  const [userPresets, setUserPresets] = createSignal(loadUserPresets());
  const [tab, setTab] = createSignal('images');
  const [naming, setNaming] = createSignal(false);
  const [nameDraft, setNameDraft] = createSignal('');
  const [thresholdTouched, setThresholdTouched] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [status, setStatus] = createSignal('');
  const [resultText, setResultText] = createSignal('');
  const [savedText, setSavedText] = createSignal('');

  let controller = null;
  const close = () => { controller?.abort(); closeDialog('optimize'); };

  const choose = (id, values) => {
    setSettings(normalizeSettings(values));
    setSelected(id);
    setThresholdTouched(false);
  };
  const edit = (patch) => {
    setSettings((s) => normalizeSettings({ ...s, ...patch }));
    setSelected('custom');
  };
  const editDpi = (value) => {
    const dpi = Number(value);
    if (!Number.isFinite(dpi)) return;
    edit(thresholdTouched() ? { dpi } : { dpi, threshold: autoThreshold(dpi) });
  };
  const editThreshold = (value) => { setThresholdTouched(true); edit({ threshold: Number(value) }); };
  const editCleanup = (key, value) => edit({ cleanup: { ...settings().cleanup, [key]: value } });

  const isUserSelected = () => selected().startsWith('u:');

  const startNaming = () => {
    setNameDraft(isUserSelected() ? selected().slice(2) : '');
    setNaming(true);
  };
  const confirmName = () => {
    const name = nameDraft().trim();
    if (!name) return;
    const next = upsertUserPreset(userPresets(), name, settings());
    saveUserPresets(next);
    setUserPresets(next);
    const saved = next.find((p) => p.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'));
    setSelected(`u:${saved.name}`);
    setNaming(false);
  };
  const removePreset = () => {
    if (!isUserSelected()) return;
    const next = deleteUserPreset(userPresets(), selected().slice(2));
    saveUserPresets(next);
    setUserPresets(next);
    choose(`b:${DEFAULT_PRESET_ID}`, presetSettings(DEFAULT_PRESET_ID));
  };

  const phaseText = ({ phase, done, total }) => {
    if (phase === 'images' && total) return t('optimize.progressImage', { image: Math.min(done + 1, total), total });
    if (phase === 'save') return t('optimize.progressSave');
    if (phase === 'cleanup') return t('optimize.progressCleanup');
    return t('optimize.progressAnalyze');
  };

  const run = async () => {
    if (busy()) return;
    setBusy(true);
    setResultText('');
    setSavedText('');
    setStatus(t('optimize.progressAnalyze'));
    controller = new AbortController();
    try {
      const { optimizeAndSave } = await import('../../../pdf/optimize-kaydet.js');
      const r = await optimizeAndSave({
        options: toEngineOptions(settings()),
        signal: controller.signal,
        onProgress: (p) => setStatus(phaseText(p)),
      });
      if (!r || r.cancelled) { setStatus(''); return; }
      setStatus('');
      if (!r.outputPath) {
        setResultText(t(`optimize.reason.${r.reason || 'not-smaller'}`, { defaultValue: r.reason || '' }));
        return;
      }
      const pct = Math.max(0, Math.round(100 * (1 - r.newSize / r.origSize)));
      setResultText(t('optimize.done', {
        before: formatBytes(r.origSize), after: formatBytes(r.newSize), pct,
        replaced: r.images?.replaced ?? 0, skipped: r.images?.skipped ?? 0,
      }));
      setSavedText(t('optimize.savedAs', { name: String(r.outputPath).split(/[\\/]/).pop() }));
    } catch (e) {
      setStatus('');
      if (e?.name !== 'AbortError') setResultText(t('optimize.failed', { error: String(e?.message ?? e) }));
    } finally {
      controller = null;
      setBusy(false);
    }
  };

  const presetRow = (id, name, dpi) => (
    <div class={`optimize-preset${selected() === id ? ' is-active' : ''}`}
      onClick={() => !busy() && (id.startsWith('b:')
        ? choose(id, presetSettings(id.slice(2)))
        : choose(id, userPresets().find((p) => `u:${p.name}` === id).settings))}>
      <span class="optimize-preset-name">{name}</span>
      <span class="optimize-preset-dpi">{dpi}</span>
    </div>
  );

  const tabs = [['images', 'tabImages'], ['cleanup', 'tabCleanup'], ['save', 'tabSave']];

  const footer = (
    <>
      <div class="optimize-size">{currentSize != null ? t('optimize.currentSize', { size: formatBytes(currentSize) }) : ''}</div>
      <div class="crop-margins-footer-right">
        <button class="pref-btn pref-btn-primary" disabled={busy()} onClick={run}>{t('optimize.action')}</button>
        <button class="pref-btn pref-btn-secondary" onClick={close}>{tCommon('cancel')}</button>
      </div>
    </>
  );

  return (
    <Dialog
      title={t('optimize.title')}
      overlayClass="crop-margins-overlay"
      dialogClass="crop-margins-dialog optimize-dialog"
      headerClass="crop-margins-header"
      bodyClass="crop-margins-content"
      footerClass="crop-margins-footer"
      onClose={close}
      footer={footer}
    >
      <div class="optimize-body">
        <div class="optimize-side">
          <div class="optimize-side-title">{t('optimize.presets')}</div>
          <For each={BUILTIN_IDS}>{(id) => presetRow(`b:${id}`, t(`optimize.${id}`), presetSettings(id).dpi)}</For>
          <div class="optimize-side-title">{t('optimize.myPresets')}</div>
          <div class="optimize-user-list">
            <For each={userPresets()}>{(p) => presetRow(`u:${p.name}`, p.name, p.settings.dpi)}</For>
          </div>
          <div class="optimize-side-actions">
            <Show when={!naming()} fallback={
              <>
                <input class="optimize-name-input" type="text" maxlength="40" value={nameDraft()} ref={(el) => queueMicrotask(() => el.focus())}
                  placeholder={t('optimize.presetName')}
                  onInput={(e) => setNameDraft(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmName();
                    if (e.key === 'Escape') { e.stopPropagation(); setNaming(false); }
                  }} />
                <button class="pref-btn pref-btn-primary" disabled={!nameDraft().trim()} onClick={confirmName}>{t('optimize.ok')}</button>
              </>
            }>
              <button class="pref-btn pref-btn-secondary" disabled={busy()} onClick={startNaming}>{t('optimize.savePreset')}</button>
              <button class="pref-btn pref-btn-secondary" disabled={busy() || !isUserSelected()} onClick={removePreset}>{t('optimize.deletePreset')}</button>
            </Show>
          </div>
        </div>
        <div class="optimize-main">
          <div class="optimize-tabs">
            <For each={tabs}>{([id, key]) => (
              <button class={`optimize-tab${tab() === id ? ' is-active' : ''}`} onClick={() => setTab(id)}>{t(`optimize.${key}`)}</button>
            )}</For>
          </div>
          <div class="optimize-pane">
            <Show when={tab() === 'images'}>
              <label class="optimize-label">{t('optimize.targetDpi')}</label>
              <div class="optimize-field">
                <input class="crop-margins-input" type="text" inputmode="decimal" data-getal="geheel" disabled={busy()} value={settings().dpi}
                  onChange={(e) => editDpi(e.currentTarget.value)} /> DPI
              </div>
              <label class="optimize-label">{t('optimize.threshold')}</label>
              <div class="optimize-field">
                <input class="crop-margins-input" type="text" inputmode="decimal" data-getal="geheel" disabled={busy()} value={settings().threshold}
                  onChange={(e) => editThreshold(e.currentTarget.value)} /> DPI
              </div>
              <label class="optimize-label">{t('optimize.quality')}</label>
              <div class="optimize-field">
                <input type="range" min="10" max="100" disabled={busy()} value={settings().quality}
                  onInput={(e) => edit({ quality: Number(e.currentTarget.value) })} />
                <span class="optimize-quality-value">{settings().quality}{qualityLevelOf(settings().quality) ? ` · ${t(`optimize.qualityLevel.${qualityLevelOf(settings().quality)}`)}` : ''}</span>
              </div>
              <label class="pref-checkbox-label optimize-wide">
                <input type="checkbox" disabled={busy()} checked={settings().skipTiny} onChange={(e) => edit({ skipTiny: e.currentTarget.checked })} />
                <span>{t('optimize.skipTiny')}</span>
              </label>
              <label class="pref-checkbox-label optimize-wide">
                <input type="checkbox" disabled={busy()} checked={settings().keepIfNotSmaller} onChange={(e) => edit({ keepIfNotSmaller: e.currentTarget.checked })} />
                <span>{t('optimize.keepIfNotSmaller')}</span>
              </label>
              <label class="pref-checkbox-label optimize-wide">
                <input type="checkbox" disabled={busy()} checked={settings().mergeTiles} onChange={(e) => edit({ mergeTiles: e.currentTarget.checked })} />
                <span>{t('optimize.mergeTiles')}</span>
              </label>
            </Show>
            <Show when={tab() === 'cleanup'}>
              <For each={CLEANUP_KEYS}>{(key) => (
                <label class="pref-checkbox-label optimize-wide">
                  <input type="checkbox" disabled={busy()} checked={settings().cleanup[key]} onChange={(e) => editCleanup(key, e.currentTarget.checked)} />
                  <span>{t(`optimize.cleanup.${key}`)}</span>
                </label>
              )}</For>
            </Show>
            <Show when={tab() === 'save'}>
              <label class="pref-checkbox-label optimize-wide">
                <input type="checkbox" disabled={busy()} checked={settings().objectStreams} onChange={(e) => edit({ objectStreams: e.currentTarget.checked })} />
                <span>{t('optimize.objectStreams')}</span>
              </label>
              <div class="optimize-wide optimize-note">{t('optimize.alwaysNewFile')}</div>
            </Show>
          </div>
          <div class="optimize-result">
            <div>{status() || resultText() || '\u00a0'}</div>
            <div>{status() ? '\u00a0' : (savedText() || '\u00a0')}</div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

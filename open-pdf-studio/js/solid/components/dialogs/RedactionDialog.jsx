import { createSignal } from 'solid-js';
import Dialog from '../Dialog.jsx';
import { closeDialog, showMessage } from '../../stores/dialogStore.js';

export default function RedactionDialog() {
  const [searchText, setSearchText] = createSignal('');
  const [caseSensitive, setCaseSensitive] = createSignal(false);
  const [includeBoxes, setIncludeBoxes] = createSignal(true);
  const [fillColor, setFillColor] = createSignal('#000000');
  const [busy, setBusy] = createSignal(false);

  const close = () => closeDialog('redaction');

  const handleApply = async () => {
    if (busy()) return;
    setBusy(true);
    try {
      const { applyPermanentRedaction } = await import('../../../pdf/redaction.js');
      const res = await applyPermanentRedaction({
        searchText: searchText(),
        caseSensitive: caseSensitive(),
        includeBoxAnnotations: includeBoxes(),
        fillColor: fillColor(),
      });
      if (res.cancelled) return;
      close();
      if (res.redactedCount === 0) {
        showMessage('Redakte edilecek eşleşen metin veya kutu alanı bulunamadı.', 'Kalıcı Redaksiyon');
      } else {
        showMessage(
          `${res.redactedCount} alan kalıcı olarak redakte edildi ve kaydedildi:\n${res.outputPath || ''}`,
          'Kalıcı Redaksiyon'
        );
      }
    } catch (e) {
      showMessage(`Redaksiyon hatası: ${e?.message || e}`, 'Kalıcı Redaksiyon');
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <>
      <div></div>
      <div class="crop-margins-footer-right">
        <button class="pref-btn pref-btn-primary" disabled={busy()} onClick={handleApply}>
          {busy() ? 'Uygulanıyor...' : 'Kalıcı Redaksiyon Uygula'}
        </button>
        <button class="pref-btn pref-btn-secondary" onClick={close}>İptal</button>
      </div>
    </>
  );

  return (
    <Dialog
      title="Kalıcı Redaksiyon (Permanent Redaction)"
      overlayClass="crop-margins-overlay"
      dialogClass="crop-margins-dialog"
      headerClass="crop-margins-header"
      bodyClass="crop-margins-content"
      footerClass="crop-margins-footer"
      onClose={close}
      footer={footer}
    >
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
        <p style={{ margin: 0, 'font-size': '12px', opacity: 0.85 }}>
          Redakte edilen bölgeler alttaki metin ve vektör akışından kalıcı olarak temizlenir ve geri alınamaz.
        </p>

        <label style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'font-size': '12px' }}>
          <span>Metin ile Ara ve Redakte Et (isteğe bağlı)</span>
          <input
            type="text"
            value={searchText()}
            onInput={(e) => setSearchText(e.currentTarget.value)}
            placeholder="Örn: T.C. Kimlik, Telefon, Gizli..."
            style={{
              padding: '6px 8px',
              'border-radius': '6px',
              border: '1px solid var(--theme-border)',
              background: 'var(--theme-surface)',
              color: 'var(--theme-text)',
            }}
          />
        </label>

        <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
          <input
            type="checkbox"
            checked={caseSensitive()}
            onChange={(e) => setCaseSensitive(e.currentTarget.checked)}
          />
          <span>Büyük/küçük harf duyarlı</span>
        </label>

        <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'font-size': '12px' }}>
          <input
            type="checkbox"
            checked={includeBoxes()}
            onChange={(e) => setIncludeBoxes(e.currentTarget.checked)}
          />
          <span>Sayfadaki kutu/vurgulama çizimlerini kalıcı redaksiyona dönüştür</span>
        </label>

        <label style={{ display: 'flex', 'align-items': 'center', gap: '10px', 'font-size': '12px' }}>
          <span>Redaksiyon Dolgu Rengi:</span>
          <input
            type="color"
            value={fillColor()}
            onInput={(e) => setFillColor(e.currentTarget.value)}
          />
        </label>
      </div>
    </Dialog>
  );
}

import { createMemo, createSignal, For, Show } from 'solid-js';
import Dialog from '../Dialog.jsx';
import { closeDialog } from '../../stores/dialogStore.js';
import { useTranslation } from '../../../i18n/useTranslation.js';
import { belgeMahalListesi, mahalListesiKaydet } from '../../../bim/mahal-belge.js';
import { goToPage } from '../../../pdf/renderer.js';

export default function MahalListesiDialog() {
  const { t, i18n } = useTranslation('dialogs');
  const { t: tCommon } = useTranslation('common');

  const liste = belgeMahalListesi();
  const [durum, setDurum] = createSignal('');
  const [mesgul, setMesgul] = createSignal(false);
  const close = () => closeDialog('mahal-listesi');

  const sayiBicim = createMemo(() => new Intl.NumberFormat(i18n?.language || undefined, {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }));

  const uyariMetni = (u) => {
    const p = { ...(u.params || {}) };
    if (u.kod === 'kat-uzunluk') p.oneri_metin = p.oneri ? t('mahalListesi.oneriKat', { oneri: p.oneri }) : '';
    if (u.kod === 'ad-tabloda-yok') p.oneri_metin = p.oneri ? t('mahalListesi.oneriAd', { oneri: p.oneri }) : '';
    return t(`mahalListesi.kod.${u.kod}`, p);
  };
  const denetimMetni = (s) => s.uyarilar.map(uyariMetni).join('; ');

  const kaydet = async (bicim) => {
    if (mesgul() || !liste.satirlar.length) return;
    setMesgul(true);
    setDurum('');
    try {
      const basliklar = ['colPage', 'colNo', 'colName', 'colAbbr', 'colArea', 'colCheck'].map((k) => t(`mahalListesi.${k}`));
      const yol = await mahalListesiKaydet(bicim, liste.satirlar, basliklar, liste.satirlar.map(denetimMetni));
      if (yol) setDurum(t('mahalListesi.saved', { name: String(yol).split(/[\/]/).pop() }));
    } catch (e) {
      setDurum(t('mahalListesi.failed', { error: String(e?.message ?? e) }));
    } finally {
      setMesgul(false);
    }
  };

  const bos = liste.satirlar.length === 0;

  const footer = (
    <>
      <div class="mahal-durum">{durum() || '\u00a0'}</div>
      <div class="crop-margins-footer-right">
        <button class="pref-btn pref-btn-secondary" disabled={bos || mesgul()} onClick={() => kaydet('csv')}>{t('mahalListesi.csv')}</button>
        <button class="pref-btn pref-btn-primary" disabled={bos || mesgul()} onClick={() => kaydet('xlsx')}>{t('mahalListesi.excel')}</button>
        <button class="pref-btn pref-btn-secondary" onClick={close}>{tCommon('close')}</button>
      </div>
    </>
  );

  return (
    <Dialog
      title={t('mahalListesi.title')}
      overlayClass="crop-margins-overlay"
      dialogClass="crop-margins-dialog mahal-dialog"
      headerClass="crop-margins-header"
      bodyClass="crop-margins-content"
      footerClass="crop-margins-footer"
      onClose={close}
      footer={footer}
    >
      <div class="mahal-bar">
        <span class="mahal-toplam">{t('mahalListesi.count', { count: liste.ozet.toplam })}</span>
        <span>{t('mahalListesi.ok', { count: liste.ozet.uygun })}</span>
        <span class="mahal-uyari">{t('mahalListesi.warn', { count: liste.ozet.uyari })}</span>
        <span class="mahal-bar-sag">{t('mahalListesi.scaleNote')}</span>
      </div>
      <div class="mahal-kaydir">
        <Show when={!bos} fallback={<div class="mahal-bos">{t('mahalListesi.empty')}</div>}>
          <table class="mahal-tablo">
            <thead>
              <tr>
                <th>{t('mahalListesi.colPage')}</th>
                <th>{t('mahalListesi.colNo')}</th>
                <th>{t('mahalListesi.colName')}</th>
                <th>{t('mahalListesi.colAbbr')}</th>
                <th class="mahal-sayi">{t('mahalListesi.colArea')}</th>
                <th>{t('mahalListesi.colCheck')}</th>
              </tr>
            </thead>
            <tbody>
              <For each={liste.satirlar}>{(s) => (
                <tr class="mahal-satir" onClick={() => goToPage(s.sayfa)}>
                  <td>{s.sayfa}</td>
                  <td>{s.no || '\u2014'}</td>
                  <td>{s.ad || '\u2014'}</td>
                  <td>{s.kisaltma || '\u2014'}</td>
                  <td class="mahal-sayi">{s.alan == null ? t('mahalListesi.noScale') : sayiBicim().format(s.alan)}</td>
                  <td classList={{ 'mahal-uyari': !s.uygun }}>{s.uygun ? '\u2714' : denetimMetni(s)}</td>
                </tr>
              )}</For>
            </tbody>
          </table>
        </Show>
      </div>
    </Dialog>
  );
}

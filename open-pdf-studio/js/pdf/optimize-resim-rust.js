// "Optimize Edilmiş Olarak Kaydet": resim hercodlamayı Rust komutuna (src-tauri/src/
// optimeer_beeld.rs) devreder; hata ya da uyumsuzlukta verilen yedek (canvas) kodlayıcıya düşer.
// Veri ham ikili gövde olarak gider (JSON sayı dizisi değil), parametreler başlıklardadır.

function bytesOf(value) {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  throw new TypeError('Unexpected image response');
}

/**
 * @param {{ core: { invoke: Function } | null, fallback: Function }} deps
 * @returns {(args: object) => Promise<{bytes: Uint8Array, width: number, height: number, channels: number}|null>}
 */
export function makeRustReencoder({ core, fallback }) {
  let usable = null; // null: henüz sorulmadı
  let disabled = !core?.invoke;
  async function available() {
    if (disabled) return false;
    if (usable === null) {
      try { usable = (await core.invoke('optimize_reencode_available')) === true; } catch { usable = false; }
      if (!usable) disabled = true;
    }
    return usable;
  }
  return async function reencode(args) {
    const { kind, data, width, height, channels, targetWidth, targetHeight, quality } = args;
    if (!(data instanceof Uint8Array) || !(await available())) return fallback(args);
    try {
      const out = bytesOf(await core.invoke('optimize_reencode_image', data, {
        headers: {
          'x-opds-kind': kind === 'jpeg' ? 'jpeg' : 'raw',
          'x-opds-width': String(width | 0),
          'x-opds-height': String(height | 0),
          'x-opds-channels': String(channels | 0),
          'x-opds-target-width': String(targetWidth | 0),
          'x-opds-target-height': String(targetHeight | 0),
          'x-opds-quality': String(quality),
        },
      }));
      if (out.byteLength <= 12) throw new Error('short response');
      const dv = new DataView(out.buffer, out.byteOffset, 12);
      return { bytes: out.subarray(12), width: dv.getUint32(0, true), height: dv.getUint32(4, true), channels: dv.getUint32(8, true) };
    } catch (e) {
      // Komut yoksa (eski arka uç) bir daha denenmez; tek resmin hatasında yalnız o resim yedeğe gider.
      if (/not found|unknown command|not allowed/i.test(String(e))) disabled = true;
      else console.warn('[optimize] Rust image encoder failed, using fallback:', e);
      return fallback(args);
    }
  };
}

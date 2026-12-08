<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/afis-koyu.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/afis-acik.svg">
  <img alt="tPDF — macOS ve Windows" src="docs/readme/afis-koyu.svg" width="100%">
</picture>

<p align="center">
  <a href="LICENSE"><img alt="Lisans: LGPL-3.0" src="https://img.shields.io/badge/lisans-LGPL--3.0-c8b89a?style=flat-square&labelColor=0c0b0a"></a>
  <img alt="Platform: macOS ve Windows" src="https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows-c8b89a?style=flat-square&labelColor=0c0b0a">
  <a href="https://github.com/tarusatolye/pdf-editor/releases/latest"><img alt="Son sürüm" src="https://img.shields.io/github/v/release/tarusatolye/pdf-editor?style=flat-square&color=c8b89a&labelColor=0c0b0a&label=s%C3%BCr%C3%BCm"></a>
</p>

**tPDF**, büyük boyutlu CAD/BIM paftaları ve teknik PDF dokümanları için geliştirilmiş, PDFium ve Tauri tabanlı yüksek performanslı masaüstü PDF çalışma istasyonu (macOS ve Windows).

### ◢ Ne yapar

- **Büyük Pafta Performansı:** PDFium ve çok iş parçacıklı Rust render havuzu ile yüzlerce megabaytlık teknik paftaları hızlı açar ve akıcı yakınlaştırır.
- **Revizyon & Kat Planı Çakıştırma:** İki ayrı PDF'i veya aynı belgenin farklı sayfalarını renk kanallı **Overlay**, kayan perde (**Split Line**) ve senkronize yan yana görünümle karşılaştırır.
- **CAD/BIM Araçları:** OCG katman ağacı, tek tıkla **İnce Çizgi (Thin Lines)** modu, vektör yakalama (Object Snap) ve ölçek kalibrasyonlu uzunluk/alan/çevre ölçümü.
- **Kalıcı Redaksiyon & Güvenlik:** Hassas metin ve kutu bölgelerini sayfa içeriğinden geri döndürülemez biçimde temizler; parola, şifreleme ve dijital imza desteği sunar.
- **PDF/A Arşiv & Dışa Aktarma:** PDF/A-1b, 2b, 2u, 3b, 3u doğrulama ve dönüştürme; PDF/X-3/4, **SVG**, DXF, DWG, IFCX, Word (`.docx`), Excel (`.xlsx`), ODT, PNG/JPEG/TIFF çıktısı.
- **Bates, Filigran & OCR:** Çok sayfalı setlere Bates numaralandırma, filigran, üst/altbilgi ekleme ve yerel Tesseract OCR ile taranmış sayfalara metin katmanı kazandırma.
- **Türkçe & Çoklu Dil:** Yerleşik Türkçe arayüz ve otomatik güncelleme desteği.

### ◢ Kurulum

[Releases](https://github.com/tarusatolye/pdf-editor/releases/latest) sayfasından işletim sisteminize uygun paketi indirin:

- **macOS:** `.dmg` dosyasını açıp `tPDF.app` uygulamasını `Uygulamalar` (`/Applications`) klasörüne sürükleyin. İlk açılışta Gatekeeper uyarısı çıkarsa *Sistem Ayarları → Gizlilik ve Güvenlik → Yine de Aç* adımlarını izleyin.
- **Windows:** `.msi` veya `.exe` kurulum dosyasını çalıştırın. İmzasız sürümlerde SmartScreen uyarısı çıkarsa *Ek bilgi → Yine de çalıştır* seçeneğini kullanın.

<details>
<summary><b>Kaynaktan derleme</b></summary>

Gereksinimler: Node.js 20+, Rust/Cargo, CMake ve NASM.

```bash
cd open-pdf-studio
npm install
npm run tauri:dev      # Geliştirme önizlemesi
npm run tauri:build    # Üretim paketi
```

</details>

### ◢ Lisans ve atıf

- Çekirdek arayüz ve Tarus özelleştirmeleri [LICENSE](LICENSE) ve [LICENSE.md](LICENSE.md) (**LGPL-3.0-or-later** · OpenAEC Foundation tabanlı, Tarus katkılarıyla MIT/LGPL-3.0 uyumlu) koşullarıyla sunulur.
- Kullanım koşulları için [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md) dosyasına bakın.
- Üçüncü taraf yazılımlar: **PDFium** (BSD-3-Clause), **Tauri** (MIT / Apache-2.0), **MuPDF** (AGPL-3.0 / ticari lisans seçenekli), **PDF.js** (Apache-2.0), **pdf-lib** (MIT), **Tesseract** (Apache-2.0).

<details>
<summary><b>English</b></summary>

**tPDF** is a high-performance desktop PDF workstation built with Tauri and PDFium for large CAD/BIM sheets and technical documents (macOS & Windows).

- **Features:** Fast PDFium rendering, Overlay / Split-Line revision comparison, OCG layers, Thin Lines mode, scaled measurements with Object Snap, permanent redaction, Bates numbering, OCR, PDF/A (1b/2b/2u/3b/3u), PDF/X, and export to SVG, DXF/DWG, IFCX, DOCX/XLSX/ODT, PNG/JPEG/TIFF.
- **Install:** Download the latest macOS (`.dmg`) or Windows (`.msi`/`.exe`) package from [Releases](https://github.com/tarusatolye/pdf-editor/releases/latest).
- **License:** Based on OpenAEC Foundation's Open PDF Studio (`LGPL-3.0-or-later`), with Tarus customizations. See [LICENSE.md](LICENSE.md) and [LICENSING.md](LICENSING.md).

</details>

<p align="center"><sub><a href="https://tarus.tr">tarus.tr</a> · <a href="mailto:bilgi@tarus.tr">bilgi@tarus.tr</a> · PAFTA 13 · BELGE · ÇARŞAMBA, SAMSUN</sub></p>

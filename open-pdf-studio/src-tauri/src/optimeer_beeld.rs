//! Beeldhercompressie voor "Optimize Edilmiş Olarak Kaydet" (js/pdf/optimize.js).
//!
//! `optimize_reencode_image` leest een JPEG (DeviceRGB of DeviceGray) of ruwe
//! RGB/grijs-bytes, schaalt het met een bikubische (Catmull-Rom) filter naar de
//! doelmaat en schrijft een JPEG met geoptimaliseerde Huffman-tabellen (4:2:0 voor
//! kleur, een kanaal voor grijs) en een eigen kwantisatietabel (zie `BASIS_Q65`).
//! Dezelfde kwaliteitsnaam geeft zo ongeveer een kwart kleinere bestanden dan de
//! canvas-schrijver van de webview, met gelijke of betere PSNR.
//!
//! Baseline in plaats van progressief: de progressieve schrijver van jpeg-encoder
//! 0.6 gaf in de meting ~10% grotere bestanden dan baseline met geoptimaliseerde
//! Huffman-tabellen (715 tegen 646 KB op een 2479x3504 scan).
//!
//! Aanroep (rauwe IPC-body = de beeldbytes, parameters in de headers):
//! `x-opds-kind` (jpeg|raw), `x-opds-width`, `x-opds-height`, `x-opds-channels`,
//! `x-opds-target-width`, `x-opds-target-height`, `x-opds-quality` (0.0-1.0).
//! Antwoord (rauw): breedte, hoogte, kanalen als drie u32 little-endian, daarna
//! de JPEG-bytes. Een fout gaat als tekst terug; JavaScript valt dan terug op de
//! canvas-schrijver.

use image::imageops::{resize, FilterType};
use image::{GrayImage, ImageFormat, RgbImage};
use jpeg_encoder::{ColorType, Encoder, QuantizationTableType, SamplingFactor};
use tauri::ipc::{InvokeBody, Request, Response};

/// Grootste toegestane zijde (JPEG kent 16 bit voor de maat).
const MAX_ZIJDE: u32 = 65_535;
/// Grens op het aantal pixels van de bron of het doel (ruim boven 35 MP).
const MAX_PIXELS: u64 = 200_000_000;

/// Kwantisatietabel voor luminantie en chrominantie bij kwaliteit 65 (natuurlijke
/// volgorde, 8x8): vlak in de lage frequenties, grof in de hoge. Andere kwaliteiten
/// schalen deze tabel met dezelfde lineaire regel als de standaardtabellen
/// (kwaliteit 50 = factor 1,0), zodat kwaliteit en grootte monotoon blijven.
const BASIS_Q65: [u16; 64] = [
    11, 11, 11, 13, 18, 26, 39, 60, 11, 12, 14, 19, 24, 28, 37, 53, 11, 14, 17, 22, 30, 43, 64, 95,
    13, 19, 22, 28, 37, 52, 74, 109, 18, 24, 30, 37, 48, 66, 92, 132, 26, 28, 43, 52, 66, 87, 118,
    167, 39, 37, 64, 74, 92, 118, 158, 218, 60, 53, 95, 109, 132, 167, 218, 255,
];
/// Extra factor op de basistabel (gemeten: grootte tegen zichtbaar verlies).
const SCHAAL: f64 = 1.7;

fn tabel(kwaliteit: u8) -> Box<[u16; 64]> {
    let q = f64::from(kwaliteit.clamp(1, 100));
    let s = |q: f64| {
        if q < 50.0 {
            5000.0 / q
        } else {
            200.0 - 2.0 * q
        }
    };
    let f = s(q) / s(65.0) * SCHAAL;
    let mut t = [0u16; 64];
    for (o, b) in t.iter_mut().zip(BASIS_Q65.iter()) {
        *o = ((f64::from(*b) * f).round()).clamp(1.0, 255.0) as u16;
    }
    Box::new(t)
}

/// Gecodeerd resultaat.
pub struct Gecodeerd {
    pub bytes: Vec<u8>,
    pub breedte: u32,
    pub hoogte: u32,
    pub kanalen: u32,
}

enum Pixels {
    Rgb(RgbImage),
    Grijs(GrayImage),
}

fn pixels_uit_jpeg(data: &[u8]) -> Result<Pixels, String> {
    let beeld = image::load_from_memory_with_format(data, ImageFormat::Jpeg)
        .map_err(|e| format!("jpeg decode: {e}"))?;
    match beeld {
        image::DynamicImage::ImageLuma8(g) => Ok(Pixels::Grijs(g)),
        image::DynamicImage::ImageRgb8(c) => Ok(Pixels::Rgb(c)),
        other => Ok(Pixels::Rgb(other.to_rgb8())),
    }
}

fn pixels_uit_ruw(data: &[u8], breedte: u32, hoogte: u32, kanalen: u32) -> Result<Pixels, String> {
    let verwacht = breedte as usize * hoogte as usize * kanalen as usize;
    if data.len() < verwacht {
        return Err("raw data too short".into());
    }
    let v = data[..verwacht].to_vec();
    match kanalen {
        1 => GrayImage::from_raw(breedte, hoogte, v)
            .map(Pixels::Grijs)
            .ok_or_else(|| "raw size".to_string()),
        3 => RgbImage::from_raw(breedte, hoogte, v)
            .map(Pixels::Rgb)
            .ok_or_else(|| "raw size".to_string()),
        _ => Err("unsupported channel count".into()),
    }
}

fn kwaliteit_naar_procent(kwaliteit: f64) -> u8 {
    if !kwaliteit.is_finite() {
        return 75;
    }
    (kwaliteit * 100.0).round().clamp(1.0, 100.0) as u8
}

/// Kern: decoderen of ruw lezen, schalen, JPEG schrijven.
pub fn hercodeer(
    jpeg: bool,
    data: &[u8],
    breedte: u32,
    hoogte: u32,
    kanalen: u32,
    doel_breedte: u32,
    doel_hoogte: u32,
    kwaliteit: f64,
) -> Result<Gecodeerd, String> {
    if doel_breedte == 0 || doel_hoogte == 0 || doel_breedte > MAX_ZIJDE || doel_hoogte > MAX_ZIJDE
    {
        return Err("invalid target size".into());
    }
    if u64::from(doel_breedte) * u64::from(doel_hoogte) > MAX_PIXELS {
        return Err("target too large".into());
    }
    let bron = if jpeg {
        pixels_uit_jpeg(data)?
    } else {
        if breedte == 0 || hoogte == 0 || u64::from(breedte) * u64::from(hoogte) > MAX_PIXELS {
            return Err("invalid source size".into());
        }
        pixels_uit_ruw(data, breedte, hoogte, kanalen)?
    };
    let q = kwaliteit_naar_procent(kwaliteit);
    let mut uit = Vec::new();
    let mut enc = Encoder::new(&mut uit, q);
    enc.set_optimized_huffman_tables(true);
    enc.set_quantization_tables(
        QuantizationTableType::Custom(tabel(q)),
        QuantizationTableType::Custom(tabel(q)),
    );
    let (kleurtype, kan, buf) = match bron {
        Pixels::Rgb(b) => {
            enc.set_sampling_factor(SamplingFactor::F_2_2);
            let b = if b.dimensions() == (doel_breedte, doel_hoogte) {
                b
            } else {
                resize(&b, doel_breedte, doel_hoogte, FilterType::CatmullRom)
            };
            (ColorType::Rgb, 3u32, b.into_raw())
        }
        Pixels::Grijs(g) => {
            let g = if g.dimensions() == (doel_breedte, doel_hoogte) {
                g
            } else {
                resize(&g, doel_breedte, doel_hoogte, FilterType::CatmullRom)
            };
            (ColorType::Luma, 1u32, g.into_raw())
        }
    };
    enc.encode(&buf, doel_breedte as u16, doel_hoogte as u16, kleurtype)
        .map_err(|e| format!("jpeg encode: {e}"))?;
    Ok(Gecodeerd {
        bytes: uit,
        breedte: doel_breedte,
        hoogte: doel_hoogte,
        kanalen: kan,
    })
}

fn kop<'a>(request: &'a Request<'_>, naam: &str) -> Result<&'a str, String> {
    request
        .headers()
        .get(naam)
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| format!("missing header {naam}"))
}

fn kop_getal(request: &Request<'_>, naam: &str) -> Result<u32, String> {
    kop(request, naam)?
        .trim()
        .parse::<u32>()
        .map_err(|_| format!("bad header {naam}"))
}

/// Of de Rust-route bestaat (JS vraagt dit eenmalig; oudere backends missen het commando).
#[tauri::command]
pub fn optimize_reencode_available() -> bool {
    std::env::var("OPDS_RUST_OPTIMIZE_IMAGE")
        .map(|v| v.trim() != "0")
        .unwrap_or(true)
}

#[tauri::command]
pub async fn optimize_reencode_image(request: Request<'_>) -> Result<Response, String> {
    let jpeg = match kop(&request, "x-opds-kind")? {
        "jpeg" => true,
        "raw" => false,
        _ => return Err("bad kind".into()),
    };
    let breedte = kop_getal(&request, "x-opds-width").unwrap_or(0);
    let hoogte = kop_getal(&request, "x-opds-height").unwrap_or(0);
    let kanalen = kop_getal(&request, "x-opds-channels").unwrap_or(3);
    let doel_b = kop_getal(&request, "x-opds-target-width")?;
    let doel_h = kop_getal(&request, "x-opds-target-height")?;
    let kwaliteit = kop(&request, "x-opds-quality")?
        .trim()
        .parse::<f64>()
        .map_err(|_| "bad quality".to_string())?;
    let data = match request.body() {
        InvokeBody::Raw(bytes) => bytes.clone(),
        InvokeBody::Json(_) => return Err("Expected a raw body".into()),
    };
    let r = tauri::async_runtime::spawn_blocking(move || {
        hercodeer(
            jpeg, &data, breedte, hoogte, kanalen, doel_b, doel_h, kwaliteit,
        )
    })
    .await
    .map_err(|e| e.to_string())??;
    let mut antwoord = Vec::with_capacity(12 + r.bytes.len());
    antwoord.extend_from_slice(&r.breedte.to_le_bytes());
    antwoord.extend_from_slice(&r.hoogte.to_le_bytes());
    antwoord.extend_from_slice(&r.kanalen.to_le_bytes());
    antwoord.extend_from_slice(&r.bytes);
    Ok(Response::new(antwoord))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kleur(b: u32, h: u32) -> Vec<u8> {
        let mut v = Vec::new();
        for y in 0..h {
            for x in 0..b {
                v.push((x * 255 / b) as u8);
                v.push((y * 255 / h) as u8);
                v.push(((x + y) * 255 / (b + h)) as u8 ^ (((x * 7 + y * 13) % 11) as u8));
            }
        }
        v
    }

    fn decode(b: &[u8]) -> image::DynamicImage {
        image::load_from_memory_with_format(b, ImageFormat::Jpeg).unwrap()
    }

    #[test]
    fn kleur_ruw_wordt_geldige_jpeg() {
        let r = hercodeer(false, &kleur(400, 300), 400, 300, 3, 200, 150, 0.65).unwrap();
        assert_eq!((r.breedte, r.hoogte, r.kanalen), (200, 150, 3));
        let d = decode(&r.bytes);
        assert_eq!((d.width(), d.height()), (200, 150));
        // SOF0 = baseline met geoptimaliseerde Huffman-tabellen
        assert!(r.bytes.windows(2).any(|w| w == [0xFF, 0xC0]));
    }

    #[test]
    fn grijs_blijft_een_kanaal() {
        let g: Vec<u8> = (0..400 * 300)
            .map(|i| ((i % 400) * 255 / 400) as u8)
            .collect();
        let r = hercodeer(false, &g, 400, 300, 1, 200, 150, 0.7).unwrap();
        assert_eq!(r.kanalen, 1);
        assert!(matches!(
            decode(&r.bytes),
            image::DynamicImage::ImageLuma8(_)
        ));
    }

    #[test]
    fn kwaliteit_en_grootte_lopen_gelijk() {
        let data = kleur(512, 512);
        let mut vorige = 0usize;
        for q in [0.3, 0.5, 0.65, 0.8, 0.95] {
            let n = hercodeer(false, &data, 512, 512, 3, 512, 512, q)
                .unwrap()
                .bytes
                .len();
            assert!(n >= vorige, "q {q}: {n} < {vorige}");
            vorige = n;
        }
    }

    #[test]
    fn jpeg_in_jpeg_uit_en_fouten() {
        let eerste = hercodeer(false, &kleur(300, 200), 300, 200, 3, 300, 200, 0.9).unwrap();
        let tweede = hercodeer(true, &eerste.bytes, 0, 0, 3, 150, 100, 0.65).unwrap();
        assert_eq!((tweede.breedte, tweede.hoogte), (150, 100));
        assert!(hercodeer(true, b"geen jpeg", 0, 0, 3, 10, 10, 0.5).is_err());
        assert!(hercodeer(false, &[0u8; 10], 100, 100, 3, 10, 10, 0.5).is_err());
        assert!(hercodeer(false, &[0u8; 12], 2, 2, 3, 0, 10, 0.5).is_err());
    }

    #[test]
    fn eerste_kwantisatiewaarde_volgt_basistabel() {
        let r = hercodeer(false, &kleur(64, 64), 64, 64, 3, 64, 64, 0.65).unwrap();
        // DQT-marker (FF DB), lengte 2 bytes, Pq/Tq 1 byte, dan eerste waarde (zigzag index 0).
        let p = r.bytes.windows(2).position(|w| w == [0xFF, 0xDB]).unwrap();
        assert_eq!(r.bytes[p + 5], 19); // 11 x 1,7
    }

    /// Handmatig: OPDS_BEELD_IN (jpeg), OPDS_BEELD_UIT (pad), OPDS_BEELD_B/H (doel), OPDS_BEELD_Q.
    #[test]
    #[ignore]
    fn meting_bestand() {
        let inp = std::env::var("OPDS_BEELD_IN").unwrap();
        let data = std::fs::read(&inp).unwrap();
        let b: u32 = std::env::var("OPDS_BEELD_B").unwrap().parse().unwrap();
        let h: u32 = std::env::var("OPDS_BEELD_H").unwrap().parse().unwrap();
        let q: f64 = std::env::var("OPDS_BEELD_Q").unwrap().parse().unwrap();
        let t = std::time::Instant::now();
        let r = hercodeer(true, &data, 0, 0, 3, b, h, q).unwrap();
        println!("bytes={} tijd={:?}", r.bytes.len(), t.elapsed());
        if let Ok(uit) = std::env::var("OPDS_BEELD_UIT") {
            std::fs::write(uit, &r.bytes).unwrap();
        }
    }
}

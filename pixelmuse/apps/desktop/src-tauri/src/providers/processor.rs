/// Local image processing engine — no API, no internet, instant results.
use anyhow::{Context, Result};
use base64::Engine;
use image::{DynamicImage, ImageFormat, imageops};
use std::io::Cursor;

pub async fn edit(image_b64: &str, prompt: &str, _mask_b64: Option<&str>) -> Result<String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(image_b64)
        .context("Failed to decode base64 image")?;

    let img = image::load_from_memory(&bytes).context("Failed to load image")?;
    let result = apply_operations(img, prompt);

    let mut output = Vec::new();
    result
        .write_to(&mut Cursor::new(&mut output), ImageFormat::Png)
        .context("Failed to encode result image")?;

    Ok(base64::engine::general_purpose::STANDARD.encode(&output))
}

fn apply_operations(mut img: DynamicImage, prompt: &str) -> DynamicImage {
    let p = prompt.to_lowercase();

    // ── Laser / Vector prep ──────────────────────────────────────────────────
    if has(&p, &["לייזר", "laser", "וקטור", "vector", "חריטה", "engrave", "חיתוך", "cut", "stencil", "שבלונה"]) {
        // Step 1: grayscale
        img = img.grayscale();
        // Step 2: big contrast boost
        img = DynamicImage::ImageRgba8(imageops::contrast(&img.to_rgba8(), 65.0));
        // Step 3: sharpen edges
        img = DynamicImage::ImageRgba8(imageops::unsharpen(&img.to_rgba8(), 2.0, 12));
        // Step 4: hard threshold → pure B&W
        img = apply_threshold(img, 128);
        return img;
    }

    // ── Sketch / Line art ────────────────────────────────────────────────────
    if has(&p, &["סקיץ", "sketch", "קווי מתאר", "outline", "קצוות", "edges", "drawing", "ציור"]) {
        img = img.grayscale();
        img = apply_edge_sketch(img);
        return img;
    }

    // ── Auto Enhance ─────────────────────────────────────────────────────────
    if has(&p, &["שפר", "enhance", "auto", "אוטומטי", "תקן", "fix", "improve", "boost"]) {
        img = DynamicImage::ImageRgba8(imageops::contrast(&img.to_rgba8(), 25.0));
        img = DynamicImage::ImageRgba8(imageops::brighten(&img.to_rgba8(), 10));
        img = boost_saturation(img, 1.3);
        img = DynamicImage::ImageRgba8(imageops::unsharpen(&img.to_rgba8(), 0.8, 5));
        return img;
    }

    // ── HDR / Dramatic ───────────────────────────────────────────────────────
    if has(&p, &["hdr", "דרמטי", "dramatic", "punch", "pop", "עז", "חזק"]) {
        img = DynamicImage::ImageRgba8(imageops::contrast(&img.to_rgba8(), 55.0));
        img = boost_saturation(img, 1.6);
        img = DynamicImage::ImageRgba8(imageops::unsharpen(&img.to_rgba8(), 1.2, 8));
        return img;
    }

    // ── Cinematic ─────────────────────────────────────────────────────────────
    if has(&p, &["קולנועי", "cinematic", "film", "סרט", "movie"]) {
        img = DynamicImage::ImageRgba8(imageops::contrast(&img.to_rgba8(), 30.0));
        img = boost_saturation(img, 0.8);
        img = color_tint(img, -5, -5, 15); // cool blue tint
        img = apply_vignette(img);
        return img;
    }

    // ── Brightness ───────────────────────────────────────────────────────────
    if has(&p, &["הבהר", "בהיר", "bright", "lighter", "lighten", "light"]) {
        let v = if has(&p, &["הרבה", "מאוד", "very", "much", "lot", "חזק"]) { 70 } else { 40 };
        img = DynamicImage::ImageRgba8(imageops::brighten(&img.to_rgba8(), v));
    }
    if has(&p, &["כהה", "dark", "darker", "darken", "dim"]) {
        let v = if has(&p, &["הרבה", "מאוד", "very", "much", "lot", "חזק"]) { -70 } else { -40 };
        img = DynamicImage::ImageRgba8(imageops::brighten(&img.to_rgba8(), v));
    }

    // ── Contrast ─────────────────────────────────────────────────────────────
    if has(&p, &["ניגודיות", "contrast"]) {
        let v = if has(&p, &["הפחת", "פחות", "less", "reduce", "lower"]) { -35.0 } else { 45.0 };
        img = DynamicImage::ImageRgba8(imageops::contrast(&img.to_rgba8(), v));
    }

    // ── Blur ─────────────────────────────────────────────────────────────────
    if has(&p, &["טשטש", "blur", "blurry", "soft", "רך", "dreamy"]) {
        let s = if has(&p, &["הרבה", "חזק", "strong", "heavy"]) { 7.0 } else { 3.0 };
        img = DynamicImage::ImageRgba8(imageops::blur(&img.to_rgba8(), s));
    }

    // ── Sharpen ──────────────────────────────────────────────────────────────
    if has(&p, &["חדד", "חד", "sharp", "sharpen", "clarity", "crisp", "detail", "פרטים"]) {
        img = DynamicImage::ImageRgba8(imageops::unsharpen(&img.to_rgba8(), 2.0, 10));
    }

    // ── Grayscale ────────────────────────────────────────────────────────────
    if has(&p, &["שחור לבן", "אפור", "grayscale", "greyscale", "black and white", "bw", "b&w", "mono"]) {
        img = img.grayscale();
    }

    // ── Sepia ────────────────────────────────────────────────────────────────
    if has(&p, &["ספיה", "sepia", "vintage", "וינטאג", "retro", "ישן"]) {
        img = apply_sepia(img);
    }

    // ── Warm ─────────────────────────────────────────────────────────────────
    if has(&p, &["חם", "חמים", "warm", "sunset", "golden", "שקיעה", "כתום"]) {
        img = color_tint(img, 30, 5, -25);
        img = boost_saturation(img, 1.2);
    }

    // ── Cool ─────────────────────────────────────────────────────────────────
    if has(&p, &["קר", "כחלחל", "cool", "cold", "blue", "icy", "קרח", "כחול"]) {
        img = color_tint(img, -25, 0, 30);
    }

    // ── Vivid / Saturation ───────────────────────────────────────────────────
    if has(&p, &["צבעוני", "צבעים", "vivid", "vibrant", "saturate", "colorful", "color"]) {
        img = boost_saturation(img, 1.7);
    }
    if has(&p, &["עמום", "fade", "faded", "desaturate", "muted", "flat"]) {
        img = boost_saturation(img, 0.3);
    }

    // ── Vignette ─────────────────────────────────────────────────────────────
    if has(&p, &["וינייט", "vignette", "shtcl", "darkened edges"]) {
        img = apply_vignette(img);
    }

    // ── Flip ─────────────────────────────────────────────────────────────────
    if has(&p, &["מראה", "mirror", "flip horizontal", "הפוך אופקי"]) {
        img = img.fliph();
    }
    if has(&p, &["flip vertical", "הפוך אנכי"]) {
        img = img.flipv();
    }

    // ── Rotate ───────────────────────────────────────────────────────────────
    if has(&p, &["סובב 90", "rotate 90", "turn right"]) { img = img.rotate90(); }
    else if has(&p, &["סובב 180", "rotate 180"]) { img = img.rotate180(); }
    else if has(&p, &["סובב 270", "rotate 270", "turn left"]) { img = img.rotate270(); }

    // ── Invert ───────────────────────────────────────────────────────────────
    if has(&p, &["נגטיב", "invert", "negative", "היפוך"]) {
        img.invert();
    }

    img
}

// ── Helpers ──────────────────────────────────────────────────────────────────

fn has(haystack: &str, needles: &[&str]) -> bool {
    needles.iter().any(|n| haystack.contains(n))
}

fn apply_sepia(img: DynamicImage) -> DynamicImage {
    let mut rgba = img.to_rgba8();
    for pixel in rgba.pixels_mut() {
        let r = pixel[0] as f32;
        let g = pixel[1] as f32;
        let b = pixel[2] as f32;
        pixel[0] = ((r * 0.393 + g * 0.769 + b * 0.189) as u32).min(255) as u8;
        pixel[1] = ((r * 0.349 + g * 0.686 + b * 0.168) as u32).min(255) as u8;
        pixel[2] = ((r * 0.272 + g * 0.534 + b * 0.131) as u32).min(255) as u8;
    }
    DynamicImage::ImageRgba8(rgba)
}

fn color_tint(img: DynamicImage, r: i32, g: i32, b: i32) -> DynamicImage {
    let mut rgba = img.to_rgba8();
    for pixel in rgba.pixels_mut() {
        pixel[0] = (pixel[0] as i32 + r).clamp(0, 255) as u8;
        pixel[1] = (pixel[1] as i32 + g).clamp(0, 255) as u8;
        pixel[2] = (pixel[2] as i32 + b).clamp(0, 255) as u8;
    }
    DynamicImage::ImageRgba8(rgba)
}

fn boost_saturation(img: DynamicImage, factor: f32) -> DynamicImage {
    let mut rgba = img.to_rgba8();
    for pixel in rgba.pixels_mut() {
        let r = pixel[0] as f32 / 255.0;
        let g = pixel[1] as f32 / 255.0;
        let b = pixel[2] as f32 / 255.0;
        let gray = 0.299 * r + 0.587 * g + 0.114 * b;
        pixel[0] = ((gray + (r - gray) * factor) * 255.0).clamp(0.0, 255.0) as u8;
        pixel[1] = ((gray + (g - gray) * factor) * 255.0).clamp(0.0, 255.0) as u8;
        pixel[2] = ((gray + (b - gray) * factor) * 255.0).clamp(0.0, 255.0) as u8;
    }
    DynamicImage::ImageRgba8(rgba)
}

fn apply_threshold(img: DynamicImage, threshold: u8) -> DynamicImage {
    let luma = img.to_luma8();
    let mut rgba = img.to_rgba8();
    for (x, y, pixel) in rgba.enumerate_pixels_mut() {
        let l = luma.get_pixel(x, y)[0];
        let v = if l > threshold { 255u8 } else { 0u8 };
        pixel[0] = v; pixel[1] = v; pixel[2] = v;
    }
    DynamicImage::ImageRgba8(rgba)
}

fn apply_edge_sketch(img: DynamicImage) -> DynamicImage {
    // Sobel edge detection: highlight outlines on white background
    let luma = img.to_luma8();
    let (w, h) = (luma.width(), luma.height());
    let mut out = image::RgbaImage::new(w, h);
    for y in 1..h - 1 {
        for x in 1..w - 1 {
            let get = |dx: i32, dy: i32| luma.get_pixel((x as i32 + dx) as u32, (y as i32 + dy) as u32)[0] as i32;
            let gx = get(1,-1)*1 + get(1,0)*2 + get(1,1)*1 - get(-1,-1)*1 - get(-1,0)*2 - get(-1,1)*1;
            let gy = get(-1,1)*1 + get(0,1)*2 + get(1,1)*1 - get(-1,-1)*1 - get(0,-1)*2 - get(1,-1)*1;
            let mag = ((gx * gx + gy * gy) as f32).sqrt().min(255.0) as u8;
            // Invert: edges = black on white background
            let v = 255 - mag;
            out.put_pixel(x, y, image::Rgba([v, v, v, 255]));
        }
    }
    DynamicImage::ImageRgba8(out)
}

fn apply_vignette(img: DynamicImage) -> DynamicImage {
    let mut rgba = img.to_rgba8();
    let (w, h) = (rgba.width() as f32, rgba.height() as f32);
    let cx = w / 2.0;
    let cy = h / 2.0;
    let max_dist = (cx * cx + cy * cy).sqrt();
    for (x, y, pixel) in rgba.enumerate_pixels_mut() {
        let dx = x as f32 - cx;
        let dy = y as f32 - cy;
        let dist = (dx * dx + dy * dy).sqrt();
        let factor = 1.0 - (dist / max_dist).powf(1.5) * 0.7;
        pixel[0] = (pixel[0] as f32 * factor).clamp(0.0, 255.0) as u8;
        pixel[1] = (pixel[1] as f32 * factor).clamp(0.0, 255.0) as u8;
        pixel[2] = (pixel[2] as f32 * factor).clamp(0.0, 255.0) as u8;
    }
    DynamicImage::ImageRgba8(rgba)
}

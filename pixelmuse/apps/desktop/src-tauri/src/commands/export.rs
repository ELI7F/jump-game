use base64::Engine;
use image::{DynamicImage, ImageFormat, imageops};
use tauri::Manager;

/// Export current image to PNG/JPG/WebP, returns saved path.
#[tauri::command]
pub async fn export_image(
    image_path: String,
    format: String,
    scale: f32,
    app: tauri::AppHandle,
) -> Result<String, String> {
    let img = image::open(&image_path).map_err(|e| e.to_string())?;

    let (w, h) = (img.width(), img.height());
    let new_w = (w as f32 * scale) as u32;
    let new_h = (h as f32 * scale) as u32;
    let img = img.resize_exact(new_w, new_h, imageops::FilterType::Lanczos3);

    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let exports_dir = data_dir.join("exports");
    std::fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;

    let ext = match format.as_str() { "jpg" => "jpg", "webp" => "webp", _ => "png" };
    let out_path = exports_dir.join(format!("export_{}.{}", uuid::Uuid::new_v4(), ext));

    let fmt = match format.as_str() {
        "jpg"  => ImageFormat::Jpeg,
        "webp" => ImageFormat::WebP,
        _      => ImageFormat::Png,
    };
    img.save_with_format(&out_path, fmt).map_err(|e| e.to_string())?;
    Ok(out_path.to_string_lossy().to_string())
}

/// Convert a B&W image to SVG for laser engraving/cutting.
/// Returns SVG file path.
#[tauri::command]
pub async fn export_svg_laser(
    image_b64: String,
    app: tauri::AppHandle,
) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(&image_b64)
        .map_err(|e| e.to_string())?;

    let img = image::load_from_memory(&bytes)
        .map_err(|e| e.to_string())?;

    // Process to clean B&W
    let img = img.grayscale();
    let img = DynamicImage::ImageRgba8(imageops::contrast(&img.to_rgba8(), 65.0));
    let img = DynamicImage::ImageRgba8(imageops::unsharpen(&img.to_rgba8(), 2.0, 12));
    let luma = img.to_luma8();
    let (w, h) = (luma.width(), luma.height());

    // Build SVG with run-length encoded black rectangles
    let mut paths = String::new();
    for y in 0..h {
        let mut run_start: Option<u32> = None;
        for x in 0..=w {
            let is_black = x < w && luma.get_pixel(x, y)[0] < 128;
            match (run_start, is_black) {
                (None, true) => run_start = Some(x),
                (Some(start), false) => {
                    let run_w = x - start;
                    paths.push_str(&format!(
                        r#"<rect x="{}" y="{}" width="{}" height="1"/>"#,
                        start, y, run_w
                    ));
                    run_start = None;
                }
                _ => {}
            }
        }
    }

    let svg = format!(
        r##"<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
  <g fill="#000000" stroke="none">
    {paths}
  </g>
</svg>"##
    );

    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let exports_dir = data_dir.join("exports");
    std::fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;
    let out_path = exports_dir.join(format!("laser_{}.svg", uuid::Uuid::new_v4()));
    std::fs::write(&out_path, svg).map_err(|e| e.to_string())?;

    Ok(out_path.to_string_lossy().to_string())
}

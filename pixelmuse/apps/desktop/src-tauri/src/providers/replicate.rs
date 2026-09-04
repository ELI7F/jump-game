/// Replicate API — img2img via SDXL, using /v1/predictions + version hash.
use anyhow::{Context, Result};
use base64::Engine;
use image::imageops;
use reqwest::Client;
use std::io::Cursor;
use std::time::Duration;
use tokio::time::sleep;

const API_BASE: &str = "https://api.replicate.com/v1";

// SDXL 1.0 version hashes — try in order
const SDXL_VERSIONS: &[&str] = &[
    "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
    "7762fd07cf82c948538e41f63f77d685e02b063e37e496e96eefd46c929f9bdc",
];

pub async fn edit(image_b64: &str, prompt: &str, api_key: &str) -> Result<String> {
    let client = Client::builder()
        .timeout(Duration::from_secs(180))
        .build()?;

    // Resize to max 768px so the data URI isn't too large
    let resized_b64 = resize_to_max(image_b64, 768)?;
    let image_data_uri = format!("data:image/png;base64,{}", resized_b64);
    let (enhanced_prompt, negative, strength) = enhance_prompt(prompt);

    tracing::info!(
        "Replicate img2img: prompt='{}' strength={} img={}KB",
        &enhanced_prompt[..enhanced_prompt.len().min(60)],
        strength,
        resized_b64.len() / 1024
    );

    // Try each SDXL version
    for &version in SDXL_VERSIONS {
        let body = serde_json::json!({
            "version": version,
            "input": {
                "image":            image_data_uri,
                "prompt":           enhanced_prompt,
                "negative_prompt":  negative,
                "prompt_strength":  strength,
                "num_outputs":      1,
                "num_inference_steps": 30,
                "guidance_scale":   7.5,
                "scheduler":        "K_EULER"
            }
        });

        tracing::info!("Replicate: trying SDXL version {}…", &version[..8]);

        let resp = client
            .post(format!("{}/predictions", API_BASE))
            .header("Authorization", format!("Token {}", api_key))
            .json(&body)
            .send()
            .await
            .context("Network error connecting to Replicate")?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        tracing::info!("Replicate create {}: {}", status, &text[..250.min(text.len())]);

        if status == 404 || status == 422 {
            // Try next version
            continue;
        }

        if status == 402 {
            anyhow::bail!(
                "אין קרדיטים ב-Replicate.\n\
                 הוסף $5-10 בכתובת: replicate.com/account/billing\n\
                 כל עריכה עולה כ-$0.005 (≈200 עריכות לדולר)"
            );
        }

        if status == 401 {
            anyhow::bail!("מפתח Replicate שגוי. בדוק את המפתח בהגדרות ⚙️");
        }

        if !status.is_success() {
            let json: serde_json::Value = serde_json::from_str(&text).unwrap_or_default();
            let detail = json["detail"].as_str().unwrap_or(&text);
            anyhow::bail!("Replicate error {}: {}", status, &detail[..detail.len().min(200)]);
        }

        let resp_json: serde_json::Value =
            serde_json::from_str(&text).context("Replicate response is not JSON")?;

        // Synchronous result?
        if resp_json["status"] == "succeeded" {
            return download_output(&client, &resp_json).await;
        }

        let prediction_id = resp_json["id"]
            .as_str()
            .context("No prediction ID")?
            .to_owned();

        tracing::info!("Replicate: prediction {} started, polling…", prediction_id);

        return poll_until_done(&client, api_key, &prediction_id).await;
    }

    anyhow::bail!(
        "Replicate: all SDXL versions returned 404/422. \
         Check your Replicate account has available credits at replicate.com"
    )
}

async fn poll_until_done(
    client: &Client,
    api_key: &str,
    prediction_id: &str,
) -> Result<String> {
    for attempt in 0..60 {
        sleep(Duration::from_secs(2)).await;

        let poll: serde_json::Value = client
            .get(format!("{}/predictions/{}", API_BASE, prediction_id))
            .header("Authorization", format!("Token {}", api_key))
            .send()
            .await
            .context("Poll request failed")?
            .json()
            .await
            .context("Poll parse failed")?;

        let status = poll["status"].as_str().unwrap_or("unknown");
        if attempt % 5 == 0 || status == "succeeded" || status == "failed" {
            tracing::info!("Replicate poll #{}: {}", attempt, status);
        }

        match status {
            "succeeded" => return download_output(client, &poll).await,
            "failed" | "canceled" => {
                let err = poll["error"].as_str().unwrap_or("unknown error");
                anyhow::bail!("Replicate prediction {}: {}", status, err);
            }
            _ => {}
        }
    }
    anyhow::bail!("Replicate timed out after 120s")
}

async fn download_output(client: &Client, prediction: &serde_json::Value) -> Result<String> {
    let url = prediction["output"]
        .as_array()
        .and_then(|a| a.first())
        .and_then(|v| v.as_str())
        .context("No output URL in prediction result")?;

    tracing::info!("Replicate: downloading output from {}", &url[..url.len().min(80)]);
    let bytes = client
        .get(url)
        .send()
        .await
        .context("Output download failed")?
        .bytes()
        .await?;

    Ok(base64::engine::general_purpose::STANDARD.encode(&bytes))
}

fn resize_to_max(image_b64: &str, max_px: u32) -> Result<String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(image_b64)
        .context("Decode base64 failed")?;
    let img = image::load_from_memory(&bytes).context("Load image failed")?;
    let img = if img.width() > max_px || img.height() > max_px {
        img.resize(max_px, max_px, imageops::FilterType::Lanczos3)
    } else {
        img
    };
    let mut out = Vec::new();
    img.write_to(&mut Cursor::new(&mut out), image::ImageFormat::Png)?;
    Ok(base64::engine::general_purpose::STANDARD.encode(&out))
}

fn enhance_prompt(prompt: &str) -> (String, String, f32) {
    let p = prompt.to_lowercase();
    let neg = "blurry, low quality, deformed, ugly, bad anatomy, watermark, text, signature".to_owned();

    if has(&p, &["אנימה", "anime", "מנגה", "manga"]) {
        return (format!("anime style illustration, {prompt}, vibrant colors, cel shading, studio quality anime art"), format!("{neg}, photorealistic"), 0.72);
    }
    if has(&p, &["גיבלי", "ghibli", "מיאזקי", "miyazaki"]) {
        return (format!("Studio Ghibli style, {prompt}, soft painterly colors, Hayao Miyazaki"), format!("{neg}, photorealistic"), 0.70);
    }
    if has(&p, &["דיסני", "disney", "פיקסאר", "pixar"]) {
        return (format!("Disney Pixar 3D animation style, {prompt}, colorful, expressive CGI"), format!("{neg}, dark, realistic"), 0.72);
    }
    if has(&p, &["קומיקס", "comic", "קריקטורה", "cartoon", "superhero", "גיבור"]) {
        return (format!("comic book style, {prompt}, bold ink lines, vibrant flat colors"), format!("{neg}, photorealistic"), 0.73);
    }
    if has(&p, &["שמן", "oil painting", "ציור שמן", "rembrandt"]) {
        return (format!("oil painting masterpiece, {prompt}, textured brushstrokes, museum quality"), format!("{neg}, digital art"), 0.68);
    }
    if has(&p, &["צבעי מים", "watercolor", "aquarelle"]) {
        return (format!("watercolor painting, {prompt}, soft edges, transparent washes"), format!("{neg}, oil painting"), 0.68);
    }
    if has(&p, &["עיפרון", "עפרון", "pencil", "sketch", "סקיצה"]) {
        return (format!("detailed pencil sketch, {prompt}, graphite drawing, fine linework"), format!("{neg}, colorful"), 0.70);
    }
    if has(&p, &["סייברפאנק", "cyberpunk", "sci-fi", "עתידני", "futuristic"]) {
        return (format!("cyberpunk style, {prompt}, neon lights, dark atmosphere, blade runner"), format!("{neg}, cartoon"), 0.75);
    }
    if has(&p, &["פנטזיה", "fantasy", "rpg", "medieval", "דרקון", "dragon"]) {
        return (format!("epic fantasy art, {prompt}, digital painting, dramatic lighting"), format!("{neg}, modern"), 0.73);
    }
    if has(&p, &["פיקסל", "pixel art", "8bit", "8-bit"]) {
        return (format!("pixel art, {prompt}, retro game style, 16-bit aesthetic"), format!("{neg}, smooth, photorealistic"), 0.75);
    }
    if has(&p, &["ואן גוך", "van gogh", "אימפרסיוניזם", "impressionist"]) {
        return (format!("Van Gogh style, {prompt}, swirling brushstrokes, vivid colors"), format!("{neg}, flat"), 0.72);
    }
    if has(&p, &["תלת מימד", "3d", "render", "octane"]) {
        return (format!("3D CGI render, {prompt}, octane render, ray tracing"), format!("{neg}, 2d, cartoon"), 0.72);
    }
    if has(&p, &["סטיקר", "sticker", "cute", "kawaii", "קאווה"]) {
        return (format!("cute sticker design, {prompt}, thick outline, kawaii style"), format!("{neg}, realistic"), 0.73);
    }
    if has(&p, &["אנושי", "human", "פורטרט", "portrait", "person", "אדם"]) {
        return (format!("photorealistic human portrait, {prompt}, ultra detailed, 8k, professional photography"), format!("{neg}, cartoon, painting"), 0.60);
    }

    (format!("{prompt}, high quality, detailed, artistic, masterpiece"), neg, 0.65)
}

fn has(haystack: &str, needles: &[&str]) -> bool {
    needles.iter().any(|n| haystack.contains(n))
}

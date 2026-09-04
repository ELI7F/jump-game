use anyhow::{bail, Context, Result};
use base64::Engine;
use serde_json::{json, Value};
use tauri_plugin_store::StoreExt;

pub async fn edit(
    app: &tauri::AppHandle,
    image_b64: &str,
    prompt: &str,
    _mask_b64: Option<&str>,
) -> Result<String> {
    let api_key = app
        .store("keys.json")
        .ok()
        .and_then(|s| s.get("api_key_gemini"))
        .and_then(|v| v.as_str().map(|s| s.to_owned()))
        .filter(|k| !k.is_empty())
        .context("Gemini API key not set. Add it in Settings.")?;

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()?;

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent?key={api_key}"
    );

    let body = json!({
        "contents": [{
            "parts": [
                {
                    "inline_data": {
                        "mime_type": "image/png",
                        "data": image_b64
                    }
                },
                { "text": prompt }
            ]
        }],
        "generationConfig": {
            "responseModalities": ["IMAGE", "TEXT"]
        }
    });

    let resp = client
        .post(&url)
        .json(&body)
        .send()
        .await
        .context("Network error calling Gemini")?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();

    if !status.is_success() {
        bail!("Gemini error {status}: {text}");
    }

    let json: Value = serde_json::from_str(&text).context("Invalid JSON from Gemini")?;
    extract_image_b64(&json).context("No image in Gemini response")
}

fn extract_image_b64(json: &Value) -> Option<String> {
    let parts = json["candidates"][0]["content"]["parts"].as_array()?;
    for part in parts {
        if let Some(data) = part["inline_data"]["data"].as_str() {
            return Some(data.to_owned());
        }
    }
    // Fallback: look for base64 in text parts (some model versions)
    for part in parts {
        if let Some(text) = part["text"].as_str() {
            if text.len() > 100 && base64::engine::general_purpose::STANDARD.decode(text).is_ok() {
                return Some(text.to_owned());
            }
        }
    }
    None
}

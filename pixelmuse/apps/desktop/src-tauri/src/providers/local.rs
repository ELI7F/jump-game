use anyhow::{bail, Context, Result};
use serde_json::json;
use tauri::Manager;

use crate::sidecar::SidecarState;

pub async fn edit(
    app: &tauri::AppHandle,
    image_b64: &str,
    prompt: &str,
    mask_b64: Option<&str>,
) -> Result<String> {
    let state = app.state::<SidecarState>();
    let port = state.port.load(std::sync::atomic::Ordering::Relaxed);

    if port == 0 {
        bail!("Local inference sidecar is not running. Use Quality mode (Gemini) or start the Python sidecar.");
    }

    let url = format!("http://127.0.0.1:{port}/edit");
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(300))
        .build()?;

    let body = json!({
        "image_b64": image_b64,
        "prompt": prompt,
        "mask_b64": mask_b64,
    });

    let resp = client
        .post(&url)
        .json(&body)
        .send()
        .await
        .context("Failed to reach local sidecar")?;

    if !resp.status().is_success() {
        bail!("Sidecar error {}: {}", resp.status(), resp.text().await.unwrap_or_default());
    }

    let json: serde_json::Value = resp.json().await.context("Invalid JSON from sidecar")?;
    json["image_b64"]
        .as_str()
        .map(|s| s.to_owned())
        .context("No image_b64 in sidecar response")
}

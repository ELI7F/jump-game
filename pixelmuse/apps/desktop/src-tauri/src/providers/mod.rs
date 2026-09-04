pub mod gemini;
pub mod local;
pub mod processor;
pub mod replicate;

use anyhow::Result;
use tauri_plugin_store::StoreExt;

pub async fn run_edit(
    app: &tauri::AppHandle,
    provider: &str,
    image_b64: &str,
    prompt: &str,
    mask_b64: Option<&str>,
) -> Result<String> {
    match provider {
        "gemini" => gemini::edit(app, image_b64, prompt, mask_b64).await,
        "local" => local::edit(app, image_b64, prompt, mask_b64).await,
        "processor" => processor::edit(image_b64, prompt, mask_b64).await,
        "replicate" => {
            let api_key = app
                .store("keys.json")
                .ok()
                .and_then(|s| s.get("api_key_replicate"))
                .and_then(|v| v.as_str().map(|s| s.to_owned()))
                .unwrap_or_default();
            if api_key.is_empty() {
                anyhow::bail!("Replicate API key not set — add it in Settings → API Keys");
            }
            replicate::edit(image_b64, prompt, &api_key).await
        }
        _ => anyhow::bail!("Unknown provider: {provider}"),
    }
}

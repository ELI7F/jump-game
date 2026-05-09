pub mod gemini;
pub mod local;

use anyhow::Result;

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
        _ => anyhow::bail!("Unknown provider: {provider}"),
    }
}

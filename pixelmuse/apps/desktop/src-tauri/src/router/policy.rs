use tauri_plugin_store::StoreExt;

/// Returns the provider name to use for this edit.
/// Step 5: hardcoded to "gemini". Steps 6–9 refine this.
pub async fn decide(app: &tauri::AppHandle) -> String {
    let routing_mode = app
        .store("settings.json")
        .ok()
        .and_then(|s| s.get("routing_mode"))
        .and_then(|v| v.as_str().map(|s| s.to_owned()))
        .unwrap_or_else(|| "auto".to_owned());

    match routing_mode.as_str() {
        "privacy" => "local".to_owned(),
        "quality" => "gemini".to_owned(),
        _ => {
            // Auto: use Gemini if key present, else local
            let has_key = app
                .store("keys.json")
                .ok()
                .and_then(|s| s.get("api_key_gemini"))
                .and_then(|v| v.as_str().map(|s| !s.is_empty()))
                .unwrap_or(false);
            if has_key { "gemini".to_owned() } else { "local".to_owned() }
        }
    }
}

use tauri_plugin_store::StoreExt;

/// Returns the provider name to use for this edit.
/// privacy → local processor (offline, instant)
/// quality → replicate > gemini > processor (best available cloud)
/// auto    → best available: replicate → gemini → processor
pub async fn decide(app: &tauri::AppHandle) -> String {
    let routing_mode = app
        .store("settings.json")
        .ok()
        .and_then(|s| s.get("routing_mode"))
        .and_then(|v| v.as_str().map(|s| s.to_owned()))
        .unwrap_or_else(|| "auto".to_owned());

    if routing_mode == "privacy" {
        return "processor".to_owned();
    }

    let keys = app.store("keys.json").ok();

    let has_replicate = keys.as_ref()
        .and_then(|s| s.get("api_key_replicate"))
        .and_then(|v| v.as_str().map(|s| !s.is_empty()))
        .unwrap_or(false);

    let has_gemini = keys.as_ref()
        .and_then(|s| s.get("api_key_gemini"))
        .and_then(|v| v.as_str().map(|s| !s.is_empty()))
        .unwrap_or(false);

    if has_replicate {
        "replicate".to_owned()
    } else if has_gemini {
        "gemini".to_owned()
    } else {
        "processor".to_owned()
    }
}

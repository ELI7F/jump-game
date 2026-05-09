use tauri::{Manager, State};
use tauri_plugin_store::StoreExt;

#[tauri::command]
pub async fn set_api_key(
    provider: String,
    key: String,
    app: tauri::AppHandle,
) -> Result<(), String> {
    let store = app.store("keys.json").map_err(|e| e.to_string())?;
    store.set(format!("api_key_{provider}"), serde_json::Value::String(key));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn get_api_key(
    provider: String,
    app: tauri::AppHandle,
) -> Result<Option<String>, String> {
    let store = app.store("keys.json").map_err(|e| e.to_string())?;
    let key = store
        .get(format!("api_key_{provider}"))
        .and_then(|v| v.as_str().map(|s| s.to_owned()));
    Ok(key)
}

#[tauri::command]
pub async fn set_routing_mode(mode: String, app: tauri::AppHandle) -> Result<(), String> {
    let store = app.store("settings.json").map_err(|e| e.to_string())?;
    store.set("routing_mode", serde_json::Value::String(mode));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn wipe_all_data(
    pool: State<'_, sqlx::SqlitePool>,
    app: tauri::AppHandle,
) -> Result<(), String> {
    sqlx::query("DELETE FROM assets").execute(pool.inner()).await.map_err(|e| e.to_string())?;
    sqlx::query("DELETE FROM versions").execute(pool.inner()).await.map_err(|e| e.to_string())?;
    sqlx::query("DELETE FROM projects").execute(pool.inner()).await.map_err(|e| e.to_string())?;

    // Wipe assets dir
    if let Ok(data_dir) = app.path().app_data_dir() {
        let assets_dir = data_dir.join("assets");
        let _ = std::fs::remove_dir_all(assets_dir);
    }
    Ok(())
}

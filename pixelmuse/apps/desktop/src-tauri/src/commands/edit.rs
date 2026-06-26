use crate::{
    db::models::Version,
    providers,
    router::policy,
};
use serde::Serialize;
use sqlx::SqlitePool;
use tauri::{Manager, State};
use uuid::Uuid;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditResult {
    pub version: Version,
    pub image_b64: String,
    pub provider: String,
    pub latency_ms: u64,
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn edit_image(
    prompt: String,
    image_b64: String,
    project_id: String,
    parent_version_id: Option<String>,
    mask_b64: Option<String>,
    force_provider: Option<String>,
    pool: State<'_, SqlitePool>,
    app: tauri::AppHandle,
) -> Result<EditResult, String> {
    let start = std::time::Instant::now();

    let provider_name = if let Some(p) = force_provider.filter(|s| !s.is_empty()) {
        p
    } else {
        policy::decide(&app).await
    };
    let result_b64 = providers::run_edit(
        &app,
        &provider_name,
        &image_b64,
        &prompt,
        mask_b64.as_deref(),
    )
    .await
    .map_err(|e| {
        let msg = format!("{:#}", e);
        tracing::error!("Provider '{}' error: {}", provider_name, msg);
        msg
    })?;

    let latency_ms = start.elapsed().as_millis() as u64;

    // Save result image to assets dir
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    let assets_dir = data_dir.join("assets").join(&project_id);
    std::fs::create_dir_all(&assets_dir).map_err(|e| e.to_string())?;

    let image_id = Uuid::new_v4().to_string();
    let image_path = assets_dir.join(format!("{image_id}.png"));
    let bytes = base64::Engine::decode(
        &base64::engine::general_purpose::STANDARD,
        &result_b64,
    )
    .map_err(|e| e.to_string())?;
    std::fs::write(&image_path, &bytes).map_err(|e| e.to_string())?;

    let image_path_str = image_path.to_string_lossy().to_string();

    // Persist version
    let version_id = Uuid::new_v4().to_string();
    let created_at = unix_now();
    sqlx::query(
        "INSERT INTO versions (id, project_id, parent_version_id, prompt, image_path, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&version_id)
    .bind(&project_id)
    .bind(&parent_version_id)
    .bind(&prompt)
    .bind(&image_path_str)
    .bind(&provider_name)
    .bind(created_at)
    .execute(pool.inner())
    .await
    .map_err(|e| e.to_string())?;

    let version = Version {
        id: version_id,
        project_id,
        parent_version_id,
        prompt,
        image_path: image_path_str,
        provider: provider_name.clone(),
        created_at,
    };

    Ok(EditResult {
        version,
        image_b64: result_b64,
        provider: provider_name,
        latency_ms,
    })
}

fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

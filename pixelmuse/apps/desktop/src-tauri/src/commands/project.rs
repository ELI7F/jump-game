use crate::db::models::Project;
use sqlx::SqlitePool;
use tauri::State;
use uuid::Uuid;

#[tauri::command]
pub async fn create_project(
    name: String,
    pool: State<'_, SqlitePool>,
) -> Result<Project, String> {
    let id = Uuid::new_v4().to_string();
    let created_at = unix_now();
    sqlx::query("INSERT INTO projects (id, name, created_at) VALUES (?, ?, ?)")
        .bind(&id)
        .bind(&name)
        .bind(created_at)
        .execute(pool.inner())
        .await
        .map_err(|e| e.to_string())?;
    Ok(Project { id, name, created_at, thumbnail_path: None })
}

#[tauri::command]
pub async fn list_projects(pool: State<'_, SqlitePool>) -> Result<Vec<Project>, String> {
    sqlx::query_as::<_, Project>(
        "SELECT p.id, p.name, p.created_at,
            (SELECT v.image_path FROM versions v WHERE v.project_id = p.id ORDER BY v.created_at DESC LIMIT 1) AS thumbnail_path
         FROM projects p ORDER BY p.created_at DESC"
    )
    .fetch_all(pool.inner())
    .await
    .map_err(|e| e.to_string())
}

fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

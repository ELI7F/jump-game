use crate::db::models::Version;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::collections::HashMap;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct VersionNode {
    pub id: String,
    pub project_id: String,
    pub parent_version_id: Option<String>,
    pub prompt: String,
    pub image_path: String,
    pub provider: String,
    pub created_at: i64,
    pub children: Vec<VersionNode>,
}

#[tauri::command]
pub async fn add_version(
    project_id: String,
    parent_version_id: Option<String>,
    prompt: String,
    image_path: String,
    provider: String,
    pool: State<'_, SqlitePool>,
) -> Result<Version, String> {
    let id = Uuid::new_v4().to_string();
    let created_at = unix_now();
    sqlx::query(
        "INSERT INTO versions (id, project_id, parent_version_id, prompt, image_path, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(&project_id)
    .bind(&parent_version_id)
    .bind(&prompt)
    .bind(&image_path)
    .bind(&provider)
    .bind(created_at)
    .execute(pool.inner())
    .await
    .map_err(|e| e.to_string())?;

    Ok(Version { id, project_id, parent_version_id, prompt, image_path, provider, created_at })
}

#[tauri::command]
pub async fn get_version_tree(
    project_id: String,
    pool: State<'_, SqlitePool>,
) -> Result<Vec<VersionNode>, String> {
    let versions = sqlx::query_as::<_, Version>(
        "SELECT * FROM versions WHERE project_id = ? ORDER BY created_at ASC",
    )
    .bind(&project_id)
    .fetch_all(pool.inner())
    .await
    .map_err(|e| e.to_string())?;

    Ok(build_tree(versions))
}

/// Build the version tree using a HashMap to avoid recursive mutable borrowing.
fn build_tree(versions: Vec<Version>) -> Vec<VersionNode> {
    // Build a map: parent_id → [child_versions]
    let mut children_map: HashMap<Option<String>, Vec<Version>> = HashMap::new();
    for v in versions {
        children_map.entry(v.parent_version_id.clone()).or_default().push(v);
    }

    fn build_node(
        version: Version,
        children_map: &mut HashMap<Option<String>, Vec<Version>>,
    ) -> VersionNode {
        let id = version.id.clone();
        let mut node = VersionNode {
            id: version.id,
            project_id: version.project_id,
            parent_version_id: version.parent_version_id,
            prompt: version.prompt,
            image_path: version.image_path,
            provider: version.provider,
            created_at: version.created_at,
            children: vec![],
        };
        if let Some(child_versions) = children_map.remove(&Some(id)) {
            node.children = child_versions
                .into_iter()
                .map(|v| build_node(v, children_map))
                .collect();
        }
        node
    }

    let roots = children_map.remove(&None).unwrap_or_default();
    roots
        .into_iter()
        .map(|v| build_node(v, &mut children_map))
        .collect()
}

fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

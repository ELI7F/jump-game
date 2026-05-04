use crate::db::models::Version;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, Clone)]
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

impl VersionNode {
    fn from_version(v: Version) -> Self {
        Self {
            id: v.id,
            project_id: v.project_id,
            parent_version_id: v.parent_version_id,
            prompt: v.prompt,
            image_path: v.image_path,
            provider: v.provider,
            created_at: v.created_at,
            children: vec![],
        }
    }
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

fn find_node_mut<'a>(nodes: &'a mut Vec<VersionNode>, id: &str) -> Option<&'a mut VersionNode> {
    for i in 0..nodes.len() {
        if nodes[i].id == id {
            return Some(&mut nodes[i]);
        }
        if let Some(found) = find_node_mut(&mut nodes[i].children, id) {
            return Some(found);
        }
    }
    None
}

fn build_tree(versions: Vec<Version>) -> Vec<VersionNode> {
    let mut nodes: Vec<VersionNode> = versions.into_iter().map(VersionNode::from_version).collect();
    let mut roots: Vec<VersionNode> = vec![];

    // Separate roots (nodes with no parent or whose parent isn't in set)
    let ids: std::collections::HashSet<String> = nodes.iter().map(|n| n.id.clone()).collect();
    let mut remaining: Vec<VersionNode> = vec![];
    for node in nodes.drain(..) {
        if node.parent_version_id.as_ref().map_or(true, |p| !ids.contains(p)) {
            roots.push(node);
        } else {
            remaining.push(node);
        }
    }

    // Attach children iteratively until no more can be placed
    let mut changed = true;
    while changed && !remaining.is_empty() {
        changed = false;
        let mut still_remaining: Vec<VersionNode> = vec![];
        for node in remaining.drain(..) {
            let pid = node.parent_version_id.clone().unwrap();
            if let Some(parent) = find_node_mut(&mut roots, &pid) {
                parent.children.push(node);
                changed = true;
            } else {
                still_remaining.push(node);
            }
        }
        remaining = still_remaining;
    }
    roots.extend(remaining); // orphans go to root level
    roots
}

fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

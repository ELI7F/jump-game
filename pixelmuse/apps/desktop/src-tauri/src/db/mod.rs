use anyhow::Result;
use sqlx::{sqlite::SqlitePoolOptions, SqlitePool};
use std::path::PathBuf;

pub mod models;

pub async fn init_pool(app_data_dir: PathBuf) -> Result<SqlitePool> {
    std::fs::create_dir_all(&app_data_dir)?;
    let db_path = app_data_dir.join("pixelmuse.db");
    let url = format!("sqlite://{}?mode=rwc", db_path.to_string_lossy());
    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect(&url)
        .await?;
    run_migrations(&pool).await?;
    Ok(pool)
}

async fn run_migrations(pool: &SqlitePool) -> Result<()> {
    sqlx::query(include_str!("migrations/001_initial.sql"))
        .execute(pool)
        .await?;
    Ok(())
}

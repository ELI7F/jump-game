mod commands;
mod db;
mod providers;
mod router;
mod sidecar;

use commands::{edit::edit_image, export::{export_image, export_svg_laser}, history::*, project::*, settings::*};
use sidecar::SidecarState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "pixelmuse=info".into()),
        )
        .init();

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(SidecarState::default())
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                match db::init_pool(
                    handle
                        .path()
                        .app_data_dir()
                        .expect("no app data dir"),
                )
                .await
                {
                    Ok(pool) => {
                        handle.manage(pool);
                        tracing::info!("Database ready");
                    }
                    Err(e) => tracing::error!("DB init failed: {e}"),
                }
            });

            sidecar::try_spawn(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            create_project,
            list_projects,
            add_version,
            get_version_tree,
            edit_image,
            export_image,
            export_svg_laser,
            set_api_key,
            get_api_key,
            set_routing_mode,
            wipe_all_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

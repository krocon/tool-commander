pub mod commands;
pub mod error;
pub mod models;
pub mod services;

use std::path::PathBuf;

use tauri::Manager;

use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::services::storage::Storage;

pub struct AppState {
    pub storage: Storage,
    pub app_data_dir: PathBuf,
    pub default_install_dir: PathBuf,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;
            let db_path = app_data_dir.join("tool-commander.sqlite");
            let default_install_dir = app_data_dir.join("apps");

            let storage =
                Storage::open(&db_path).map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;

            let _ = storage.record_event(&NewActivityEvent {
                level: ActivityLevel::Info,
                kind: "app_started".to_string(),
                tool_id: None,
                title: "Tool Commander gestartet".to_string(),
                detail: Some(format!("v{}", env!("CARGO_PKG_VERSION"))),
            });

            app.manage(AppState {
                storage,
                app_data_dir,
                default_install_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::app_info,
            commands::system::settings_get,
            commands::system::settings_update,
            commands::system::activity_list,
        ]);

    if let Err(err) = builder.run(tauri::generate_context!()) {
        log::error!("error while running Tool Commander: {err}");
    }
}

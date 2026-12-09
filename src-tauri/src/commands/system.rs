use tauri::{AppHandle, Emitter, State};

use crate::AppState;
use crate::error::AppResult;
use crate::models::activity::ActivityEvent;
use crate::models::settings::AppSettings;
use crate::models::system::AppInfo;
use crate::services::settings_service::SettingsService;

#[tauri::command]
pub fn app_info(state: State<'_, AppState>) -> AppResult<AppInfo> {
    Ok(AppInfo {
        name: "Tool Commander".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        app_data_dir: state.app_data_dir.to_string_lossy().into_owned(),
        default_install_dir: state.default_install_dir.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub fn settings_get(state: State<'_, AppState>) -> AppResult<AppSettings> {
    SettingsService::load(&state.storage)
}

#[tauri::command]
pub fn settings_update(
    app: AppHandle,
    state: State<'_, AppState>,
    patch: AppSettings,
) -> AppResult<AppSettings> {
    let saved = SettingsService::save(&state.storage, &patch)?;
    state.scheduler.notify.notify_one();
    let _ = crate::tray::refresh_tray_language(&app, &saved.language);
    let _ = app.emit("settings://changed", &saved);
    Ok(saved)
}

#[tauri::command]
pub fn activity_list(
    state: State<'_, AppState>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> AppResult<Vec<ActivityEvent>> {
    state
        .storage
        .list_events(limit.unwrap_or(100), offset.unwrap_or(0))
}

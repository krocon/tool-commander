use std::sync::atomic::Ordering;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_autostart::ManagerExt as AutostartExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::AppState;
use crate::error::{AppError, AppResult};
use crate::models::settings::WindowMode;
use crate::services::settings_service::SettingsService;
use crate::services::window_layout::validate_shortcut_string;
use crate::tray::{apply_window_mode, toggle_main_window};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutStatus {
    pub shortcut: Option<String>,
    pub registered: bool,
    pub message: Option<String>,
}

#[tauri::command]
pub fn window_set_mode(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: WindowMode,
) -> AppResult<WindowMode> {
    let mut settings = SettingsService::load(&state.storage)?;
    settings.window_mode = mode;
    let saved = SettingsService::save(&state.storage, &settings)?;
    apply_window_mode(&app, mode)?;
    let _ = app.emit("settings://changed", &saved);
    Ok(mode)
}

#[tauri::command]
pub fn window_hide(app: AppHandle) -> AppResult<()> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
        let _ = app.emit("window://visibility", false);
    }
    Ok(())
}

#[tauri::command]
pub fn window_quit(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    state.is_quitting.store(true, Ordering::SeqCst);
    app.exit(0);
    Ok(())
}

#[tauri::command]
pub fn window_set_popover_pinned(state: State<'_, AppState>, pinned: bool) -> AppResult<bool> {
    state.popover_pinned.store(pinned, Ordering::SeqCst);
    Ok(pinned)
}

#[tauri::command]
pub fn autostart_status(app: AppHandle) -> AppResult<bool> {
    app.autolaunch()
        .is_enabled()
        .map_err(|e| AppError::internal("Autostart-Status konnte nicht gelesen werden", e))
}

#[tauri::command]
pub fn autostart_set(app: AppHandle, state: State<'_, AppState>, enabled: bool) -> AppResult<bool> {
    let manager = app.autolaunch();
    if enabled {
        manager
            .enable()
            .map_err(|e| AppError::internal("Autostart konnte nicht aktiviert werden", e))?;
    } else {
        manager
            .disable()
            .map_err(|e| AppError::internal("Autostart konnte nicht deaktiviert werden", e))?;
    }
    let mut settings = SettingsService::load(&state.storage)?;
    settings.autostart = enabled;
    let saved = SettingsService::save(&state.storage, &settings)?;
    let _ = app.emit("settings://changed", &saved);
    Ok(enabled)
}

#[tauri::command]
pub fn shortcut_set(
    app: AppHandle,
    state: State<'_, AppState>,
    shortcut: Option<String>,
) -> AppResult<ShortcutStatus> {
    let normalized = match shortcut {
        Some(raw) if !raw.trim().is_empty() => Some(validate_shortcut_string(&raw)?),
        _ => None,
    };

    let _ = app.global_shortcut().unregister_all();

    let status = if let Some(ref sc) = normalized {
        match app
            .global_shortcut()
            .on_shortcut(sc.as_str(), |app_handle, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let _ = toggle_main_window(app_handle, None);
                }
            }) {
            Ok(()) => ShortcutStatus {
                shortcut: Some(sc.clone()),
                registered: true,
                message: Some(format!("Globales Tastenkürzel „{sc}“ aktiv.")),
            },
            Err(err) => {
                return Err(AppError::with_details(
                    crate::error::ErrorCode::InvalidInput,
                    format!(
                        "Tastenkürzel „{sc}“ konnte nicht registriert werden (evtl. vom System belegt)."
                    ),
                    err.to_string(),
                ));
            }
        }
    } else {
        ShortcutStatus {
            shortcut: None,
            registered: false,
            message: Some("Globales Tastenkürzel deaktiviert.".to_string()),
        }
    };

    let mut settings = SettingsService::load(&state.storage)?;
    settings.global_shortcut = normalized;
    let saved = SettingsService::save(&state.storage, &settings)?;
    let _ = app.emit("settings://changed", &saved);
    Ok(status)
}

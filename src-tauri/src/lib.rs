pub mod commands;
pub mod error;
pub mod i18n;
pub mod models;
pub mod services;
pub mod tray;

use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};

use tauri::{Emitter, Manager, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::i18n::{Locale, activity_app_started_title};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::services::download_service::DownloadService;
use crate::services::github_service::GithubService;
use crate::services::scheduler_service::SchedulerState;
use crate::services::settings_service::SettingsService;
use crate::services::storage::Storage;
use crate::services::window_layout::should_hide_popover_on_blur;
use crate::tray::{
    TraySnapshot, apply_window_mode, now_epoch_ms, setup_tray, show_main_window, toggle_main_window,
};

pub struct AppState {
    pub storage: Storage,
    pub github: GithubService,
    pub downloads: DownloadService,
    pub scheduler: SchedulerState,
    pub app_data_dir: PathBuf,
    pub default_install_dir: PathBuf,
    pub is_quitting: AtomicBool,
    pub popover_pinned: AtomicBool,
    pub last_blur_ms: AtomicU64,
    pub tray_snapshot: Mutex<TraySnapshot>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            let app_for_main = app.clone();
            let _ = app.run_on_main_thread(move || {
                let _ = show_main_window(&app_for_main, None);
            });
        }))
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;
            let db_path = app_data_dir.join("tool-commander.sqlite");
            let default_install_dir = app_data_dir.join("apps");

            let storage =
                Storage::open(&db_path).map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;
            let github =
                GithubService::new().map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;
            let downloads = DownloadService::new(app_data_dir.join("cache").join("downloads"))
                .map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;

            let settings = SettingsService::load(&storage).unwrap_or_default();
            let startup_locale = Locale::from_setting(&settings.language);

            let _ = storage.record_event(&NewActivityEvent {
                level: ActivityLevel::Info,
                kind: "app_started".to_string(),
                tool_id: None,
                title: activity_app_started_title(startup_locale).to_string(),
                detail: Some(format!("v{}", env!("CARGO_PKG_VERSION"))),
            });

            app.manage(AppState {
                storage,
                github,
                downloads,
                scheduler: SchedulerState::new(),
                app_data_dir,
                default_install_dir,
                is_quitting: AtomicBool::new(false),
                popover_pinned: AtomicBool::new(false),
                last_blur_ms: AtomicU64::new(0),
                tray_snapshot: Mutex::new(TraySnapshot::default()),
            });

            commands::activity::spawn_background_scheduler(app.handle().clone());

            if let Err(err) = setup_tray(app.handle()) {
                log::warn!("Tray icon setup failed (continuing without tray): {err}");
            }

            let _ = apply_window_mode(app.handle(), settings.window_mode);

            if let Some(ref sc) = settings.global_shortcut {
                let _ = app.global_shortcut().on_shortcut(
                    sc.as_str(),
                    |app_handle, _shortcut, event| {
                        if event.state == ShortcutState::Pressed {
                            let _ = toggle_main_window(app_handle, None);
                        }
                    },
                );
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            let app = window.app_handle();
            match event {
                WindowEvent::CloseRequested { api, .. } => {
                    let quitting = app
                        .try_state::<AppState>()
                        .map(|s| s.is_quitting.load(Ordering::SeqCst))
                        .unwrap_or(false);
                    if !quitting {
                        api.prevent_close();
                        let _ = window.hide();
                        let _ = app.emit("window://visibility", false);
                    }
                }
                WindowEvent::Focused(false) => {
                    #[cfg(target_os = "macos")]
                    let still_focused = window.is_focused().unwrap_or(false);
                    #[cfg(not(target_os = "macos"))]
                    let still_focused = false;

                    if let Some(state) = app.try_state::<AppState>() {
                        if !still_focused {
                            state.last_blur_ms.store(now_epoch_ms(), Ordering::SeqCst);
                        }
                        let pinned = state.popover_pinned.load(Ordering::SeqCst);
                        if let Ok(settings) = SettingsService::load(&state.storage)
                            && should_hide_popover_on_blur(
                                settings.window_mode,
                                settings.hide_popover_on_blur,
                                pinned,
                                still_focused,
                            )
                        {
                            let _ = window.hide();
                            let _ = app.emit("window://visibility", false);
                        }
                    }
                }
                WindowEvent::Focused(true) => {
                    let _ = app.emit("window://visibility", true);
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::app_info,
            commands::system::settings_get,
            commands::system::settings_update,
            commands::system::activity_list,
            commands::window::window_set_mode,
            commands::window::window_hide,
            commands::window::window_quit,
            commands::window::window_set_popover_pinned,
            commands::window::autostart_status,
            commands::window::autostart_set,
            commands::window::shortcut_set,
            commands::tools::tools_list,
            commands::tools::tools_rescan,
            commands::tools::tool_launch,
            commands::tools::tool_toggle_pin,
            commands::tools::tool_reveal_location,
            commands::tools::tool_open_repo,
            commands::tools::open_external_url,
            commands::releases::releases_refresh,
            commands::releases::tool_releases_list,
            commands::releases::github_rate_limit_get,
            commands::releases::github_token_status,
            commands::releases::github_token_set,
            commands::releases::github_token_clear,
            commands::downloads::download_enqueue,
            commands::downloads::download_cancel,
            commands::downloads::download_retry,
            commands::downloads::download_list,
            commands::downloads::download_clear_finished,
            commands::install::tool_install,
            commands::install::tool_update,
            commands::install::tools_update_all,
            commands::install::tool_switch_version,
            commands::install::tool_uninstall,
            commands::install::tool_sync_external,
            commands::install::tool_remove_external,
            commands::projects::projects_list,
            commands::projects::projects_rescan,
            commands::projects::project_open,
            commands::projects::project_toggle_pin,
            commands::projects::project_set_preferred_tool,
            commands::projects::project_hide,
            commands::projects::project_reveal_in_finder,
            commands::projects::project_roots_list,
            commands::projects::project_root_add,
            commands::projects::project_root_remove,
            commands::projects::pick_folder_dialog,
            commands::developer::shell_scripts_status,
            commands::developer::shell_scripts_configure,
            commands::developer::shell_scripts_sync,
            commands::developer::dc_cli_install,
            commands::developer::dev_workspace_scan_base,
            commands::developer::dev_workspace_list,
            commands::developer::dev_workspace_set_repo,
            commands::developer::dev_workspace_launch_local,
            commands::activity::scheduler_status,
            commands::activity::scheduler_trigger_now,
            commands::activity::activity_query,
            commands::activity::activity_clear_older_than,
            commands::activity::activity_export_json,
            commands::activity::notification_send_test,
            commands::tool_settings::tool_preference_update,
            commands::tool_settings::tool_open_app_data_dir,
            commands::tool_settings::storage_analyze,
            commands::tool_settings::storage_clear_cache,
            commands::tool_settings::storage_prune_inactive,
            commands::tool_settings::custom_tool_add,
            commands::tool_settings::custom_tool_delete,
            commands::tool_settings::custom_tool_probe_github,
            commands::tool_settings::catalog_export_custom_json,
            commands::tool_settings::catalog_import_custom_json,
            commands::diagnostics::self_update_check,
            commands::diagnostics::self_update_download,
            commands::diagnostics::diagnostics_collect,
            commands::diagnostics::diagnostics_format_markdown,
            commands::diagnostics::diagnostics_open_logs_dir,
            commands::diagnostics::config_export_dialog,
            commands::diagnostics::config_import_preview_dialog,
            commands::diagnostics::config_import_apply,
        ]);

    match builder.build(tauri::generate_context!()) {
        Ok(app) => {
            app.run(|app_handle, event| {
                handle_run_event(app_handle, &event);
            });
        }
        Err(err) => {
            log::error!("error while running Tool Commander: {err}");
        }
    }
}

#[cfg(target_os = "macos")]
fn handle_run_event(app: &tauri::AppHandle, event: &tauri::RunEvent) {
    if let tauri::RunEvent::Reopen { .. } = event {
        // Defer off Tao's synchronous `applicationShouldHandleReopen:` stack so we
        // never re-enter `drawRect:` / `handle_redraw` while Tao's event callback
        // mutex is held, and reveal the window cleanly on the next main-loop turn.
        let app_handle = app.clone();
        tauri::async_runtime::spawn(async move {
            let app_for_main = app_handle.clone();
            let _ = app_handle.run_on_main_thread(move || {
                let _ = show_main_window(&app_for_main, None);
            });
        });
    }
}

#[cfg(not(target_os = "macos"))]
fn handle_run_event(_app: &tauri::AppHandle, _event: &tauri::RunEvent) {}

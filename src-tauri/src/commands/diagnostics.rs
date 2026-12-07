use std::path::PathBuf;

use tauri::{AppHandle, Emitter, State};
use tauri_plugin_dialog::DialogExt;

use crate::AppState;
use crate::commands::downloads::make_download_progress_cb;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::download::DownloadJob;
use crate::models::release::TargetPlatform;
use crate::services::backup_service::{
    ConfigImportMode, ConfigImportPreview, ConfigImportResult, apply_config_import,
    export_config_bundle, preview_config_import,
};
use crate::services::credentials_service::CredentialsService;
use crate::services::diagnostics_service::{
    SystemDiagnostics, collect_diagnostics, format_diagnostics_markdown,
};
use crate::services::launcher_service::LauncherService;
use crate::services::self_update_service::{SelfUpdateInfo, evaluate_self_update};
use crate::services::settings_service::SettingsService;
use crate::services::shell_script_service::default_shell_scripts_dir;

#[tauri::command]
pub async fn self_update_check(state: State<'_, AppState>) -> AppResult<SelfUpdateInfo> {
    let token = CredentialsService::get_github_token();
    let releases = match state
        .github
        .fetch_repo_releases(
            &state.storage,
            "krocon",
            "tool-commander",
            token.as_deref(),
            false,
        )
        .await
    {
        Ok((list, _)) => list,
        Err(_) => state
            .storage
            .get_release_cache("krocon/tool-commander")?
            .map(|c| c.releases)
            .unwrap_or_default(),
    };
    Ok(evaluate_self_update(
        env!("CARGO_PKG_VERSION"),
        &releases,
        TargetPlatform::current(),
    ))
}

#[tauri::command]
pub async fn self_update_download(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<DownloadJob> {
    let info = self_update_check(state.clone()).await?;
    let (Some(version), Some(asset_name), Some(url)) = (
        info.latest_version,
        info.asset_name,
        info.asset_download_url,
    ) else {
        return Err(AppError::new(
            ErrorCode::NotFound,
            "Kein passendes Self-Update-Paket für diese Plattform gefunden.",
        ));
    };

    let job = state
        .downloads
        .download_asset(
            "tool-commander",
            &version,
            &asset_name,
            &url,
            info.checksum_url.as_deref(),
            info.asset_size,
            Some(make_download_progress_cb(app)),
        )
        .await?;

    if let Some(ref path) = job.cached_path {
        let _ = LauncherService::reveal_in_file_manager(std::path::Path::new(path));
    }

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Success,
        kind: "self_update_downloaded".to_string(),
        tool_id: None,
        title: format!("Tool Commander v{version} heruntergeladen"),
        detail: job.cached_path.clone(),
    });

    Ok(job)
}

#[tauri::command]
pub fn diagnostics_collect(state: State<'_, AppState>) -> AppResult<SystemDiagnostics> {
    let settings = SettingsService::load(&state.storage)?;
    let install_root = settings
        .install_root
        .as_deref()
        .map(PathBuf::from)
        .unwrap_or_else(|| state.default_install_dir.clone());
    let shell_dir = settings
        .shell_scripts_dir
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(default_shell_scripts_dir);
    let db_path = state.app_data_dir.join("tool-commander.db");
    collect_diagnostics(
        &state.storage,
        &state.app_data_dir,
        &db_path,
        &install_root,
        state.downloads.cache_dir(),
        &shell_dir,
        CredentialsService::has_github_token(),
    )
}

#[tauri::command]
pub fn diagnostics_format_markdown(
    state: State<'_, AppState>,
    anonymize_home: bool,
) -> AppResult<String> {
    let diag = diagnostics_collect(state)?;
    let home = dirs::home_dir().map(|p| p.to_string_lossy().into_owned());
    Ok(format_diagnostics_markdown(
        &diag,
        anonymize_home,
        home.as_deref(),
    ))
}

#[tauri::command]
pub fn diagnostics_open_logs_dir(state: State<'_, AppState>) -> AppResult<()> {
    std::fs::create_dir_all(&state.app_data_dir)
        .map_err(|e| AppError::internal("App-Datenordner konnte nicht erstellt werden", e))?;
    LauncherService::reveal_in_file_manager(&state.app_data_dir)
}

#[tauri::command]
pub async fn config_export_dialog(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Option<String>> {
    let bundle = export_config_bundle(&state.storage)?;
    let json = serde_json::to_string_pretty(&bundle)
        .map_err(|e| AppError::internal("Backup-Export fehlgeschlagen", e))?;

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_file_name("tool-commander-backup.json")
        .add_filter("JSON", &["json"])
        .save_file(move |path| {
            let _ = tx.send(path.map(|p| p.to_string()));
        });

    let Some(target) = rx
        .await
        .map_err(|e| AppError::internal("Export-Dialog abgebrochen", e))?
    else {
        return Ok(None);
    };

    std::fs::write(&target, json)
        .map_err(|e| AppError::internal("Backup-Datei konnte nicht geschrieben werden", e))?;
    Ok(Some(target))
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigImportDialogSelection {
    pub path: String,
    pub preview: ConfigImportPreview,
}

#[tauri::command]
pub async fn config_import_preview_dialog(
    app: AppHandle,
) -> AppResult<Option<ConfigImportDialogSelection>> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .add_filter("JSON", &["json"])
        .pick_file(move |path| {
            let _ = tx.send(path.map(|p| p.to_string()));
        });

    let Some(selected) = rx
        .await
        .map_err(|e| AppError::internal("Import-Dialog abgebrochen", e))?
    else {
        return Ok(None);
    };

    let raw = std::fs::read_to_string(&selected)
        .map_err(|e| AppError::internal("Backup-Datei konnte nicht gelesen werden", e))?;
    let preview = preview_config_import(&raw)?;
    Ok(Some(ConfigImportDialogSelection {
        path: selected,
        preview,
    }))
}

#[tauri::command]
pub fn config_import_apply(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
    mode: ConfigImportMode,
) -> AppResult<ConfigImportResult> {
    let raw = std::fs::read_to_string(&path)
        .map_err(|e| AppError::internal("Backup-Datei konnte nicht gelesen werden", e))?;
    let res = apply_config_import(&state.storage, &raw, mode)?;
    if let Ok(settings) = SettingsService::load(&state.storage) {
        let _ = app.emit("settings://changed", &settings);
    }
    let _ = app.emit("catalog://changed", ());
    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Success,
        kind: "config_imported".to_string(),
        tool_id: None,
        title: "Konfigurations-Backup importiert".to_string(),
        detail: Some(format!(
            "{} Tool-Einstellungen, {} Custom-Apps, {} Projekt-Ordner",
            res.imported_preferences, res.imported_custom_tools, res.imported_project_roots
        )),
    });
    Ok(res)
}

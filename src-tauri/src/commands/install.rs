use std::path::PathBuf;

use tauri::{AppHandle, Emitter, State};

use crate::AppState;
use crate::commands::downloads::make_download_progress_cb;
use crate::commands::tools::sync_tray_tools;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::catalog::ToolOverview;
use crate::models::download::VerificationStatus;
use crate::models::install::{
    BatchUpdateItem, BatchUpdateResult, InstallJobResult, InstallPhase, InstallProgressEvent,
};
use crate::models::release::{TargetPlatform, UpdateStatus};
use crate::services::catalog_service::CatalogService;
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::installer::{InstallService, default_user_links_dir};
use crate::services::settings_service::SettingsService;
use crate::services::version_resolver::resolve_tool_releases;

fn emit_phase(app: &AppHandle, tool_id: &str, version: &str, phase: InstallPhase, message: &str) {
    let _ = app.emit(
        "install://progress",
        InstallProgressEvent {
            tool_id: tool_id.to_string(),
            version: version.to_string(),
            phase,
            message: message.to_string(),
        },
    );
}

fn check_not_running(state: &AppState, tool_id: &str) -> AppResult<()> {
    let mut inspector = SysinfoProcessInspector::new();
    let overviews = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    if let Some(ov) = overviews.into_iter().find(|o| o.tool.id == tool_id)
        && ov.is_running
    {
        return Err(AppError::new(
            ErrorCode::AlreadyRunning,
            format!(
                "{} läuft aktuell (PID {}). Bitte zuerst beenden, bevor aktualisiert oder deinstalliert wird.",
                ov.tool.name,
                ov.running_pids
                    .iter()
                    .map(u32::to_string)
                    .collect::<Vec<_>>()
                    .join(", ")
            ),
        ));
    }
    Ok(())
}

pub async fn install_tool_internal(
    app: &AppHandle,
    state: &AppState,
    tool_id: &str,
    version: Option<String>,
    make_active: bool,
) -> AppResult<InstallJobResult> {
    if make_active {
        check_not_running(state, tool_id)?;
    }

    let tool = CatalogService::find_tool(&state.storage, tool_id)?;
    let pref = state.storage.get_tool_preference(tool_id)?;
    let settings = SettingsService::load(&state.storage)?;

    let cached = state
        .storage
        .get_release_cache(&tool.repo_slug())?
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                "Keine Release-Daten im Cache. Bitte zuerst „Releases prüfen“ ausführen.",
            )
        })?;

    let releases = resolve_tool_releases(
        &tool,
        &cached.releases,
        pref.channel,
        TargetPlatform::current(),
    );
    let release = match version {
        Some(ref v) => releases
            .into_iter()
            .find(|r| r.version == *v || r.tag_name == *v),
        None => releases.into_iter().next(),
    }
    .ok_or_else(|| {
        AppError::new(
            ErrorCode::NotFound,
            format!("Kein passendes Release für {} gefunden.", tool.name),
        )
    })?;

    let asset = release.assets.primary_asset.clone().ok_or_else(|| {
        AppError::new(
            ErrorCode::NotFound,
            format!(
                "Für {} v{} gibt es kein kompatibles Paket für diese Plattform.",
                tool.name, release.version
            ),
        )
    })?;

    emit_phase(
        app,
        &tool.id,
        &release.version,
        InstallPhase::Downloading,
        &format!("Lade {} herunter…", asset.name),
    );

    let checksum_url = release
        .assets
        .checksum_asset
        .as_ref()
        .map(|c| c.download_url.as_str());
    let dl_cb = make_download_progress_cb(app.clone());

    let job = state
        .downloads
        .download_asset(
            &tool.id,
            &release.version,
            &asset.name,
            &asset.download_url,
            checksum_url,
            asset.size,
            Some(dl_cb),
        )
        .await?;

    let cached_path = job
        .cached_path
        .as_deref()
        .map(PathBuf::from)
        .ok_or_else(|| AppError::new(ErrorCode::InstallFailed, "Heruntergeladene Datei fehlt."))?;

    let sha = match job.verification {
        VerificationStatus::Verified { sha256 } | VerificationStatus::Unverified { sha256 } => {
            Some(sha256)
        }
        _ => None,
    };

    emit_phase(
        app,
        &tool.id,
        &release.version,
        InstallPhase::Extracting,
        "Entpacke und installiere Paket…",
    );

    let install_root = settings
        .install_root
        .as_deref()
        .map(PathBuf::from)
        .unwrap_or_else(|| state.default_install_dir.clone());
    let links_dir = default_user_links_dir();
    let storage = state.storage.clone();
    let tool_clone = tool.clone();
    let ver_clone = release.version.clone();
    let keep = pref
        .keep_versions_override
        .unwrap_or(settings.keep_previous_versions);

    let result = tokio::task::spawn_blocking(move || {
        InstallService::install_from_archive(
            &storage,
            &tool_clone,
            &ver_clone,
            &cached_path,
            sha,
            &install_root,
            links_dir.as_deref(),
            make_active,
            keep,
        )
    })
    .await
    .map_err(|e| AppError::internal("Install-Task fehlgeschlagen", e))?;

    match result {
        Ok(res) => {
            emit_phase(
                app,
                &tool.id,
                &release.version,
                InstallPhase::Completed,
                &format!("{} v{} installiert.", tool.name, release.version),
            );
            let _ = state.storage.record_event(&NewActivityEvent {
                level: ActivityLevel::Success,
                kind: "tool_installed".to_string(),
                tool_id: Some(tool.id.clone()),
                title: format!("{} v{} installiert", tool.name, release.version),
                detail: Some(res.install_path.clone()),
            });
            refresh_tray_after_mutation(app, state);
            Ok(res)
        }
        Err(err) => {
            emit_phase(
                app,
                &tool.id,
                &release.version,
                InstallPhase::Failed,
                &err.message,
            );
            let _ = state.storage.record_event(&NewActivityEvent {
                level: ActivityLevel::Error,
                kind: "tool_install_failed".to_string(),
                tool_id: Some(tool.id.clone()),
                title: format!("Installation von {} fehlgeschlagen", tool.name),
                detail: Some(err.message.clone()),
            });
            Err(err)
        }
    }
}

fn refresh_tray_after_mutation(app: &AppHandle, state: &AppState) {
    let mut inspector = SysinfoProcessInspector::new();
    if let Ok(overviews) =
        DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)
    {
        let updates = overviews
            .iter()
            .filter(|o| matches!(o.update_status, UpdateStatus::UpdateAvailable { .. }))
            .count();
        sync_tray_tools(app, &overviews, updates);
    }
}

#[tauri::command]
pub async fn tool_install(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
    version: Option<String>,
    make_active: Option<bool>,
) -> AppResult<InstallJobResult> {
    install_tool_internal(&app, &state, &tool_id, version, make_active.unwrap_or(true)).await
}

#[tauri::command]
pub async fn tool_update(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
) -> AppResult<InstallJobResult> {
    install_tool_internal(&app, &state, &tool_id, None, true).await
}

#[tauri::command]
pub async fn tools_update_all(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<BatchUpdateResult> {
    let storage = state.storage.clone();
    let overviews = tokio::task::spawn_blocking(move || {
        let mut inspector = SysinfoProcessInspector::new();
        DiscoveryService::list_tool_overviews(&storage, &mut inspector, None)
    })
    .await
    .map_err(|e| AppError::internal("Discovery fehlgeschlagen", e))??;

    let mut result = BatchUpdateResult {
        updated: Vec::new(),
        skipped_running: Vec::new(),
        failed: Vec::new(),
    };

    for ov in overviews {
        let UpdateStatus::UpdateAvailable { latest, .. } = ov.update_status else {
            continue;
        };
        if ov.is_running {
            result.skipped_running.push(BatchUpdateItem {
                tool_id: ov.tool.id,
                tool_name: ov.tool.name,
                version: Some(latest),
                reason: Some("App läuft aktuell".to_string()),
            });
            continue;
        }
        match install_tool_internal(&app, &state, &ov.tool.id, Some(latest.clone()), true).await {
            Ok(done) => result.updated.push(BatchUpdateItem {
                tool_id: ov.tool.id,
                tool_name: ov.tool.name,
                version: Some(done.version),
                reason: None,
            }),
            Err(err) => result.failed.push(BatchUpdateItem {
                tool_id: ov.tool.id,
                tool_name: ov.tool.name,
                version: Some(latest),
                reason: Some(err.message),
            }),
        }
    }

    Ok(result)
}

#[tauri::command]
pub fn tool_switch_version(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
    version: String,
) -> AppResult<ToolOverview> {
    check_not_running(&state, &tool_id)?;
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let links_dir = default_user_links_dir();
    let switched = InstallService::switch_active_version(
        &state.storage,
        &tool,
        &version,
        links_dir.as_deref(),
    )?;

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Success,
        kind: "tool_switched".to_string(),
        tool_id: Some(tool.id.clone()),
        title: format!("{} auf v{} umgeschaltet", tool.name, switched.version),
        detail: Some(switched.install_path),
    });

    refresh_tray_after_mutation(&app, &state);
    let mut inspector = SysinfoProcessInspector::new();
    let all = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    all.into_iter()
        .find(|o| o.tool.id == tool_id)
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Tool nicht gefunden."))
}

#[tauri::command]
pub fn tool_uninstall(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
    version: Option<String>,
    remove_app_data: bool,
) -> AppResult<ToolOverview> {
    check_not_running(&state, &tool_id)?;
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let settings = SettingsService::load(&state.storage)?;
    let install_root = settings
        .install_root
        .as_deref()
        .map(PathBuf::from)
        .unwrap_or_else(|| state.default_install_dir.clone());
    let links_dir = default_user_links_dir();
    let app_support_base = dirs::data_dir();

    InstallService::uninstall_version(
        &state.storage,
        &tool,
        version.as_deref(),
        &install_root,
        links_dir.as_deref(),
        remove_app_data,
        app_support_base.as_deref(),
    )?;

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Info,
        kind: "tool_uninstalled".to_string(),
        tool_id: Some(tool.id.clone()),
        title: format!(
            "{} {} deinstalliert",
            tool.name,
            version
                .as_deref()
                .map(|v| format!("v{v}"))
                .unwrap_or_default()
        ),
        detail: if remove_app_data {
            Some("Inklusive App-Daten".to_string())
        } else {
            None
        },
    });

    refresh_tray_after_mutation(&app, &state);
    let mut inspector = SysinfoProcessInspector::new();
    let all = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    all.into_iter()
        .find(|o| o.tool.id == tool_id)
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Tool nicht gefunden."))
}

use std::path::{Path, PathBuf};

use tauri::{AppHandle, Emitter, State};

use crate::AppState;
use crate::commands::downloads::make_download_progress_cb;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::catalog::{InstallSource, InstalledVersion, LaunchResult};
use crate::models::developer::{
    CliInstallResult, DevWorkspaceBinding, DevWorkspaceInfo, ShellScriptsStatus, ShellSyncReport,
};
use crate::models::release::TargetPlatform;
use crate::services::catalog_service::CatalogService;
use crate::services::dev_workspace_service::{auto_detect_local_repos, inspect_local_repo};
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::launcher_service::LauncherService;
use crate::services::settings_service::SettingsService;
use crate::services::shell_script_service::{
    default_shell_scripts_dir, inspect_scripts_dir, install_dc_cli_from_archive, sync_shell_scripts,
};
use crate::services::version_resolver::resolve_tool_releases;

fn resolved_scripts_dir(state: &AppState) -> PathBuf {
    SettingsService::load(&state.storage)
        .ok()
        .and_then(|s| s.shell_scripts_dir)
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(default_shell_scripts_dir)
}

#[tauri::command]
pub fn shell_scripts_status(state: State<'_, AppState>) -> AppResult<ShellScriptsStatus> {
    let settings = SettingsService::load(&state.storage)?;
    let dir = resolved_scripts_dir(&state);
    Ok(inspect_scripts_dir(&dir, settings.shell_scripts_enabled))
}

#[tauri::command]
pub fn shell_scripts_configure(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
    dir: Option<String>,
) -> AppResult<ShellScriptsStatus> {
    let mut settings = SettingsService::load(&state.storage)?;
    settings.shell_scripts_enabled = enabled;
    if let Some(d) = dir {
        let trimmed = d.trim();
        settings.shell_scripts_dir = if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        };
    }
    let saved = SettingsService::save(&state.storage, &settings)?;
    let _ = app.emit("settings://changed", &saved);
    shell_scripts_status(state)
}

#[tauri::command]
pub fn shell_scripts_sync(state: State<'_, AppState>) -> AppResult<ShellSyncReport> {
    let dir = resolved_scripts_dir(&state);
    let mut inspector = SysinfoProcessInspector::new();
    let overviews = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    let report = sync_shell_scripts(&dir, &overviews)?;
    let _ = state.storage.record_event(&NewActivityEvent {
        level: if report.conflicts.is_empty() {
            ActivityLevel::Success
        } else {
            ActivityLevel::Warning
        },
        kind: "shell_scripts_synced".to_string(),
        tool_id: None,
        title: format!(
            "Shell-Scripts synchronisiert ({} geschrieben, {} Konflikte)",
            report.written.len(),
            report.conflicts.len()
        ),
        detail: Some(dir.to_string_lossy().into_owned()),
    });
    Ok(report)
}

#[tauri::command]
pub async fn dc_cli_install(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<CliInstallResult> {
    let tool = CatalogService::find_builtin("dev-commander")?;
    let pref = state.storage.get_tool_preference(&tool.id)?;
    let cached = state
        .storage
        .get_release_cache(&tool.repo_slug())?
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                "Keine Dev-Commander-Releases im Cache. Bitte zuerst „Releases prüfen“ ausführen.",
            )
        })?;

    let releases = resolve_tool_releases(
        &tool,
        &cached.releases,
        pref.channel,
        TargetPlatform::current(),
    );
    let release = releases
        .into_iter()
        .find(|r| r.assets.cli_asset.is_some())
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                "Kein passendes `dc`-CLI-Archiv im Dev-Commander-Release gefunden.",
            )
        })?;
    let cli_asset = release
        .assets
        .cli_asset
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "dc-CLI-Asset fehlt."))?;

    let checksum_url = release
        .assets
        .checksum_asset
        .as_ref()
        .map(|c| c.download_url.as_str());
    let dl = state
        .downloads
        .download_asset(
            "dev-commander-cli",
            &release.version,
            &cli_asset.name,
            &cli_asset.download_url,
            checksum_url,
            cli_asset.size,
            Some(make_download_progress_cb(app)),
        )
        .await?;

    let archive = dl
        .cached_path
        .as_deref()
        .map(PathBuf::from)
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::InstallFailed,
                "Heruntergeladenes CLI-Archiv fehlt.",
            )
        })?;
    let target_dir = resolved_scripts_dir(&state);
    let installed_path =
        tokio::task::spawn_blocking(move || install_dc_cli_from_archive(&archive, &target_dir))
            .await
            .map_err(|e| AppError::internal("CLI-Install-Task fehlgeschlagen", e))??;

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Success,
        kind: "dc_cli_installed".to_string(),
        tool_id: Some("dev-commander".to_string()),
        title: format!("dc CLI v{} installiert", release.version),
        detail: Some(installed_path.to_string_lossy().into_owned()),
    });

    Ok(CliInstallResult {
        binary_path: installed_path.to_string_lossy().into_owned(),
        version: release.version,
    })
}

#[tauri::command]
pub fn dev_workspace_scan_base(
    app: AppHandle,
    state: State<'_, AppState>,
    base_dir: String,
) -> AppResult<Vec<DevWorkspaceBinding>> {
    let base = Path::new(&base_dir);
    if !base.is_dir() {
        return Err(AppError::invalid_input(format!(
            "Basis-Ordner existiert nicht: {base_dir}"
        )));
    }
    let catalog = CatalogService::all_tools(&state.storage)?;
    let bindings = auto_detect_local_repos(base, &catalog);
    for b in &bindings {
        let mut pref = state.storage.get_tool_preference(&b.tool_id)?;
        pref.local_repo_path = Some(b.repo_path.clone());
        state.storage.upsert_tool_preference(&pref)?;
    }

    let mut settings = SettingsService::load(&state.storage)?;
    settings.dev_mode_enabled = true;
    settings.dev_base_dir = Some(base_dir);
    let saved = SettingsService::save(&state.storage, &settings)?;
    let _ = app.emit("settings://changed", &saved);

    Ok(bindings)
}

#[tauri::command]
pub fn dev_workspace_list(state: State<'_, AppState>) -> AppResult<Vec<DevWorkspaceInfo>> {
    let mut inspector = SysinfoProcessInspector::new();
    let overviews = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    let mut out = Vec::new();
    for ov in overviews {
        let repo_path = ov
            .preference
            .local_repo_path
            .as_deref()
            .or(ov.tool.default_local_repo_path.as_deref());
        if let Some(rp) = repo_path
            && let Some(info) = inspect_local_repo(
                &ov.tool,
                Path::new(rp),
                ov.latest_release.as_ref().map(|r| r.version.as_str()),
            )
        {
            out.push(info);
        }
    }
    Ok(out)
}

#[tauri::command]
pub fn dev_workspace_set_repo(
    state: State<'_, AppState>,
    tool_id: String,
    repo_path: Option<String>,
) -> AppResult<Option<DevWorkspaceInfo>> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let mut pref = state.storage.get_tool_preference(&tool_id)?;
    pref.local_repo_path = repo_path
        .as_deref()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    state.storage.upsert_tool_preference(&pref)?;

    Ok(pref
        .local_repo_path
        .as_deref()
        .and_then(|rp| inspect_local_repo(&tool, Path::new(rp), None)))
}

#[tauri::command]
pub fn dev_workspace_launch_local(
    state: State<'_, AppState>,
    tool_id: String,
) -> AppResult<LaunchResult> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let pref = state.storage.get_tool_preference(&tool_id)?;
    let repo_path = pref
        .local_repo_path
        .or_else(|| tool.default_local_repo_path.clone())
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Kein lokales Repo verknüpft."))?;
    let info = inspect_local_repo(&tool, Path::new(&repo_path), None)
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Lokales Repo nicht gefunden."))?;
    let bundle = info.local_bundle_path.ok_or_else(|| {
        AppError::new(
            ErrorCode::NotFound,
            "Kein lokaler Release-Build (.app) gefunden. Zuerst `pnpm tauri build` im Repo ausführen.",
        )
    })?;
    let fake_inst = InstalledVersion {
        tool_id: tool.id.clone(),
        version: info.local_version.unwrap_or_else(|| "dev".to_string()),
        install_path: bundle.clone(),
        executable_path: bundle,
        source: InstallSource::External,
        is_active: true,
        installed_at: String::new(),
        size_bytes: 0,
        sha256: None,
        code_signed: None,
    };
    LauncherService::launch_tool(&tool, &fake_inst, &pref.custom_args, &pref.custom_env)
}

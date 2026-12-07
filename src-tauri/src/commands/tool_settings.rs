use std::path::PathBuf;

use tauri::{AppHandle, Emitter, State};

use crate::AppState;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::catalog::{CatalogTool, ToolCategory, ToolOverview, ToolPreference};
use crate::services::catalog_service::CatalogService;
use crate::services::credentials_service::CredentialsService;
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::launcher_service::LauncherService;
use crate::services::settings_service::SettingsService;
use crate::services::storage_cleanup_service::{
    CleanupResult, StorageBreakdown, analyze_storage, clear_download_cache,
    prune_all_inactive_versions,
};
use crate::services::tool_settings_service::{
    CustomToolProposal, build_custom_tool, derive_custom_tool_proposal, export_custom_tools_json,
    import_custom_tools_json, validate_github_segment, validate_tool_preference,
};

#[tauri::command]
pub fn tool_preference_update(
    state: State<'_, AppState>,
    pref: ToolPreference,
) -> AppResult<ToolOverview> {
    let _ = CatalogService::find_tool(&state.storage, &pref.tool_id)?;
    validate_tool_preference(&pref)?;
    state.storage.upsert_tool_preference(&pref)?;

    let mut inspector = SysinfoProcessInspector::new();
    let all = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    all.into_iter()
        .find(|o| o.tool.id == pref.tool_id)
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Tool nicht gefunden."))
}

#[tauri::command]
pub fn tool_open_app_data_dir(state: State<'_, AppState>, tool_id: String) -> AppResult<()> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let base = dirs::data_dir()
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "App-Datenbasis nicht verfügbar."))?;
    for dir_name in &tool.app_data_dir_names {
        let candidate = base.join(dir_name);
        if candidate.is_dir() {
            return LauncherService::reveal_in_file_manager(&candidate);
        }
    }
    Err(AppError::new(
        ErrorCode::NotFound,
        format!("Kein lokaler App-Datenordner für {} vorhanden.", tool.name),
    ))
}

#[tauri::command]
pub async fn storage_analyze(state: State<'_, AppState>) -> AppResult<StorageBreakdown> {
    let storage = state.storage.clone();
    let settings = SettingsService::load(&state.storage)?;
    let install_root = settings
        .install_root
        .as_deref()
        .map(PathBuf::from)
        .unwrap_or_else(|| state.default_install_dir.clone());
    let cache_dir = state.downloads.cache_dir().to_path_buf();

    tokio::task::spawn_blocking(move || {
        let base = dirs::data_dir();
        analyze_storage(&storage, &install_root, &cache_dir, base.as_deref())
    })
    .await
    .map_err(|e| AppError::internal("Speicheranalyse fehlgeschlagen", e))?
}

#[tauri::command]
pub fn storage_clear_cache(state: State<'_, AppState>) -> AppResult<CleanupResult> {
    let active = state.downloads.active_part_paths();
    let res = clear_download_cache(state.downloads.cache_dir(), &active);
    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Info,
        kind: "cache_cleared".to_string(),
        tool_id: None,
        title: format!("Download-Cache geleert ({} Dateien)", res.removed_items),
        detail: Some(format!("{} Bytes freigegeben", res.freed_bytes)),
    });
    Ok(res)
}

#[tauri::command]
pub fn storage_prune_inactive(
    state: State<'_, AppState>,
    tool_id: Option<String>,
) -> AppResult<CleanupResult> {
    let settings = SettingsService::load(&state.storage)?;
    let install_root = settings
        .install_root
        .as_deref()
        .map(PathBuf::from)
        .unwrap_or_else(|| state.default_install_dir.clone());
    let res = prune_all_inactive_versions(&state.storage, &install_root, tool_id.as_deref())?;
    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Info,
        kind: "versions_pruned".to_string(),
        tool_id,
        title: format!("{} ältere Versionen bereinigt", res.removed_items),
        detail: Some(format!("{} Bytes freigegeben", res.freed_bytes)),
    });
    Ok(res)
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn custom_tool_add(
    app: AppHandle,
    state: State<'_, AppState>,
    owner: String,
    repo: String,
    name: String,
    tagline: String,
    category: ToolCategory,
    asset_prefix: String,
    mac_app_name: String,
) -> AppResult<CatalogTool> {
    let tool = build_custom_tool(
        &state.storage,
        &owner,
        &repo,
        &name,
        &tagline,
        category,
        &asset_prefix,
        &mac_app_name,
    )?;
    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Success,
        kind: "custom_tool_added".to_string(),
        tool_id: Some(tool.id.clone()),
        title: format!("Custom-App „{}“ hinzugefügt", tool.name),
        detail: Some(tool.repo_slug()),
    });
    let _ = app.emit("catalog://changed", ());
    Ok(tool)
}

#[tauri::command]
pub fn custom_tool_delete(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
) -> AppResult<()> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    if !tool.is_custom {
        return Err(AppError::invalid_input(
            "Eingebaute Katalog-Apps können nicht gelöscht, sondern nur ausgeblendet werden.",
        ));
    }
    state.storage.delete_custom_tool(&tool_id)?;
    let _ = app.emit("catalog://changed", ());
    Ok(())
}

#[tauri::command]
pub async fn custom_tool_probe_github(
    state: State<'_, AppState>,
    owner: String,
    repo: String,
) -> AppResult<CustomToolProposal> {
    let owner = validate_github_segment(&owner, "Owner")?;
    let repo = validate_github_segment(&repo, "Repo")?;
    let token = CredentialsService::get_github_token();
    let (description, assets) = state
        .github
        .fetch_repo_metadata(&owner, &repo, token.as_deref())
        .await?;
    Ok(derive_custom_tool_proposal(
        &owner,
        &repo,
        description.as_deref(),
        &assets,
    ))
}

#[tauri::command]
pub fn catalog_export_custom_json(state: State<'_, AppState>) -> AppResult<String> {
    export_custom_tools_json(&state.storage)
}

#[tauri::command]
pub fn catalog_import_custom_json(
    app: AppHandle,
    state: State<'_, AppState>,
    raw_json: String,
) -> AppResult<usize> {
    let count = import_custom_tools_json(&state.storage, &raw_json)?;
    let _ = app.emit("catalog://changed", ());
    Ok(count)
}

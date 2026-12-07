use std::path::Path;

use tauri::{AppHandle, State};

use crate::AppState;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::catalog::{LaunchResult, ToolOverview};
use crate::models::release::UpdateStatus;
use crate::services::catalog_service::CatalogService;
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::launcher_service::LauncherService;
use crate::tray::{TrayToolItem, rebuild_tray_menu};

pub fn sync_tray_tools(app: &AppHandle, overviews: &[ToolOverview], update_count: usize) {
    let mut installed: Vec<&ToolOverview> = overviews
        .iter()
        .filter(|o| o.active_installation.is_some())
        .collect();
    installed.sort_by_key(|a| std::cmp::Reverse(a.preference.pinned));
    let items: Vec<TrayToolItem> = installed
        .into_iter()
        .map(|o| {
            let ver = o
                .active_installation
                .as_ref()
                .map(|i| format!(" ({})", i.version))
                .unwrap_or_default();
            TrayToolItem {
                id: o.tool.id.clone(),
                label: format!("{} öffnen{ver}", o.tool.name),
            }
        })
        .collect();
    let _ = rebuild_tray_menu(app, &items, update_count);
}

pub fn launch_tool_internal(
    state: &AppState,
    tool_id: &str,
    version: Option<String>,
) -> AppResult<LaunchResult> {
    let mut inspector = SysinfoProcessInspector::new();
    let overviews = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    let overview = overviews
        .into_iter()
        .find(|o| o.tool.id == tool_id)
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                format!("Tool „{tool_id}“ nicht gefunden."),
            )
        })?;

    let target_inst = match version {
        Some(ref ver) => overview
            .installations
            .iter()
            .find(|i| i.version == *ver)
            .cloned()
            .ok_or_else(|| {
                AppError::new(
                    ErrorCode::NotFound,
                    format!(
                        "Version {ver} von {} ist nicht installiert.",
                        overview.tool.name
                    ),
                )
            })?,
        None => overview.active_installation.clone().ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                format!("{} ist noch nicht installiert.", overview.tool.name),
            )
        })?,
    };

    let result = LauncherService::launch_tool(
        &overview.tool,
        &target_inst,
        &overview.preference.custom_args,
        &overview.preference.custom_env,
    )?;

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Info,
        kind: "tool_launched".to_string(),
        tool_id: Some(overview.tool.id),
        title: format!("{} gestartet", overview.tool.name),
        detail: Some(format!(
            "v{} · {}",
            target_inst.version, target_inst.install_path
        )),
    });

    Ok(result)
}

#[tauri::command]
pub async fn tools_list(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Vec<ToolOverview>> {
    let storage = state.storage.clone();
    let overviews = tokio::task::spawn_blocking(move || {
        let mut inspector = SysinfoProcessInspector::new();
        DiscoveryService::list_tool_overviews(&storage, &mut inspector, None)
    })
    .await
    .map_err(|e| AppError::internal("Discovery task failed", e))??;

    let updates_available = overviews
        .iter()
        .filter(|o| matches!(o.update_status, UpdateStatus::UpdateAvailable { .. }))
        .count();
    sync_tray_tools(&app, &overviews, updates_available);
    Ok(overviews)
}

#[tauri::command]
pub async fn tools_rescan(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Vec<ToolOverview>> {
    tools_list(app, state).await
}

#[tauri::command]
pub fn tool_launch(
    state: State<'_, AppState>,
    tool_id: String,
    version: Option<String>,
) -> AppResult<LaunchResult> {
    launch_tool_internal(&state, &tool_id, version)
}

#[tauri::command]
pub async fn tool_toggle_pin(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
    pinned: bool,
) -> AppResult<ToolOverview> {
    let _ = CatalogService::find_tool(&state.storage, &tool_id)?;
    let mut pref = state.storage.get_tool_preference(&tool_id)?;
    pref.pinned = pinned;
    state.storage.upsert_tool_preference(&pref)?;

    let all = tools_list(app, state).await?;
    all.into_iter()
        .find(|o| o.tool.id == tool_id)
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Tool nicht gefunden."))
}

#[tauri::command]
pub fn tool_reveal_location(
    state: State<'_, AppState>,
    tool_id: String,
    version: Option<String>,
) -> AppResult<()> {
    let mut inspector = SysinfoProcessInspector::new();
    let overviews = DiscoveryService::list_tool_overviews(&state.storage, &mut inspector, None)?;
    let overview = overviews
        .into_iter()
        .find(|o| o.tool.id == tool_id)
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                format!("Tool „{tool_id}“ nicht gefunden."),
            )
        })?;

    let target = match version {
        Some(ref v) => overview.installations.iter().find(|i| i.version == *v),
        None => overview.active_installation.as_ref(),
    }
    .ok_or_else(|| {
        AppError::new(
            ErrorCode::NotFound,
            format!(
                "Keine lokale Installation für {} gefunden.",
                overview.tool.name
            ),
        )
    })?;

    LauncherService::reveal_in_file_manager(Path::new(&target.install_path))
}

#[tauri::command]
pub fn tool_open_repo(state: State<'_, AppState>, tool_id: String) -> AppResult<()> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    LauncherService::open_external_url(&tool.repo_url())
}

#[tauri::command]
pub fn open_external_url(url: String) -> AppResult<()> {
    LauncherService::open_external_url(&url)
}

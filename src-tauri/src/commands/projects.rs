use std::path::Path;

use chrono::Utc;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::AppState;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::catalog::LaunchResult;
use crate::models::project::{ProjectEntry, ProjectRoot};
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::launcher_service::LauncherService;
use crate::services::projects_service::ProjectsService;

#[tauri::command]
pub async fn projects_list(state: State<'_, AppState>) -> AppResult<Vec<ProjectEntry>> {
    let storage = state.storage.clone();
    tokio::task::spawn_blocking(move || {
        let base = dirs::data_dir();
        ProjectsService::list_projects(&storage, base.as_deref())
    })
    .await
    .map_err(|e| AppError::internal("Projects-Scan fehlgeschlagen", e))?
}

#[tauri::command]
pub async fn projects_rescan(state: State<'_, AppState>) -> AppResult<Vec<ProjectEntry>> {
    projects_list(state).await
}

#[tauri::command]
pub fn project_open(
    state: State<'_, AppState>,
    path: String,
    tool_id: String,
) -> AppResult<LaunchResult> {
    let target_path = Path::new(&path);
    if !target_path.exists() {
        return Err(AppError::new(
            ErrorCode::NotFound,
            format!("Projektpfad existiert nicht mehr: {path}"),
        ));
    }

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

    let active = overview.active_installation.ok_or_else(|| {
        AppError::new(
            ErrorCode::NotFound,
            format!("{} ist noch nicht installiert.", overview.tool.name),
        )
    })?;

    let mut args = overview.preference.custom_args.clone();
    args.push(path.clone());
    let result = LauncherService::launch_tool(
        &overview.tool,
        &active,
        &args,
        &overview.preference.custom_env,
    )?;

    let canon = std::fs::canonicalize(target_path)
        .unwrap_or_else(|_| target_path.to_path_buf())
        .to_string_lossy()
        .into_owned();
    let mut pref = state.storage.get_project_preference(&canon)?;
    pref.last_opened_via_tc = Some(Utc::now().to_rfc3339());
    let _ = state.storage.upsert_project_preference(&pref);

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Info,
        kind: "project_opened".to_string(),
        tool_id: Some(overview.tool.id),
        title: format!("Projekt in {} geöffnet", overview.tool.name),
        detail: Some(path),
    });

    Ok(result)
}

#[tauri::command]
pub fn project_toggle_pin(state: State<'_, AppState>, path: String, pinned: bool) -> AppResult<()> {
    let mut pref = state.storage.get_project_preference(&path)?;
    pref.pinned = pinned;
    state.storage.upsert_project_preference(&pref)
}

#[tauri::command]
pub fn project_set_preferred_tool(
    state: State<'_, AppState>,
    path: String,
    tool_id: String,
) -> AppResult<()> {
    let mut pref = state.storage.get_project_preference(&path)?;
    pref.preferred_tool_id = Some(tool_id);
    state.storage.upsert_project_preference(&pref)
}

#[tauri::command]
pub fn project_hide(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let mut pref = state.storage.get_project_preference(&path)?;
    pref.hidden = true;
    state.storage.upsert_project_preference(&pref)
}

#[tauri::command]
pub fn project_reveal_in_finder(path: String) -> AppResult<()> {
    LauncherService::reveal_in_file_manager(Path::new(&path))
}

#[tauri::command]
pub fn project_roots_list(state: State<'_, AppState>) -> AppResult<Vec<ProjectRoot>> {
    state.storage.list_project_roots()
}

#[tauri::command]
pub fn project_root_add(
    state: State<'_, AppState>,
    path: String,
    max_depth: Option<u8>,
) -> AppResult<ProjectRoot> {
    let p = Path::new(&path);
    if !p.is_dir() {
        return Err(AppError::invalid_input(format!(
            "Verzeichnis existiert nicht: {path}"
        )));
    }
    let canon = std::fs::canonicalize(p)
        .unwrap_or_else(|_| p.to_path_buf())
        .to_string_lossy()
        .into_owned();
    state
        .storage
        .add_project_root(&canon, max_depth.unwrap_or(2))
}

#[tauri::command]
pub fn project_root_remove(state: State<'_, AppState>, id: i64) -> AppResult<()> {
    state.storage.remove_project_root(id)
}

#[tauri::command]
pub async fn pick_folder_dialog(app: AppHandle) -> AppResult<Option<String>> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog().file().pick_folder(move |folder| {
        let _ = tx.send(folder.map(|f| f.to_string()));
    });
    rx.await
        .map_err(|e| AppError::internal("Ordner-Dialog abgebrochen", e))
}

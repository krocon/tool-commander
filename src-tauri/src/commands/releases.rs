use tauri::{AppHandle, Emitter, State};

use crate::AppState;
use crate::commands::tools::sync_tray_tools;
use crate::error::{AppError, AppResult};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::release::{
    RateLimitInfo, RefreshSummary, TargetPlatform, TokenStatus, ToolRelease, UpdateStatus,
};
use crate::services::catalog_service::CatalogService;
use crate::services::credentials_service::CredentialsService;
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::version_resolver::resolve_tool_releases;

#[tauri::command]
pub async fn releases_refresh(
    app: AppHandle,
    state: State<'_, AppState>,
    force: Option<bool>,
) -> AppResult<RefreshSummary> {
    let tools = CatalogService::all_tools(&state.storage)?;
    let token = CredentialsService::get_github_token();
    let mut summary = state
        .github
        .refresh_all_tools(&state.storage, &tools, token, force.unwrap_or(false))
        .await;

    let storage = state.storage.clone();
    let overviews = tokio::task::spawn_blocking(move || {
        let mut inspector = SysinfoProcessInspector::new();
        DiscoveryService::list_tool_overviews(&storage, &mut inspector, None)
    })
    .await
    .map_err(|e| AppError::internal("Discovery refresh failed", e))??;

    let updates_available = overviews
        .iter()
        .filter(|o| matches!(o.update_status, UpdateStatus::UpdateAvailable { .. }))
        .count();
    summary.updates_available = updates_available;

    sync_tray_tools(&app, &overviews, updates_available);
    let _ = app.emit("releases://updated", &summary);

    let level = if summary.errors.is_empty() {
        ActivityLevel::Info
    } else {
        ActivityLevel::Warning
    };
    let _ = state.storage.record_event(&NewActivityEvent {
        level,
        kind: "releases_refreshed".to_string(),
        tool_id: None,
        title: format!(
            "Releases geprüft ({} Repos, {} Updates verfügbar)",
            summary.checked_repos, summary.updates_available
        ),
        detail: if summary.errors.is_empty() {
            Some(format!(
                "Neu geladen: {}, Cache (304): {}",
                summary.updated_repos, summary.cached_repos
            ))
        } else {
            Some(summary.errors.join(" | "))
        },
    });

    Ok(summary)
}

#[tauri::command]
pub fn tool_releases_list(
    state: State<'_, AppState>,
    tool_id: String,
) -> AppResult<Vec<ToolRelease>> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let pref = state.storage.get_tool_preference(&tool_id)?;
    let cached = state.storage.get_release_cache(&tool.repo_slug())?;
    let Some(entry) = cached else {
        return Ok(Vec::new());
    };
    Ok(resolve_tool_releases(
        &tool,
        &entry.releases,
        pref.channel,
        TargetPlatform::current(),
    ))
}

#[tauri::command]
pub fn github_rate_limit_get(state: State<'_, AppState>) -> AppResult<Option<RateLimitInfo>> {
    state.storage.get_rate_limit()
}

#[tauri::command]
pub fn github_token_status(state: State<'_, AppState>) -> AppResult<TokenStatus> {
    Ok(TokenStatus {
        configured: CredentialsService::has_github_token(),
        rate_limit: state.storage.get_rate_limit()?,
    })
}

#[tauri::command]
pub async fn github_token_set(state: State<'_, AppState>, token: String) -> AppResult<TokenStatus> {
    CredentialsService::set_github_token(&token)?;
    let rate_limit = state
        .github
        .fetch_rate_limit(&state.storage, Some(token.trim()))
        .await
        .ok()
        .or_else(|| state.storage.get_rate_limit().ok().flatten());

    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Success,
        kind: "github_token_updated".to_string(),
        tool_id: None,
        title: "GitHub-Token im Schlüsselbund gespeichert".to_string(),
        detail: None,
    });

    Ok(TokenStatus {
        configured: true,
        rate_limit,
    })
}

#[tauri::command]
pub fn github_token_clear(state: State<'_, AppState>) -> AppResult<TokenStatus> {
    CredentialsService::delete_github_token()?;
    let _ = state.storage.record_event(&NewActivityEvent {
        level: ActivityLevel::Info,
        kind: "github_token_cleared".to_string(),
        tool_id: None,
        title: "GitHub-Token aus Schlüsselbund entfernt".to_string(),
        detail: None,
    });
    Ok(TokenStatus {
        configured: false,
        rate_limit: state.storage.get_rate_limit()?,
    })
}

use std::time::Duration;

use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;

use crate::AppState;
use crate::commands::install::install_tool_internal;
use crate::commands::releases::releases_refresh;
use crate::error::{AppError, AppResult};
use crate::i18n::{
    Locale, notif_auto_update_body, notif_auto_update_title, notif_test_body,
    notif_updates_available_title,
};
use crate::models::activity::ActivityEvent;
use crate::models::release::RefreshSummary;
use crate::services::discovery_service::{DiscoveryService, SysinfoProcessInspector};
use crate::services::scheduler_service::{
    SchedulerStatus, compute_next_interval_secs, plan_scheduler_actions,
};
use crate::services::settings_service::SettingsService;

pub fn spawn_background_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            let (enabled, wait_secs, notify, cancel) = {
                let Some(state) = app.try_state::<AppState>() else {
                    break;
                };
                let settings = SettingsService::load(&state.storage).unwrap_or_default();
                let rl = state.storage.get_rate_limit().ok().flatten();
                let wait =
                    compute_next_interval_secs(settings.update_check_interval_minutes, rl.as_ref());
                (
                    settings.auto_check_updates,
                    wait,
                    state.scheduler.notify.clone(),
                    state.scheduler.cancel.clone(),
                )
            };

            if let Some(state) = app.try_state::<AppState>() {
                let next_at = chrono::Utc::now()
                    + chrono::Duration::seconds(i64::try_from(wait_secs).unwrap_or(3600));
                state.scheduler.update(|s| {
                    s.running = enabled;
                    s.next_check_at = if enabled {
                        Some(next_at.to_rfc3339())
                    } else {
                        None
                    };
                });
            }

            tokio::select! {
                _ = cancel.cancelled() => break,
                _ = notify.notified() => continue,
                _ = tokio::time::sleep(Duration::from_secs(wait_secs)) => {
                    if enabled {
                        let _ = run_scheduler_cycle(&app).await;
                    }
                }
            }
        }
    });
}

pub async fn run_scheduler_cycle(app: &AppHandle) -> AppResult<RefreshSummary> {
    let state = app.state::<AppState>();
    let summary = releases_refresh(app.clone(), state.clone(), Some(false)).await?;
    let settings = SettingsService::load(&state.storage)?;

    let storage = state.storage.clone();
    let overviews = tokio::task::spawn_blocking(move || {
        let mut inspector = SysinfoProcessInspector::new();
        DiscoveryService::list_tool_overviews(&storage, &mut inspector, None)
    })
    .await
    .map_err(|e| AppError::internal("Discovery im Scheduler fehlgeschlagen", e))??;

    let plan = plan_scheduler_actions(&overviews, &settings, &state.storage)?;
    let locale = Locale::from_setting(&settings.language);

    for (tool_id, latest) in &plan.auto_update_candidates {
        if let Ok(done) =
            install_tool_internal(app, &state, tool_id, Some(latest.clone()), true).await
            && settings.notifications_enabled
        {
            let tool_name = overviews
                .iter()
                .find(|o| o.tool.id == *tool_id)
                .map(|o| o.tool.name.as_str())
                .unwrap_or(tool_id.as_str());
            let _ = app
                .notification()
                .builder()
                .title(notif_auto_update_title(locale))
                .body(notif_auto_update_body(locale, tool_name, &done.version))
                .show();
        }
    }

    if settings.notifications_enabled && !plan.notify_updates.is_empty() {
        let list = plan
            .notify_updates
            .iter()
            .map(|(n, v)| format!("{n} v{v}"))
            .collect::<Vec<_>>()
            .join(", ");
        let _ = app
            .notification()
            .builder()
            .title(notif_updates_available_title(locale))
            .body(list)
            .show();
    }

    let rl = state.storage.get_rate_limit().ok().flatten();
    let next_secs = compute_next_interval_secs(settings.update_check_interval_minutes, rl.as_ref());
    state
        .scheduler
        .mark_checked(next_secs, plan.deferred_running);

    Ok(summary)
}

#[tauri::command]
pub fn scheduler_status(state: State<'_, AppState>) -> AppResult<SchedulerStatus> {
    Ok(state.scheduler.snapshot())
}

#[tauri::command]
pub async fn scheduler_trigger_now(app: AppHandle) -> AppResult<RefreshSummary> {
    run_scheduler_cycle(&app).await
}

#[tauri::command]
pub fn activity_query(
    state: State<'_, AppState>,
    level: Option<String>,
    tool_id: Option<String>,
    query: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> AppResult<Vec<ActivityEvent>> {
    state.storage.query_events(
        level.as_deref().filter(|s| !s.is_empty()),
        tool_id.as_deref().filter(|s| !s.is_empty()),
        query.as_deref(),
        limit.unwrap_or(200),
        offset.unwrap_or(0),
    )
}

#[tauri::command]
pub fn activity_clear_older_than(state: State<'_, AppState>, days: u32) -> AppResult<u64> {
    state.storage.prune_events_older_than(days)
}

#[tauri::command]
pub async fn activity_export_json(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Option<String>> {
    let events = state.storage.list_events(500, 0)?;
    let json = serde_json::to_string_pretty(&events)
        .map_err(|e| AppError::internal("JSON-Export fehlgeschlagen", e))?;

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_file_name("tool-commander-activity.json")
        .save_file(move |dest| {
            let _ = tx.send(dest.map(|p| p.to_string()));
        });

    let Some(path) = rx
        .await
        .map_err(|e| AppError::internal("Export-Dialog abgebrochen", e))?
    else {
        return Ok(None);
    };

    tokio::fs::write(&path, json)
        .await
        .map_err(|e| AppError::internal("Export-Datei konnte nicht geschrieben werden", e))?;
    Ok(Some(path))
}

#[tauri::command]
pub fn notification_send_test(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    let settings = SettingsService::load(&state.storage).unwrap_or_default();
    let locale = Locale::from_setting(&settings.language);
    app.notification()
        .builder()
        .title("Tool Commander")
        .body(notif_test_body(locale))
        .show()
        .map_err(|e| AppError::internal("Benachrichtigung konnte nicht gesendet werden", e))
}

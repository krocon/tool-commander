use std::sync::Arc;

use tauri::{AppHandle, Emitter, State};

use crate::AppState;
use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::activity::{ActivityLevel, NewActivityEvent};
use crate::models::download::DownloadJob;
use crate::models::release::TargetPlatform;
use crate::services::catalog_service::CatalogService;
use crate::services::download_service::ProgressCallback;
use crate::services::version_resolver::resolve_tool_releases;

pub fn make_download_progress_cb(app: AppHandle) -> ProgressCallback {
    Arc::new(move |job: &DownloadJob| {
        let _ = app.emit("downloads://progress", job);
    })
}

#[tauri::command]
pub async fn download_enqueue(
    app: AppHandle,
    state: State<'_, AppState>,
    tool_id: String,
    version: String,
    asset_name: Option<String>,
) -> AppResult<DownloadJob> {
    let tool = CatalogService::find_tool(&state.storage, &tool_id)?;
    let pref = state.storage.get_tool_preference(&tool_id)?;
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
    let release = releases
        .into_iter()
        .find(|r| r.version == version || r.tag_name == version)
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                format!("Release {version} für {} nicht gefunden.", tool.name),
            )
        })?;

    let asset = match asset_name {
        Some(ref name) => release
            .assets
            .primary_asset
            .iter()
            .chain(release.assets.alternative_assets.iter())
            .find(|a| a.name == *name)
            .cloned(),
        None => release.assets.primary_asset.clone(),
    }
    .ok_or_else(|| {
        AppError::new(
            ErrorCode::NotFound,
            format!(
                "Kein passendes Plattform-Paket für {} v{version} gefunden.",
                tool.name
            ),
        )
    })?;

    let checksum_url = release
        .assets
        .checksum_asset
        .as_ref()
        .map(|c| c.download_url.as_str());
    let cb = make_download_progress_cb(app.clone());

    let res = state
        .downloads
        .download_asset(
            &tool.id,
            &release.version,
            &asset.name,
            &asset.download_url,
            checksum_url,
            asset.size,
            Some(cb),
        )
        .await;

    match &res {
        Ok(job) => {
            let _ = state.storage.record_event(&NewActivityEvent {
                level: ActivityLevel::Success,
                kind: "download_completed".to_string(),
                tool_id: Some(tool.id),
                title: format!("{} v{} heruntergeladen", tool.name, release.version),
                detail: Some(format!("{} ({:?})", asset.name, job.verification)),
            });
        }
        Err(err) => {
            let _ = state.storage.record_event(&NewActivityEvent {
                level: ActivityLevel::Error,
                kind: "download_failed".to_string(),
                tool_id: Some(tool.id),
                title: format!(
                    "Download von {} v{} fehlgeschlagen",
                    tool.name, release.version
                ),
                detail: Some(err.message.clone()),
            });
        }
    }

    res
}

#[tauri::command]
pub fn download_cancel(state: State<'_, AppState>, job_id: String) -> AppResult<()> {
    state.downloads.cancel_job(&job_id)
}

#[tauri::command]
pub async fn download_retry(
    app: AppHandle,
    state: State<'_, AppState>,
    job_id: String,
) -> AppResult<DownloadJob> {
    let existing = state
        .downloads
        .get_job(&job_id)
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Download-Eintrag nicht gefunden."))?;
    download_enqueue(
        app,
        state,
        existing.tool_id,
        existing.version,
        Some(existing.asset_name),
    )
    .await
}

#[tauri::command]
pub fn download_list(state: State<'_, AppState>) -> AppResult<Vec<DownloadJob>> {
    Ok(state.downloads.list_jobs())
}

#[tauri::command]
pub fn download_clear_finished(state: State<'_, AppState>) -> AppResult<()> {
    state.downloads.clear_finished();
    Ok(())
}

use std::sync::{Arc, Mutex};

use chrono::Utc;
use serde::{Deserialize, Serialize};
use tokio::sync::Notify;
use tokio_util::sync::CancellationToken;

use crate::error::AppResult;
use crate::models::catalog::ToolOverview;
use crate::models::release::{RateLimitInfo, UpdateStatus};
use crate::models::settings::AppSettings;
use crate::services::storage::Storage;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchedulerStatus {
    pub running: bool,
    pub last_check_at: Option<String>,
    pub next_check_at: Option<String>,
    pub pending_auto_updates: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SchedulerPlan {
    pub auto_update_candidates: Vec<(String, String)>,
    pub deferred_running: Vec<String>,
    pub notify_updates: Vec<(String, String)>,
}

#[derive(Clone)]
pub struct SchedulerState {
    inner: Arc<Mutex<SchedulerStatus>>,
    pub notify: Arc<Notify>,
    pub cancel: CancellationToken,
}

impl Default for SchedulerState {
    fn default() -> Self {
        Self::new()
    }
}

impl SchedulerState {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(Mutex::new(SchedulerStatus {
                running: true,
                last_check_at: None,
                next_check_at: None,
                pending_auto_updates: Vec::new(),
            })),
            notify: Arc::new(Notify::new()),
            cancel: CancellationToken::new(),
        }
    }

    pub fn snapshot(&self) -> SchedulerStatus {
        self.inner
            .lock()
            .map(|g| g.clone())
            .unwrap_or(SchedulerStatus {
                running: false,
                last_check_at: None,
                next_check_at: None,
                pending_auto_updates: Vec::new(),
            })
    }

    pub fn update(&self, f: impl FnOnce(&mut SchedulerStatus)) {
        if let Ok(mut guard) = self.inner.lock() {
            f(&mut guard);
        }
    }

    pub fn mark_checked(&self, next_interval_secs: u64, deferred_running: Vec<String>) {
        let now = Utc::now();
        let next =
            now + chrono::Duration::seconds(i64::try_from(next_interval_secs).unwrap_or(3600));
        self.update(|s| {
            s.last_check_at = Some(now.to_rfc3339());
            s.next_check_at = Some(next.to_rfc3339());
            s.pending_auto_updates = deferred_running;
        });
    }
}

pub fn compute_next_interval_secs(base_minutes: u32, rate_limit: Option<&RateLimitInfo>) -> u64 {
    let base_secs = u64::from(base_minutes.clamp(15, 10_080)) * 60;
    if let Some(rl) = rate_limit
        && !rl.authenticated
        && rl.remaining <= 10
    {
        return base_secs.saturating_mul(2);
    }
    base_secs
}

pub fn plan_scheduler_actions(
    overviews: &[ToolOverview],
    settings: &AppSettings,
    storage: &Storage,
) -> AppResult<SchedulerPlan> {
    let mut plan = SchedulerPlan {
        auto_update_candidates: Vec::new(),
        deferred_running: Vec::new(),
        notify_updates: Vec::new(),
    };

    for ov in overviews {
        let UpdateStatus::UpdateAvailable { ref latest, .. } = ov.update_status else {
            continue;
        };
        if settings.auto_update_enabled && ov.preference.auto_update {
            if ov.is_running {
                plan.deferred_running.push(ov.tool.name.clone());
            } else {
                plan.auto_update_candidates
                    .push((ov.tool.id.clone(), latest.clone()));
            }
        } else if !storage.was_release_notified(&ov.tool.id, latest)? {
            plan.notify_updates
                .push((ov.tool.name.clone(), latest.clone()));
            storage.mark_release_notified(&ov.tool.id, latest)?;
        }
    }

    Ok(plan)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::catalog::ToolPreference;
    use crate::services::catalog_service::CatalogService;

    #[test]
    fn plans_auto_updates_respects_running_guard_and_deduplicates_notifications() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        let dc = CatalogService::find_builtin("dev-commander")?;
        let ed = CatalogService::find_builtin("editlicious")?;
        let fnf = CatalogService::find_builtin("files-and-folders")?;

        let mut dc_pref = ToolPreference::default_for(&dc.id);
        dc_pref.auto_update = true;
        let mut ed_pref = ToolPreference::default_for(&ed.id);
        ed_pref.auto_update = true;
        let fnf_pref = ToolPreference::default_for(&fnf.id);

        let overviews = vec![
            ToolOverview {
                tool: dc,
                preference: dc_pref,
                installations: Vec::new(),
                active_installation: None,
                is_running: true,
                running_pids: vec![123],
                latest_release: None,
                update_status: UpdateStatus::UpdateAvailable {
                    current: "1.0.0".to_string(),
                    latest: "1.1.0".to_string(),
                },
                available_release_count: 1,
                has_checksum: true,
            },
            ToolOverview {
                tool: ed,
                preference: ed_pref,
                installations: Vec::new(),
                active_installation: None,
                is_running: false,
                running_pids: Vec::new(),
                latest_release: None,
                update_status: UpdateStatus::UpdateAvailable {
                    current: "1.2.0".to_string(),
                    latest: "1.3.0".to_string(),
                },
                available_release_count: 1,
                has_checksum: true,
            },
            ToolOverview {
                tool: fnf,
                preference: fnf_pref,
                installations: Vec::new(),
                active_installation: None,
                is_running: false,
                running_pids: Vec::new(),
                latest_release: None,
                update_status: UpdateStatus::UpdateAvailable {
                    current: "1.9.0".to_string(),
                    latest: "1.10.0".to_string(),
                },
                available_release_count: 1,
                has_checksum: false,
            },
        ];

        let settings = AppSettings {
            auto_update_enabled: true,
            ..Default::default()
        };

        let first = plan_scheduler_actions(&overviews, &settings, &storage)?;
        assert_eq!(
            first.auto_update_candidates,
            vec![("editlicious".to_string(), "1.3.0".to_string())]
        );
        assert_eq!(first.deferred_running, vec!["Dev Commander".to_string()]);
        assert_eq!(
            first.notify_updates,
            vec![("Files and Folders".to_string(), "1.10.0".to_string())]
        );

        // Second run must NOT notify again for Files and Folders 1.10.0
        let second = plan_scheduler_actions(&overviews, &settings, &storage)?;
        assert!(second.notify_updates.is_empty());

        // Rate-limit backoff check
        let low_rl = RateLimitInfo {
            limit_total: 60,
            remaining: 5,
            reset_at: String::new(),
            authenticated: false,
        };
        assert_eq!(compute_next_interval_secs(60, Some(&low_rl)), 7200);
        assert_eq!(compute_next_interval_secs(60, None), 3600);
        Ok(())
    }
}

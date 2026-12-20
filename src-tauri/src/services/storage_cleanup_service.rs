use std::collections::HashSet;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::error::AppResult;
use crate::models::catalog::InstallSource;
use crate::services::catalog_service::CatalogService;
use crate::services::installer::{InstallService, dir_size_bytes};
use crate::services::storage::Storage;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolStorageUsage {
    pub tool_id: String,
    pub tool_name: String,
    pub active_bytes: u64,
    pub inactive_bytes: u64,
    pub inactive_version_count: usize,
    pub app_data_bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageBreakdown {
    pub download_cache_bytes: u64,
    pub download_cache_file_count: usize,
    pub active_apps_bytes: u64,
    pub inactive_versions_bytes: u64,
    pub total_managed_bytes: u64,
    pub per_tool: Vec<ToolStorageUsage>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupResult {
    pub removed_items: usize,
    pub freed_bytes: u64,
}

pub fn analyze_storage(
    storage: &Storage,
    install_root: &Path,
    cache_dir: &Path,
    app_support_base: Option<&Path>,
) -> AppResult<StorageBreakdown> {
    let mut download_cache_bytes = 0u64;
    let mut download_cache_file_count = 0usize;
    if cache_dir.is_dir()
        && let Ok(entries) = std::fs::read_dir(cache_dir)
    {
        for entry in entries.flatten() {
            if entry.path().is_file() {
                download_cache_file_count += 1;
                download_cache_bytes = download_cache_bytes
                    .saturating_add(entry.metadata().map(|m| m.len()).unwrap_or(0));
            }
        }
    }

    let tools = CatalogService::all_tools(storage)?;
    let mut active_apps_bytes = 0u64;
    let mut inactive_versions_bytes = 0u64;
    let mut per_tool = Vec::new();

    for tool in tools {
        let versions = storage.list_installed_versions(&tool.id)?;
        let mut active_b = 0u64;
        let mut inactive_b = 0u64;
        let mut inactive_count = 0usize;

        for v in versions
            .into_iter()
            .filter(|v| v.source == InstallSource::Managed)
        {
            let ver_dir = install_root.join(&tool.id).join(&v.version);
            let sz = if ver_dir.exists() {
                dir_size_bytes(&ver_dir)
            } else {
                0
            };
            if v.is_active {
                active_b = active_b.saturating_add(sz);
            } else {
                inactive_b = inactive_b.saturating_add(sz);
                inactive_count += 1;
            }
        }

        let mut app_data_b = 0u64;
        if let Some(base) = app_support_base {
            for name in &tool.app_data_dir_names {
                let p = base.join(name);
                if p.is_dir() {
                    app_data_b = app_data_b.saturating_add(dir_size_bytes(&p));
                }
            }
        }

        active_apps_bytes = active_apps_bytes.saturating_add(active_b);
        inactive_versions_bytes = inactive_versions_bytes.saturating_add(inactive_b);

        if active_b > 0 || inactive_b > 0 || app_data_b > 0 {
            per_tool.push(ToolStorageUsage {
                tool_id: tool.id,
                tool_name: tool.name,
                active_bytes: active_b,
                inactive_bytes: inactive_b,
                inactive_version_count: inactive_count,
                app_data_bytes: app_data_b,
            });
        }
    }

    Ok(StorageBreakdown {
        download_cache_bytes,
        download_cache_file_count,
        active_apps_bytes,
        inactive_versions_bytes,
        total_managed_bytes: download_cache_bytes
            .saturating_add(active_apps_bytes)
            .saturating_add(inactive_versions_bytes),
        per_tool,
    })
}

pub fn clear_download_cache(cache_dir: &Path, active_parts: &HashSet<PathBuf>) -> CleanupResult {
    let mut removed_items = 0usize;
    let mut freed_bytes = 0u64;
    if !cache_dir.is_dir() {
        return CleanupResult {
            removed_items,
            freed_bytes,
        };
    }
    if let Ok(entries) = std::fs::read_dir(cache_dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() {
                continue;
            }
            if active_parts.contains(&p) || p.extension().and_then(|e| e.to_str()) == Some("part") {
                continue;
            }
            let sz = entry.metadata().map(|m| m.len()).unwrap_or(0);
            if std::fs::remove_file(&p).is_ok() {
                removed_items += 1;
                freed_bytes = freed_bytes.saturating_add(sz);
            }
        }
    }
    CleanupResult {
        removed_items,
        freed_bytes,
    }
}

pub fn prune_all_inactive_versions(
    storage: &Storage,
    install_root: &Path,
    only_tool_id: Option<&str>,
) -> AppResult<CleanupResult> {
    let tools = CatalogService::all_tools(storage)?;
    let mut removed_items = 0usize;
    let mut freed_bytes = 0u64;

    for tool in tools {
        if let Some(target) = only_tool_id
            && tool.id != target
        {
            continue;
        }
        let inactive: Vec<_> = storage
            .list_installed_versions(&tool.id)?
            .into_iter()
            .filter(|v| v.source == InstallSource::Managed && !v.is_active)
            .collect();
        for old in &inactive {
            let ver_dir = install_root.join(&tool.id).join(&old.version);
            if ver_dir.exists() {
                freed_bytes = freed_bytes.saturating_add(dir_size_bytes(&ver_dir));
            }
        }
        let removed = InstallService::prune_old_versions(storage, &tool.id, 0, install_root)?;
        removed_items += removed;
    }

    Ok(CleanupResult {
        removed_items,
        freed_bytes,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::AppError;
    use tempfile::tempdir;

    #[test]
    fn clears_cache_while_preserving_active_part_files() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let finished = dir.path().join("editlicious-1.3.0.tar.gz");
        let active_part = dir.path().join("editlicious-1.4.0.part");
        std::fs::write(&finished, vec![1u8; 2048]).map_err(|e| AppError::internal("write", e))?;
        std::fs::write(&active_part, vec![2u8; 512]).map_err(|e| AppError::internal("write", e))?;

        let mut active = HashSet::new();
        active.insert(active_part.clone());

        let res = clear_download_cache(dir.path(), &active);
        assert_eq!(res.removed_items, 1);
        assert_eq!(res.freed_bytes, 2048);
        assert!(!finished.exists());
        assert!(active_part.exists());
        Ok(())
    }

    #[test]
    fn analyzes_storage_and_prunes_only_inactive_versions() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let install_root = dir.path().join("apps");
        let cache_dir = dir.path().join("cache");
        std::fs::create_dir_all(&cache_dir).map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::write(cache_dir.join("a.dmg"), vec![0u8; 1024])
            .map_err(|e| AppError::internal("write", e))?;

        let v1_dir = install_root.join("editlicious").join("1.0.0");
        let v2_dir = install_root.join("editlicious").join("1.1.0");
        std::fs::create_dir_all(&v1_dir).map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::create_dir_all(&v2_dir).map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::write(v1_dir.join("bin"), vec![1u8; 4096])
            .map_err(|e| AppError::internal("write", e))?;
        std::fs::write(v2_dir.join("bin"), vec![2u8; 8192])
            .map_err(|e| AppError::internal("write", e))?;

        let storage = Storage::open_in_memory()?;
        storage.upsert_installed_version(&crate::models::catalog::InstalledVersion {
            tool_id: "editlicious".to_string(),
            version: "1.0.0".to_string(),
            install_path: v1_dir.to_string_lossy().into_owned(),
            executable_path: v1_dir.join("bin").to_string_lossy().into_owned(),
            source: InstallSource::Managed,
            is_active: false,
            installed_at: "2026-01-01T00:00:00Z".to_string(),
            size_bytes: 4096,
            sha256: None,
            code_signed: None,
        })?;
        storage.upsert_installed_version(&crate::models::catalog::InstalledVersion {
            tool_id: "editlicious".to_string(),
            version: "1.1.0".to_string(),
            install_path: v2_dir.to_string_lossy().into_owned(),
            executable_path: v2_dir.join("bin").to_string_lossy().into_owned(),
            source: InstallSource::Managed,
            is_active: true,
            installed_at: "2026-02-01T00:00:00Z".to_string(),
            size_bytes: 8192,
            sha256: None,
            code_signed: None,
        })?;

        let report = analyze_storage(&storage, &install_root, &cache_dir, None)?;
        assert_eq!(report.download_cache_bytes, 1024);
        assert_eq!(report.active_apps_bytes, 8192);
        assert_eq!(report.inactive_versions_bytes, 4096);

        let pruned = prune_all_inactive_versions(&storage, &install_root, None)?;
        assert_eq!(pruned.removed_items, 1);
        assert_eq!(pruned.freed_bytes, 4096);
        assert!(!v1_dir.exists());
        assert!(v2_dir.exists());
        Ok(())
    }
}

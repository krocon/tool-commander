use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};
use crate::models::catalog::{CatalogTool, ToolPreference};
use crate::models::project::ProjectRoot;
use crate::models::settings::AppSettings;
use crate::services::catalog_service::CatalogService;
use crate::services::settings_service::SettingsService;
use crate::services::storage::Storage;
use crate::services::tool_settings_service::{validate_github_segment, validate_tool_preference};

pub const BACKUP_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigBackupBundle {
    pub schema_version: u32,
    pub exported_at: String,
    pub app_version: String,
    pub settings: AppSettings,
    pub tool_preferences: Vec<ToolPreference>,
    pub custom_tools: Vec<CatalogTool>,
    pub project_roots: Vec<ProjectRoot>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ConfigImportMode {
    Merge,
    Replace,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigImportPreview {
    pub schema_version: u32,
    pub exported_at: String,
    pub app_version: String,
    pub tool_preference_count: usize,
    pub custom_tool_count: usize,
    pub project_root_count: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigImportResult {
    pub imported_preferences: usize,
    pub imported_custom_tools: usize,
    pub imported_project_roots: usize,
}

pub fn export_config_bundle(storage: &Storage) -> AppResult<ConfigBackupBundle> {
    let settings = SettingsService::load(storage)?;
    let tool_preferences = storage.list_tool_preferences()?;
    let custom_tools = storage.list_custom_tools()?;
    let project_roots = storage.list_project_roots()?;

    Ok(ConfigBackupBundle {
        schema_version: BACKUP_SCHEMA_VERSION,
        exported_at: Utc::now().to_rfc3339(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        settings,
        tool_preferences,
        custom_tools,
        project_roots,
    })
}

pub fn parse_and_validate_backup(raw_json: &str) -> AppResult<ConfigBackupBundle> {
    let bundle: ConfigBackupBundle = serde_json::from_str(raw_json)
        .map_err(|e| AppError::invalid_input(format!("Ungültige Backup-Datei: {e}")))?;

    if bundle.schema_version != BACKUP_SCHEMA_VERSION {
        return Err(AppError::invalid_input(format!(
            "Nicht unterstützte Backup-Schema-Version: {} (erwartet: {BACKUP_SCHEMA_VERSION}).",
            bundle.schema_version
        )));
    }

    SettingsService::validate(&bundle.settings)?;
    for pref in &bundle.tool_preferences {
        validate_tool_preference(pref)?;
    }

    let builtin_ids: Vec<String> = CatalogService::builtin_tools()?
        .into_iter()
        .map(|t| t.id)
        .collect();
    for tool in &bundle.custom_tools {
        let _ = validate_github_segment(&tool.github_owner, "Owner")?;
        let _ = validate_github_segment(&tool.github_repo, "Repo")?;
        if tool.id.trim().is_empty() || builtin_ids.contains(&tool.id) {
            return Err(AppError::invalid_input(format!(
                "Ungültige Custom-App-ID im Backup: „{}“.",
                tool.id
            )));
        }
    }

    Ok(bundle)
}

pub fn preview_config_import(raw_json: &str) -> AppResult<ConfigImportPreview> {
    let bundle = parse_and_validate_backup(raw_json)?;
    Ok(ConfigImportPreview {
        schema_version: bundle.schema_version,
        exported_at: bundle.exported_at,
        app_version: bundle.app_version,
        tool_preference_count: bundle.tool_preferences.len(),
        custom_tool_count: bundle.custom_tools.len(),
        project_root_count: bundle.project_roots.len(),
    })
}

pub fn apply_config_import(
    storage: &Storage,
    raw_json: &str,
    mode: ConfigImportMode,
) -> AppResult<ConfigImportResult> {
    let bundle = parse_and_validate_backup(raw_json)?;
    let settings_json = serde_json::to_string(&bundle.settings)
        .map_err(|e| AppError::internal("Settings-Serialisierung fehlgeschlagen", e))?;
    let now = Utc::now().to_rfc3339();

    storage.with_transaction(|tx| {
        if mode == ConfigImportMode::Replace {
            tx.execute("DELETE FROM tool_preferences", [])
                .map_err(|e| AppError::storage("Failed to clear tool_preferences", e))?;
            tx.execute("DELETE FROM custom_tools", [])
                .map_err(|e| AppError::storage("Failed to clear custom_tools", e))?;
            tx.execute("DELETE FROM project_roots", [])
                .map_err(|e| AppError::storage("Failed to clear project_roots", e))?;
        }

        tx.execute(
            "INSERT INTO settings (key, value_json, updated_at) VALUES ('app_settings', ?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at",
            params![settings_json, now],
        )
        .map_err(|e| AppError::storage("Failed to import settings", e))?;

        for pref in &bundle.tool_preferences {
            let channel = match pref.channel {
                crate::models::catalog::ReleaseChannel::Stable => "stable",
                crate::models::catalog::ReleaseChannel::Prerelease => "prerelease",
            };
            let args_json = serde_json::to_string(&pref.custom_args)
                .map_err(|e| AppError::internal("Serialize custom_args", e))?;
            let env_json = serde_json::to_string(&pref.custom_env)
                .map_err(|e| AppError::internal("Serialize custom_env", e))?;
            tx.execute(
                "INSERT INTO tool_preferences (tool_id, pinned, hidden, channel, auto_update, custom_args_json, local_repo_path, custom_env_json, keep_versions_override, cli_alias, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
                 ON CONFLICT(tool_id) DO UPDATE SET
                   pinned = excluded.pinned,
                   hidden = excluded.hidden,
                   channel = excluded.channel,
                   auto_update = excluded.auto_update,
                   custom_args_json = excluded.custom_args_json,
                   local_repo_path = excluded.local_repo_path,
                   custom_env_json = excluded.custom_env_json,
                   keep_versions_override = excluded.keep_versions_override,
                   cli_alias = excluded.cli_alias,
                   updated_at = excluded.updated_at",
                params![
                    pref.tool_id,
                    i32::from(pref.pinned),
                    i32::from(pref.hidden),
                    channel,
                    i32::from(pref.auto_update),
                    args_json,
                    pref.local_repo_path,
                    env_json,
                    pref.keep_versions_override.map(i64::from),
                    pref.cli_alias,
                    now,
                ],
            )
            .map_err(|e| AppError::storage("Failed to import tool preference", e))?;
        }

        for tool in &bundle.custom_tools {
            let mut normalized = tool.clone();
            normalized.is_custom = true;
            let def_json = serde_json::to_string(&normalized)
                .map_err(|e| AppError::internal("Serialize custom tool", e))?;
            tx.execute(
                "INSERT INTO custom_tools (id, definition_json, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?3)
                 ON CONFLICT(id) DO UPDATE SET definition_json = excluded.definition_json, updated_at = excluded.updated_at",
                params![normalized.id, def_json, now],
            )
            .map_err(|e| AppError::storage("Failed to import custom tool", e))?;
        }

        for root in &bundle.project_roots {
            tx.execute(
                "INSERT INTO project_roots (path, max_depth, enabled, created_at)
                 VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(path) DO UPDATE SET max_depth = excluded.max_depth, enabled = excluded.enabled",
                params![root.path, i64::from(root.max_depth), i32::from(root.enabled), now],
            )
            .map_err(|e| AppError::storage("Failed to import project root", e))?;
        }

        Ok(ConfigImportResult {
            imported_preferences: bundle.tool_preferences.len(),
            imported_custom_tools: bundle.custom_tools.len(),
            imported_project_roots: bundle.project_roots.len(),
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::catalog::ToolCategory;
    use crate::services::tool_settings_service::build_custom_tool;

    #[test]
    fn exports_and_imports_merge_and_replace_without_secrets() -> AppResult<()> {
        let src = Storage::open_in_memory()?;
        let mut pref = ToolPreference::default_for("editlicious");
        pref.pinned = true;
        pref.custom_args = vec!["--readonly".to_string()];
        src.upsert_tool_preference(&pref)?;
        let _ = build_custom_tool(
            &src,
            "krocon",
            "comic-commander",
            "Comic Commander",
            "Reader",
            ToolCategory::Files,
            "Comic.Commander",
            "Comic Commander.app",
        )?;
        let _ = src.add_project_root("/tmp/projects", 2)?;

        let bundle = export_config_bundle(&src)?;
        let json = serde_json::to_string_pretty(&bundle)
            .map_err(|e| AppError::internal("serialize", e))?;
        assert!(!json.contains("ghp_"));
        assert!(!json.contains("github_pat_"));

        let preview = preview_config_import(&json)?;
        assert_eq!(preview.schema_version, 1);
        assert_eq!(preview.tool_preference_count, 1);
        assert_eq!(preview.custom_tool_count, 1);
        assert_eq!(preview.project_root_count, 1);

        let dst = Storage::open_in_memory()?;
        let mut other = ToolPreference::default_for("dev-commander");
        other.pinned = true;
        dst.upsert_tool_preference(&other)?;

        let merged = apply_config_import(&dst, &json, ConfigImportMode::Merge)?;
        assert_eq!(merged.imported_preferences, 1);
        assert_eq!(dst.list_tool_preferences()?.len(), 2);

        let replaced = apply_config_import(&dst, &json, ConfigImportMode::Replace)?;
        assert_eq!(replaced.imported_custom_tools, 1);
        assert_eq!(dst.list_tool_preferences()?.len(), 1);
        assert!(dst.get_tool_preference("editlicious")?.pinned);
        Ok(())
    }

    #[test]
    fn rejects_unknown_schema_version_and_corrupt_json() {
        assert!(preview_config_import("{not-json").is_err());
        let bad_ver = r#"{"schemaVersion":99,"exportedAt":"2026-01-01","appVersion":"0.1.0","settings":{},"toolPreferences":[],"customTools":[],"projectRoots":[]}"#;
        assert!(preview_config_import(bad_ver).is_err());
    }
}

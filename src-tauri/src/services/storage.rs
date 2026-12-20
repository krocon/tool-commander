use std::path::Path;
use std::sync::{Arc, Mutex};

use chrono::Utc;
use rusqlite::{Connection, OptionalExtension, params};

use crate::error::{AppError, AppResult};
use crate::models::activity::{ActivityEvent, ActivityLevel, NewActivityEvent};
use crate::models::catalog::{
    CatalogTool, InstallSource, InstalledVersion, ReleaseChannel, ToolPreference,
};
use crate::models::project::{ProjectPreference, ProjectRoot};
use crate::models::release::{GithubRelease, RateLimitInfo};
use crate::services::github_service::CachedRepoReleases;

const SETTINGS_KEY: &str = "app_settings";

const MIGRATIONS: &[(i32, &str)] = &[
    (
        1,
        r#"
    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS activity_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL,
        level TEXT NOT NULL,
        kind TEXT NOT NULL,
        tool_id TEXT,
        title TEXT NOT NULL,
        detail TEXT
    ) STRICT;

    CREATE INDEX IF NOT EXISTS idx_activity_events_ts ON activity_events (ts DESC);
    "#,
    ),
    (
        2,
        r#"
    CREATE TABLE IF NOT EXISTS tool_preferences (
        tool_id TEXT PRIMARY KEY,
        pinned INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER,
        hidden INTEGER NOT NULL DEFAULT 0,
        channel TEXT NOT NULL DEFAULT 'stable',
        auto_update INTEGER NOT NULL DEFAULT 0,
        custom_args_json TEXT,
        local_repo_path TEXT,
        updated_at TEXT NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS installed_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tool_id TEXT NOT NULL,
        version TEXT NOT NULL,
        install_path TEXT NOT NULL,
        executable_path TEXT NOT NULL,
        source TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        installed_at TEXT NOT NULL,
        size_bytes INTEGER NOT NULL DEFAULT 0,
        sha256 TEXT,
        UNIQUE(tool_id, version, install_path)
    ) STRICT;

    CREATE INDEX IF NOT EXISTS idx_installed_versions_tool ON installed_versions (tool_id);
    "#,
    ),
    (
        3,
        r#"
    CREATE TABLE IF NOT EXISTS release_cache (
        repo TEXT PRIMARY KEY,
        etag TEXT,
        payload_json TEXT NOT NULL,
        fetched_at TEXT NOT NULL,
        last_status INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS github_rate_limit (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        limit_total INTEGER NOT NULL,
        remaining INTEGER NOT NULL,
        reset_at TEXT NOT NULL,
        authenticated INTEGER NOT NULL
    ) STRICT;
    "#,
    ),
    (
        4,
        r#"
    CREATE TABLE IF NOT EXISTS project_roots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT NOT NULL UNIQUE,
        max_depth INTEGER NOT NULL DEFAULT 2,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS project_preferences (
        canonical_path TEXT PRIMARY KEY,
        pinned INTEGER NOT NULL DEFAULT 0,
        preferred_tool_id TEXT,
        hidden INTEGER NOT NULL DEFAULT 0,
        last_opened_via_tc TEXT,
        custom_label TEXT
    ) STRICT;
    "#,
    ),
    (
        5,
        r#"
    CREATE TABLE IF NOT EXISTS notified_releases (
        tool_id TEXT NOT NULL,
        version TEXT NOT NULL,
        notified_at TEXT NOT NULL,
        PRIMARY KEY (tool_id, version)
    ) STRICT;

    CREATE INDEX IF NOT EXISTS idx_activity_events_tool ON activity_events (tool_id, ts DESC);
    "#,
    ),
    (
        6,
        r#"
    ALTER TABLE tool_preferences ADD COLUMN custom_env_json TEXT;
    ALTER TABLE tool_preferences ADD COLUMN keep_versions_override INTEGER;
    ALTER TABLE tool_preferences ADD COLUMN cli_alias TEXT;

    CREATE TABLE IF NOT EXISTS custom_tools (
        id TEXT PRIMARY KEY,
        definition_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    ) STRICT;
    "#,
    ),
];

#[derive(Clone)]
pub struct Storage {
    conn: Arc<Mutex<Connection>>,
}

impl Storage {
    pub fn open(path: &Path) -> AppResult<Self> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| AppError::storage("Failed to create database directory", e))?;
        }
        let conn = Connection::open(path)
            .map_err(|e| AppError::storage("Failed to open SQLite database", e))?;
        Self::init(conn)
    }

    pub fn open_in_memory() -> AppResult<Self> {
        let conn = Connection::open_in_memory()
            .map_err(|e| AppError::storage("Failed to open in-memory SQLite database", e))?;
        Self::init(conn)
    }

    fn init(mut conn: Connection) -> AppResult<Self> {
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;")
            .map_err(|e| AppError::storage("Failed to configure SQLite pragmas", e))?;

        let current_version: i32 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .map_err(|e| AppError::storage("Failed to read schema version", e))?;

        for (version, sql) in MIGRATIONS {
            if *version > current_version {
                let tx = conn
                    .transaction()
                    .map_err(|e| AppError::storage("Failed to start migration transaction", e))?;
                tx.execute_batch(sql)
                    .map_err(|e| AppError::storage("Failed to apply migration", e))?;
                tx.execute_batch(&format!("PRAGMA user_version = {version};"))
                    .map_err(|e| AppError::storage("Failed to update user_version", e))?;
                tx.commit()
                    .map_err(|e| AppError::storage("Failed to commit migration", e))?;
            }
        }

        Ok(Self {
            conn: Arc::new(Mutex::new(conn)),
        })
    }

    pub fn with_conn<T>(&self, f: impl FnOnce(&Connection) -> AppResult<T>) -> AppResult<T> {
        let guard = self
            .conn
            .lock()
            .map_err(|e| AppError::storage("SQLite mutex poisoned", e))?;
        f(&guard)
    }

    pub fn with_transaction<T>(
        &self,
        f: impl FnOnce(&rusqlite::Transaction<'_>) -> AppResult<T>,
    ) -> AppResult<T> {
        let mut guard = self
            .conn
            .lock()
            .map_err(|e| AppError::storage("SQLite mutex poisoned", e))?;
        let tx = guard
            .transaction()
            .map_err(|e| AppError::storage("Failed to begin SQLite transaction", e))?;
        let result = f(&tx)?;
        tx.commit()
            .map_err(|e| AppError::storage("Failed to commit SQLite transaction", e))?;
        Ok(result)
    }

    pub fn schema_version(&self) -> AppResult<i32> {
        self.with_conn(|conn| {
            conn.query_row("PRAGMA user_version", [], |row| row.get(0))
                .map_err(|e| AppError::storage("Failed to query schema version", e))
        })
    }

    pub fn get_settings_json(&self) -> AppResult<Option<String>> {
        self.with_conn(|conn| {
            conn.query_row(
                "SELECT value_json FROM settings WHERE key = ?1",
                params![SETTINGS_KEY],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| AppError::storage("Failed to read settings", e))
        })
    }

    pub fn save_settings_json(&self, value_json: &str) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO settings (key, value_json, updated_at) VALUES (?1, ?2, ?3)
                 ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at",
                params![SETTINGS_KEY, value_json, now],
            )
            .map_err(|e| AppError::storage("Failed to persist settings", e))?;
            Ok(())
        })
    }

    pub fn record_event(&self, event: &NewActivityEvent) -> AppResult<ActivityEvent> {
        let now = Utc::now().to_rfc3339();
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO activity_events (ts, level, kind, tool_id, title, detail)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    now,
                    event.level.as_str(),
                    event.kind,
                    event.tool_id,
                    event.title,
                    event.detail
                ],
            )
            .map_err(|e| AppError::storage("Failed to insert activity event", e))?;
            let id = conn.last_insert_rowid();
            Ok(ActivityEvent {
                id,
                ts: now,
                level: event.level,
                kind: event.kind.clone(),
                tool_id: event.tool_id.clone(),
                title: event.title.clone(),
                detail: event.detail.clone(),
            })
        })
    }

    pub fn list_events(&self, limit: u32, offset: u32) -> AppResult<Vec<ActivityEvent>> {
        let safe_limit = i64::from(limit.clamp(1, 500));
        let safe_offset = i64::from(offset);
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT id, ts, level, kind, tool_id, title, detail
                     FROM activity_events
                     ORDER BY id DESC
                     LIMIT ?1 OFFSET ?2",
                )
                .map_err(|e| AppError::storage("Failed to prepare activity query", e))?;

            let rows = stmt
                .query_map(params![safe_limit, safe_offset], |row| {
                    let level_str: String = row.get(2)?;
                    Ok(ActivityEvent {
                        id: row.get(0)?,
                        ts: row.get(1)?,
                        level: ActivityLevel::parse(&level_str),
                        kind: row.get(3)?,
                        tool_id: row.get(4)?,
                        title: row.get(5)?,
                        detail: row.get(6)?,
                    })
                })
                .map_err(|e| AppError::storage("Failed to execute activity query", e))?;

            let mut out = Vec::new();
            for row in rows {
                out.push(row.map_err(|e| AppError::storage("Failed to decode activity row", e))?);
            }
            Ok(out)
        })
    }

    pub fn list_tool_preferences(&self) -> AppResult<Vec<ToolPreference>> {
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT tool_id, pinned, hidden, channel, auto_update, custom_args_json, local_repo_path, custom_env_json, keep_versions_override, cli_alias
                     FROM tool_preferences",
                )
                .map_err(|e| AppError::storage("Failed to prepare tool_preferences query", e))?;

            let rows = stmt
                .query_map([], |row| {
                    let channel_str: String = row.get(3)?;
                    let args_json: Option<String> = row.get(5)?;
                    let env_json: Option<String> = row.get(7)?;
                    let keep_i64: Option<i64> = row.get(8)?;
                    let custom_args = args_json
                        .as_deref()
                        .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
                        .unwrap_or_default();
                    let custom_env = env_json
                        .as_deref()
                        .and_then(|s| serde_json::from_str::<Vec<(String, String)>>(s).ok())
                        .unwrap_or_default();
                    Ok(ToolPreference {
                        tool_id: row.get(0)?,
                        pinned: row.get::<_, i64>(1)? != 0,
                        hidden: row.get::<_, i64>(2)? != 0,
                        channel: ReleaseChannel::parse(&channel_str),
                        auto_update: row.get::<_, i64>(4)? != 0,
                        custom_args,
                        custom_env,
                        keep_versions_override: keep_i64.and_then(|v| u8::try_from(v).ok()),
                        cli_alias: row.get(9)?,
                        local_repo_path: row.get(6)?,
                    })
                })
                .map_err(|e| AppError::storage("Failed to execute tool_preferences query", e))?;

            let mut out = Vec::new();
            for row in rows {
                out.push(
                    row.map_err(|e| AppError::storage("Failed to decode tool preference", e))?,
                );
            }
            Ok(out)
        })
    }

    pub fn get_tool_preference(&self, tool_id: &str) -> AppResult<ToolPreference> {
        self.with_conn(|conn| {
            let pref = conn
                .query_row(
                    "SELECT tool_id, pinned, hidden, channel, auto_update, custom_args_json, local_repo_path, custom_env_json, keep_versions_override, cli_alias
                     FROM tool_preferences WHERE tool_id = ?1",
                    params![tool_id],
                    |row| {
                        let channel_str: String = row.get(3)?;
                        let args_json: Option<String> = row.get(5)?;
                        let env_json: Option<String> = row.get(7)?;
                        let keep_i64: Option<i64> = row.get(8)?;
                        let custom_args = args_json
                            .as_deref()
                            .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
                            .unwrap_or_default();
                        let custom_env = env_json
                            .as_deref()
                            .and_then(|s| serde_json::from_str::<Vec<(String, String)>>(s).ok())
                            .unwrap_or_default();
                        Ok(ToolPreference {
                            tool_id: row.get(0)?,
                            pinned: row.get::<_, i64>(1)? != 0,
                            hidden: row.get::<_, i64>(2)? != 0,
                            channel: ReleaseChannel::parse(&channel_str),
                            auto_update: row.get::<_, i64>(4)? != 0,
                            custom_args,
                            custom_env,
                            keep_versions_override: keep_i64.and_then(|v| u8::try_from(v).ok()),
                            cli_alias: row.get(9)?,
                            local_repo_path: row.get(6)?,
                        })
                    },
                )
                .optional()
                .map_err(|e| AppError::storage("Failed to read tool preference", e))?;

            Ok(pref.unwrap_or_else(|| ToolPreference::default_for(tool_id)))
        })
    }

    pub fn upsert_tool_preference(&self, pref: &ToolPreference) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        let args_json = serde_json::to_string(&pref.custom_args)
            .map_err(|e| AppError::internal("Failed to serialize custom_args", e))?;
        let env_json = serde_json::to_string(&pref.custom_env)
            .map_err(|e| AppError::internal("Failed to serialize custom_env", e))?;
        let keep_i64 = pref.keep_versions_override.map(i64::from);
        self.with_conn(|conn| {
            conn.execute(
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
                    i64::from(pref.pinned),
                    i64::from(pref.hidden),
                    pref.channel.as_str(),
                    i64::from(pref.auto_update),
                    args_json,
                    pref.local_repo_path,
                    env_json,
                    keep_i64,
                    pref.cli_alias,
                    now
                ],
            )
            .map_err(|e| AppError::storage("Failed to upsert tool preference", e))?;
            Ok(())
        })
    }

    pub fn list_custom_tools(&self) -> AppResult<Vec<CatalogTool>> {
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare("SELECT definition_json FROM custom_tools ORDER BY id ASC")
                .map_err(|e| AppError::storage("Failed to prepare custom_tools query", e))?;
            let rows = stmt
                .query_map([], |row| row.get::<_, String>(0))
                .map_err(|e| AppError::storage("Failed to execute custom_tools query", e))?;
            let mut out = Vec::new();
            for row in rows {
                let raw = row.map_err(|e| AppError::storage("Failed to read custom tool", e))?;
                if let Ok(mut tool) = serde_json::from_str::<CatalogTool>(&raw) {
                    tool.is_custom = true;
                    out.push(tool);
                }
            }
            Ok(out)
        })
    }

    pub fn save_custom_tool(&self, tool: &CatalogTool) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        let mut copy = tool.clone();
        copy.is_custom = true;
        let json = serde_json::to_string(&copy)
            .map_err(|e| AppError::internal("Failed to serialize custom tool", e))?;
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO custom_tools (id, definition_json, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?3)
                 ON CONFLICT(id) DO UPDATE SET
                   definition_json = excluded.definition_json,
                   updated_at = excluded.updated_at",
                params![copy.id, json, now],
            )
            .map_err(|e| AppError::storage("Failed to save custom tool", e))?;
            Ok(())
        })
    }

    pub fn delete_custom_tool(&self, id: &str) -> AppResult<()> {
        self.with_conn(|conn| {
            conn.execute("DELETE FROM custom_tools WHERE id = ?1", params![id])
                .map_err(|e| AppError::storage("Failed to delete custom tool", e))?;
            Ok(())
        })
    }

    pub fn list_installed_versions(&self, tool_id: &str) -> AppResult<Vec<InstalledVersion>> {
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT tool_id, version, install_path, executable_path, source, is_active, installed_at, size_bytes, sha256
                     FROM installed_versions
                     WHERE tool_id = ?1
                     ORDER BY is_active DESC, id DESC",
                )
                .map_err(|e| AppError::storage("Failed to prepare installed_versions query", e))?;

            let rows = stmt
                .query_map(params![tool_id], |row| {
                    let source_str: String = row.get(4)?;
                    let size_i64: i64 = row.get(7)?;
                    Ok(InstalledVersion {
                        tool_id: row.get(0)?,
                        version: row.get(1)?,
                        install_path: row.get(2)?,
                        executable_path: row.get(3)?,
                        source: InstallSource::parse(&source_str),
                        is_active: row.get::<_, i64>(5)? != 0,
                        installed_at: row.get(6)?,
                        size_bytes: u64::try_from(size_i64).unwrap_or(0),
                        sha256: row.get(8)?,
                        code_signed: None,
                    })
                })
                .map_err(|e| AppError::storage("Failed to execute installed_versions query", e))?;

            let mut out = Vec::new();
            for row in rows {
                out.push(
                    row.map_err(|e| AppError::storage("Failed to decode installed version", e))?,
                );
            }
            Ok(out)
        })
    }

    pub fn upsert_installed_version(&self, inst: &InstalledVersion) -> AppResult<()> {
        let size_i64 = i64::try_from(inst.size_bytes).unwrap_or(i64::MAX);
        self.with_conn(|conn| {
            if inst.is_active {
                conn.execute(
                    "UPDATE installed_versions SET is_active = 0 WHERE tool_id = ?1",
                    params![inst.tool_id],
                )
                .map_err(|e| AppError::storage("Failed to clear active flag", e))?;
            }
            conn.execute(
                "INSERT INTO installed_versions (tool_id, version, install_path, executable_path, source, is_active, installed_at, size_bytes, sha256)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(tool_id, version, install_path) DO UPDATE SET
                   executable_path = excluded.executable_path,
                   source = excluded.source,
                   is_active = excluded.is_active,
                   installed_at = excluded.installed_at,
                   size_bytes = excluded.size_bytes,
                   sha256 = excluded.sha256",
                params![
                    inst.tool_id,
                    inst.version,
                    inst.install_path,
                    inst.executable_path,
                    inst.source.as_str(),
                    i64::from(inst.is_active),
                    inst.installed_at,
                    size_i64,
                    inst.sha256
                ],
            )
            .map_err(|e| AppError::storage("Failed to upsert installed version", e))?;
            Ok(())
        })
    }

    pub fn set_active_installed_version(&self, tool_id: &str, version: &str) -> AppResult<()> {
        self.with_conn(|conn| {
            conn.execute(
                "UPDATE installed_versions SET is_active = CASE WHEN version = ?2 THEN 1 ELSE 0 END WHERE tool_id = ?1",
                params![tool_id, version],
            )
            .map_err(|e| AppError::storage("Failed to switch active version", e))?;
            Ok(())
        })
    }

    pub fn delete_installed_version(&self, tool_id: &str, version: &str) -> AppResult<()> {
        self.with_conn(|conn| {
            conn.execute(
                "DELETE FROM installed_versions WHERE tool_id = ?1 AND version = ?2",
                params![tool_id, version],
            )
            .map_err(|e| AppError::storage("Failed to delete installed version", e))?;
            Ok(())
        })
    }

    pub fn get_release_cache(&self, repo: &str) -> AppResult<Option<CachedRepoReleases>> {
        self.with_conn(|conn| {
            let row = conn
                .query_row(
                    "SELECT repo, etag, payload_json, fetched_at, last_status FROM release_cache WHERE repo = ?1",
                    params![repo],
                    |row| {
                        Ok((
                            row.get::<_, String>(0)?,
                            row.get::<_, Option<String>>(1)?,
                            row.get::<_, String>(2)?,
                            row.get::<_, String>(3)?,
                            row.get::<_, i64>(4)?,
                        ))
                    },
                )
                .optional()
                .map_err(|e| AppError::storage("Failed to read release_cache", e))?;

            match row {
                Some((repo, etag, payload_json, fetched_at, status_i64)) => {
                    let releases = serde_json::from_str::<Vec<GithubRelease>>(&payload_json)
                        .unwrap_or_default();
                    Ok(Some(CachedRepoReleases {
                        repo,
                        etag,
                        releases,
                        fetched_at,
                        last_status: u16::try_from(status_i64).unwrap_or(200),
                    }))
                }
                None => Ok(None),
            }
        })
    }

    pub fn upsert_release_cache(
        &self,
        repo: &str,
        etag: Option<&str>,
        payload_json: &str,
        status: u16,
    ) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO release_cache (repo, etag, payload_json, fetched_at, last_status)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(repo) DO UPDATE SET
                   etag = excluded.etag,
                   payload_json = excluded.payload_json,
                   fetched_at = excluded.fetched_at,
                   last_status = excluded.last_status",
                params![repo, etag, payload_json, now, i64::from(status)],
            )
            .map_err(|e| AppError::storage("Failed to upsert release_cache", e))?;
            Ok(())
        })
    }

    pub fn touch_release_cache(&self, repo: &str, status: u16) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        self.with_conn(|conn| {
            conn.execute(
                "UPDATE release_cache SET fetched_at = ?2, last_status = ?3 WHERE repo = ?1",
                params![repo, now, i64::from(status)],
            )
            .map_err(|e| AppError::storage("Failed to update release_cache timestamp", e))?;
            Ok(())
        })
    }

    pub fn save_rate_limit(&self, info: &RateLimitInfo) -> AppResult<()> {
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO github_rate_limit (id, limit_total, remaining, reset_at, authenticated)
                 VALUES (1, ?1, ?2, ?3, ?4)
                 ON CONFLICT(id) DO UPDATE SET
                   limit_total = excluded.limit_total,
                   remaining = excluded.remaining,
                   reset_at = excluded.reset_at,
                   authenticated = excluded.authenticated",
                params![
                    i64::from(info.limit_total),
                    i64::from(info.remaining),
                    info.reset_at,
                    i64::from(info.authenticated)
                ],
            )
            .map_err(|e| AppError::storage("Failed to save rate limit", e))?;
            Ok(())
        })
    }

    pub fn get_rate_limit(&self) -> AppResult<Option<RateLimitInfo>> {
        self.with_conn(|conn| {
            conn.query_row(
                "SELECT limit_total, remaining, reset_at, authenticated FROM github_rate_limit WHERE id = 1",
                [],
                |row| {
                    Ok(RateLimitInfo {
                        limit_total: u32::try_from(row.get::<_, i64>(0)?).unwrap_or(60),
                        remaining: u32::try_from(row.get::<_, i64>(1)?).unwrap_or(0),
                        reset_at: row.get(2)?,
                        authenticated: row.get::<_, i64>(3)? != 0,
                    })
                },
            )
            .optional()
            .map_err(|e| AppError::storage("Failed to query rate limit", e))
        })
    }

    pub fn list_project_roots(&self) -> AppResult<Vec<ProjectRoot>> {
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare("SELECT id, path, max_depth, enabled, created_at FROM project_roots ORDER BY id ASC")
                .map_err(|e| AppError::storage("Failed to prepare project_roots query", e))?;
            let rows = stmt
                .query_map([], |row| {
                    Ok(ProjectRoot {
                        id: row.get(0)?,
                        path: row.get(1)?,
                        max_depth: u8::try_from(row.get::<_, i64>(2)?).unwrap_or(2),
                        enabled: row.get::<_, i64>(3)? != 0,
                        created_at: row.get(4)?,
                    })
                })
                .map_err(|e| AppError::storage("Failed to execute project_roots query", e))?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row.map_err(|e| AppError::storage("Failed to decode project_root", e))?);
            }
            Ok(out)
        })
    }

    pub fn add_project_root(&self, path: &str, max_depth: u8) -> AppResult<ProjectRoot> {
        let now = Utc::now().to_rfc3339();
        let depth = i64::from(max_depth.clamp(1, 4));
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO project_roots (path, max_depth, enabled, created_at)
                 VALUES (?1, ?2, 1, ?3)
                 ON CONFLICT(path) DO UPDATE SET max_depth = excluded.max_depth, enabled = 1",
                params![path, depth, now],
            )
            .map_err(|e| AppError::storage("Failed to add project root", e))?;
            conn.query_row(
                "SELECT id, path, max_depth, enabled, created_at FROM project_roots WHERE path = ?1",
                params![path],
                |row| {
                    Ok(ProjectRoot {
                        id: row.get(0)?,
                        path: row.get(1)?,
                        max_depth: u8::try_from(row.get::<_, i64>(2)?).unwrap_or(2),
                        enabled: row.get::<_, i64>(3)? != 0,
                        created_at: row.get(4)?,
                    })
                },
            )
            .map_err(|e| AppError::storage("Failed to fetch added project root", e))
        })
    }

    pub fn remove_project_root(&self, id: i64) -> AppResult<()> {
        self.with_conn(|conn| {
            conn.execute("DELETE FROM project_roots WHERE id = ?1", params![id])
                .map_err(|e| AppError::storage("Failed to remove project root", e))?;
            Ok(())
        })
    }

    pub fn list_project_preferences(&self) -> AppResult<Vec<ProjectPreference>> {
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT canonical_path, pinned, preferred_tool_id, hidden, last_opened_via_tc, custom_label
                     FROM project_preferences",
                )
                .map_err(|e| AppError::storage("Failed to prepare project_preferences", e))?;
            let rows = stmt
                .query_map([], |row| {
                    Ok(ProjectPreference {
                        canonical_path: row.get(0)?,
                        pinned: row.get::<_, i64>(1)? != 0,
                        preferred_tool_id: row.get(2)?,
                        hidden: row.get::<_, i64>(3)? != 0,
                        last_opened_via_tc: row.get(4)?,
                        custom_label: row.get(5)?,
                    })
                })
                .map_err(|e| AppError::storage("Failed to query project_preferences", e))?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row.map_err(|e| AppError::storage("Failed to decode project pref", e))?);
            }
            Ok(out)
        })
    }

    pub fn get_project_preference(&self, canonical_path: &str) -> AppResult<ProjectPreference> {
        self.with_conn(|conn| {
            let found = conn
                .query_row(
                    "SELECT canonical_path, pinned, preferred_tool_id, hidden, last_opened_via_tc, custom_label
                     FROM project_preferences WHERE canonical_path = ?1",
                    params![canonical_path],
                    |row| {
                        Ok(ProjectPreference {
                            canonical_path: row.get(0)?,
                            pinned: row.get::<_, i64>(1)? != 0,
                            preferred_tool_id: row.get(2)?,
                            hidden: row.get::<_, i64>(3)? != 0,
                            last_opened_via_tc: row.get(4)?,
                            custom_label: row.get(5)?,
                        })
                    },
                )
                .optional()
                .map_err(|e| AppError::storage("Failed to get project preference", e))?;
            Ok(found.unwrap_or_else(|| ProjectPreference::default_for(canonical_path)))
        })
    }

    pub fn upsert_project_preference(&self, pref: &ProjectPreference) -> AppResult<()> {
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO project_preferences (canonical_path, pinned, preferred_tool_id, hidden, last_opened_via_tc, custom_label)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(canonical_path) DO UPDATE SET
                   pinned = excluded.pinned,
                   preferred_tool_id = excluded.preferred_tool_id,
                   hidden = excluded.hidden,
                   last_opened_via_tc = excluded.last_opened_via_tc,
                   custom_label = excluded.custom_label",
                params![
                    pref.canonical_path,
                    i64::from(pref.pinned),
                    pref.preferred_tool_id,
                    i64::from(pref.hidden),
                    pref.last_opened_via_tc,
                    pref.custom_label
                ],
            )
            .map_err(|e| AppError::storage("Failed to upsert project preference", e))?;
            Ok(())
        })
    }

    pub fn was_release_notified(&self, tool_id: &str, version: &str) -> AppResult<bool> {
        self.with_conn(|conn| {
            let exists: Option<i64> = conn
                .query_row(
                    "SELECT 1 FROM notified_releases WHERE tool_id = ?1 AND version = ?2",
                    params![tool_id, version],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| AppError::storage("Failed to query notified_releases", e))?;
            Ok(exists.is_some())
        })
    }

    pub fn mark_release_notified(&self, tool_id: &str, version: &str) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        self.with_conn(|conn| {
            conn.execute(
                "INSERT OR IGNORE INTO notified_releases (tool_id, version, notified_at) VALUES (?1, ?2, ?3)",
                params![tool_id, version, now],
            )
            .map_err(|e| AppError::storage("Failed to mark release notified", e))?;
            Ok(())
        })
    }

    pub fn query_events(
        &self,
        level: Option<&str>,
        tool_id: Option<&str>,
        search: Option<&str>,
        limit: u32,
        offset: u32,
    ) -> AppResult<Vec<ActivityEvent>> {
        let safe_limit = i64::from(limit.clamp(1, 500));
        let safe_offset = i64::from(offset);
        let search_like = search
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| format!("%{}%", s.to_lowercase()));

        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT id, ts, level, kind, tool_id, title, detail
                     FROM activity_events
                     WHERE (?1 IS NULL OR level = ?1)
                       AND (?2 IS NULL OR tool_id = ?2)
                       AND (?3 IS NULL OR LOWER(title) LIKE ?3 OR LOWER(COALESCE(detail, '')) LIKE ?3)
                     ORDER BY id DESC
                     LIMIT ?4 OFFSET ?5",
                )
                .map_err(|e| AppError::storage("Failed to prepare activity filter query", e))?;

            let rows = stmt
                .query_map(
                    params![level, tool_id, search_like, safe_limit, safe_offset],
                    |row| {
                        let level_str: String = row.get(2)?;
                        Ok(ActivityEvent {
                            id: row.get(0)?,
                            ts: row.get(1)?,
                            level: ActivityLevel::parse(&level_str),
                            kind: row.get(3)?,
                            tool_id: row.get(4)?,
                            title: row.get(5)?,
                            detail: row.get(6)?,
                        })
                    },
                )
                .map_err(|e| AppError::storage("Failed to execute activity filter query", e))?;

            let mut out = Vec::new();
            for row in rows {
                out.push(row.map_err(|e| AppError::storage("Failed to decode activity row", e))?);
            }
            Ok(out)
        })
    }

    pub fn prune_events_older_than(&self, days: u32) -> AppResult<u64> {
        let cutoff = (Utc::now() - chrono::Duration::days(i64::from(days))).to_rfc3339();
        self.with_conn(|conn| {
            let deleted = conn
                .execute("DELETE FROM activity_events WHERE ts < ?1", params![cutoff])
                .map_err(|e| AppError::storage("Failed to prune activity events", e))?;
            Ok(deleted as u64)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn migrations_are_idempotent_on_reopen() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir failed", e))?;
        let db_path = dir.path().join("tc.sqlite");

        let s1 = Storage::open(&db_path)?;
        assert_eq!(s1.schema_version()?, 6);
        s1.save_settings_json(r#"{"theme":"dark"}"#)?;

        let s2 = Storage::open(&db_path)?;
        assert_eq!(s2.schema_version()?, 6);
        assert_eq!(
            s2.get_settings_json()?.as_deref(),
            Some(r#"{"theme":"dark"}"#)
        );
        Ok(())
    }

    #[test]
    fn records_and_lists_activity_events_newest_first() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        storage.record_event(&NewActivityEvent {
            level: ActivityLevel::Info,
            kind: "app_started".to_string(),
            tool_id: None,
            title: "Tool Commander gestartet".to_string(),
            detail: None,
        })?;
        storage.record_event(&NewActivityEvent {
            level: ActivityLevel::Success,
            kind: "settings_saved".to_string(),
            tool_id: Some("editlicious".to_string()),
            title: "Einstellungen gespeichert".to_string(),
            detail: Some("theme=dark".to_string()),
        })?;

        let events = storage.list_events(10, 0)?;
        assert_eq!(events.len(), 2);
        assert_eq!(events[0].kind, "settings_saved");
        assert_eq!(events[0].level, ActivityLevel::Success);
        assert_eq!(events[1].kind, "app_started");
        Ok(())
    }

    #[test]
    fn roundtrips_tool_preferences_and_installed_versions() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        let mut pref = storage.get_tool_preference("editlicious")?;
        assert!(!pref.pinned);

        pref.pinned = true;
        pref.channel = ReleaseChannel::Prerelease;
        storage.upsert_tool_preference(&pref)?;

        let loaded = storage.get_tool_preference("editlicious")?;
        assert!(loaded.pinned);
        assert_eq!(loaded.channel, ReleaseChannel::Prerelease);

        storage.upsert_installed_version(&InstalledVersion {
            tool_id: "editlicious".to_string(),
            version: "1.3.0".to_string(),
            install_path: "/tmp/editlicious.app".to_string(),
            executable_path: "/tmp/editlicious.app/Contents/MacOS/editlicious".to_string(),
            source: InstallSource::Managed,
            is_active: true,
            installed_at: "2026-12-07T12:00:00Z".to_string(),
            size_bytes: 12_345,
            sha256: Some("abc".to_string()),
            code_signed: None,
        })?;

        let versions = storage.list_installed_versions("editlicious")?;
        assert_eq!(versions.len(), 1);
        assert_eq!(versions[0].version, "1.3.0");
        Ok(())
    }
}

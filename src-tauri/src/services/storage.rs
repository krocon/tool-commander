use std::path::Path;
use std::sync::{Arc, Mutex};

use chrono::Utc;
use rusqlite::{Connection, OptionalExtension, params};

use crate::error::{AppError, AppResult};
use crate::models::activity::{ActivityEvent, ActivityLevel, NewActivityEvent};

const SETTINGS_KEY: &str = "app_settings";

const MIGRATIONS: &[(i32, &str)] = &[(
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
)];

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
        assert_eq!(s1.schema_version()?, 1);
        s1.save_settings_json(r#"{"theme":"dark"}"#)?;

        let s2 = Storage::open(&db_path)?;
        assert_eq!(s2.schema_version()?, 1);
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
}

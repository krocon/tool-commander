use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::error::AppResult;
use crate::models::activity::ActivityEvent;
use crate::models::release::RateLimitInfo;
use crate::services::shell_script_service::inspect_scripts_dir;
use crate::services::storage::Storage;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagedPathHealth {
    pub label: String,
    pub path: String,
    pub exists: bool,
    pub writable: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemDiagnostics {
    pub app_version: String,
    pub os: String,
    pub arch: String,
    pub sqlite_schema_version: i32,
    pub db_size_bytes: u64,
    pub github_rate_limit: Option<RateLimitInfo>,
    pub github_token_configured: bool,
    pub managed_paths: Vec<ManagedPathHealth>,
    pub shell_dir_in_path: bool,
    pub recent_errors: Vec<ActivityEvent>,
}

fn is_token_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.')
}

fn redact_prefix(input: &str, prefix: &str, replacement: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(pos) = rest.find(prefix) {
        out.push_str(&rest[..pos]);
        let after = &rest[pos + prefix.len()..];
        let token_len = after.bytes().take_while(|b| is_token_char(*b)).count();
        if token_len >= 4 {
            out.push_str(replacement);
            rest = &after[token_len..];
        } else {
            out.push_str(prefix);
            rest = after;
        }
    }
    out.push_str(rest);
    out
}

pub fn redact_secrets(input: &str) -> String {
    let mut s = input.to_string();
    for prefix in ["github_pat_", "ghp_", "gho_", "ghu_", "ghs_", "ghr_"] {
        s = redact_prefix(&s, prefix, "[REDACTED_TOKEN]");
    }
    for bearer in ["Bearer ", "bearer "] {
        s = redact_prefix(&s, bearer, "Bearer [REDACTED]");
    }
    s
}

pub fn anonymize_home_path(input: &str, home_dir: Option<&str>) -> String {
    let Some(home) = home_dir.filter(|h| !h.is_empty()) else {
        return input.to_string();
    };
    input.replace(home, "~")
}

fn probe_dir(label: &str, path: &Path) -> ManagedPathHealth {
    let exists = path.exists();
    let writable = if exists {
        let probe = path.join(".tc-diag-write-test");
        if std::fs::write(&probe, b"ok").is_ok() {
            let _ = std::fs::remove_file(&probe);
            true
        } else {
            false
        }
    } else if let Some(parent) = path.parent() {
        parent.exists()
    } else {
        false
    };

    ManagedPathHealth {
        label: label.to_string(),
        path: path.to_string_lossy().into_owned(),
        exists,
        writable,
    }
}

#[allow(clippy::too_many_arguments)]
pub fn collect_diagnostics(
    storage: &Storage,
    app_data_dir: &Path,
    db_path: &Path,
    install_root: &Path,
    download_cache_dir: &Path,
    shell_scripts_dir: &Path,
    github_token_configured: bool,
) -> AppResult<SystemDiagnostics> {
    let sqlite_schema_version = storage.schema_version()?;
    let db_size_bytes = std::fs::metadata(db_path).map(|m| m.len()).unwrap_or(0);
    let github_rate_limit = storage.get_rate_limit()?;
    let shell_status = inspect_scripts_dir(shell_scripts_dir, false);
    let mut recent_errors = storage.query_events(Some("error"), None, None, 10, 0)?;
    for ev in &mut recent_errors {
        ev.title = redact_secrets(&ev.title);
        ev.detail = ev.detail.as_deref().map(redact_secrets);
    }

    let managed_paths = vec![
        probe_dir("App-Daten", app_data_dir),
        probe_dir("Installationsordner", install_root),
        probe_dir("Download-Cache", download_cache_dir),
        probe_dir("Shell-Scripts", shell_scripts_dir),
    ];

    Ok(SystemDiagnostics {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        sqlite_schema_version,
        db_size_bytes,
        github_rate_limit,
        github_token_configured,
        managed_paths,
        shell_dir_in_path: shell_status.in_path,
        recent_errors,
    })
}

pub fn format_diagnostics_markdown(
    diag: &SystemDiagnostics,
    anonymize_home: bool,
    home_dir: Option<&str>,
) -> String {
    let mut md = String::new();
    md.push_str("# Tool Commander – System-Diagnose\n\n");
    md.push_str(&format!("- **Version:** v{}\n", diag.app_version));
    md.push_str(&format!("- **Plattform:** {}/{}\n", diag.os, diag.arch));
    md.push_str(&format!(
        "- **SQLite-Schema:** v{} ({} Bytes)\n",
        diag.sqlite_schema_version, diag.db_size_bytes
    ));
    md.push_str(&format!(
        "- **GitHub-Token:** {}\n",
        if diag.github_token_configured {
            "Konfiguriert (OS-Schlüsselbund)"
        } else {
            "Nicht konfiguriert"
        }
    ));
    if let Some(ref rl) = diag.github_rate_limit {
        md.push_str(&format!(
            "- **GitHub-Rate-Limit:** {}/{} (Reset: {})\n",
            rl.remaining, rl.limit_total, rl.reset_at
        ));
    }
    md.push_str(&format!(
        "- **Shell-Scripts im PATH:** {}\n\n",
        if diag.shell_dir_in_path { "Ja" } else { "Nein" }
    ));

    md.push_str("## Verwaltete Verzeichnisse\n");
    for p in &diag.managed_paths {
        md.push_str(&format!(
            "- **{}:** `{}` (existiert: {}, schreibbar: {})\n",
            p.label, p.path, p.exists, p.writable
        ));
    }

    if !diag.recent_errors.is_empty() {
        md.push_str("\n## Letzte Fehler\n");
        for ev in &diag.recent_errors {
            let detail = ev.detail.as_deref().unwrap_or("");
            md.push_str(&format!("- [{}] {} {}\n", ev.ts, ev.title, detail));
        }
    }

    let redacted = redact_secrets(&md);
    if anonymize_home {
        anonymize_home_path(&redacted, home_dir)
    } else {
        redacted
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redacts_github_tokens_and_bearer_headers_and_anonymizes_home() {
        let raw = "Error with ghp_abc123XYZ987 and github_pat_11AAA_bbbCCC and Authorization: Bearer super_secret_token_99 in /Users/marckronberg/Library/App";
        let clean = redact_secrets(raw);
        assert!(!clean.contains("ghp_abc123XYZ987"));
        assert!(!clean.contains("github_pat_11AAA_bbbCCC"));
        assert!(!clean.contains("super_secret_token_99"));
        assert!(clean.contains("[REDACTED_TOKEN]"));
        assert!(clean.contains("Bearer [REDACTED]"));

        let anon = anonymize_home_path(&clean, Some("/Users/marckronberg"));
        assert!(!anon.contains("marckronberg"));
        assert!(anon.contains("~/Library/App"));
    }
}

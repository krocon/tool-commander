use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::error::AppResult;
use crate::models::project::{ProjectEntry, ProjectKind, ProjectPreference};
use crate::services::storage::Storage;

const SKIP_DIRS: &[&str] = &[
    ".git",
    "node_modules",
    "target",
    "dist",
    "build",
    "Library",
    ".cargo",
    ".venv",
    ".angular",
    ".next",
    "vendor",
];

const MAX_DIRS_PER_ROOT: usize = 5_000;

#[derive(Debug, Clone)]
struct DiscoveredProject {
    path: PathBuf,
    kind: ProjectKind,
    git_branch: Option<String>,
    source_tool_id: Option<String>,
    last_accessed_at: Option<String>,
}

pub fn read_git_branch(repo_dir: &Path) -> Option<String> {
    let dot_git = repo_dir.join(".git");
    let head_path = if dot_git.is_dir() {
        dot_git.join("HEAD")
    } else if dot_git.is_file() {
        let content = std::fs::read_to_string(&dot_git).ok()?;
        let gitdir = content.trim().strip_prefix("gitdir:")?.trim();
        let resolved = if Path::new(gitdir).is_absolute() {
            PathBuf::from(gitdir)
        } else {
            repo_dir.join(gitdir)
        };
        resolved.join("HEAD")
    } else {
        return None;
    };

    let head = std::fs::read_to_string(head_path).ok()?;
    let trimmed = head.trim();
    if let Some(branch) = trimmed.strip_prefix("ref: refs/heads/") {
        Some(branch.to_string())
    } else if trimmed.len() >= 7 {
        Some(trimmed[..7].to_string())
    } else {
        None
    }
}

pub fn scan_git_repos_in_root(root: &Path, max_depth: u8) -> Vec<(PathBuf, Option<String>)> {
    if !root.is_dir() {
        return Vec::new();
    }
    let depth_limit = usize::from(max_depth.clamp(1, 4));
    let mut found = Vec::new();
    let mut visited = 0usize;
    let mut stack: Vec<(PathBuf, usize)> = vec![(root.to_path_buf(), 0)];

    while let Some((dir, depth)) = stack.pop() {
        visited += 1;
        if visited > MAX_DIRS_PER_ROOT {
            break;
        }
        if dir.join(".git").exists() {
            found.push((dir.clone(), read_git_branch(&dir)));
            continue;
        }
        if depth >= depth_limit {
            continue;
        }
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if !ft.is_dir() || ft.is_symlink() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') || SKIP_DIRS.contains(&name.as_str()) {
                continue;
            }
            stack.push((path, depth + 1));
        }
    }

    found
}

fn extract_paths_from_value(val: &Value, out: &mut Vec<PathBuf>) {
    match val {
        Value::String(s) => {
            if s.starts_with('/') || (s.len() > 2 && s.as_bytes()[1] == b':') {
                out.push(PathBuf::from(s));
            }
        }
        Value::Array(arr) => {
            for item in arr {
                extract_paths_from_value(item, out);
            }
        }
        Value::Object(map) => {
            for key in [
                "path", "root", "rootPath", "dir", "folder", "filePath", "uri",
            ] {
                if let Some(Value::String(s)) = map.get(key) {
                    let cleaned = s.strip_prefix("file://").unwrap_or(s);
                    if cleaned.starts_with('/')
                        || (cleaned.len() > 2 && cleaned.as_bytes()[1] == b':')
                    {
                        out.push(PathBuf::from(cleaned));
                    }
                }
            }
        }
        _ => {}
    }
}

pub fn read_app_recents(app_support_base: &Path) -> Vec<(String, PathBuf)> {
    let sources: &[(&str, &str, &[&str])] = &[
        (
            "dev-commander",
            "dev-commander/workspace.json",
            &["openProjects", "recentProjects"],
        ),
        (
            "editlicious",
            "io.github.krocon.editlicious/session.json",
            &["recent", "files"],
        ),
        (
            "app-iconic",
            "io.github.krocon.appiconic/recent.json",
            &["files"],
        ),
        (
            "files-and-folders",
            "io.github.krocon.filesandfolders/session.json",
            &["favorites", "recent"],
        ),
    ];

    let mut collected = Vec::new();
    for (tool_id, rel_file, keys) in sources {
        let full = app_support_base.join(rel_file);
        let Ok(raw) = std::fs::read_to_string(&full) else {
            continue;
        };
        let Ok(json) = serde_json::from_str::<Value>(&raw) else {
            continue;
        };
        let mut paths = Vec::new();
        for key in *keys {
            if let Some(section) = json.get(*key) {
                extract_paths_from_value(section, &mut paths);
            }
        }
        for p in paths {
            if p.exists() {
                collected.push(((*tool_id).to_string(), p));
            }
        }
    }
    collected
}

pub fn infer_default_tool(path: &Path, kind: ProjectKind, source_tools: &[String]) -> String {
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        match ext.to_ascii_lowercase().as_str() {
            "icon" => return "app-iconic".to_string(),
            "log" => return "log-commander".to_string(),
            "sql" | "sqlite" | "sqlite3" | "db" => return "schema-commander".to_string(),
            _ => {}
        }
    }
    if let Some(first) = source_tools.first() {
        return first.clone();
    }
    match kind {
        ProjectKind::GitRepo | ProjectKind::Workspace => "dev-commander".to_string(),
        ProjectKind::IconBundle => "app-iconic".to_string(),
        ProjectKind::File => "editlicious".to_string(),
        ProjectKind::Folder => "files-and-folders".to_string(),
    }
}

fn classify_path(path: &Path, has_git: bool) -> ProjectKind {
    if path.extension().and_then(|e| e.to_str()) == Some("icon") {
        ProjectKind::IconBundle
    } else if has_git {
        ProjectKind::GitRepo
    } else if path.is_file() {
        ProjectKind::File
    } else {
        ProjectKind::Folder
    }
}

pub struct ProjectsService;

impl ProjectsService {
    pub fn list_projects(
        storage: &Storage,
        app_support_base: Option<&Path>,
    ) -> AppResult<Vec<ProjectEntry>> {
        let roots = storage.list_project_roots()?;
        let prefs: HashMap<String, ProjectPreference> = storage
            .list_project_preferences()?
            .into_iter()
            .map(|p| (p.canonical_path.clone(), p))
            .collect();

        let mut merged: BTreeMap<String, DiscoveredProject> = BTreeMap::new();

        // 1. Scan configured Git project roots
        for root in roots.into_iter().filter(|r| r.enabled) {
            for (repo_path, branch) in scan_git_repos_in_root(Path::new(&root.path), root.max_depth)
            {
                let canon = std::fs::canonicalize(&repo_path).unwrap_or(repo_path);
                let key = canon.to_string_lossy().into_owned();
                merged.entry(key).or_insert(DiscoveredProject {
                    path: canon,
                    kind: ProjectKind::GitRepo,
                    git_branch: branch,
                    source_tool_id: None,
                    last_accessed_at: None,
                });
            }
        }

        // 2. Read app recent files/workspaces
        let mut source_map: HashMap<String, Vec<String>> = HashMap::new();
        if let Some(base) = app_support_base {
            for (tool_id, path) in read_app_recents(base) {
                let canon = std::fs::canonicalize(&path).unwrap_or(path);
                let key = canon.to_string_lossy().into_owned();
                let list = source_map.entry(key.clone()).or_default();
                if !list.contains(&tool_id) {
                    list.push(tool_id.clone());
                }
                let branch = if canon.is_dir() {
                    read_git_branch(&canon)
                } else {
                    None
                };
                let kind = classify_path(&canon, branch.is_some());
                merged.entry(key).or_insert(DiscoveredProject {
                    path: canon,
                    kind,
                    git_branch: branch,
                    source_tool_id: Some(tool_id),
                    last_accessed_at: None,
                });
            }
        }

        let mut entries = Vec::with_capacity(merged.len());
        for (canon_key, disc) in merged {
            let pref = prefs.get(&canon_key);
            if pref.is_some_and(|p| p.hidden) {
                continue;
            }
            let sources = source_map
                .remove(&canon_key)
                .unwrap_or_else(|| disc.source_tool_id.into_iter().collect());
            let default_tool_id = pref
                .and_then(|p| p.preferred_tool_id.clone())
                .unwrap_or_else(|| infer_default_tool(&disc.path, disc.kind, &sources));
            let name = pref
                .and_then(|p| p.custom_label.clone())
                .or_else(|| {
                    disc.path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .map(ToString::to_string)
                })
                .unwrap_or_else(|| canon_key.clone());

            entries.push(ProjectEntry {
                path: canon_key,
                name,
                kind: disc.kind,
                git_branch: disc.git_branch,
                source_tool_ids: sources,
                default_tool_id,
                pinned: pref.is_some_and(|p| p.pinned),
                last_accessed_at: pref
                    .and_then(|p| p.last_opened_via_tc.clone())
                    .or(disc.last_accessed_at),
            });
        }

        entries.sort_by(|a, b| {
            b.pinned
                .cmp(&a.pinned)
                .then_with(|| b.last_accessed_at.cmp(&a.last_accessed_at))
                .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
        });

        Ok(entries)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::AppError;
    use tempfile::tempdir;

    #[test]
    fn scans_git_repos_reads_branch_and_merges_app_recents() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let repos_root = dir.path().join("dev");
        let repo_a = repos_root.join("alpha-app");
        std::fs::create_dir_all(repo_a.join(".git")).map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::write(repo_a.join(".git/HEAD"), "ref: refs/heads/feat/toolbox\n")
            .map_err(|e| AppError::internal("write head", e))?;

        let app_support = dir.path().join("app-support");
        std::fs::create_dir_all(app_support.join("dev-commander"))
            .map_err(|e| AppError::internal("mkdir", e))?;
        let ws_json = serde_json::json!({
            "recentProjects": [{ "path": repo_a.to_string_lossy() }]
        });
        std::fs::write(
            app_support.join("dev-commander/workspace.json"),
            ws_json.to_string(),
        )
        .map_err(|e| AppError::internal("write ws", e))?;

        // Also test corrupt JSON does not fail
        std::fs::create_dir_all(app_support.join("io.github.krocon.editlicious"))
            .map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::write(
            app_support.join("io.github.krocon.editlicious/session.json"),
            "{not valid json",
        )
        .map_err(|e| AppError::internal("write bad json", e))?;

        let storage = Storage::open_in_memory()?;
        storage.add_project_root(&repos_root.to_string_lossy(), 2)?;

        let projects = ProjectsService::list_projects(&storage, Some(&app_support))?;
        assert_eq!(projects.len(), 1);
        assert_eq!(projects[0].name, "alpha-app");
        assert_eq!(projects[0].git_branch.as_deref(), Some("feat/toolbox"));
        assert_eq!(projects[0].default_tool_id, "dev-commander");
        assert_eq!(projects[0].source_tool_ids, vec!["dev-commander"]);
        Ok(())
    }
}

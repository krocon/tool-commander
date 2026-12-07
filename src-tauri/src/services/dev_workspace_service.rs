use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::models::catalog::CatalogTool;
use crate::models::developer::{DevWorkspaceBinding, DevWorkspaceInfo};
use crate::services::projects_service::read_git_branch;
use crate::services::version_resolver::parse_semver;

pub fn read_package_json_version(repo_path: &Path) -> Option<String> {
    let raw = std::fs::read_to_string(repo_path.join("package.json")).ok()?;
    let json = serde_json::from_str::<Value>(&raw).ok()?;
    json.get("version")
        .and_then(Value::as_str)
        .map(ToString::to_string)
}

pub fn find_local_release_bundle(tool: &CatalogTool, repo_path: &Path) -> Option<PathBuf> {
    let candidates = [
        repo_path
            .join("src-tauri/target/release/bundle/macos")
            .join(&tool.mac_app_name),
        repo_path
            .join("src-tauri/target/universal-apple-darwin/release/bundle/macos")
            .join(&tool.mac_app_name),
        repo_path
            .join("target/release/bundle/macos")
            .join(&tool.mac_app_name),
        repo_path
            .join("target/universal-apple-darwin/release/bundle/macos")
            .join(&tool.mac_app_name),
    ];
    candidates.into_iter().find(|p| p.exists())
}

pub fn inspect_local_repo(
    tool: &CatalogTool,
    repo_path: &Path,
    latest_release_version: Option<&str>,
) -> Option<DevWorkspaceInfo> {
    if !repo_path.is_dir() {
        return None;
    }
    let branch = read_git_branch(repo_path);
    let local_version = read_package_json_version(repo_path);
    let local_bundle_path =
        find_local_release_bundle(tool, repo_path).map(|p| p.to_string_lossy().into_owned());

    let local_ahead_of_release = match (local_version.as_deref(), latest_release_version) {
        (Some(loc), Some(rel)) => match (parse_semver(loc), parse_semver(rel)) {
            (Some(l), Some(r)) => l > r,
            _ => false,
        },
        (Some(_), None) => true,
        _ => false,
    };

    Some(DevWorkspaceInfo {
        tool_id: tool.id.clone(),
        repo_path: repo_path.to_string_lossy().into_owned(),
        branch,
        local_version,
        local_bundle_path,
        local_ahead_of_release,
    })
}

pub fn auto_detect_local_repos(
    base_dir: &Path,
    catalog: &[CatalogTool],
) -> Vec<DevWorkspaceBinding> {
    if !base_dir.is_dir() {
        return Vec::new();
    }
    let mut bindings = Vec::new();
    for tool in catalog {
        if tool.parent_tool_id.is_some() {
            continue;
        }
        let candidate = base_dir.join(&tool.github_repo);
        if candidate.is_dir()
            && (candidate.join(".git").exists() || candidate.join("package.json").is_file())
        {
            bindings.push(DevWorkspaceBinding {
                tool_id: tool.id.clone(),
                repo_path: candidate.to_string_lossy().into_owned(),
            });
        }
    }
    bindings
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::{AppError, AppResult};
    use crate::services::catalog_service::CatalogService;
    use tempfile::tempdir;

    #[test]
    fn detects_local_repos_reads_branch_and_compares_version() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let app_iconic = dir.path().join("app-iconic");
        std::fs::create_dir_all(app_iconic.join(".git"))
            .map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::write(app_iconic.join(".git/HEAD"), "ref: refs/heads/main\n")
            .map_err(|e| AppError::internal("head", e))?;
        std::fs::write(
            app_iconic.join("package.json"),
            r#"{"name":"app-iconic","version":"0.1.0"}"#,
        )
        .map_err(|e| AppError::internal("pkg", e))?;

        let catalog = CatalogService::builtin_tools()?;
        let detected = auto_detect_local_repos(dir.path(), &catalog);
        assert_eq!(detected.len(), 1);
        assert_eq!(detected[0].tool_id, "app-iconic");

        let tool = CatalogService::find_builtin("app-iconic")?;
        let info = inspect_local_repo(&tool, &app_iconic, None)
            .ok_or_else(|| AppError::invalid_input("expected dev info"))?;
        assert_eq!(info.branch.as_deref(), Some("main"));
        assert_eq!(info.local_version.as_deref(), Some("0.1.0"));
        assert!(info.local_ahead_of_release);
        Ok(())
    }
}

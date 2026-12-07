use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellScriptConflict {
    pub alias: String,
    pub existing_path: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellSyncReport {
    pub written: Vec<String>,
    pub removed: Vec<String>,
    pub conflicts: Vec<ShellScriptConflict>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellScriptsStatus {
    pub enabled: bool,
    pub dir: String,
    pub exists: bool,
    pub writable: bool,
    pub in_path: bool,
    pub shell_hint: String,
    pub managed_scripts: Vec<String>,
    pub dc_cli_installed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CliInstallResult {
    pub binary_path: String,
    pub version: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DevWorkspaceInfo {
    pub tool_id: String,
    pub repo_path: String,
    pub branch: Option<String>,
    pub local_version: Option<String>,
    pub local_bundle_path: Option<String>,
    pub local_ahead_of_release: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DevWorkspaceBinding {
    pub tool_id: String,
    pub repo_path: String,
}

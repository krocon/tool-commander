use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::i18n::Locale;
use crate::models::release::{ToolRelease, UpdateStatus};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ToolCategory {
    Ide,
    Diagnostics,
    Database,
    Design,
    Network,
    Files,
    Media,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ReleaseChannel {
    #[default]
    Stable,
    Prerelease,
}

impl ReleaseChannel {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Stable => "stable",
            Self::Prerelease => "prerelease",
        }
    }

    pub fn parse(raw: &str) -> Self {
        match raw {
            "prerelease" => Self::Prerelease,
            _ => Self::Stable,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum InstallSource {
    Managed,
    External,
}

impl InstallSource {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Managed => "managed",
            Self::External => "external",
        }
    }

    pub fn parse(raw: &str) -> Self {
        match raw {
            "managed" => Self::Managed,
            _ => Self::External,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogTool {
    pub id: String,
    pub name: String,
    pub tagline: String,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub tagline_i18n: BTreeMap<String, String>,
    pub description: String,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub description_i18n: BTreeMap<String, String>,
    pub category: ToolCategory,
    pub github_owner: String,
    pub github_repo: String,
    pub bundle_identifier: String,
    pub mac_app_name: String,
    pub windows_exe_names: Vec<String>,
    pub linux_binary_names: Vec<String>,
    pub asset_prefixes: Vec<String>,
    pub icon_key: String,
    pub app_data_dir_names: Vec<String>,
    pub default_cli_alias: String,
    pub default_local_repo_path: Option<String>,
    pub parent_tool_id: Option<String>,
    pub supports_cli_open_path: bool,
    #[serde(default)]
    pub is_custom: bool,
}

impl CatalogTool {
    pub fn localized_tagline(&self, locale: Locale) -> &str {
        self.tagline_i18n
            .get(locale.as_code())
            .or_else(|| self.tagline_i18n.get("en"))
            .map(String::as_str)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&self.tagline)
    }

    pub fn localized_description(&self, locale: Locale) -> &str {
        self.description_i18n
            .get(locale.as_code())
            .or_else(|| self.description_i18n.get("en"))
            .map(String::as_str)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&self.description)
    }

    pub fn repo_slug(&self) -> String {
        format!("{}/{}", self.github_owner, self.github_repo)
    }

    pub fn repo_url(&self) -> String {
        format!(
            "https://github.com/{}/{}",
            self.github_owner, self.github_repo
        )
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolPreference {
    pub tool_id: String,
    pub pinned: bool,
    pub hidden: bool,
    pub channel: ReleaseChannel,
    pub auto_update: bool,
    pub custom_args: Vec<String>,
    #[serde(default)]
    pub custom_env: Vec<(String, String)>,
    #[serde(default)]
    pub keep_versions_override: Option<u8>,
    #[serde(default)]
    pub cli_alias: Option<String>,
    pub local_repo_path: Option<String>,
}

impl ToolPreference {
    pub fn default_for(tool_id: &str) -> Self {
        Self {
            tool_id: tool_id.to_string(),
            pinned: false,
            hidden: false,
            channel: ReleaseChannel::Stable,
            auto_update: false,
            custom_args: Vec::new(),
            custom_env: Vec::new(),
            keep_versions_override: None,
            cli_alias: None,
            local_repo_path: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledVersion {
    pub tool_id: String,
    pub version: String,
    pub install_path: String,
    pub executable_path: String,
    pub source: InstallSource,
    pub is_active: bool,
    pub installed_at: String,
    pub size_bytes: u64,
    pub sha256: Option<String>,
    #[serde(default)]
    pub code_signed: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolOverview {
    pub tool: CatalogTool,
    pub preference: ToolPreference,
    pub installations: Vec<InstalledVersion>,
    pub active_installation: Option<InstalledVersion>,
    pub is_running: bool,
    pub running_pids: Vec<u32>,
    pub latest_release: Option<ToolRelease>,
    pub update_status: UpdateStatus,
    pub available_release_count: usize,
    pub has_checksum: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchResult {
    pub tool_id: String,
    pub launched_path: String,
    pub pid: Option<u32>,
}

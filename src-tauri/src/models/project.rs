use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ProjectKind {
    Workspace,
    GitRepo,
    File,
    IconBundle,
    Folder,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRoot {
    pub id: i64,
    pub path: String,
    pub max_depth: u8,
    pub enabled: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPreference {
    pub canonical_path: String,
    pub pinned: bool,
    pub preferred_tool_id: Option<String>,
    pub hidden: bool,
    pub last_opened_via_tc: Option<String>,
    pub custom_label: Option<String>,
}

impl ProjectPreference {
    pub fn default_for(path: &str) -> Self {
        Self {
            canonical_path: path.to_string(),
            pinned: false,
            preferred_tool_id: None,
            hidden: false,
            last_opened_via_tc: None,
            custom_label: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectEntry {
    pub path: String,
    pub name: String,
    pub kind: ProjectKind,
    pub git_branch: Option<String>,
    pub source_tool_ids: Vec<String>,
    pub default_tool_id: String,
    pub pinned: bool,
    pub last_accessed_at: Option<String>,
}

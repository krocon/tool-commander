use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GithubAsset {
    pub name: String,
    pub size: u64,
    pub browser_download_url: String,
    #[serde(default)]
    pub content_type: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GithubRelease {
    pub id: u64,
    pub tag_name: String,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub body: Option<String>,
    #[serde(default)]
    pub draft: bool,
    #[serde(default)]
    pub prerelease: bool,
    #[serde(default)]
    pub published_at: Option<String>,
    #[serde(default)]
    pub html_url: String,
    #[serde(default)]
    pub assets: Vec<GithubAsset>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AssetKind {
    MacAppTarGz,
    MacAppZip,
    MacDmg,
    WinNsis,
    WinMsi,
    LinuxAppImage,
    LinuxDeb,
    LinuxRpm,
    Checksum,
    CliArchive,
    Other,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TargetPlatform {
    pub os: &'static str,
    pub arch: &'static str,
}

impl TargetPlatform {
    pub fn current() -> Self {
        Self {
            os: std::env::consts::OS,
            arch: std::env::consts::ARCH,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseAsset {
    pub name: String,
    pub size: u64,
    pub download_url: String,
    pub kind: AssetKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CompatibilityStatus {
    Compatible,
    UnsupportedPlatform,
    NoAssets,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchedReleaseAssets {
    pub primary_asset: Option<ReleaseAsset>,
    pub alternative_assets: Vec<ReleaseAsset>,
    pub checksum_asset: Option<ReleaseAsset>,
    pub cli_asset: Option<ReleaseAsset>,
    pub compatibility_status: CompatibilityStatus,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum MarkdownInline {
    Text { text: String },
    Strong { text: String },
    Emphasis { text: String },
    Code { code: String },
    Link { text: String, href: String },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum MarkdownBlock {
    Heading {
        level: u8,
        inlines: Vec<MarkdownInline>,
    },
    Paragraph {
        inlines: Vec<MarkdownInline>,
    },
    List {
        ordered: bool,
        items: Vec<Vec<MarkdownInline>>,
    },
    CodeBlock {
        language: Option<String>,
        code: String,
    },
    Quote {
        inlines: Vec<MarkdownInline>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolRelease {
    pub tag_name: String,
    pub version: String,
    pub title: String,
    pub published_at: Option<String>,
    pub html_url: String,
    pub is_prerelease: bool,
    pub assets: MatchedReleaseAssets,
    pub release_notes_ast: Vec<MarkdownBlock>,
}

#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum UpdateStatus {
    UpToDate,
    UpdateAvailable {
        current: String,
        latest: String,
    },
    NotInstalled {
        latest: String,
    },
    NoReleasePublished,
    #[default]
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RateLimitInfo {
    pub limit_total: u32,
    pub remaining: u32,
    pub reset_at: String,
    pub authenticated: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenStatus {
    pub configured: bool,
    pub rate_limit: Option<RateLimitInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RefreshSummary {
    pub checked_repos: usize,
    pub updated_repos: usize,
    pub cached_repos: usize,
    pub updates_available: usize,
    pub errors: Vec<String>,
    pub checked_at: String,
}

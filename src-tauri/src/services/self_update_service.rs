use std::collections::BTreeMap;

use semver::Version;
use serde::{Deserialize, Serialize};

use crate::models::catalog::{CatalogTool, ToolCategory};
use crate::models::release::{GithubRelease, MarkdownBlock, TargetPlatform};
use crate::services::asset_matcher::select_assets_for_tool;
use crate::services::markdown_ast::parse_markdown_safe;
use crate::services::version_resolver::parse_semver;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SelfUpdateInfo {
    pub current_version: String,
    pub latest_version: Option<String>,
    pub update_available: bool,
    pub release_notes_ast: Vec<MarkdownBlock>,
    pub asset_name: Option<String>,
    pub asset_download_url: Option<String>,
    pub asset_size: u64,
    pub checksum_url: Option<String>,
    pub has_checksum: bool,
    pub release_url: Option<String>,
}

pub fn self_catalog_tool() -> CatalogTool {
    CatalogTool {
        id: "tool-commander".to_string(),
        name: "Tool Commander".to_string(),
        tagline: "Zentrale Verwaltung für Krocon Desktop-Apps".to_string(),
        tagline_i18n: BTreeMap::from([
            (
                "de".to_string(),
                "Zentrale Verwaltung für Krocon Desktop-Apps".to_string(),
            ),
            (
                "en".to_string(),
                "Central toolbox for Krocon desktop apps".to_string(),
            ),
            (
                "fr".to_string(),
                "Boîte à outils centrale pour les applications Krocon".to_string(),
            ),
            (
                "es".to_string(),
                "Caja de herramientas central para las apps de Krocon".to_string(),
            ),
            (
                "pl".to_string(),
                "Centralny menedżer aplikacji desktopowych Krocon".to_string(),
            ),
            (
                "ru".to_string(),
                "Единый менеджер настольных приложений Krocon".to_string(),
            ),
        ]),
        description: "Tool Commander Self-Update".to_string(),
        description_i18n: BTreeMap::new(),
        category: ToolCategory::Ide,
        github_owner: "krocon".to_string(),
        github_repo: "tool-commander".to_string(),
        bundle_identifier: "io.github.krocon.toolcommander".to_string(),
        mac_app_name: "Tool Commander.app".to_string(),
        windows_exe_names: vec!["Tool Commander.exe".to_string()],
        linux_binary_names: vec!["tool-commander".to_string()],
        asset_prefixes: vec![
            "Tool.Commander".to_string(),
            "Tool-Commander".to_string(),
            "tool-commander".to_string(),
        ],
        icon_key: "icon.svg".to_string(),
        app_data_dir_names: vec![],
        default_cli_alias: "tool-commander".to_string(),
        default_local_repo_path: None,
        parent_tool_id: None,
        supports_cli_open_path: false,
        is_custom: false,
    }
}

pub fn evaluate_self_update(
    current_version: &str,
    releases: &[GithubRelease],
    platform: TargetPlatform,
) -> SelfUpdateInfo {
    let tool = self_catalog_tool();
    let current_sem = parse_semver(current_version).unwrap_or_else(|| Version::new(0, 1, 0));

    let mut candidates: Vec<(Version, &GithubRelease)> = releases
        .iter()
        .filter(|r| !r.draft && !r.prerelease)
        .filter_map(|r| parse_semver(&r.tag_name).map(|v| (v, r)))
        .collect();
    candidates.sort_by(|a, b| b.0.cmp(&a.0));

    let Some((latest_ver, release)) = candidates.into_iter().next() else {
        return SelfUpdateInfo {
            current_version: current_version.to_string(),
            latest_version: None,
            update_available: false,
            release_notes_ast: Vec::new(),
            asset_name: None,
            asset_download_url: None,
            asset_size: 0,
            checksum_url: None,
            has_checksum: false,
            release_url: None,
        };
    };

    let matched = select_assets_for_tool(&tool, release, platform);
    let update_available = latest_ver > current_sem;
    let body = release.body.as_deref().unwrap_or_default();

    SelfUpdateInfo {
        current_version: current_version.to_string(),
        latest_version: Some(latest_ver.to_string()),
        update_available,
        release_notes_ast: parse_markdown_safe(body),
        asset_name: matched.primary_asset.as_ref().map(|a| a.name.clone()),
        asset_download_url: matched
            .primary_asset
            .as_ref()
            .map(|a| a.download_url.clone()),
        asset_size: matched.primary_asset.as_ref().map(|a| a.size).unwrap_or(0),
        checksum_url: matched
            .checksum_asset
            .as_ref()
            .map(|c| c.download_url.clone()),
        has_checksum: matched.checksum_asset.is_some(),
        release_url: Some(release.html_url.clone()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::release::GithubAsset;

    fn sample_release(tag: &str) -> GithubRelease {
        GithubRelease {
            id: 42,
            tag_name: tag.to_string(),
            name: Some(format!("Tool Commander {tag}")),
            body: Some("## Änderungen\n- Stabiler Self-Updater".to_string()),
            draft: false,
            prerelease: false,
            published_at: Some("2026-12-07T12:00:00Z".to_string()),
            html_url: format!("https://github.com/krocon/tool-commander/releases/tag/{tag}"),
            assets: vec![
                GithubAsset {
                    name: format!("Tool.Commander_{tag}_universal.app.tar.gz"),
                    size: 12_000_000,
                    content_type: Some("application/gzip".to_string()),
                    browser_download_url: format!(
                        "https://github.com/krocon/tool-commander/releases/download/{tag}/Tool.Commander_{tag}_universal.app.tar.gz"
                    ),
                },
                GithubAsset {
                    name: "SHA256SUMS.txt".to_string(),
                    size: 256,
                    content_type: Some("text/plain".to_string()),
                    browser_download_url: format!(
                        "https://github.com/krocon/tool-commander/releases/download/{tag}/SHA256SUMS.txt"
                    ),
                },
            ],
        }
    }

    #[test]
    fn detects_newer_release_and_handles_empty_releases() {
        let mac = TargetPlatform {
            os: "macos",
            arch: "aarch64",
        };
        let empty = evaluate_self_update("0.1.0", &[], mac);
        assert!(!empty.update_available);
        assert!(empty.latest_version.is_none());

        let newer = evaluate_self_update("0.1.0", &[sample_release("v0.2.0")], mac);
        assert!(newer.update_available);
        assert_eq!(newer.latest_version.as_deref(), Some("0.2.0"));
        assert!(newer.has_checksum);
        assert!(newer.asset_name.is_some());

        let same = evaluate_self_update("0.2.0", &[sample_release("v0.2.0")], mac);
        assert!(!same.update_available);
    }
}

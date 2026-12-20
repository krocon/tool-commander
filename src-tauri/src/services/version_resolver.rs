use semver::Version;

use crate::models::catalog::{CatalogTool, InstalledVersion, ReleaseChannel};
use crate::models::release::{GithubRelease, TargetPlatform, ToolRelease, UpdateStatus};
use crate::services::asset_matcher::select_assets_for_tool;
use crate::services::markdown_ast::parse_markdown_safe;

pub fn normalize_version_str(raw: &str) -> String {
    raw.trim().trim_start_matches(['v', 'V']).to_string()
}

pub fn parse_semver(raw: &str) -> Option<Version> {
    let cleaned = normalize_version_str(raw);
    if let Ok(v) = Version::parse(&cleaned) {
        return Some(v);
    }
    let parts: Vec<&str> = cleaned.split('.').collect();
    if parts.len() == 2 {
        Version::parse(&format!("{}.{}.0", parts[0], parts[1])).ok()
    } else {
        None
    }
}

pub fn resolve_tool_releases(
    tool: &CatalogTool,
    releases: &[GithubRelease],
    channel: ReleaseChannel,
    platform: TargetPlatform,
) -> Vec<ToolRelease> {
    let mut out: Vec<ToolRelease> = releases
        .iter()
        .filter(|r| !r.draft)
        .filter(|r| match channel {
            ReleaseChannel::Stable => !r.prerelease,
            ReleaseChannel::Prerelease => true,
        })
        .map(|r| {
            let version = normalize_version_str(&r.tag_name);
            let title = r
                .name
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or(&r.tag_name)
                .to_string();
            let assets = select_assets_for_tool(tool, r, platform);
            let release_notes_ast = parse_markdown_safe(r.body.as_deref().unwrap_or_default());
            ToolRelease {
                tag_name: r.tag_name.clone(),
                version,
                title,
                published_at: r.published_at.clone(),
                html_url: r.html_url.clone(),
                is_prerelease: r.prerelease,
                assets,
                release_notes_ast,
            }
        })
        .collect();

    out.sort_by(
        |a, b| match (parse_semver(&b.version), parse_semver(&a.version)) {
            (Some(vb), Some(va)) => vb.cmp(&va),
            _ => b.published_at.cmp(&a.published_at),
        },
    );

    out
}

pub fn compute_update_status(
    active_installation: Option<&InstalledVersion>,
    latest_release: Option<&ToolRelease>,
    has_fetched_cache: bool,
) -> UpdateStatus {
    let Some(latest) = latest_release else {
        return if has_fetched_cache {
            UpdateStatus::NoReleasePublished
        } else {
            UpdateStatus::Unknown
        };
    };

    let Some(installed) = active_installation else {
        return UpdateStatus::NotInstalled {
            latest: latest.version.clone(),
        };
    };

    match (
        parse_semver(&installed.version),
        parse_semver(&latest.version),
    ) {
        (Some(cur), Some(lat)) if lat > cur => UpdateStatus::UpdateAvailable {
            current: normalize_version_str(&installed.version),
            latest: latest.version.clone(),
        },
        (Some(_), Some(_)) => UpdateStatus::UpToDate,
        _ => {
            if normalize_version_str(&installed.version) != latest.version {
                UpdateStatus::UpdateAvailable {
                    current: normalize_version_str(&installed.version),
                    latest: latest.version.clone(),
                }
            } else {
                UpdateStatus::UpToDate
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::catalog::InstallSource;

    #[test]
    fn compares_semver_and_handles_missing_releases() {
        let installed = InstalledVersion {
            tool_id: "files-and-folders".to_string(),
            version: "1.9.0".to_string(),
            install_path: "/Applications/Files and Folders.app".to_string(),
            executable_path: "/Applications/Files and Folders.app/Contents/MacOS/fnf".to_string(),
            source: InstallSource::External,
            is_active: true,
            installed_at: String::new(),
            size_bytes: 0,
            sha256: None,
            code_signed: None,
        };
        let latest = ToolRelease {
            tag_name: "v1.10.0".to_string(),
            version: "1.10.0".to_string(),
            title: "v1.10.0".to_string(),
            published_at: None,
            html_url: String::new(),
            is_prerelease: false,
            assets: crate::models::release::MatchedReleaseAssets {
                primary_asset: None,
                alternative_assets: Vec::new(),
                checksum_asset: None,
                cli_asset: None,
                compatibility_status: crate::models::release::CompatibilityStatus::NoAssets,
            },
            release_notes_ast: Vec::new(),
        };

        assert_eq!(
            compute_update_status(Some(&installed), Some(&latest), true),
            UpdateStatus::UpdateAvailable {
                current: "1.9.0".to_string(),
                latest: "1.10.0".to_string(),
            }
        );
        assert_eq!(
            compute_update_status(None, None, true),
            UpdateStatus::NoReleasePublished
        );
        assert_eq!(
            compute_update_status(None, None, false),
            UpdateStatus::Unknown
        );
    }
}

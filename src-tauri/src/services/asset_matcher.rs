use crate::models::catalog::CatalogTool;
use crate::models::release::{
    AssetKind, CompatibilityStatus, GithubAsset, GithubRelease, MatchedReleaseAssets, ReleaseAsset,
    TargetPlatform,
};

fn matches_prefix(asset_name: &str, prefix: &str) -> bool {
    let name_lower = asset_name.to_lowercase();
    let pref_lower = prefix.to_lowercase();
    if !name_lower.starts_with(&pref_lower) {
        return false;
    }
    match name_lower.as_bytes().get(pref_lower.len()) {
        None => true,
        Some(b'_' | b'-' | b'.' | b' ') => true,
        Some(_) => false,
    }
}

fn classify_asset(name: &str) -> AssetKind {
    let lower = name.to_lowercase();
    if lower == "sha256sums.txt" || lower.ends_with(".sha256") {
        AssetKind::Checksum
    } else if lower.starts_with("dc-") && (lower.ends_with(".tar.gz") || lower.ends_with(".zip")) {
        AssetKind::CliArchive
    } else if lower.ends_with(".app.tar.gz") {
        AssetKind::MacAppTarGz
    } else if lower.ends_with(".app.zip") {
        AssetKind::MacAppZip
    } else if lower.ends_with(".dmg") {
        AssetKind::MacDmg
    } else if lower.ends_with("-setup.exe") || lower.ends_with(".exe") {
        AssetKind::WinNsis
    } else if lower.ends_with(".msi") {
        AssetKind::WinMsi
    } else if lower.ends_with(".appimage") {
        AssetKind::LinuxAppImage
    } else if lower.ends_with(".deb") {
        AssetKind::LinuxDeb
    } else if lower.ends_with(".rpm") {
        AssetKind::LinuxRpm
    } else {
        AssetKind::Other
    }
}

fn platform_rank(asset: &GithubAsset, kind: AssetKind, platform: TargetPlatform) -> Option<u32> {
    let lower = asset.name.to_lowercase();
    let arch_bonus = match platform.arch {
        "aarch64" => {
            if lower.contains("universal") {
                0
            } else if lower.contains("aarch64") || lower.contains("arm64") {
                1
            } else if lower.contains("x64") || lower.contains("x86_64") || lower.contains("amd64") {
                return None;
            } else {
                2
            }
        }
        "x86_64" => {
            if lower.contains("universal") {
                0
            } else if lower.contains("x64") || lower.contains("x86_64") || lower.contains("amd64") {
                1
            } else if lower.contains("aarch64") || lower.contains("arm64") {
                return None;
            } else {
                2
            }
        }
        _ => 2,
    };

    let base = match (platform.os, kind) {
        ("macos", AssetKind::MacAppTarGz) => Some(10),
        ("macos", AssetKind::MacAppZip) => Some(20),
        ("macos", AssetKind::MacDmg) => Some(30),
        ("windows", AssetKind::WinNsis) => Some(10),
        ("windows", AssetKind::WinMsi) => Some(20),
        ("linux", AssetKind::LinuxAppImage) => Some(10),
        ("linux", AssetKind::LinuxDeb) => Some(20),
        ("linux", AssetKind::LinuxRpm) => Some(30),
        _ => None,
    }?;

    Some(base + arch_bonus)
}

fn cli_matches_platform(name: &str, platform: TargetPlatform) -> bool {
    let lower = name.to_lowercase();
    match (platform.os, platform.arch) {
        ("macos", "aarch64") => {
            lower.contains("macos") && (lower.contains("arm64") || lower.contains("universal"))
        }
        ("macos", "x86_64") => {
            lower.contains("macos") && (lower.contains("x64") || lower.contains("universal"))
        }
        ("windows", _) => lower.contains("windows"),
        ("linux", _) => lower.contains("linux"),
        _ => false,
    }
}

fn to_release_asset(asset: &GithubAsset, kind: AssetKind) -> ReleaseAsset {
    ReleaseAsset {
        name: asset.name.clone(),
        size: asset.size,
        download_url: asset.browser_download_url.clone(),
        kind,
    }
}

pub fn select_assets_for_tool(
    tool: &CatalogTool,
    release: &GithubRelease,
    platform: TargetPlatform,
) -> MatchedReleaseAssets {
    let checksum_asset = release
        .assets
        .iter()
        .find(|a| classify_asset(&a.name) == AssetKind::Checksum)
        .map(|a| to_release_asset(a, AssetKind::Checksum));

    let cli_asset = if tool.id == "dev-commander" {
        release
            .assets
            .iter()
            .find(|a| {
                classify_asset(&a.name) == AssetKind::CliArchive
                    && cli_matches_platform(&a.name, platform)
            })
            .map(|a| to_release_asset(a, AssetKind::CliArchive))
    } else {
        None
    };

    let mut tool_matching_any_platform = false;
    let mut ranked: Vec<(u32, ReleaseAsset)> = Vec::new();

    for asset in &release.assets {
        let kind = classify_asset(&asset.name);
        if matches!(
            kind,
            AssetKind::Checksum | AssetKind::CliArchive | AssetKind::Other
        ) {
            continue;
        }
        let matches_tool = tool
            .asset_prefixes
            .iter()
            .any(|p| matches_prefix(&asset.name, p));
        if !matches_tool {
            continue;
        }
        tool_matching_any_platform = true;
        if let Some(rank) = platform_rank(asset, kind, platform) {
            ranked.push((rank, to_release_asset(asset, kind)));
        }
    }

    ranked.sort_by_key(|(rank, _)| *rank);

    if ranked.is_empty() {
        return MatchedReleaseAssets {
            primary_asset: None,
            alternative_assets: Vec::new(),
            checksum_asset,
            cli_asset,
            compatibility_status: if tool_matching_any_platform {
                CompatibilityStatus::UnsupportedPlatform
            } else {
                CompatibilityStatus::NoAssets
            },
        };
    }

    let mut iter = ranked.into_iter().map(|(_, a)| a);
    let primary_asset = iter.next();
    let alternative_assets: Vec<ReleaseAsset> = iter.collect();

    MatchedReleaseAssets {
        primary_asset,
        alternative_assets,
        checksum_asset,
        cli_asset,
        compatibility_status: CompatibilityStatus::Compatible,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::AppResult;
    use crate::services::catalog_service::CatalogService;

    fn mk_asset(name: &str) -> GithubAsset {
        GithubAsset {
            name: name.to_string(),
            size: 10_000,
            browser_download_url: format!(
                "https://github.com/krocon/test/releases/download/v1.0.0/{name}"
            ),
            content_type: None,
        }
    }

    fn mk_release(names: &[&str]) -> GithubRelease {
        GithubRelease {
            id: 1,
            tag_name: "v1.0.0".to_string(),
            name: Some("v1.0.0".to_string()),
            body: None,
            draft: false,
            prerelease: false,
            published_at: None,
            html_url: "https://github.com/krocon/test/releases/tag/v1.0.0".to_string(),
            assets: names.iter().map(|n| mk_asset(n)).collect(),
        }
    }

    #[test]
    fn matches_dev_commander_multi_app_release_without_collisions() {
        let release = mk_release(&[
            "dc-linux-x64.tar.gz",
            "dc-macos-arm64.tar.gz",
            "dc-windows-x64.zip",
            "Dev.Commander_1.0.0_universal.dmg",
            "Dev.Commander_1.0.0_x64-setup.exe",
            "Dev.Commander_1.0.0_amd64.AppImage",
            "File-Compare_1.0.0_universal.dmg",
            "Git-Browser_1.0.0_universal.dmg",
            "Shell.Console_1.0.0_universal.dmg",
            "Super-Editor_1.0.0_universal.dmg",
            "SHA256SUMS.txt",
        ]);

        let mac = TargetPlatform {
            os: "macos",
            arch: "aarch64",
        };
        let dc = CatalogService::find_builtin("dev-commander").ok();
        assert!(dc.is_some());
        if let Some(tool) = dc {
            let matched = select_assets_for_tool(&tool, &release, mac);
            assert_eq!(
                matched.primary_asset.as_ref().map(|a| a.name.as_str()),
                Some("Dev.Commander_1.0.0_universal.dmg")
            );
            assert_eq!(
                matched.checksum_asset.as_ref().map(|a| a.name.as_str()),
                Some("SHA256SUMS.txt")
            );
            assert_eq!(
                matched.cli_asset.as_ref().map(|a| a.name.as_str()),
                Some("dc-macos-arm64.tar.gz")
            );
            assert!(matched.alternative_assets.is_empty());
        }

        if let Ok(git_browser) = CatalogService::find_builtin("dev-commander-git-browser") {
            let matched = select_assets_for_tool(&git_browser, &release, mac);
            assert_eq!(
                matched.primary_asset.as_ref().map(|a| a.name.as_str()),
                Some("Git-Browser_1.0.0_universal.dmg")
            );
            assert!(matched.cli_asset.is_none());
        }
    }

    #[test]
    fn prioritizes_app_tar_gz_and_app_zip_over_dmg_on_macos() {
        let mac = TargetPlatform {
            os: "macos",
            arch: "aarch64",
        };

        let editlicious_rel = mk_release(&[
            "editlicious_1.3.0_universal.dmg",
            "editlicious_universal.app.tar.gz",
            "editlicious_1.3.0_x64-setup.exe",
            "editlicious_1.3.0_amd64.AppImage",
            "SHA256SUMS.txt",
        ]);
        if let Ok(tool) = CatalogService::find_builtin("editlicious") {
            let m = select_assets_for_tool(&tool, &editlicious_rel, mac);
            assert_eq!(
                m.primary_asset.as_ref().map(|a| a.name.as_str()),
                Some("editlicious_universal.app.tar.gz")
            );
            assert_eq!(m.alternative_assets.len(), 1);
        }

        let net_rel = mk_release(&[
            "Network-Commander_1.0.0_universal.app.zip",
            "Network-Commander_1.0.0_universal.dmg",
        ]);
        if let Ok(tool) = CatalogService::find_builtin("network-commander") {
            let m = select_assets_for_tool(&tool, &net_rel, mac);
            assert_eq!(
                m.primary_asset.as_ref().map(|a| a.name.as_str()),
                Some("Network-Commander_1.0.0_universal.app.zip")
            );
            let linux = TargetPlatform {
                os: "linux",
                arch: "x86_64",
            };
            let m_linux = select_assets_for_tool(&tool, &net_rel, linux);
            assert_eq!(
                m_linux.compatibility_status,
                CompatibilityStatus::UnsupportedPlatform
            );
        }
    }

    #[test]
    fn prioritizes_nsis_on_windows_and_appimage_on_linux() {
        let rel = mk_release(&[
            "Schema.Commander-1.0.0-1.x86_64.rpm",
            "Schema.Commander_1.0.0_amd64.AppImage",
            "Schema.Commander_1.0.0_amd64.deb",
            "Schema.Commander_1.0.0_x64-setup.exe",
            "Schema.Commander_1.0.0_x64_en-US.msi",
        ]);
        if let Ok(tool) = CatalogService::find_builtin("schema-commander") {
            let win = select_assets_for_tool(
                &tool,
                &rel,
                TargetPlatform {
                    os: "windows",
                    arch: "x86_64",
                },
            );
            assert_eq!(
                win.primary_asset.as_ref().map(|a| a.kind),
                Some(AssetKind::WinNsis)
            );

            let lin = select_assets_for_tool(
                &tool,
                &rel,
                TargetPlatform {
                    os: "linux",
                    arch: "x86_64",
                },
            );
            assert_eq!(
                lin.primary_asset.as_ref().map(|a| a.kind),
                Some(AssetKind::LinuxAppImage)
            );
        }
    }

    #[test]
    fn matches_published_assets_of_the_media_apps() -> AppResult<()> {
        for (id, prefix, version) in [
            ("comic-commander", "Comic.Commander", "1.6.1"),
            ("flac-commander", "FLAC.Commander", "0.2.0"),
            ("photo-commander", "Photo.Commander", "1.1.0"),
        ] {
            let names = [
                format!("{prefix}-{version}-1.x86_64.rpm"),
                format!("{prefix}_{version}_amd64.AppImage"),
                format!("{prefix}_{version}_amd64.deb"),
                format!("{prefix}_{version}_universal.dmg"),
                format!("{prefix}_{version}_x64-setup.exe"),
                format!("{prefix}_{version}_x64_en-US.msi"),
                format!("{prefix}_universal.app.tar.gz"),
            ];
            let release = mk_release(&names.iter().map(String::as_str).collect::<Vec<_>>());
            let tool = CatalogService::find_builtin(id)?;

            for (os, arch, expected) in [
                ("macos", "aarch64", &names[6]),
                ("macos", "x86_64", &names[6]),
                ("windows", "x86_64", &names[4]),
                ("linux", "x86_64", &names[1]),
            ] {
                let matched = select_assets_for_tool(&tool, &release, TargetPlatform { os, arch });
                assert_eq!(
                    matched.primary_asset.as_ref().map(|a| &a.name),
                    Some(expected),
                    "{id} on {os}/{arch}"
                );
            }
        }
        Ok(())
    }
}

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use sysinfo::{ProcessesToUpdate, System};

use crate::error::AppResult;
use crate::models::catalog::{
    CatalogTool, InstallSource, InstalledVersion, ToolOverview, ToolPreference,
};
use crate::models::release::TargetPlatform;
use crate::services::catalog_service::CatalogService;
use crate::services::storage::Storage;
use crate::services::version_resolver::{compute_update_status, resolve_tool_releases};

pub trait ProcessInspector {
    fn running_pids(&mut self, tool: &CatalogTool, installations: &[InstalledVersion]) -> Vec<u32>;
}

pub struct SysinfoProcessInspector {
    system: System,
    refreshed: bool,
}

impl Default for SysinfoProcessInspector {
    fn default() -> Self {
        Self::new()
    }
}

impl SysinfoProcessInspector {
    pub fn new() -> Self {
        Self {
            system: System::new(),
            refreshed: false,
        }
    }

    fn ensure_refreshed(&mut self) {
        if !self.refreshed {
            self.system.refresh_processes(ProcessesToUpdate::All, true);
            self.refreshed = true;
        }
    }
}

impl ProcessInspector for SysinfoProcessInspector {
    fn running_pids(&mut self, tool: &CatalogTool, installations: &[InstalledVersion]) -> Vec<u32> {
        self.ensure_refreshed();
        let mut needles: Vec<String> = Vec::new();
        needles.push(tool.mac_app_name.to_lowercase());
        for exe in &tool.windows_exe_names {
            needles.push(exe.to_lowercase());
        }
        for bin in &tool.linux_binary_names {
            needles.push(bin.to_lowercase());
        }
        for inst in installations {
            needles.push(inst.install_path.to_lowercase());
            needles.push(inst.executable_path.to_lowercase());
        }

        let mut pids = Vec::new();
        for (pid, proc_info) in self.system.processes() {
            let name = proc_info.name().to_string_lossy().to_lowercase();
            let exe_path = proc_info
                .exe()
                .map(|p| p.to_string_lossy().to_lowercase())
                .unwrap_or_default();

            let matched = needles.iter().any(|needle| {
                !needle.is_empty()
                    && (name == *needle || (!exe_path.is_empty() && exe_path.contains(needle)))
            });
            if matched {
                pids.push(pid.as_u32());
            }
        }
        pids.sort_unstable();
        pids.dedup();
        pids
    }
}

pub struct DiscoveryService;

impl DiscoveryService {
    pub fn list_tool_overviews(
        storage: &Storage,
        inspector: &mut dyn ProcessInspector,
        extra_search_dirs: Option<&[PathBuf]>,
    ) -> AppResult<Vec<ToolOverview>> {
        let tools = CatalogService::all_tools(storage)?;
        Self::build_overviews(storage, &tools, inspector, extra_search_dirs)
    }

    pub fn build_overviews(
        storage: &Storage,
        tools: &[CatalogTool],
        inspector: &mut dyn ProcessInspector,
        extra_search_dirs: Option<&[PathBuf]>,
    ) -> AppResult<Vec<ToolOverview>> {
        let prefs: HashMap<String, ToolPreference> = storage
            .list_tool_preferences()?
            .into_iter()
            .map(|p| (p.tool_id.clone(), p))
            .collect();

        let search_dirs = match extra_search_dirs {
            Some(dirs) => dirs.to_vec(),
            None => default_external_search_dirs(),
        };

        let mut overviews = Vec::with_capacity(tools.len());
        for tool in tools {
            let preference = prefs
                .get(&tool.id)
                .cloned()
                .unwrap_or_else(|| ToolPreference::default_for(&tool.id));

            let mut installations = Self::discover_for_tool(storage, tool, &search_dirs)?;
            let active_installation = installations
                .iter()
                .find(|i| i.source == InstallSource::Managed && i.is_active)
                .or_else(|| installations.iter().find(|i| i.is_active))
                .or_else(|| installations.first())
                .cloned();

            if let Some(ref active) = active_installation {
                for inst in &mut installations {
                    inst.is_active =
                        inst.install_path == active.install_path && inst.version == active.version;
                }
            }

            let running_pids = inspector.running_pids(tool, &installations);
            let is_running = !running_pids.is_empty();

            let cached = storage.get_release_cache(&tool.repo_slug())?;
            let (latest_release, available_release_count, has_fetched_cache) = match cached {
                Some(entry) => {
                    let resolved = resolve_tool_releases(
                        tool,
                        &entry.releases,
                        preference.channel,
                        TargetPlatform::current(),
                    );
                    let count = resolved.len();
                    let latest = resolved.into_iter().next();
                    (latest, count, true)
                }
                None => (None, 0, false),
            };
            let has_checksum = latest_release
                .as_ref()
                .and_then(|r| r.assets.checksum_asset.as_ref())
                .is_some();
            let update_status = compute_update_status(
                active_installation.as_ref(),
                latest_release.as_ref(),
                has_fetched_cache,
            );

            overviews.push(ToolOverview {
                tool: tool.clone(),
                preference,
                installations,
                active_installation,
                is_running,
                running_pids,
                latest_release,
                update_status,
                available_release_count,
                has_checksum,
            });
        }

        Ok(overviews)
    }

    pub fn discover_for_tool(
        storage: &Storage,
        tool: &CatalogTool,
        search_dirs: &[PathBuf],
    ) -> AppResult<Vec<InstalledVersion>> {
        let mut results: Vec<InstalledVersion> = storage
            .list_installed_versions(&tool.id)?
            .into_iter()
            .filter(|v| Path::new(&v.install_path).exists())
            .map(|mut v| {
                v.code_signed = has_macos_code_signature(Path::new(&v.install_path));
                v
            })
            .collect();

        for ext in scan_external_installations(tool, search_dirs) {
            let already_present = results.iter().any(|existing| {
                paths_equivalent(
                    Path::new(&existing.install_path),
                    Path::new(&ext.install_path),
                )
            });
            if !already_present {
                results.push(ext);
            }
        }

        Ok(results)
    }
}

pub fn paths_equivalent(a: &Path, b: &Path) -> bool {
    if a == b {
        return true;
    }
    match (std::fs::canonicalize(a), std::fs::canonicalize(b)) {
        (Ok(ca), Ok(cb)) => ca == cb,
        _ => false,
    }
}

/// Checks whether a macOS `.app` bundle carries a sealed code signature (`_CodeSignature/CodeResources`).
/// Returns `None` for non-`.app` paths.
pub fn has_macos_code_signature(path: &Path) -> Option<bool> {
    if path.extension().and_then(|e| e.to_str()) != Some("app") || !path.is_dir() {
        return None;
    }
    Some(
        path.join("Contents")
            .join("_CodeSignature")
            .join("CodeResources")
            .is_file(),
    )
}

pub fn default_external_search_dirs() -> Vec<PathBuf> {
    let mut dirs_out = Vec::new();
    #[cfg(target_os = "macos")]
    {
        dirs_out.push(PathBuf::from("/Applications"));
        if let Some(home) = dirs::home_dir() {
            dirs_out.push(home.join("Applications"));
        }
    }
    #[cfg(target_os = "windows")]
    {
        if let Some(local) = dirs::data_local_dir() {
            dirs_out.push(local.join("Programs"));
        }
        if let Ok(pf) = std::env::var("ProgramFiles") {
            dirs_out.push(PathBuf::from(pf));
        }
        if let Ok(pf86) = std::env::var("ProgramFiles(x86)") {
            dirs_out.push(PathBuf::from(pf86));
        }
    }
    #[cfg(target_os = "linux")]
    {
        if let Some(home) = dirs::home_dir() {
            dirs_out.push(home.join(".local/bin"));
        }
        dirs_out.push(PathBuf::from("/usr/local/bin"));
        dirs_out.push(PathBuf::from("/usr/bin"));
    }
    dirs_out
}

pub fn scan_external_installations(
    tool: &CatalogTool,
    search_dirs: &[PathBuf],
) -> Vec<InstalledVersion> {
    let mut found = Vec::new();

    for dir in search_dirs {
        if !dir.is_dir() {
            continue;
        }

        // Check macOS .app bundle by exact name or Info.plist bundle identifier
        let direct_bundle = dir.join(&tool.mac_app_name);
        if direct_bundle.is_dir()
            && let Some(inst) = inspect_macos_bundle(&direct_bundle, tool)
        {
            found.push(inst);
            continue;
        }

        // Also check Windows / Linux executables inside the directory
        #[cfg(target_os = "windows")]
        {
            for exe in &tool.windows_exe_names {
                let direct = dir.join(exe);
                let nested = dir.join(&tool.name).join(exe);
                for candidate in [direct, nested] {
                    if candidate.is_file() {
                        found.push(InstalledVersion {
                            tool_id: tool.id.clone(),
                            version: "lokal".to_string(),
                            install_path: candidate
                                .parent()
                                .unwrap_or(&candidate)
                                .to_string_lossy()
                                .into_owned(),
                            executable_path: candidate.to_string_lossy().into_owned(),
                            source: InstallSource::External,
                            is_active: false,
                            installed_at: String::new(),
                            size_bytes: 0,
                            sha256: None,
                            code_signed: None,
                        });
                    }
                }
            }
        }

        #[cfg(target_os = "linux")]
        {
            for bin in &tool.linux_binary_names {
                let candidate = dir.join(bin);
                if candidate.is_file() {
                    found.push(InstalledVersion {
                        tool_id: tool.id.clone(),
                        version: "lokal".to_string(),
                        install_path: candidate.to_string_lossy().into_owned(),
                        executable_path: candidate.to_string_lossy().into_owned(),
                        source: InstallSource::External,
                        is_active: false,
                        installed_at: String::new(),
                        size_bytes: 0,
                        sha256: None,
                        code_signed: None,
                    });
                }
            }
        }
    }

    found
}

pub fn inspect_macos_bundle(bundle_path: &Path, tool: &CatalogTool) -> Option<InstalledVersion> {
    let plist_path = bundle_path.join("Contents").join("Info.plist");
    if !plist_path.is_file() {
        return None;
    }
    let value = plist::Value::from_file(&plist_path).ok()?;
    let dict = value.as_dictionary()?;

    let bundle_id = dict
        .get("CFBundleIdentifier")
        .and_then(plist::Value::as_string)
        .unwrap_or_default();

    if !bundle_id.is_empty() && bundle_id != tool.bundle_identifier {
        return None;
    }

    let version = dict
        .get("CFBundleShortVersionString")
        .and_then(plist::Value::as_string)
        .or_else(|| {
            dict.get("CFBundleVersion")
                .and_then(plist::Value::as_string)
        })
        .unwrap_or("0.0.0")
        .to_string();

    let executable_name = dict
        .get("CFBundleExecutable")
        .and_then(plist::Value::as_string)
        .unwrap_or(&tool.name);

    let executable_path = bundle_path
        .join("Contents")
        .join("MacOS")
        .join(executable_name);

    Some(InstalledVersion {
        tool_id: tool.id.clone(),
        version,
        install_path: bundle_path.to_string_lossy().into_owned(),
        executable_path: executable_path.to_string_lossy().into_owned(),
        source: InstallSource::External,
        is_active: false,
        installed_at: String::new(),
        size_bytes: 0,
        sha256: None,
        code_signed: has_macos_code_signature(bundle_path),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::AppError;
    use tempfile::tempdir;

    struct FakeInspector {
        running_id: Option<String>,
    }

    impl ProcessInspector for FakeInspector {
        fn running_pids(
            &mut self,
            tool: &CatalogTool,
            _installations: &[InstalledVersion],
        ) -> Vec<u32> {
            if self.running_id.as_deref() == Some(&tool.id) {
                vec![4242]
            } else {
                Vec::new()
            }
        }
    }

    fn write_fake_bundle(
        root: &Path,
        app_name: &str,
        bundle_id: &str,
        version: &str,
    ) -> AppResult<PathBuf> {
        let bundle = root.join(app_name);
        let contents = bundle.join("Contents");
        let macos = contents.join("MacOS");
        std::fs::create_dir_all(&macos).map_err(|e| AppError::internal("mkdir failed", e))?;
        let plist_xml = format!(
            r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>{bundle_id}</string>
  <key>CFBundleShortVersionString</key><string>{version}</string>
  <key>CFBundleExecutable</key><string>app-bin</string>
</dict></plist>"#
        );
        std::fs::write(contents.join("Info.plist"), plist_xml)
            .map_err(|e| AppError::internal("write plist failed", e))?;
        std::fs::write(macos.join("app-bin"), b"binary")
            .map_err(|e| AppError::internal("write bin failed", e))?;
        Ok(bundle)
    }

    #[test]
    fn discovers_macos_app_bundle_and_ignores_broken_or_mismatched_bundles() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir failed", e))?;
        let storage = Storage::open_in_memory()?;

        write_fake_bundle(
            dir.path(),
            "editlicious.app",
            "io.github.krocon.editlicious",
            "1.3.0",
        )?;
        // Mismatched bundle id should be ignored
        write_fake_bundle(
            dir.path(),
            "Log Commander.app",
            "com.other.unrelated",
            "9.9.9",
        )?;
        // Broken bundle without Info.plist should be ignored
        std::fs::create_dir_all(dir.path().join("AppIconic.app"))
            .map_err(|e| AppError::internal("mkdir failed", e))?;

        let mut inspector = FakeInspector {
            running_id: Some("editlicious".to_string()),
        };

        let overviews = DiscoveryService::list_tool_overviews(
            &storage,
            &mut inspector,
            Some(&[dir.path().to_path_buf()]),
        )?;

        let editlicious = overviews
            .iter()
            .find(|o| o.tool.id == "editlicious")
            .ok_or_else(|| AppError::invalid_input("editlicious missing"))?;
        assert_eq!(editlicious.installations.len(), 1);
        assert_eq!(editlicious.installations[0].version, "1.3.0");
        assert!(editlicious.is_running);
        assert_eq!(editlicious.running_pids, vec![4242]);

        let log_cmd = overviews
            .iter()
            .find(|o| o.tool.id == "log-commander")
            .ok_or_else(|| AppError::invalid_input("log-commander missing"))?;
        assert!(log_cmd.installations.is_empty());

        let iconic = overviews
            .iter()
            .find(|o| o.tool.id == "app-iconic")
            .ok_or_else(|| AppError::invalid_input("app-iconic missing"))?;
        assert!(iconic.installations.is_empty());

        Ok(())
    }

    #[test]
    fn filters_out_removed_managed_installations() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        storage.upsert_installed_version(&InstalledVersion {
            tool_id: "editlicious".to_string(),
            version: "1.2.0".to_string(),
            install_path: "/nonexistent/path/editlicious.app".to_string(),
            executable_path: "/nonexistent/path/editlicious.app/Contents/MacOS/editlicious"
                .to_string(),
            source: InstallSource::Managed,
            is_active: true,
            installed_at: "2026-12-01T00:00:00Z".to_string(),
            size_bytes: 1000,
            sha256: None,
            code_signed: None,
        })?;

        let mut inspector = FakeInspector { running_id: None };
        let overviews = DiscoveryService::list_tool_overviews(&storage, &mut inspector, Some(&[]))?;
        let editlicious = overviews
            .iter()
            .find(|o| o.tool.id == "editlicious")
            .ok_or_else(|| AppError::invalid_input("editlicious missing"))?;
        assert!(editlicious.installations.is_empty());
        Ok(())
    }
}

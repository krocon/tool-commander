#[cfg(target_os = "macos")]
use std::io::Write;
use std::path::{Path, PathBuf};
#[cfg(any(target_os = "macos", target_os = "windows"))]
use std::process::Command;
#[cfg(target_os = "macos")]
use std::process::Stdio;

use chrono::Utc;
use uuid::Uuid;
use walkdir::WalkDir;

use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::catalog::{CatalogTool, InstallSource, InstalledVersion};
use crate::models::install::InstallJobResult;
use crate::services::archive_extract::{extract_tar_gz_safe, extract_zip_safe};
use crate::services::discovery_service::{
    has_macos_code_signature, inspect_macos_bundle, paths_equivalent,
};
use crate::services::download_service::sanitize_filename;
use crate::services::storage::Storage;

/// Result of attempting to sync one external macOS `.app` bundle (e.g. in `/Applications`)
/// with the active Tool Commander managed version.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ExternalSyncOutcome {
    Synced(PathBuf),
    PermissionDenied(PathBuf),
    Failed(PathBuf, String),
}

fn register_macos_bundle(bundle_path: &Path) {
    #[cfg(target_os = "macos")]
    {
        let lsregister = Path::new(
            "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister",
        );
        if lsregister.is_file() {
            let _ = Command::new(lsregister)
                .arg("-f")
                .arg(bundle_path)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = bundle_path;
    }
}

fn validate_mac_app_name(mac_app_name: &str) -> AppResult<&str> {
    let trimmed = mac_app_name.trim();
    if trimmed.is_empty()
        || !trimmed.ends_with(".app")
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains("..")
    {
        return Err(AppError::invalid_input("Ungültiger macOS-App-Bundle-Name."));
    }
    Ok(trimmed)
}

/// Ensures `external_path` is strictly `<allowed_dir>/<tool.mac_app_name>` inside one of
/// `allowed_dirs` and (if present as a bundle) matches `tool.bundle_identifier`.
fn validate_external_macos_bundle(
    tool: &CatalogTool,
    external_path: &Path,
    allowed_dirs: &[PathBuf],
) -> AppResult<PathBuf> {
    let app_name = validate_mac_app_name(&tool.mac_app_name)?;
    let matched = allowed_dirs.iter().find_map(|dir| {
        let candidate = dir.join(app_name);
        if candidate == external_path {
            Some(candidate)
        } else {
            None
        }
    });

    let Some(target) = matched else {
        return Err(AppError::invalid_input(
            "Externer App-Pfad liegt nicht in einem erlaubten Programme-Ordner.",
        ));
    };

    let meta = std::fs::symlink_metadata(&target).map_err(|_| {
        AppError::new(
            ErrorCode::NotFound,
            format!("Externe Kopie nicht gefunden: {}", target.display()),
        )
    })?;

    if !meta.file_type().is_symlink() && inspect_macos_bundle(&target, tool).is_none() {
        return Err(AppError::invalid_input(
            "Das externe App-Bundle passt nicht zur Bundle-ID dieses Tools.",
        ));
    }

    Ok(target)
}

fn replace_macos_bundle_atomically(active_bundle: &Path, target_bundle: &Path) -> AppResult<()> {
    let meta = std::fs::symlink_metadata(target_bundle).map_err(|e| {
        AppError::with_details(
            ErrorCode::InstallFailed,
            "Externes App-Bundle konnte nicht geprüft werden.",
            e.to_string(),
        )
    })?;

    if meta.file_type().is_symlink() {
        #[cfg(unix)]
        {
            std::fs::remove_file(target_bundle).map_err(|e| {
                AppError::with_details(
                    ErrorCode::InstallFailed,
                    "Externer App-Symlink konnte nicht ersetzt werden.",
                    e.to_string(),
                )
            })?;
            std::os::unix::fs::symlink(active_bundle, target_bundle).map_err(|e| {
                AppError::with_details(
                    ErrorCode::InstallFailed,
                    "Externer App-Symlink konnte nicht neu erstellt werden.",
                    e.to_string(),
                )
            })?;
            return Ok(());
        }
    }

    let parent = target_bundle.parent().ok_or_else(|| {
        AppError::invalid_input("Externes App-Bundle hat keinen übergeordneten Ordner.")
    })?;
    let staged = parent.join(format!(".tc-sync-{}.app", Uuid::new_v4()));
    let backup = parent.join(format!(".tc-backup-{}.app", Uuid::new_v4()));

    if let Err(err) = copy_dir_preserving_symlinks(active_bundle, &staged) {
        let _ = std::fs::remove_dir_all(&staged);
        return Err(err);
    }

    if let Err(e) = std::fs::rename(target_bundle, &backup) {
        let _ = std::fs::remove_dir_all(&staged);
        return Err(AppError::with_details(
            ErrorCode::InstallFailed,
            format!(
                "Externe Kopie {} konnte nicht ersetzt werden.",
                target_bundle.display()
            ),
            e.to_string(),
        ));
    }

    if let Err(e) = std::fs::rename(&staged, target_bundle) {
        let _ = std::fs::rename(&backup, target_bundle);
        let _ = std::fs::remove_dir_all(&staged);
        return Err(AppError::with_details(
            ErrorCode::InstallFailed,
            format!(
                "Aktualisierte Kopie konnte nicht nach {} verschoben werden.",
                target_bundle.display()
            ),
            e.to_string(),
        ));
    }

    let _ = std::fs::remove_dir_all(&backup);
    Ok(())
}

pub fn dir_size_bytes(path: &Path) -> u64 {
    if path.is_file() {
        return std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    }
    let mut total: u64 = 0;
    for entry in WalkDir::new(path).follow_links(false).into_iter().flatten() {
        if entry.file_type().is_file() {
            total = total.saturating_add(entry.metadata().map(|m| m.len()).unwrap_or(0));
        }
    }
    total
}

pub fn copy_dir_preserving_symlinks(src: &Path, dst: &Path) -> AppResult<()> {
    std::fs::create_dir_all(dst)
        .map_err(|e| AppError::internal("Zielordner beim Kopieren fehlgeschlagen", e))?;

    for entry in WalkDir::new(src).follow_links(false) {
        let entry = entry.map_err(|e| AppError::internal("Verzeichnis-Lesefehler", e))?;
        let rel = entry
            .path()
            .strip_prefix(src)
            .map_err(|e| AppError::internal("Pfad-Prefix-Fehler", e))?;
        if rel.as_os_str().is_empty() {
            continue;
        }
        let target = dst.join(rel);
        let ft = entry.file_type();

        if ft.is_dir() {
            std::fs::create_dir_all(&target)
                .map_err(|e| AppError::internal("Ordner-Kopie fehlgeschlagen", e))?;
        } else if ft.is_symlink() {
            #[cfg(unix)]
            {
                let link_target = std::fs::read_link(entry.path())
                    .map_err(|e| AppError::internal("Symlink-Lesefehler", e))?;
                if let Some(parent) = target.parent() {
                    let _ = std::fs::create_dir_all(parent);
                }
                let _ = std::fs::remove_file(&target);
                std::os::unix::fs::symlink(&link_target, &target)
                    .map_err(|e| AppError::internal("Symlink-Kopie fehlgeschlagen", e))?;
            }
        } else if ft.is_file() {
            if let Some(parent) = target.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            std::fs::copy(entry.path(), &target)
                .map_err(|e| AppError::internal("Datei-Kopie fehlgeschlagen", e))?;
        }
    }
    Ok(())
}

pub fn render_linux_desktop_entry(
    tool: &CatalogTool,
    exec_path: &Path,
    icon_path: Option<&Path>,
) -> String {
    let escaped_exec = exec_path.to_string_lossy().replace('"', "\\\"");
    let icon_line = icon_path
        .map(|p| format!("Icon={}\n", p.display()))
        .unwrap_or_default();
    let default_comment = tool.localized_tagline(crate::i18n::Locale::En);
    let mut localized_comments = String::new();
    for (lang, text) in &tool.tagline_i18n {
        if !text.trim().is_empty() {
            localized_comments.push_str(&format!("Comment[{lang}]={text}\n"));
        }
    }
    format!(
        "[Desktop Entry]\nType=Application\nName={}\nComment={}\n{}Exec=\"{}\" %U\n{}Terminal=false\nCategories=Development;Utility;\n",
        tool.name, default_comment, localized_comments, escaped_exec, icon_line
    )
}

pub fn build_windows_installer_args(
    archive_path: &Path,
    target_dir: &Path,
) -> AppResult<(String, Vec<String>)> {
    let lower = archive_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    if lower.ends_with(".exe") {
        Ok((
            archive_path.to_string_lossy().into_owned(),
            vec!["/S".to_string(), format!("/D={}", target_dir.display())],
        ))
    } else if lower.ends_with(".msi") {
        Ok((
            "msiexec.exe".to_string(),
            vec![
                "/i".to_string(),
                archive_path.to_string_lossy().into_owned(),
                "/qn".to_string(),
            ],
        ))
    } else {
        Err(AppError::new(
            ErrorCode::InstallFailed,
            "Nicht unterstütztes Windows-Installer-Format.",
        ))
    }
}

pub fn default_user_links_dir() -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    {
        dirs::home_dir().map(|h| h.join("Applications").join("Tool Commander Apps"))
    }
    #[cfg(target_os = "linux")]
    {
        dirs::home_dir().map(|h| h.join(".local/share/applications"))
    }
    #[cfg(target_os = "windows")]
    {
        dirs::data_local_dir().map(|d| d.join("Tool Commander").join("Apps"))
    }
}

#[cfg(target_os = "macos")]
struct DmgMountGuard {
    mount_point: PathBuf,
    mount_root: PathBuf,
}

#[cfg(target_os = "macos")]
impl Drop for DmgMountGuard {
    fn drop(&mut self) {
        let _ = Command::new("/usr/bin/hdiutil")
            .args(["detach", "-quiet", "-force"])
            .arg(&self.mount_point)
            .status();
        let _ = std::fs::remove_dir_all(&self.mount_root);
    }
}

pub fn parse_hdiutil_mount_point(stdout: &[u8]) -> AppResult<PathBuf> {
    let start = stdout
        .windows(5)
        .position(|w| w == b"<?xml")
        .or_else(|| stdout.windows(6).position(|w| w == b"<plist"))
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::InstallFailed,
                "hdiutil lieferte keine gültige Plist-Ausgabe.",
            )
        })?;
    let end = stdout[start..]
        .windows(8)
        .position(|w| w == b"</plist>")
        .map(|rel| start + rel + 8)
        .unwrap_or(stdout.len());
    let plist_slice = &stdout[start..end];

    let plist_val = plist::Value::from_reader(std::io::Cursor::new(plist_slice)).map_err(|e| {
        AppError::with_details(
            ErrorCode::InstallFailed,
            "hdiutil-Plist ungültig",
            e.to_string(),
        )
    })?;

    plist_val
        .as_dictionary()
        .and_then(|d| d.get("system-entities"))
        .and_then(plist::Value::as_array)
        .and_then(|arr| {
            arr.iter().find_map(|item| {
                item.as_dictionary()
                    .and_then(|d| d.get("mount-point"))
                    .and_then(plist::Value::as_string)
                    .map(PathBuf::from)
            })
        })
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::InstallFailed,
                "Mount-Point des DMG nicht gefunden.",
            )
        })
}

#[cfg(target_os = "macos")]
fn extract_dmg_macos(dmg_path: &Path, dest_dir: &Path) -> AppResult<()> {
    let mount_root = std::env::temp_dir().join(format!("tc-dmg-{}", Uuid::new_v4()));
    std::fs::create_dir_all(&mount_root).map_err(|e| {
        AppError::with_details(
            ErrorCode::InstallFailed,
            "Temporärer DMG-Mount-Ordner konnte nicht erstellt werden.",
            e.to_string(),
        )
    })?;

    let mut child = Command::new("/usr/bin/hdiutil")
        .args(["attach", "-nobrowse", "-readonly", "-plist", "-mountroot"])
        .arg(&mount_root)
        .arg(dmg_path)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| {
            let _ = std::fs::remove_dir_all(&mount_root);
            AppError::with_details(
                ErrorCode::InstallFailed,
                "hdiutil attach fehlgeschlagen",
                e.to_string(),
            )
        })?;

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(b"Y\n");
    }

    let output = child.wait_with_output().map_err(|e| {
        let _ = std::fs::remove_dir_all(&mount_root);
        AppError::with_details(
            ErrorCode::InstallFailed,
            "hdiutil attach fehlgeschlagen",
            e.to_string(),
        )
    })?;

    if !output.status.success() {
        let _ = std::fs::remove_dir_all(&mount_root);
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(AppError::with_details(
            ErrorCode::InstallFailed,
            "DMG konnte nicht gemountet werden.",
            stderr.into_owned(),
        ));
    }

    let mount_point = match parse_hdiutil_mount_point(&output.stdout) {
        Ok(mp) => mp,
        Err(err) => {
            let _ = std::fs::remove_dir_all(&mount_root);
            return Err(err);
        }
    };

    let _guard = DmgMountGuard {
        mount_point: mount_point.clone(),
        mount_root,
    };

    let app_bundle = find_app_bundle_in_dir(&mount_point).ok_or_else(|| {
        AppError::new(
            ErrorCode::InstallFailed,
            "Im DMG wurde kein .app-Bundle gefunden.",
        )
    })?;

    let bundle_name = app_bundle
        .file_name()
        .ok_or_else(|| AppError::new(ErrorCode::InstallFailed, "Ungültiger Bundle-Name."))?;
    copy_dir_preserving_symlinks(&app_bundle, &dest_dir.join(bundle_name))
}

fn find_app_bundle_in_dir(root: &Path) -> Option<PathBuf> {
    for entry in WalkDir::new(root)
        .max_depth(3)
        .follow_links(false)
        .into_iter()
        .flatten()
    {
        let p = entry.path();
        if p.is_dir() && p.extension().and_then(|e| e.to_str()) == Some("app") {
            return Some(p.to_path_buf());
        }
    }
    None
}

pub struct InstallService;

impl InstallService {
    #[allow(clippy::too_many_arguments)]
    pub fn install_from_archive(
        storage: &Storage,
        tool: &CatalogTool,
        version: &str,
        archive_path: &Path,
        sha256: Option<String>,
        install_root: &Path,
        links_dir: Option<&Path>,
        make_active: bool,
        keep_previous_versions: u8,
    ) -> AppResult<InstallJobResult> {
        let safe_tool = sanitize_filename(&tool.id)?;
        let safe_ver = sanitize_filename(version)?;
        let tool_root = install_root.join(&safe_tool);
        std::fs::create_dir_all(&tool_root)
            .map_err(|e| AppError::internal("Tool-Installationsordner fehlgeschlagen", e))?;

        let staging_dir = tool_root.join(format!(".staging-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&staging_dir)
            .map_err(|e| AppError::internal("Staging-Ordner fehlgeschlagen", e))?;

        let extract_res = Self::extract_or_stage_archive(tool, archive_path, &staging_dir);
        if let Err(err) = extract_res {
            let _ = std::fs::remove_dir_all(&staging_dir);
            return Err(err);
        }

        let final_ver_dir = tool_root.join(&safe_ver);
        if final_ver_dir.exists() {
            std::fs::remove_dir_all(&final_ver_dir).map_err(|e| {
                AppError::internal("Vorhandener Versionsordner konnte nicht ersetzt werden", e)
            })?;
        }
        if let Err(e) = std::fs::rename(&staging_dir, &final_ver_dir) {
            let _ = std::fs::remove_dir_all(&staging_dir);
            return Err(AppError::internal(
                "Atomare Aktivierung des Versionsordners fehlgeschlagen",
                e,
            ));
        }

        let (install_path, executable_path) = Self::locate_installed_binary(tool, &final_ver_dir)?;
        let size_bytes = dir_size_bytes(&final_ver_dir);

        let record = InstalledVersion {
            tool_id: tool.id.clone(),
            version: safe_ver.clone(),
            install_path: install_path.to_string_lossy().into_owned(),
            executable_path: executable_path.to_string_lossy().into_owned(),
            source: InstallSource::Managed,
            is_active: make_active,
            installed_at: Utc::now().to_rfc3339(),
            size_bytes,
            sha256: sha256.clone(),
            code_signed: has_macos_code_signature(&install_path),
        };

        storage.upsert_installed_version(&record)?;

        if make_active && let Some(ldir) = links_dir {
            Self::update_active_link(tool, &install_path, &executable_path, ldir)?;
        }

        if make_active {
            let _ =
                Self::prune_old_versions(storage, &tool.id, keep_previous_versions, install_root);
        }

        Ok(InstallJobResult {
            tool_id: tool.id.clone(),
            version: safe_ver,
            install_path: record.install_path,
            executable_path: record.executable_path,
            sha256,
            activated: make_active,
        })
    }

    fn extract_or_stage_archive(
        _tool: &CatalogTool,
        archive_path: &Path,
        staging_dir: &Path,
    ) -> AppResult<()> {
        let lower = archive_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase();

        if lower.ends_with(".tar.gz") || lower.ends_with(".tgz") {
            extract_tar_gz_safe(archive_path, staging_dir)
        } else if lower.ends_with(".zip") {
            extract_zip_safe(archive_path, staging_dir)
        } else if lower.ends_with(".dmg") {
            #[cfg(target_os = "macos")]
            {
                extract_dmg_macos(archive_path, staging_dir)
            }
            #[cfg(not(target_os = "macos"))]
            {
                Err(AppError::new(
                    ErrorCode::InstallFailed,
                    "DMG-Pakete können nur unter macOS installiert werden.",
                ))
            }
        } else if lower.ends_with(".appimage") {
            let file_name = archive_path
                .file_name()
                .ok_or_else(|| AppError::invalid_input("Ungültiger AppImage-Name."))?;
            let target = staging_dir.join(file_name);
            std::fs::copy(archive_path, &target)
                .map_err(|e| AppError::internal("AppImage-Kopie fehlgeschlagen", e))?;
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755))
                    .map_err(|e| AppError::internal("chmod +x auf AppImage fehlgeschlagen", e))?;
            }
            Ok(())
        } else if lower.ends_with(".exe") || lower.ends_with(".msi") {
            #[cfg(target_os = "windows")]
            {
                let (program, args) = build_windows_installer_args(archive_path, staging_dir)?;
                let status = Command::new(program).args(args).status().map_err(|e| {
                    AppError::with_details(
                        ErrorCode::InstallFailed,
                        "Windows-Installer fehlgeschlagen",
                        e.to_string(),
                    )
                })?;
                if !status.success() {
                    return Err(AppError::new(
                        ErrorCode::InstallFailed,
                        format!("Windows-Installer beendet mit Status {:?}", status.code()),
                    ));
                }
                Ok(())
            }
            #[cfg(not(target_os = "windows"))]
            {
                Err(AppError::new(
                    ErrorCode::InstallFailed,
                    "Windows-Installer (.exe/.msi) können nur unter Windows ausgeführt werden.",
                ))
            }
        } else {
            Err(AppError::new(
                ErrorCode::InstallFailed,
                format!("Nicht unterstütztes Paketformat: {lower}"),
            ))
        }
    }

    fn locate_installed_binary(
        tool: &CatalogTool,
        version_dir: &Path,
    ) -> AppResult<(PathBuf, PathBuf)> {
        if let Some(app_bundle) = find_app_bundle_in_dir(version_dir) {
            if let Some(inspected) = inspect_macos_bundle(&app_bundle, tool) {
                return Ok((app_bundle, PathBuf::from(inspected.executable_path)));
            }
            let fallback_exec = app_bundle.join("Contents").join("MacOS").join(&tool.name);
            return Ok((app_bundle, fallback_exec));
        }

        // Look for AppImage or direct binary
        for entry in WalkDir::new(version_dir).max_depth(3).into_iter().flatten() {
            if entry.file_type().is_file() {
                let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
                if name.ends_with(".appimage") || name.ends_with(".exe") {
                    return Ok((entry.path().to_path_buf(), entry.path().to_path_buf()));
                }
            }
        }

        Err(AppError::new(
            ErrorCode::InstallFailed,
            format!(
                "Keine ausführbare App im entpackten Paket für {} gefunden.",
                tool.name
            ),
        ))
    }

    pub fn update_active_link(
        tool: &CatalogTool,
        install_path: &Path,
        executable_path: &Path,
        links_dir: &Path,
    ) -> AppResult<()> {
        std::fs::create_dir_all(links_dir).map_err(|e| {
            AppError::internal("Verknüpfungsordner konnte nicht angelegt werden", e)
        })?;

        #[cfg(target_os = "macos")]
        {
            let _ = executable_path;
            let link_path = links_dir.join(&tool.mac_app_name);
            if link_path.exists() || link_path.symlink_metadata().is_ok() {
                let _ = std::fs::remove_file(&link_path);
                let _ = std::fs::remove_dir_all(&link_path);
            }
            std::os::unix::fs::symlink(install_path, &link_path).map_err(|e| {
                AppError::internal("macOS App-Symlink konnte nicht erstellt werden", e)
            })?;
        }

        #[cfg(target_os = "linux")]
        {
            let _ = install_path;
            let desktop_path = links_dir.join(format!("tool-commander-{}.desktop", tool.id));
            let content = render_linux_desktop_entry(tool, executable_path, None);
            std::fs::write(&desktop_path, content).map_err(|e| {
                AppError::internal(".desktop-Datei konnte nicht geschrieben werden", e)
            })?;
        }

        #[cfg(target_os = "windows")]
        {
            let _ = (tool, install_path, executable_path, links_dir);
        }

        Ok(())
    }

    pub fn remove_active_link(tool: &CatalogTool, links_dir: &Path) {
        #[cfg(target_os = "macos")]
        {
            let link_path = links_dir.join(&tool.mac_app_name);
            let _ = std::fs::remove_file(&link_path);
        }
        #[cfg(target_os = "linux")]
        {
            let desktop_path = links_dir.join(format!("tool-commander-{}.desktop", tool.id));
            let _ = std::fs::remove_file(&desktop_path);
        }
        #[cfg(target_os = "windows")]
        {
            let _ = (tool, links_dir);
        }
    }

    pub fn switch_active_version(
        storage: &Storage,
        tool: &CatalogTool,
        version: &str,
        links_dir: Option<&Path>,
    ) -> AppResult<InstalledVersion> {
        let versions = storage.list_installed_versions(&tool.id)?;
        let target = versions
            .into_iter()
            .find(|v| v.version == version && v.source == InstallSource::Managed)
            .ok_or_else(|| {
                AppError::new(
                    ErrorCode::NotFound,
                    format!(
                        "Verwaltete Version v{version} von {} nicht gefunden.",
                        tool.name
                    ),
                )
            })?;

        if !Path::new(&target.install_path).exists() {
            return Err(AppError::new(
                ErrorCode::NotFound,
                format!(
                    "Installationspfad existiert nicht mehr: {}",
                    target.install_path
                ),
            ));
        }

        storage.set_active_installed_version(&tool.id, &target.version)?;
        if let Some(ldir) = links_dir {
            Self::update_active_link(
                tool,
                Path::new(&target.install_path),
                Path::new(&target.executable_path),
                ldir,
            )?;
        }
        Ok(InstalledVersion {
            is_active: true,
            code_signed: has_macos_code_signature(Path::new(&target.install_path)),
            ..target
        })
    }

    /// Synchronises existing external macOS `.app` copies (e.g. in `/Applications`) that share
    /// the tool's `CFBundleIdentifier` with the active managed `.app` bundle, so LaunchServices
    /// and macOS Privacy/TCC ("Quit & Reopen") never launch an outdated or unsigned duplicate.
    pub fn sync_external_macos_bundles(
        tool: &CatalogTool,
        active_bundle: &Path,
        search_dirs: &[PathBuf],
    ) -> Vec<ExternalSyncOutcome> {
        if active_bundle.extension().and_then(|e| e.to_str()) != Some("app")
            || !active_bundle.is_dir()
        {
            return Vec::new();
        }
        let Ok(app_name) = validate_mac_app_name(&tool.mac_app_name) else {
            return Vec::new();
        };

        register_macos_bundle(active_bundle);

        let mut outcomes = Vec::new();
        for dir in search_dirs {
            if !dir.is_dir() {
                continue;
            }
            let candidate = dir.join(app_name);
            let Ok(meta) = std::fs::symlink_metadata(&candidate) else {
                continue;
            };
            if paths_equivalent(&candidate, active_bundle) {
                continue;
            }
            if !meta.file_type().is_symlink() && inspect_macos_bundle(&candidate, tool).is_none() {
                continue;
            }

            match replace_macos_bundle_atomically(active_bundle, &candidate) {
                Ok(()) => {
                    register_macos_bundle(&candidate);
                    outcomes.push(ExternalSyncOutcome::Synced(candidate));
                }
                Err(err) => {
                    let details = err.details.as_deref().unwrap_or_default().to_lowercase();
                    if details.contains("permission denied") || details.contains("os error 13") {
                        outcomes.push(ExternalSyncOutcome::PermissionDenied(candidate));
                    } else {
                        outcomes.push(ExternalSyncOutcome::Failed(candidate, err.message));
                    }
                }
            }
        }

        outcomes
    }

    /// Explicitly updates one validated external macOS `.app` bundle to the tool's active managed
    /// version.
    pub fn sync_external_macos_bundle(
        storage: &Storage,
        tool: &CatalogTool,
        external_path: &Path,
        allowed_dirs: &[PathBuf],
    ) -> AppResult<PathBuf> {
        let target = validate_external_macos_bundle(tool, external_path, allowed_dirs)?;
        let active = storage
            .list_installed_versions(&tool.id)?
            .into_iter()
            .find(|v| v.source == InstallSource::Managed && v.is_active)
            .ok_or_else(|| {
                AppError::new(
                    ErrorCode::NotFound,
                    format!(
                        "Keine aktive verwaltete Version von {} zum Synchronisieren gefunden.",
                        tool.name
                    ),
                )
            })?;

        let active_bundle = PathBuf::from(&active.install_path);
        if active_bundle.extension().and_then(|e| e.to_str()) != Some("app")
            || !active_bundle.is_dir()
        {
            return Err(AppError::invalid_input(
                "Die aktive verwaltete Installation ist kein macOS-.app-Bundle.",
            ));
        }
        if paths_equivalent(&target, &active_bundle) {
            return Ok(target);
        }

        replace_macos_bundle_atomically(&active_bundle, &target)?;
        register_macos_bundle(&target);
        Ok(target)
    }

    /// Explicitly removes one validated external macOS `.app` bundle (e.g. an outdated copy in
    /// `/Applications` that conflicts with Tool Commander's managed installation).
    pub fn remove_external_macos_bundle(
        tool: &CatalogTool,
        external_path: &Path,
        allowed_dirs: &[PathBuf],
    ) -> AppResult<PathBuf> {
        let target = validate_external_macos_bundle(tool, external_path, allowed_dirs)?;
        let meta = std::fs::symlink_metadata(&target).map_err(|e| {
            AppError::internal("Externes App-Bundle konnte nicht geprüft werden", e)
        })?;
        if meta.file_type().is_symlink() {
            std::fs::remove_file(&target).map_err(|e| {
                AppError::with_details(
                    ErrorCode::InstallFailed,
                    format!(
                        "Externer Link {} konnte nicht entfernt werden.",
                        target.display()
                    ),
                    e.to_string(),
                )
            })?;
        } else {
            std::fs::remove_dir_all(&target).map_err(|e| {
                AppError::with_details(
                    ErrorCode::InstallFailed,
                    format!(
                        "Externe Kopie {} konnte nicht entfernt werden.",
                        target.display()
                    ),
                    e.to_string(),
                )
            })?;
        }
        Ok(target)
    }

    pub fn prune_old_versions(
        storage: &Storage,
        tool_id: &str,
        keep_inactive: u8,
        install_root: &Path,
    ) -> AppResult<usize> {
        let managed: Vec<InstalledVersion> = storage
            .list_installed_versions(tool_id)?
            .into_iter()
            .filter(|v| v.source == InstallSource::Managed && !v.is_active)
            .collect();

        let keep = usize::from(keep_inactive);
        if managed.len() <= keep {
            return Ok(0);
        }

        let mut removed = 0usize;
        for old in managed.into_iter().skip(keep) {
            let ver_dir = install_root.join(tool_id).join(&old.version);
            if ver_dir.exists() {
                let _ = std::fs::remove_dir_all(&ver_dir);
            }
            storage.delete_installed_version(tool_id, &old.version)?;
            removed += 1;
        }
        Ok(removed)
    }

    pub fn uninstall_version(
        storage: &Storage,
        tool: &CatalogTool,
        version: Option<&str>,
        install_root: &Path,
        links_dir: Option<&Path>,
        remove_app_data: bool,
        app_support_base: Option<&Path>,
    ) -> AppResult<()> {
        let managed: Vec<InstalledVersion> = storage
            .list_installed_versions(&tool.id)?
            .into_iter()
            .filter(|v| v.source == InstallSource::Managed)
            .collect();

        let target = match version {
            Some(v) => managed.iter().find(|i| i.version == v).cloned(),
            None => managed
                .iter()
                .find(|i| i.is_active)
                .or_else(|| managed.first())
                .cloned(),
        }
        .ok_or_else(|| {
            AppError::new(
                ErrorCode::NotFound,
                format!(
                    "Keine verwaltete Installation von {} zum Entfernen gefunden.",
                    tool.name
                ),
            )
        })?;

        let ver_dir = install_root.join(&tool.id).join(&target.version);
        if ver_dir.exists() {
            std::fs::remove_dir_all(&ver_dir).map_err(|e| {
                AppError::internal("Installationsordner konnte nicht gelöscht werden", e)
            })?;
        }
        storage.delete_installed_version(&tool.id, &target.version)?;

        let remaining: Vec<InstalledVersion> = storage
            .list_installed_versions(&tool.id)?
            .into_iter()
            .filter(|v| v.source == InstallSource::Managed && Path::new(&v.install_path).exists())
            .collect();

        if let Some(next_active) = remaining.first() {
            if target.is_active {
                storage.set_active_installed_version(&tool.id, &next_active.version)?;
                if let Some(ldir) = links_dir {
                    let _ = Self::update_active_link(
                        tool,
                        Path::new(&next_active.install_path),
                        Path::new(&next_active.executable_path),
                        ldir,
                    );
                }
            }
        } else if let Some(ldir) = links_dir {
            Self::remove_active_link(tool, ldir);
        }

        if remove_app_data && let Some(base) = app_support_base {
            for dir_name in &tool.app_data_dir_names {
                if !dir_name.contains('/') && !dir_name.contains('\\') && !dir_name.contains("..") {
                    let candidate = base.join(dir_name);
                    if candidate.is_dir() {
                        let _ = std::fs::remove_dir_all(&candidate);
                    }
                }
            }
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::catalog_service::CatalogService;
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::fs::File;
    use tempfile::tempdir;

    fn make_fake_app_tar_gz(
        path: &Path,
        app_name: &str,
        bundle_id: &str,
        version: &str,
    ) -> AppResult<()> {
        let file = File::create(path).map_err(|e| AppError::internal("create tar", e))?;
        let enc = GzEncoder::new(file, Compression::default());
        let mut builder = tar::Builder::new(enc);

        let plist_xml = format!(
            r#"<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>{bundle_id}</string>
  <key>CFBundleShortVersionString</key><string>{version}</string>
  <key>CFBundleExecutable</key><string>editlicious</string>
</dict></plist>"#
        );
        let mut h1 = tar::Header::new_gnu();
        h1.set_size(plist_xml.len() as u64);
        h1.set_mode(0o644);
        h1.set_cksum();
        builder
            .append_data(
                &mut h1,
                format!("{app_name}/Contents/Info.plist"),
                plist_xml.as_bytes(),
            )
            .map_err(|e| AppError::internal("append plist", e))?;

        let bin = b"#!/bin/sh\necho hi\n";
        let mut h2 = tar::Header::new_gnu();
        h2.set_size(bin.len() as u64);
        h2.set_mode(0o755);
        h2.set_cksum();
        builder
            .append_data(
                &mut h2,
                format!("{app_name}/Contents/MacOS/editlicious"),
                &bin[..],
            )
            .map_err(|e| AppError::internal("append bin", e))?;

        builder
            .finish()
            .map_err(|e| AppError::internal("finish", e))?;
        Ok(())
    }

    #[test]
    fn full_install_update_rollback_and_uninstall_lifecycle() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let install_root = dir.path().join("apps");
        let links_dir = dir.path().join("links");
        let storage = Storage::open_in_memory()?;
        let tool = CatalogService::find_builtin("editlicious")?;

        let tar12 = dir.path().join("editlicious_1.2.0.app.tar.gz");
        let tar13 = dir.path().join("editlicious_1.3.0.app.tar.gz");
        make_fake_app_tar_gz(&tar12, "editlicious.app", &tool.bundle_identifier, "1.2.0")?;
        make_fake_app_tar_gz(&tar13, "editlicious.app", &tool.bundle_identifier, "1.3.0")?;

        // 1. Install 1.2.0
        let r1 = InstallService::install_from_archive(
            &storage,
            &tool,
            "1.2.0",
            &tar12,
            Some("sha12".to_string()),
            &install_root,
            Some(&links_dir),
            true,
            2,
        )?;
        assert_eq!(r1.version, "1.2.0");

        // 2. Update to 1.3.0 (side-by-side keeps 1.2.0)
        let r2 = InstallService::install_from_archive(
            &storage,
            &tool,
            "1.3.0",
            &tar13,
            Some("sha13".to_string()),
            &install_root,
            Some(&links_dir),
            true,
            2,
        )?;
        assert_eq!(r2.version, "1.3.0");
        assert_eq!(storage.list_installed_versions("editlicious")?.len(), 2);

        // 3. Rollback to 1.2.0
        let rolled =
            InstallService::switch_active_version(&storage, &tool, "1.2.0", Some(&links_dir))?;
        assert_eq!(rolled.version, "1.2.0");
        let versions = storage.list_installed_versions("editlicious")?;
        assert!(versions.iter().any(|v| v.version == "1.2.0" && v.is_active));
        assert!(
            versions
                .iter()
                .any(|v| v.version == "1.3.0" && !v.is_active)
        );

        // 4. Uninstall active 1.2.0 -> promotes 1.3.0 automatically
        InstallService::uninstall_version(
            &storage,
            &tool,
            Some("1.2.0"),
            &install_root,
            Some(&links_dir),
            false,
            None,
        )?;
        let after = storage.list_installed_versions("editlicious")?;
        assert_eq!(after.len(), 1);
        assert_eq!(after[0].version, "1.3.0");
        assert!(after[0].is_active);
        Ok(())
    }

    #[test]
    fn generates_linux_desktop_entry_and_windows_installer_args() -> AppResult<()> {
        let tool = CatalogService::find_builtin("editlicious")?;
        let desktop =
            render_linux_desktop_entry(&tool, Path::new("/opt/editlicious.AppImage"), None);
        assert!(desktop.contains("Name=Editlicious"));
        assert!(desktop.contains("Comment[de]="));
        assert!(desktop.contains("Comment[en]="));
        assert!(desktop.contains("Comment[fr]="));
        assert!(desktop.contains("Comment[es]="));
        assert!(desktop.contains("Comment[pl]="));
        assert!(desktop.contains("Comment[ru]="));
        assert!(desktop.contains("Exec=\"/opt/editlicious.AppImage\" %U"));

        let (prog, args) = build_windows_installer_args(
            Path::new("C:/tmp/editlicious_1.3.0_x64-setup.exe"),
            Path::new("C:/Apps/editlicious"),
        )?;
        assert!(prog.ends_with("-setup.exe"));
        assert_eq!(args[0], "/S");
        Ok(())
    }

    #[test]
    fn parses_hdiutil_mount_point_with_sla_preamble() -> AppResult<()> {
        let raw = b"MIT License\nPermission is hereby granted...\nAgree Y/N? \n<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\">\n<dict>\n  <key>system-entities</key>\n  <array>\n    <dict>\n      <key>mount-point</key>\n      <string>/tmp/tc-dmg-123/Dev Commander</string>\n    </dict>\n  </array>\n</dict>\n</plist>\nhdiutil: WARNING: deprecated\n";
        let mp = parse_hdiutil_mount_point(raw)?;
        assert_eq!(mp, PathBuf::from("/tmp/tc-dmg-123/Dev Commander"));
        Ok(())
    }

    fn write_test_bundle(
        root: &Path,
        app_name: &str,
        bundle_id: &str,
        version: &str,
        signed: bool,
    ) -> AppResult<PathBuf> {
        let bundle = root.join(app_name);
        let contents = bundle.join("Contents");
        let macos = contents.join("MacOS");
        std::fs::create_dir_all(&macos).map_err(|e| AppError::internal("mkdir", e))?;
        let plist_xml = format!(
            r#"<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>{bundle_id}</string>
  <key>CFBundleShortVersionString</key><string>{version}</string>
  <key>CFBundleExecutable</key><string>app-bin</string>
</dict></plist>"#
        );
        std::fs::write(contents.join("Info.plist"), plist_xml)
            .map_err(|e| AppError::internal("write plist", e))?;
        std::fs::write(macos.join("app-bin"), format!("bin-{version}"))
            .map_err(|e| AppError::internal("write bin", e))?;
        if signed {
            let sig_dir = contents.join("_CodeSignature");
            std::fs::create_dir_all(&sig_dir).map_err(|e| AppError::internal("mkdir sig", e))?;
            std::fs::write(sig_dir.join("CodeResources"), b"<plist/>")
                .map_err(|e| AppError::internal("write sig", e))?;
        }
        Ok(bundle)
    }

    #[test]
    fn syncs_matching_external_macos_bundle_and_ignores_unrelated_apps() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let apps_dir = dir.path().join("Applications");
        let managed_dir = dir.path().join("managed");
        std::fs::create_dir_all(&apps_dir).map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::create_dir_all(&managed_dir).map_err(|e| AppError::internal("mkdir", e))?;

        let fnf = CatalogService::find_builtin("files-and-folders")?;
        let edit = CatalogService::find_builtin("editlicious")?;

        let old_ext = write_test_bundle(
            &apps_dir,
            &fnf.mac_app_name,
            &fnf.bundle_identifier,
            "1.10.0",
            false,
        )?;
        let unrelated = write_test_bundle(
            &apps_dir,
            &edit.mac_app_name,
            "com.someone.else",
            "9.9.9",
            false,
        )?;
        let active_new = write_test_bundle(
            &managed_dir,
            &fnf.mac_app_name,
            &fnf.bundle_identifier,
            "1.13.0",
            true,
        )?;

        assert_eq!(has_macos_code_signature(&old_ext), Some(false));
        assert_eq!(has_macos_code_signature(&active_new), Some(true));

        let outcomes = InstallService::sync_external_macos_bundles(
            &fnf,
            &active_new,
            std::slice::from_ref(&apps_dir),
        );
        assert_eq!(outcomes, vec![ExternalSyncOutcome::Synced(old_ext.clone())]);

        let refreshed = inspect_macos_bundle(&old_ext, &fnf)
            .ok_or_else(|| AppError::invalid_input("synced bundle missing"))?;
        assert_eq!(refreshed.version, "1.13.0");
        assert_eq!(refreshed.code_signed, Some(true));

        // Mismatched bundle id must never be touched
        let unrelated_outcomes =
            InstallService::sync_external_macos_bundles(&edit, &active_new, &[apps_dir]);
        assert!(unrelated_outcomes.is_empty());
        assert!(unrelated.exists());
        Ok(())
    }

    #[test]
    fn removes_validated_external_bundle_and_rejects_disallowed_paths() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir", e))?;
        let apps_dir = dir.path().join("Applications");
        let outside_dir = dir.path().join("Other");
        std::fs::create_dir_all(&apps_dir).map_err(|e| AppError::internal("mkdir", e))?;
        std::fs::create_dir_all(&outside_dir).map_err(|e| AppError::internal("mkdir", e))?;

        let fnf = CatalogService::find_builtin("files-and-folders")?;
        let valid_ext = write_test_bundle(
            &apps_dir,
            &fnf.mac_app_name,
            &fnf.bundle_identifier,
            "1.10.0",
            false,
        )?;
        let outside = write_test_bundle(
            &outside_dir,
            &fnf.mac_app_name,
            &fnf.bundle_identifier,
            "1.10.0",
            false,
        )?;

        // Path outside allowed dirs is rejected
        assert!(
            InstallService::remove_external_macos_bundle(
                &fnf,
                &outside,
                std::slice::from_ref(&apps_dir)
            )
            .is_err()
        );
        assert!(outside.exists());

        // Matching bundle inside allowed dir is removed cleanly
        let removed = InstallService::remove_external_macos_bundle(&fnf, &valid_ext, &[apps_dir])?;
        assert_eq!(removed, valid_ext);
        assert!(!valid_ext.exists());
        Ok(())
    }
}

use std::fs::File;
use std::io::Read;
use std::path::{Component, Path, PathBuf};

use flate2::read::GzDecoder;
use tar::Archive;
use zip::ZipArchive;

use crate::error::{AppError, AppResult, ErrorCode};

const MAX_EXTRACTED_BYTES: u64 = 2 * 1024 * 1024 * 1024; // 2 GiB zip-bomb guard
const MAX_EXTRACTED_ENTRIES: usize = 25_000;

fn safe_join(dest_dir: &Path, entry_path: &Path) -> AppResult<PathBuf> {
    if entry_path.is_absolute() {
        return Err(AppError::new(
            ErrorCode::ArchiveError,
            format!(
                "Unsicherer absoluter Pfad im Archiv: {}",
                entry_path.display()
            ),
        ));
    }
    let mut normalized = PathBuf::new();
    for comp in entry_path.components() {
        match comp {
            Component::CurDir => {}
            Component::Normal(part) => normalized.push(part),
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(AppError::new(
                    ErrorCode::ArchiveError,
                    format!(
                        "Path-Traversal im Archiv blockiert: {}",
                        entry_path.display()
                    ),
                ));
            }
        }
    }
    if normalized.as_os_str().is_empty() {
        return Err(AppError::new(
            ErrorCode::ArchiveError,
            "Leerer Archiv-Eintragspfad.",
        ));
    }
    Ok(dest_dir.join(normalized))
}

fn validate_symlink_target(dest_dir: &Path, link_location: &Path, target: &Path) -> AppResult<()> {
    if target.is_absolute() {
        return Err(AppError::new(
            ErrorCode::ArchiveError,
            format!(
                "Absolutes Symlink-Ziel im Archiv blockiert: {}",
                target.display()
            ),
        ));
    }
    let parent = link_location.parent().unwrap_or(dest_dir);
    let mut resolved = parent.to_path_buf();
    for comp in target.components() {
        match comp {
            Component::CurDir => {}
            Component::Normal(p) => resolved.push(p),
            Component::ParentDir => {
                if !resolved.pop() {
                    return Err(AppError::new(
                        ErrorCode::ArchiveError,
                        "Symlink-Ausbruch aus Zielverzeichnis blockiert.",
                    ));
                }
            }
            Component::RootDir | Component::Prefix(_) => {
                return Err(AppError::new(
                    ErrorCode::ArchiveError,
                    "Ungültiges Symlink-Ziel im Archiv.",
                ));
            }
        }
    }
    if !resolved.starts_with(dest_dir) {
        return Err(AppError::new(
            ErrorCode::ArchiveError,
            format!("Symlink verlässt Zielverzeichnis: {}", target.display()),
        ));
    }
    Ok(())
}

pub fn extract_tar_gz_safe(archive_path: &Path, dest_dir: &Path) -> AppResult<()> {
    std::fs::create_dir_all(dest_dir)
        .map_err(|e| AppError::internal("Zielordner konnte nicht angelegt werden", e))?;

    let file = File::open(archive_path).map_err(|e| {
        AppError::with_details(
            ErrorCode::ArchiveError,
            "Archiv konnte nicht geöffnet werden",
            e.to_string(),
        )
    })?;
    let decoder = GzDecoder::new(file);
    let mut archive = Archive::new(decoder);

    let mut total_bytes: u64 = 0;
    let mut entry_count: usize = 0;

    let entries = archive.entries().map_err(|e| {
        AppError::with_details(
            ErrorCode::ArchiveError,
            "Tar-Einträge ungültig",
            e.to_string(),
        )
    })?;

    for entry_res in entries {
        entry_count += 1;
        if entry_count > MAX_EXTRACTED_ENTRIES {
            return Err(AppError::new(
                ErrorCode::ArchiveError,
                "Archiv überschreitet maximale Dateianzahl.",
            ));
        }

        let mut entry = entry_res.map_err(|e| {
            AppError::with_details(ErrorCode::ArchiveError, "Tar-Eintrag defekt", e.to_string())
        })?;
        let rel_path = entry
            .path()
            .map_err(|e| {
                AppError::with_details(ErrorCode::ArchiveError, "Tar-Pfad ungültig", e.to_string())
            })?
            .into_owned();
        let entry_type = entry.header().entry_type();
        let size = entry.header().size().unwrap_or(0);
        total_bytes = total_bytes.saturating_add(size);
        if total_bytes > MAX_EXTRACTED_BYTES {
            return Err(AppError::new(
                ErrorCode::ArchiveError,
                "Archiv überschreitet maximale Entpackgröße (2 GiB).",
            ));
        }

        // Skip "." root directory entries
        if rel_path
            .components()
            .all(|c| matches!(c, Component::CurDir))
        {
            continue;
        }
        let target_path = safe_join(dest_dir, &rel_path)?;

        if entry_type.is_dir() {
            std::fs::create_dir_all(&target_path).map_err(|e| {
                AppError::internal("Verzeichnis aus Tar konnte nicht erstellt werden", e)
            })?;
        } else if entry_type.is_symlink() {
            if let Ok(Some(link_target)) = entry.link_name() {
                validate_symlink_target(dest_dir, &target_path, &link_target)?;
                if let Some(parent) = target_path.parent() {
                    std::fs::create_dir_all(parent)
                        .map_err(|e| AppError::internal("Elternordner fehlgeschlagen", e))?;
                }
                #[cfg(unix)]
                {
                    let _ = std::fs::remove_file(&target_path);
                    std::os::unix::fs::symlink(&link_target, &target_path).map_err(|e| {
                        AppError::internal("Symlink konnte nicht angelegt werden", e)
                    })?;
                }
            }
        } else if entry_type.is_file() {
            if let Some(parent) = target_path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| AppError::internal("Elternordner fehlgeschlagen", e))?;
            }
            let mut out = File::create(&target_path)
                .map_err(|e| AppError::internal("Zieldatei konnte nicht erstellt werden", e))?;
            std::io::copy(&mut entry, &mut out).map_err(|e| {
                AppError::with_details(
                    ErrorCode::ArchiveError,
                    "Tar-Datei konnte nicht extrahiert werden",
                    e.to_string(),
                )
            })?;

            #[cfg(unix)]
            if let Ok(mode) = entry.header().mode() {
                use std::os::unix::fs::PermissionsExt;
                let _ =
                    std::fs::set_permissions(&target_path, std::fs::Permissions::from_mode(mode));
            }
        }
    }

    Ok(())
}

pub fn extract_zip_safe(archive_path: &Path, dest_dir: &Path) -> AppResult<()> {
    std::fs::create_dir_all(dest_dir)
        .map_err(|e| AppError::internal("Zielordner konnte nicht angelegt werden", e))?;

    let file = File::open(archive_path).map_err(|e| {
        AppError::with_details(
            ErrorCode::ArchiveError,
            "ZIP-Archiv konnte nicht geöffnet werden",
            e.to_string(),
        )
    })?;
    let mut archive = ZipArchive::new(file).map_err(|e| {
        AppError::with_details(
            ErrorCode::ArchiveError,
            "Ungültiges ZIP-Archiv",
            e.to_string(),
        )
    })?;

    if archive.len() > MAX_EXTRACTED_ENTRIES {
        return Err(AppError::new(
            ErrorCode::ArchiveError,
            "ZIP-Archiv überschreitet maximale Dateianzahl.",
        ));
    }

    let mut total_bytes: u64 = 0;

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| {
            AppError::with_details(ErrorCode::ArchiveError, "ZIP-Eintrag defekt", e.to_string())
        })?;

        let raw_name = entry.name().to_string();
        let entry_path = Path::new(&raw_name);
        if entry_path
            .components()
            .all(|c| matches!(c, Component::CurDir))
        {
            continue;
        }
        let target_path = safe_join(dest_dir, entry_path)?;

        let mode = entry.unix_mode();
        let is_symlink = mode.is_some_and(|m| (m & 0o170000) == 0o120000);

        if entry.is_dir() {
            std::fs::create_dir_all(&target_path)
                .map_err(|e| AppError::internal("ZIP-Ordner konnte nicht angelegt werden", e))?;
            continue;
        }

        if is_symlink {
            let mut link_buf = String::new();
            entry.read_to_string(&mut link_buf).map_err(|e| {
                AppError::with_details(ErrorCode::ArchiveError, "ZIP-Symlink defekt", e.to_string())
            })?;
            let link_target = Path::new(link_buf.trim());
            validate_symlink_target(dest_dir, &target_path, link_target)?;
            if let Some(parent) = target_path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| AppError::internal("Elternordner fehlgeschlagen", e))?;
            }
            #[cfg(unix)]
            {
                let _ = std::fs::remove_file(&target_path);
                std::os::unix::fs::symlink(link_target, &target_path)
                    .map_err(|e| AppError::internal("Symlink konnte nicht angelegt werden", e))?;
            }
            continue;
        }

        if let Some(parent) = target_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| AppError::internal("Elternordner fehlgeschlagen", e))?;
        }

        let mut out = File::create(&target_path)
            .map_err(|e| AppError::internal("ZIP-Zieldatei konnte nicht erstellt werden", e))?;
        let mut buf = [0u8; 32 * 1024];
        loop {
            let n = entry.read(&mut buf).map_err(|e| {
                AppError::with_details(ErrorCode::ArchiveError, "ZIP-Lesefehler", e.to_string())
            })?;
            if n == 0 {
                break;
            }
            total_bytes = total_bytes.saturating_add(n as u64);
            if total_bytes > MAX_EXTRACTED_BYTES {
                return Err(AppError::new(
                    ErrorCode::ArchiveError,
                    "ZIP-Archiv überschreitet maximale Entpackgröße (2 GiB).",
                ));
            }
            std::io::Write::write_all(&mut out, &buf[..n])
                .map_err(|e| AppError::internal("ZIP-Schreibfehler", e))?;
        }

        #[cfg(unix)]
        if let Some(m) = mode {
            use std::os::unix::fs::PermissionsExt;
            let perm = m & 0o7777;
            if perm != 0 {
                let _ =
                    std::fs::set_permissions(&target_path, std::fs::Permissions::from_mode(perm));
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use std::io::Write;
    use tempfile::tempdir;
    use zip::write::SimpleFileOptions;

    #[test]
    fn extracts_valid_tar_gz_and_preserves_exec_bit() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir failed", e))?;
        let archive_path = dir.path().join("demo.tar.gz");
        {
            let file = File::create(&archive_path).map_err(|e| AppError::internal("create", e))?;
            let enc = GzEncoder::new(file, Compression::default());
            let mut builder = tar::Builder::new(enc);
            let data = b"#!/bin/sh\necho ok\n";
            let mut header = tar::Header::new_gnu();
            header.set_size(data.len() as u64);
            header.set_mode(0o755);
            header.set_cksum();
            builder
                .append_data(&mut header, "Demo.app/Contents/MacOS/demo", &data[..])
                .map_err(|e| AppError::internal("append", e))?;
            builder
                .finish()
                .map_err(|e| AppError::internal("finish", e))?;
        }

        let out = dir.path().join("out");
        extract_tar_gz_safe(&archive_path, &out)?;
        let bin = out.join("Demo.app/Contents/MacOS/demo");
        assert!(bin.is_file());
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = std::fs::metadata(&bin)
                .map_err(|e| AppError::internal("meta", e))?
                .permissions()
                .mode();
            assert_ne!(mode & 0o111, 0);
        }
        Ok(())
    }

    #[test]
    fn blocks_zip_slip_traversal() -> AppResult<()> {
        let dir = tempdir().map_err(|e| AppError::internal("tempdir failed", e))?;
        let zip_path = dir.path().join("evil.zip");
        {
            let file = File::create(&zip_path).map_err(|e| AppError::internal("create", e))?;
            let mut writer = zip::ZipWriter::new(file);
            writer
                .start_file("../escape.txt", SimpleFileOptions::default())
                .map_err(|e| AppError::internal("start_file", e))?;
            writer
                .write_all(b"evil")
                .map_err(|e| AppError::internal("write", e))?;
            writer
                .finish()
                .map_err(|e| AppError::internal("finish", e))?;
        }

        let out = dir.path().join("out");
        let res = extract_zip_safe(&zip_path, &out);
        assert!(res.is_err());
        assert_eq!(res.err().map(|e| e.code), Some(ErrorCode::ArchiveError));
        assert!(!dir.path().join("escape.txt").exists());
        Ok(())
    }

    #[test]
    fn rejects_symlink_escaping_dest_dir() {
        let dest = Path::new("/tmp/safe-root");
        let link = Path::new("/tmp/safe-root/App.app/Contents/link");
        assert!(validate_symlink_target(dest, link, Path::new("../MacOS/bin")).is_ok());
        assert!(validate_symlink_target(dest, link, Path::new("../../../../etc/passwd")).is_err());
        assert!(validate_symlink_target(dest, link, Path::new("/etc/passwd")).is_err());
    }
}

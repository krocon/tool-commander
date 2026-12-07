use std::path::Path;
use std::process::{Command, Stdio};

use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::catalog::{CatalogTool, InstalledVersion, LaunchResult};

pub struct LauncherService;

impl LauncherService {
    pub fn launch_tool(
        tool: &CatalogTool,
        installation: &InstalledVersion,
        extra_args: &[String],
        extra_env: &[(String, String)],
    ) -> AppResult<LaunchResult> {
        let install_path = Path::new(&installation.install_path);
        let exec_path = Path::new(&installation.executable_path);
        if !install_path.exists() && !exec_path.exists() {
            return Err(AppError::new(
                ErrorCode::NotFound,
                format!(
                    "Installationspfad existiert nicht mehr: {}",
                    installation.install_path
                ),
            ));
        }

        for arg in extra_args {
            if arg.contains('\0') {
                return Err(AppError::invalid_input(
                    "Start-Argument enthält NUL-Zeichen.",
                ));
            }
        }

        #[cfg(target_os = "macos")]
        let child = if install_path.extension().and_then(|e| e.to_str()) == Some("app") {
            let mut cmd = Command::new("/usr/bin/open");
            cmd.arg("-a").arg(install_path);
            if !extra_args.is_empty() {
                cmd.arg("--args").args(extra_args);
            }
            for (k, v) in extra_env {
                cmd.env(k, v);
            }
            cmd.stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| {
                    AppError::with_details(
                        ErrorCode::Internal,
                        format!("Start von {} fehlgeschlagen", tool.name),
                        e.to_string(),
                    )
                })?
        } else {
            let target = if exec_path.exists() {
                exec_path
            } else {
                install_path
            };
            let mut cmd = Command::new(target);
            cmd.args(extra_args);
            for (k, v) in extra_env {
                cmd.env(k, v);
            }
            cmd.stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| {
                    AppError::with_details(
                        ErrorCode::Internal,
                        format!("Start von {} fehlgeschlagen", tool.name),
                        e.to_string(),
                    )
                })?
        };

        #[cfg(not(target_os = "macos"))]
        let child = {
            let target = if exec_path.exists() {
                exec_path
            } else {
                install_path
            };
            let mut cmd = Command::new(target);
            cmd.args(extra_args);
            for (k, v) in extra_env {
                cmd.env(k, v);
            }
            cmd.stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| {
                    AppError::with_details(
                        ErrorCode::Internal,
                        format!("Start von {} fehlgeschlagen", tool.name),
                        e.to_string(),
                    )
                })?
        };

        Ok(LaunchResult {
            tool_id: tool.id.clone(),
            launched_path: installation.install_path.clone(),
            pid: Some(child.id()),
        })
    }

    pub fn reveal_in_file_manager(path: &Path) -> AppResult<()> {
        if !path.exists() {
            return Err(AppError::new(
                ErrorCode::NotFound,
                format!("Pfad nicht gefunden: {}", path.display()),
            ));
        }

        #[cfg(target_os = "macos")]
        {
            Command::new("/usr/bin/open")
                .arg("-R")
                .arg(path)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| AppError::internal("Finder konnte nicht geöffnet werden", e))?;
        }

        #[cfg(target_os = "windows")]
        {
            Command::new("explorer.exe")
                .arg(format!("/select,{}", path.display()))
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| AppError::internal("Explorer konnte nicht geöffnet werden", e))?;
        }

        #[cfg(target_os = "linux")]
        {
            let target = if path.is_dir() {
                path
            } else {
                path.parent().unwrap_or(path)
            };
            Command::new("xdg-open")
                .arg(target)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| AppError::internal("Dateimanager konnte nicht geöffnet werden", e))?;
        }

        Ok(())
    }

    pub fn validate_external_https_url(url: &str) -> AppResult<&str> {
        let trimmed = url.trim();
        if !trimmed.starts_with("https://") {
            return Err(AppError::invalid_input(
                "Nur sichere HTTPS-URLs dürfen im Browser geöffnet werden.",
            ));
        }
        if trimmed.len() > 2048 || trimmed.chars().any(|c| c.is_control() || c.is_whitespace()) {
            return Err(AppError::invalid_input("Ungültige URL."));
        }
        Ok(trimmed)
    }

    pub fn open_external_url(url: &str) -> AppResult<()> {
        let safe_url = Self::validate_external_https_url(url)?;

        #[cfg(target_os = "macos")]
        {
            Command::new("/usr/bin/open")
                .arg(safe_url)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| AppError::internal("URL konnte nicht geöffnet werden", e))?;
        }

        #[cfg(target_os = "windows")]
        {
            Command::new("rundll32.exe")
                .args(["url.dll,FileProtocolHandler", safe_url])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| AppError::internal("URL konnte nicht geöffnet werden", e))?;
        }

        #[cfg(target_os = "linux")]
        {
            Command::new("xdg-open")
                .arg(safe_url)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| AppError::internal("URL konnte nicht geöffnet werden", e))?;
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_https_urls_strictly() {
        assert!(
            LauncherService::validate_external_https_url("https://github.com/krocon/editlicious")
                .is_ok()
        );
        assert!(
            LauncherService::validate_external_https_url("http://github.com/krocon/editlicious")
                .is_err()
        );
        assert!(LauncherService::validate_external_https_url("javascript:alert(1)").is_err());
        assert!(LauncherService::validate_external_https_url("https://example.com/a b").is_err());
    }
}

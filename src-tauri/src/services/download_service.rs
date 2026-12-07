use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use reqwest::header::USER_AGENT;
use sha2::{Digest, Sha256};
use tokio::io::AsyncWriteExt;
use tokio::sync::Semaphore;
use tokio_util::sync::CancellationToken;
use url::Url;
use uuid::Uuid;

use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::download::{DownloadJob, DownloadStatus, VerificationStatus};
use crate::services::checksum::{compute_file_sha256, parse_sha256sums};

const ALLOWED_DOWNLOAD_HOSTS: &[&str] = &[
    "github.com",
    "api.github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
];

pub type ProgressCallback = Arc<dyn Fn(&DownloadJob) + Send + Sync>;

pub fn sanitize_filename(name: &str) -> AppResult<String> {
    let bare = Path::new(name)
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or_else(|| AppError::invalid_input("Ungültiger Asset-Dateiname."))?;
    if bare.is_empty() || bare == "." || bare == ".." || bare.len() > 200 {
        return Err(AppError::invalid_input("Ungültiger Asset-Dateiname."));
    }
    if !bare
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-' | b'+'))
    {
        return Err(AppError::invalid_input(
            "Asset-Dateiname enthält unzulässige Zeichen.",
        ));
    }
    Ok(bare.to_string())
}

pub fn validate_download_url(raw: &str, allow_localhost_http: bool) -> AppResult<Url> {
    let parsed = Url::parse(raw).map_err(|e| {
        AppError::with_details(
            ErrorCode::InvalidInput,
            "Ungültige Download-URL",
            e.to_string(),
        )
    })?;
    let host = parsed
        .host_str()
        .ok_or_else(|| AppError::invalid_input("Download-URL hat keinen Host."))?
        .to_ascii_lowercase();

    if allow_localhost_http
        && (host == "127.0.0.1" || host == "localhost")
        && parsed.scheme() == "http"
    {
        return Ok(parsed);
    }

    if parsed.scheme() != "https" {
        return Err(AppError::new(
            ErrorCode::PermissionDenied,
            "Downloads sind ausschließlich über HTTPS erlaubt.",
        ));
    }
    if !ALLOWED_DOWNLOAD_HOSTS
        .iter()
        .any(|allowed| *allowed == host)
    {
        return Err(AppError::new(
            ErrorCode::PermissionDenied,
            format!("Download-Host „{host}“ ist nicht in der Sicherheits-Allowlist."),
        ));
    }
    Ok(parsed)
}

#[derive(Clone)]
pub struct DownloadService {
    cache_dir: PathBuf,
    client: reqwest::Client,
    semaphore: Arc<Semaphore>,
    jobs: Arc<Mutex<Vec<DownloadJob>>>,
    cancellations: Arc<Mutex<HashMap<String, CancellationToken>>>,
    active_parts: Arc<Mutex<HashSet<PathBuf>>>,
    allow_localhost_http: bool,
}

impl DownloadService {
    pub fn new(cache_dir: PathBuf) -> AppResult<Self> {
        Self::with_options(cache_dir, false)
    }

    fn with_options(cache_dir: PathBuf, allow_localhost_http: bool) -> AppResult<Self> {
        let policy = reqwest::redirect::Policy::custom(move |attempt| {
            if attempt.previous().len() >= 10 {
                return attempt.error("Zu viele Redirects beim Download");
            }
            if validate_download_url(attempt.url().as_str(), allow_localhost_http).is_ok() {
                attempt.follow()
            } else {
                attempt.error("Redirect auf nicht erlaubten Host blockiert")
            }
        });

        let client = reqwest::Client::builder()
            .user_agent(format!("Tool-Commander/{}", env!("CARGO_PKG_VERSION")))
            .connect_timeout(Duration::from_secs(15))
            .redirect(policy)
            .build()
            .map_err(|e| {
                AppError::internal("Download-HTTP-Client konnte nicht erstellt werden", e)
            })?;

        Ok(Self {
            cache_dir,
            client,
            semaphore: Arc::new(Semaphore::new(2)),
            jobs: Arc::new(Mutex::new(Vec::new())),
            cancellations: Arc::new(Mutex::new(HashMap::new())),
            active_parts: Arc::new(Mutex::new(HashSet::new())),
            allow_localhost_http,
        })
    }

    pub fn cache_dir(&self) -> &Path {
        &self.cache_dir
    }

    pub fn active_part_paths(&self) -> HashSet<PathBuf> {
        self.active_parts
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default()
    }

    pub fn list_jobs(&self) -> Vec<DownloadJob> {
        self.jobs.lock().map(|g| g.clone()).unwrap_or_default()
    }

    pub fn get_job(&self, job_id: &str) -> Option<DownloadJob> {
        self.jobs
            .lock()
            .ok()
            .and_then(|g| g.iter().find(|j| j.id == job_id).cloned())
    }

    pub fn clear_finished(&self) {
        if let Ok(mut guard) = self.jobs.lock() {
            guard.retain(|j| {
                matches!(
                    j.status,
                    DownloadStatus::Queued
                        | DownloadStatus::Downloading
                        | DownloadStatus::Verifying
                )
            });
        }
    }

    pub fn cancel_job(&self, job_id: &str) -> AppResult<()> {
        let token = self
            .cancellations
            .lock()
            .ok()
            .and_then(|m| m.get(job_id).cloned());
        if let Some(tok) = token {
            tok.cancel();
            Ok(())
        } else {
            Err(AppError::new(
                ErrorCode::NotFound,
                "Kein laufender Download mit dieser ID gefunden.",
            ))
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub async fn download_asset(
        &self,
        tool_id: &str,
        version: &str,
        asset_name: &str,
        url: &str,
        checksum_url: Option<&str>,
        expected_size: u64,
        on_progress: Option<ProgressCallback>,
    ) -> AppResult<DownloadJob> {
        let safe_name = sanitize_filename(asset_name)?;
        let safe_tool = sanitize_filename(tool_id)?;
        let safe_ver = sanitize_filename(version)?;
        let _ = validate_download_url(url, self.allow_localhost_http)?;
        if let Some(cu) = checksum_url {
            let _ = validate_download_url(cu, self.allow_localhost_http)?;
        }

        tokio::fs::create_dir_all(&self.cache_dir)
            .await
            .map_err(|e| {
                AppError::internal("Download-Cache-Verzeichnis konnte nicht angelegt werden", e)
            })?;

        let target_name = format!("{safe_tool}-{safe_ver}-{safe_name}");
        let target_path = self.cache_dir.join(&target_name);
        let part_path = self
            .cache_dir
            .join(format!("{target_name}.{}.part", Uuid::new_v4()));

        let job_id = Uuid::new_v4().to_string();
        let cancel_token = CancellationToken::new();

        let initial_job = DownloadJob {
            id: job_id.clone(),
            tool_id: tool_id.to_string(),
            version: version.to_string(),
            asset_name: safe_name.clone(),
            url: url.to_string(),
            checksum_url: checksum_url.map(ToString::to_string),
            expected_size,
            downloaded_bytes: 0,
            speed_bytes_per_sec: 0,
            eta_seconds: None,
            status: DownloadStatus::Queued,
            verification: VerificationStatus::Pending,
            cached_path: None,
            error: None,
        };

        self.insert_job(initial_job.clone(), cancel_token.clone());
        emit(&on_progress, &initial_job);

        let _permit = self
            .semaphore
            .acquire()
            .await
            .map_err(|e| AppError::internal("Download-Semaphore geschlossen", e))?;

        let expected_sha = if let Some(cu) = checksum_url {
            self.fetch_expected_checksum(cu, &safe_name)
                .await
                .ok()
                .flatten()
        } else {
            None
        };

        // Cache-Hit check
        if target_path.is_file() {
            let existing_hash = tokio::task::spawn_blocking({
                let p = target_path.clone();
                move || compute_file_sha256(&p)
            })
            .await
            .map_err(|e| AppError::internal("Hash-Task fehlgeschlagen", e))??;

            let cache_valid = match &expected_sha {
                Some(exp) => exp.eq_ignore_ascii_case(&existing_hash),
                None => true,
            };

            if cache_valid {
                let file_len = tokio::fs::metadata(&target_path)
                    .await
                    .map(|m| m.len())
                    .unwrap_or(expected_size);
                let verification = match expected_sha {
                    Some(_) => VerificationStatus::Verified {
                        sha256: existing_hash,
                    },
                    None => VerificationStatus::Unverified {
                        sha256: existing_hash,
                    },
                };
                let done = self.update_job(&job_id, |j| {
                    j.expected_size = file_len;
                    j.downloaded_bytes = file_len;
                    j.status = DownloadStatus::Completed;
                    j.verification = verification;
                    j.cached_path = Some(target_path.to_string_lossy().into_owned());
                });
                self.remove_cancel(&job_id);
                if let Some(j) = done {
                    emit(&on_progress, &j);
                    return Ok(j);
                }
            }
        }

        if let Ok(mut parts) = self.active_parts.lock() {
            parts.insert(part_path.clone());
        }

        let res = self
            .stream_download(
                &job_id,
                url,
                &part_path,
                &target_path,
                expected_size,
                expected_sha,
                cancel_token,
                &on_progress,
            )
            .await;

        if let Ok(mut parts) = self.active_parts.lock() {
            parts.remove(&part_path);
        }
        self.remove_cancel(&job_id);

        match res {
            Ok(job) => Ok(job),
            Err(err) => {
                let _ = tokio::fs::remove_file(&part_path).await;
                let final_status = if err.code == ErrorCode::Cancelled {
                    DownloadStatus::Cancelled
                } else {
                    DownloadStatus::Failed
                };
                if let Some(updated) = self.update_job(&job_id, |j| {
                    j.status = final_status;
                    j.error = Some(err.message.clone());
                }) {
                    emit(&on_progress, &updated);
                }
                Err(err)
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    async fn stream_download(
        &self,
        job_id: &str,
        url: &str,
        part_path: &Path,
        target_path: &Path,
        expected_size: u64,
        expected_sha: Option<String>,
        cancel: CancellationToken,
        on_progress: &Option<ProgressCallback>,
    ) -> AppResult<DownloadJob> {
        let resp = self
            .client
            .get(url)
            .header(
                USER_AGENT,
                format!("Tool-Commander/{}", env!("CARGO_PKG_VERSION")),
            )
            .send()
            .await
            .map_err(|e| {
                let msg = if e.to_string().contains("blockiert") {
                    "Download-Redirect auf einen nicht erlaubten Host wurde blockiert.".to_string()
                } else {
                    format!("Download konnte nicht gestartet werden: {e}")
                };
                let code = if e.to_string().contains("blockiert") {
                    ErrorCode::PermissionDenied
                } else {
                    ErrorCode::NetworkError
                };
                AppError::new(code, msg)
            })?;

        if !resp.status().is_success() {
            return Err(AppError::new(
                ErrorCode::NetworkError,
                format!(
                    "Download fehlgeschlagen mit HTTP {}",
                    resp.status().as_u16()
                ),
            ));
        }

        let total = resp.content_length().unwrap_or(expected_size);
        if let Some(j) = self.update_job(job_id, |j| {
            j.status = DownloadStatus::Downloading;
            j.expected_size = total;
        }) {
            emit(on_progress, &j);
        }

        let mut file = tokio::fs::File::create(part_path).await.map_err(|e| {
            AppError::internal("Temporäre Download-Datei konnte nicht angelegt werden", e)
        })?;

        let mut hasher = Sha256::new();
        let mut downloaded: u64 = 0;
        let started = Instant::now();
        let mut last_emit = Instant::now();
        let mut stream = resp.bytes_stream();

        loop {
            let chunk_opt = tokio::select! {
                _ = cancel.cancelled() => {
                    return Err(AppError::new(ErrorCode::Cancelled, "Download abgebrochen."));
                }
                next = stream.next() => next,
            };

            let Some(chunk_res) = chunk_opt else {
                break;
            };
            let chunk = chunk_res.map_err(|e| {
                AppError::with_details(
                    ErrorCode::NetworkError,
                    "Netzwerkfehler beim Herunterladen",
                    e.to_string(),
                )
            })?;

            file.write_all(&chunk)
                .await
                .map_err(|e| AppError::internal("Schreibfehler beim Download", e))?;
            hasher.update(&chunk);
            downloaded = downloaded.saturating_add(chunk.len() as u64);

            if last_emit.elapsed() >= Duration::from_millis(120) {
                let elapsed_secs = started.elapsed().as_secs_f64().max(0.001);
                let speed = (downloaded as f64 / elapsed_secs) as u64;
                let eta = if total > downloaded && speed > 0 {
                    Some((total - downloaded) / speed)
                } else {
                    None
                };
                if let Some(j) = self.update_job(job_id, |j| {
                    j.downloaded_bytes = downloaded;
                    j.speed_bytes_per_sec = speed;
                    j.eta_seconds = eta;
                }) {
                    emit(on_progress, &j);
                }
                last_emit = Instant::now();
            }
        }

        file.flush()
            .await
            .map_err(|e| AppError::internal("Flush beim Download fehlgeschlagen", e))?;
        drop(file);

        if let Some(j) = self.update_job(job_id, |j| {
            j.status = DownloadStatus::Verifying;
            j.downloaded_bytes = downloaded;
        }) {
            emit(on_progress, &j);
        }

        let actual_sha = hex::encode(hasher.finalize());
        let verification = match expected_sha {
            Some(expected) => {
                if expected.eq_ignore_ascii_case(&actual_sha) {
                    VerificationStatus::Verified { sha256: actual_sha }
                } else {
                    let mismatch = VerificationStatus::Mismatch {
                        expected: expected.clone(),
                        actual: actual_sha.clone(),
                    };
                    self.update_job(job_id, |j| {
                        j.verification = mismatch;
                    });
                    return Err(AppError::with_details(
                        ErrorCode::ChecksumMismatch,
                        "SHA-256-Prüfsumme stimmt nicht mit SHA256SUMS.txt überein! Datei wurde verworfen.",
                        format!("expected={expected}, actual={actual_sha}"),
                    ));
                }
            }
            None => VerificationStatus::Unverified { sha256: actual_sha },
        };

        tokio::fs::rename(part_path, target_path)
            .await
            .map_err(|e| AppError::internal("Download-Datei konnte nicht finalisiert werden", e))?;

        let done = self
            .update_job(job_id, |j| {
                j.status = DownloadStatus::Completed;
                j.verification = verification;
                j.downloaded_bytes = downloaded;
                j.expected_size = downloaded.max(total);
                j.eta_seconds = Some(0);
                j.cached_path = Some(target_path.to_string_lossy().into_owned());
            })
            .ok_or_else(|| AppError::new(ErrorCode::Internal, "Download-Job verloren."))?;

        emit(on_progress, &done);
        Ok(done)
    }

    async fn fetch_expected_checksum(
        &self,
        checksum_url: &str,
        asset_name: &str,
    ) -> AppResult<Option<String>> {
        let resp = self.client.get(checksum_url).send().await.map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                "SHA256SUMS.txt konnte nicht geladen werden",
                e.to_string(),
            )
        })?;
        if !resp.status().is_success() {
            return Ok(None);
        }
        let text = resp.text().await.map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                "SHA256SUMS.txt Lesefehler",
                e.to_string(),
            )
        })?;
        let map = parse_sha256sums(&text);
        Ok(map.get(asset_name).cloned())
    }

    fn insert_job(&self, job: DownloadJob, token: CancellationToken) {
        if let Ok(mut jobs) = self.jobs.lock() {
            jobs.insert(0, job.clone());
            if jobs.len() > 50 {
                jobs.truncate(50);
            }
        }
        if let Ok(mut map) = self.cancellations.lock() {
            map.insert(job.id, token);
        }
    }

    fn update_job(&self, job_id: &str, f: impl FnOnce(&mut DownloadJob)) -> Option<DownloadJob> {
        let mut jobs = self.jobs.lock().ok()?;
        let job = jobs.iter_mut().find(|j| j.id == job_id)?;
        f(job);
        Some(job.clone())
    }

    fn remove_cancel(&self, job_id: &str) {
        if let Ok(mut map) = self.cancellations.lock() {
            map.remove(job_id);
        }
    }
}

fn emit(cb: &Option<ProgressCallback>, job: &DownloadJob) {
    if let Some(f) = cb {
        f(job);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[test]
    fn enforces_https_allowlist_and_sanitizes_filenames() {
        assert!(
            validate_download_url(
                "https://github.com/krocon/editlicious/releases/download/v1.3.0/app.dmg",
                false
            )
            .is_ok()
        );
        assert!(validate_download_url("https://objects.githubusercontent.com/abc", false).is_ok());
        assert!(validate_download_url("http://github.com/krocon/editlicious", false).is_err());
        assert!(validate_download_url("https://evil.example.com/app.dmg", false).is_err());

        assert_eq!(
            sanitize_filename("editlicious_1.3.0.dmg").ok().as_deref(),
            Some("editlicious_1.3.0.dmg")
        );
        assert!(sanitize_filename("../../../etc/passwd").ok().as_deref() == Some("passwd"));
        assert!(sanitize_filename("evil;rm.dmg").is_err());
    }

    #[tokio::test]
    async fn verifies_sha256_uses_cache_and_rejects_corrupted_file() -> AppResult<()> {
        let payload = b"hello-tool-commander-binary-payload";
        let valid_sha = hex::encode(Sha256::digest(payload));
        let bad_sha = "0".repeat(64);
        let sums_ok = format!("{valid_sha}  demo.tar.gz\n");
        let sums_bad = format!("{bad_sha}  corrupt.tar.gz\n");

        let listener = TcpListener::bind("127.0.0.1:0")
            .await
            .map_err(|e| AppError::internal("bind failed", e))?;
        let addr = listener
            .local_addr()
            .map_err(|e| AppError::internal("local_addr failed", e))?;

        let server = tokio::spawn(async move {
            for _ in 0..5 {
                if let Ok((mut stream, _)) = listener.accept().await {
                    let mut buf = [0u8; 4096];
                    let n = stream.read(&mut buf).await.unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let first_line = req.lines().next().unwrap_or("");
                    if first_line.contains("/sums-ok") {
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            sums_ok.len(),
                            sums_ok
                        );
                        let _ = stream.write_all(resp.as_bytes()).await;
                    } else if first_line.contains("/sums-bad") {
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            sums_bad.len(),
                            sums_bad
                        );
                        let _ = stream.write_all(resp.as_bytes()).await;
                    } else if first_line.contains("/redirect-evil") {
                        let resp = "HTTP/1.1 302 Found\r\nLocation: https://evil.example.com/a.dmg\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
                        let _ = stream.write_all(resp.as_bytes()).await;
                    } else {
                        let header = format!(
                            "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                            payload.len()
                        );
                        let _ = stream.write_all(header.as_bytes()).await;
                        let _ = stream.write_all(payload).await;
                    }
                }
            }
        });

        let dir = tempdir().map_err(|e| AppError::internal("tempdir failed", e))?;
        let svc = DownloadService::with_options(dir.path().to_path_buf(), true)?;

        // 1. Valid download + SHA-256 verified
        let job = svc
            .download_asset(
                "editlicious",
                "1.3.0",
                "demo.tar.gz",
                &format!("http://{addr}/demo.tar.gz"),
                Some(&format!("http://{addr}/sums-ok")),
                payload.len() as u64,
                None,
            )
            .await?;
        assert_eq!(job.status, DownloadStatus::Completed);
        assert_eq!(
            job.verification,
            VerificationStatus::Verified { sha256: valid_sha }
        );

        // 2. Corrupted download -> ChecksumMismatch and file rejected
        let bad_res = svc
            .download_asset(
                "editlicious",
                "1.3.0",
                "corrupt.tar.gz",
                &format!("http://{addr}/corrupt.tar.gz"),
                Some(&format!("http://{addr}/sums-bad")),
                payload.len() as u64,
                None,
            )
            .await;
        assert!(bad_res.is_err());
        assert_eq!(
            bad_res.err().map(|e| e.code),
            Some(ErrorCode::ChecksumMismatch)
        );
        assert!(!dir.path().join("editlicious-1.3.0-corrupt.tar.gz").exists());

        // 3. Forbidden redirect host -> blocked
        let redir_res = svc
            .download_asset(
                "editlicious",
                "1.3.0",
                "redir.dmg",
                &format!("http://{addr}/redirect-evil"),
                None,
                10,
                None,
            )
            .await;
        assert!(redir_res.is_err());

        let _ = server.await;
        Ok(())
    }
}

use std::collections::BTreeSet;
use std::sync::Arc;
use std::time::Duration;

use chrono::{DateTime, Utc};
use reqwest::header::{
    ACCEPT, AUTHORIZATION, ETAG, HeaderMap, HeaderValue, IF_NONE_MATCH, USER_AGENT,
};
use tokio::sync::Semaphore;

use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::catalog::CatalogTool;
use crate::models::release::{GithubRelease, RateLimitInfo, RefreshSummary};
use crate::services::storage::Storage;

const DEFAULT_API_BASE: &str = "https://api.github.com";

#[derive(Debug, Clone)]
pub struct CachedRepoReleases {
    pub repo: String,
    pub etag: Option<String>,
    pub releases: Vec<GithubRelease>,
    pub fetched_at: String,
    pub last_status: u16,
}

#[derive(Clone)]
pub struct GithubService {
    client: reqwest::Client,
    api_base: String,
}

impl GithubService {
    pub fn new() -> AppResult<Self> {
        Self::with_base(DEFAULT_API_BASE)
    }

    pub fn with_base(api_base: &str) -> AppResult<Self> {
        let mut headers = HeaderMap::new();
        headers.insert(
            USER_AGENT,
            HeaderValue::from_str(&format!("Tool-Commander/{}", env!("CARGO_PKG_VERSION")))
                .map_err(|e| AppError::internal("Invalid user agent", e))?,
        );
        headers.insert(
            ACCEPT,
            HeaderValue::from_static("application/vnd.github+json"),
        );

        let client = reqwest::Client::builder()
            .default_headers(headers)
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(20))
            .gzip(true)
            .build()
            .map_err(|e| AppError::internal("Failed to build HTTP client", e))?;

        Ok(Self {
            client,
            api_base: api_base.trim_end_matches('/').to_string(),
        })
    }

    pub async fn fetch_repo_releases(
        &self,
        storage: &Storage,
        owner: &str,
        repo: &str,
        token: Option<&str>,
        force: bool,
    ) -> AppResult<(Vec<GithubRelease>, bool)> {
        let slug = format!("{owner}/{repo}");
        let cached = storage.get_release_cache(&slug)?;

        let url = format!(
            "{}/repos/{owner}/{repo}/releases?per_page=20",
            self.api_base
        );
        let mut req = self.client.get(&url);

        if let Some(tok) = token {
            req = req.header(AUTHORIZATION, format!("Bearer {tok}"));
        }
        if !force
            && let Some(ref c) = cached
            && let Some(ref etag) = c.etag
        {
            req = req.header(IF_NONE_MATCH, etag);
        }

        let resp = req.send().await.map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                format!("GitHub-Anfrage für {slug} fehlgeschlagen"),
                e.to_string(),
            )
        })?;

        if let Some(rl) = parse_rate_limit(resp.headers(), token.is_some()) {
            let _ = storage.save_rate_limit(&rl);
        }

        let status = resp.status().as_u16();
        if status == 304 {
            if let Some(c) = cached {
                storage.touch_release_cache(&slug, 304)?;
                return Ok((c.releases, false));
            }
            return Ok((Vec::new(), false));
        }

        if status == 404 {
            storage.upsert_release_cache(&slug, None, "[]", 404)?;
            return Ok((Vec::new(), true));
        }

        if status == 403 || status == 429 {
            let reset = parse_rate_limit(resp.headers(), token.is_some())
                .map(|r| r.reset_at)
                .unwrap_or_else(|| "unbekannt".to_string());
            return Err(AppError::with_details(
                ErrorCode::RateLimited,
                format!(
                    "GitHub API-Rate-Limit erreicht (Reset: {reset}). Optionales GitHub-Token in den Einstellungen hinterlegen."
                ),
                format!("HTTP {status} for {slug}"),
            ));
        }

        if !resp.status().is_success() {
            return Err(AppError::with_details(
                ErrorCode::NetworkError,
                format!("GitHub lieferte Status {status} für {slug}"),
                url,
            ));
        }

        let etag = resp
            .headers()
            .get(ETAG)
            .and_then(|v| v.to_str().ok())
            .map(ToString::to_string);

        let body = resp.text().await.map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                format!("Antworttext für {slug} konnte nicht gelesen werden"),
                e.to_string(),
            )
        })?;

        let releases = serde_json::from_str::<Vec<GithubRelease>>(&body).map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                format!("Ungültige GitHub-JSON-Antwort für {slug}"),
                e.to_string(),
            )
        })?;

        storage.upsert_release_cache(&slug, etag.as_deref(), &body, status)?;
        Ok((releases, true))
    }

    pub async fn refresh_all_tools(
        &self,
        storage: &Storage,
        tools: &[CatalogTool],
        token: Option<String>,
        force: bool,
    ) -> RefreshSummary {
        let unique_repos: BTreeSet<(String, String)> = tools
            .iter()
            .map(|t| (t.github_owner.clone(), t.github_repo.clone()))
            .collect();

        let sem = Arc::new(Semaphore::new(4));
        let mut handles = Vec::with_capacity(unique_repos.len());

        for (owner, repo) in unique_repos {
            let svc = self.clone();
            let st = storage.clone();
            let tok = token.clone();
            let permit_sem = Arc::clone(&sem);
            handles.push(tokio::spawn(async move {
                let _permit = permit_sem.acquire_owned().await;
                let slug = format!("{owner}/{repo}");
                let res = svc
                    .fetch_repo_releases(&st, &owner, &repo, tok.as_deref(), force)
                    .await;
                (slug, res)
            }));
        }

        let mut checked_repos = 0usize;
        let mut updated_repos = 0usize;
        let mut cached_repos = 0usize;
        let mut errors = Vec::new();

        for handle in handles {
            checked_repos += 1;
            match handle.await {
                Ok((_, Ok((_, true)))) => updated_repos += 1,
                Ok((_, Ok((_, false)))) => cached_repos += 1,
                Ok((slug, Err(err))) => errors.push(format!("{slug}: {}", err.message)),
                Err(err) => errors.push(format!("Task-Fehler: {err}")),
            }
        }

        RefreshSummary {
            checked_repos,
            updated_repos,
            cached_repos,
            updates_available: 0,
            errors,
            checked_at: Utc::now().to_rfc3339(),
        }
    }

    pub async fn fetch_repo_metadata(
        &self,
        owner: &str,
        repo: &str,
        token: Option<&str>,
    ) -> AppResult<(Option<String>, Vec<String>)> {
        let repo_url = format!("{}/repos/{owner}/{repo}", self.api_base);
        let mut req = self.client.get(&repo_url);
        if let Some(tok) = token {
            req = req.header(AUTHORIZATION, format!("Bearer {tok}"));
        }
        let resp = req.send().await.map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                format!("GitHub-Repo {owner}/{repo} nicht erreichbar."),
                e.to_string(),
            )
        })?;
        if !resp.status().is_success() {
            return Err(AppError::new(
                ErrorCode::NotFound,
                format!(
                    "GitHub-Repository {owner}/{repo} nicht gefunden (HTTP {}).",
                    resp.status().as_u16()
                ),
            ));
        }
        let repo_json: serde_json::Value = resp
            .json()
            .await
            .map_err(|e| AppError::internal("Ungültige Repo-Antwort", e))?;
        let description = repo_json
            .get("description")
            .and_then(|v| v.as_str())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let rel_url = format!("{}/repos/{owner}/{repo}/releases?per_page=3", self.api_base);
        let mut rel_req = self.client.get(&rel_url);
        if let Some(tok) = token {
            rel_req = rel_req.header(AUTHORIZATION, format!("Bearer {tok}"));
        }
        let mut asset_names = Vec::new();
        if let Ok(rel_resp) = rel_req.send().await
            && rel_resp.status().is_success()
            && let Ok(releases) = rel_resp.json::<Vec<GithubRelease>>().await
            && let Some(first) = releases.first()
        {
            asset_names = first.assets.iter().map(|a| a.name.clone()).collect();
        }
        Ok((description, asset_names))
    }

    pub async fn fetch_rate_limit(
        &self,
        storage: &Storage,
        token: Option<&str>,
    ) -> AppResult<RateLimitInfo> {
        let url = format!("{}/rate_limit", self.api_base);
        let mut req = self.client.get(&url);
        if let Some(tok) = token {
            req = req.header(AUTHORIZATION, format!("Bearer {tok}"));
        }
        let resp = req.send().await.map_err(|e| {
            AppError::with_details(
                ErrorCode::NetworkError,
                "Rate-Limit-Prüfung fehlgeschlagen",
                e.to_string(),
            )
        })?;

        if let Some(rl) = parse_rate_limit(resp.headers(), token.is_some()) {
            let _ = storage.save_rate_limit(&rl);
            return Ok(rl);
        }

        Err(AppError::new(
            ErrorCode::NetworkError,
            "GitHub hat keine Rate-Limit-Header zurückgegeben.",
        ))
    }
}

fn parse_rate_limit(headers: &HeaderMap, authenticated: bool) -> Option<RateLimitInfo> {
    let limit_total = headers
        .get("x-ratelimit-limit")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<u32>().ok())?;
    let remaining = headers
        .get("x-ratelimit-remaining")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<u32>().ok())?;
    let reset_epoch = headers
        .get("x-ratelimit-reset")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(0);
    let reset_at = DateTime::from_timestamp(reset_epoch, 0)
        .map(|dt| dt.to_rfc3339())
        .unwrap_or_else(|| Utc::now().to_rfc3339());

    Some(RateLimitInfo {
        limit_total,
        remaining,
        reset_at,
        authenticated,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn caches_etag_and_handles_304_not_modified() -> AppResult<()> {
        let listener = TcpListener::bind("127.0.0.1:0")
            .await
            .map_err(|e| AppError::internal("bind failed", e))?;
        let addr = listener
            .local_addr()
            .map_err(|e| AppError::internal("local_addr failed", e))?;

        let server = tokio::spawn(async move {
            for _ in 0..2 {
                if let Ok((mut stream, _)) = listener.accept().await {
                    let mut buf = [0u8; 4096];
                    let n = stream.read(&mut buf).await.unwrap_or(0);
                    let req_str = String::from_utf8_lossy(&buf[..n]);
                    let has_etag = req_str.to_lowercase().contains("if-none-match: \"etag-1\"");
                    if has_etag {
                        let resp = "HTTP/1.1 304 Not Modified\r\nX-RateLimit-Limit: 60\r\nX-RateLimit-Remaining: 59\r\nX-RateLimit-Reset: 1900000000\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
                        let _ = stream.write_all(resp.as_bytes()).await;
                    } else {
                        let body = r#"[{"id":1,"tag_name":"v1.3.0","name":"v1.3.0","body":"Hello","draft":false,"prerelease":false,"html_url":"https://github.com/krocon/editlicious/releases/tag/v1.3.0","assets":[]}]"#;
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nETag: \"etag-1\"\r\nX-RateLimit-Limit: 60\r\nX-RateLimit-Remaining: 59\r\nX-RateLimit-Reset: 1900000000\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            body.len(),
                            body
                        );
                        let _ = stream.write_all(resp.as_bytes()).await;
                    }
                }
            }
        });

        let storage = Storage::open_in_memory()?;
        let service = GithubService::with_base(&format!("http://{addr}"))?;

        let (first, changed1) = service
            .fetch_repo_releases(&storage, "krocon", "editlicious", None, false)
            .await?;
        assert!(changed1);
        assert_eq!(first.len(), 1);
        assert_eq!(first[0].tag_name, "v1.3.0");

        let (second, changed2) = service
            .fetch_repo_releases(&storage, "krocon", "editlicious", None, false)
            .await?;
        assert!(!changed2);
        assert_eq!(second.len(), 1);
        assert_eq!(second[0].tag_name, "v1.3.0");

        let rl = storage.get_rate_limit()?;
        assert_eq!(rl.map(|r| r.remaining), Some(59));

        let _ = server.await;
        Ok(())
    }
}

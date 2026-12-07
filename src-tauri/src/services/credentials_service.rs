use keyring::Entry;

use crate::error::{AppError, AppResult, ErrorCode};

const KEYRING_SERVICE: &str = "io.github.krocon.toolcommander";
const GITHUB_PAT_ACCOUNT: &str = "github-pat";

pub struct CredentialsService;

impl CredentialsService {
    fn entry() -> AppResult<Entry> {
        Entry::new(KEYRING_SERVICE, GITHUB_PAT_ACCOUNT).map_err(|e| {
            AppError::with_details(
                ErrorCode::Internal,
                "Keychain-Zugriff fehlgeschlagen",
                e.to_string(),
            )
        })
    }

    pub fn set_github_token(token: &str) -> AppResult<()> {
        let trimmed = token.trim();
        if trimmed.is_empty()
            || trimmed.len() > 256
            || trimmed.chars().any(|c| c.is_control() || c.is_whitespace())
        {
            return Err(AppError::invalid_input("Ungültiges GitHub-Token-Format."));
        }
        let entry = Self::entry()?;
        entry.set_password(trimmed).map_err(|e| {
            AppError::with_details(
                ErrorCode::PermissionDenied,
                "Token konnte nicht im Schlüsselbund gespeichert werden",
                e.to_string(),
            )
        })
    }

    pub fn get_github_token() -> Option<String> {
        let entry = Self::entry().ok()?;
        match entry.get_password() {
            Ok(secret) if !secret.trim().is_empty() => Some(secret),
            _ => None,
        }
    }

    pub fn has_github_token() -> bool {
        Self::get_github_token().is_some()
    }

    pub fn delete_github_token() -> AppResult<()> {
        let entry = Self::entry()?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(AppError::with_details(
                ErrorCode::PermissionDenied,
                "Token konnte nicht aus dem Schlüsselbund entfernt werden",
                e.to_string(),
            )),
        }
    }
}

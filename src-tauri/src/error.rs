use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ErrorCode {
    InvalidInput,
    NotFound,
    PermissionDenied,
    NetworkError,
    RateLimited,
    ChecksumMismatch,
    ArchiveError,
    InstallFailed,
    AlreadyRunning,
    StorageError,
    Cancelled,
    Internal,
}

#[derive(Debug, Clone, Error, Serialize, Deserialize)]
#[error("{message}")]
pub struct AppError {
    pub code: ErrorCode,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub details: Option<String>,
}

impl AppError {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            details: None,
        }
    }

    pub fn with_details(
        code: ErrorCode,
        message: impl Into<String>,
        details: impl Into<String>,
    ) -> Self {
        Self {
            code,
            message: message.into(),
            details: Some(details.into()),
        }
    }

    pub fn invalid_input(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::InvalidInput, message)
    }

    pub fn storage(message: impl Into<String>, err: impl std::fmt::Display) -> Self {
        Self::with_details(ErrorCode::StorageError, message, err.to_string())
    }

    pub fn internal(message: impl Into<String>, err: impl std::fmt::Display) -> Self {
        Self::with_details(ErrorCode::Internal, message, err.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;

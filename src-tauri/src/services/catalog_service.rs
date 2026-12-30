use crate::error::{AppError, AppResult, ErrorCode};
use crate::models::catalog::CatalogTool;
use crate::services::storage::Storage;

const BUILTIN_CATALOG_JSON: &str = include_str!("../../resources/catalog.json");

pub struct CatalogService;

impl CatalogService {
    pub fn builtin_tools() -> AppResult<Vec<CatalogTool>> {
        serde_json::from_str::<Vec<CatalogTool>>(BUILTIN_CATALOG_JSON)
            .map_err(|e| AppError::internal("Failed to parse embedded catalog.json", e))
    }

    pub fn all_tools(storage: &Storage) -> AppResult<Vec<CatalogTool>> {
        let mut list = Self::builtin_tools()?;
        list.extend(storage.list_custom_tools()?);
        Ok(list)
    }

    pub fn find_builtin(tool_id: &str) -> AppResult<CatalogTool> {
        Self::builtin_tools()?
            .into_iter()
            .find(|t| t.id == tool_id)
            .ok_or_else(|| {
                AppError::new(
                    ErrorCode::NotFound,
                    format!("Tool „{tool_id}“ nicht im Katalog gefunden."),
                )
            })
    }

    pub fn find_tool(storage: &Storage, tool_id: &str) -> AppResult<CatalogTool> {
        Self::all_tools(storage)?
            .into_iter()
            .find(|t| t.id == tool_id)
            .ok_or_else(|| {
                AppError::new(
                    ErrorCode::NotFound,
                    format!("Tool „{tool_id}“ nicht im Katalog gefunden."),
                )
            })
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    #[test]
    fn builtin_catalog_is_valid_and_complete() -> AppResult<()> {
        let tools = CatalogService::builtin_tools()?;
        assert_eq!(tools.len(), 17);

        let primary_count = tools.iter().filter(|t| t.parent_tool_id.is_none()).count();
        assert_eq!(primary_count, 13);

        let mut ids = HashSet::new();
        for tool in &tools {
            assert!(ids.insert(tool.id.clone()), "duplicate tool id {}", tool.id);
            assert!(!tool.github_owner.is_empty());
            assert!(!tool.github_repo.is_empty());
            assert!(!tool.bundle_identifier.is_empty());
            assert!(!tool.asset_prefixes.is_empty());
            assert!(!tool.icon_key.is_empty());

            for locale in crate::i18n::Locale::ALL {
                let code = locale.as_code();
                let tagline = tool
                    .tagline_i18n
                    .get(code)
                    .map(String::as_str)
                    .unwrap_or("");
                let desc = tool
                    .description_i18n
                    .get(code)
                    .map(String::as_str)
                    .unwrap_or("");
                assert!(
                    !tagline.trim().is_empty(),
                    "missing tagline_i18n[{code}] for {}",
                    tool.id
                );
                assert!(
                    !desc.trim().is_empty(),
                    "missing description_i18n[{code}] for {}",
                    tool.id
                );
            }
        }

        for expected in [
            "dev-commander",
            "log-commander",
            "schema-commander",
            "color-commander",
            "screenshot-commander",
            "app-iconic",
            "network-commander",
            "files-and-folders",
            "editlicious",
            "task-commander",
            "comic-commander",
            "flac-commander",
            "photo-commander",
        ] {
            assert!(ids.contains(expected), "missing required tool {expected}");
        }
        Ok(())
    }
}

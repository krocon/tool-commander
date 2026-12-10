use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};
use crate::models::catalog::{CatalogTool, ToolCategory, ToolPreference};
use crate::services::catalog_service::CatalogService;
use crate::services::shell_script_service::validate_script_alias;
use crate::services::storage::Storage;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomToolProposal {
    pub owner: String,
    pub repo: String,
    pub name: String,
    pub tagline: String,
    pub asset_prefix: String,
    pub mac_app_name: String,
    pub detected_asset_count: usize,
}

fn title_case_repo(repo: &str) -> String {
    repo.split(['-', '_', '.'])
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut chars = part.chars();
            match chars.next() {
                Some(first) => format!("{}{}", first.to_uppercase(), chars.as_str()),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn derive_custom_tool_proposal(
    owner: &str,
    repo: &str,
    description: Option<&str>,
    asset_names: &[String],
) -> CustomToolProposal {
    let fallback_name = title_case_repo(repo);
    let mut prefix = fallback_name.replace(' ', ".");
    let mut mac_app_name = format!("{fallback_name}.app");

    for asset in asset_names {
        let lower = asset.to_ascii_lowercase();
        if let Some(idx) = lower.find(".app.tar.gz") {
            let stem = &asset[..idx];
            if !stem.is_empty() {
                prefix = stem.to_string();
                mac_app_name = format!("{}.app", stem.replace('.', " "));
                break;
            }
        }
        if let Some((head, _)) = asset.split_once('_')
            && !head.is_empty()
            && !head.to_ascii_lowercase().starts_with("sha256")
        {
            prefix = head.to_string();
            mac_app_name = format!("{}.app", head.replace('.', " "));
            break;
        }
    }

    CustomToolProposal {
        owner: owner.to_string(),
        repo: repo.to_string(),
        name: fallback_name,
        tagline: description
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| format!("GitHub-App {owner}/{repo}")),
        asset_prefix: prefix,
        mac_app_name,
        detected_asset_count: asset_names.len(),
    }
}

pub fn export_custom_tools_json(storage: &Storage) -> AppResult<String> {
    let tools = storage.list_custom_tools()?;
    serde_json::to_string_pretty(&tools)
        .map_err(|e| AppError::internal("Custom-Katalog konnte nicht serialisiert werden", e))
}

pub fn import_custom_tools_json(storage: &Storage, raw_json: &str) -> AppResult<usize> {
    let parsed: Vec<CatalogTool> = serde_json::from_str(raw_json)
        .map_err(|e| AppError::invalid_input(format!("Ungültiges Custom-App-JSON: {e}")))?;
    let builtin_ids: Vec<String> = CatalogService::builtin_tools()?
        .into_iter()
        .map(|t| t.id)
        .collect();
    let mut count = 0usize;
    for mut tool in parsed {
        let _ = validate_github_segment(&tool.github_owner, "Owner")?;
        let _ = validate_github_segment(&tool.github_repo, "Repo")?;
        if tool.id.trim().is_empty() || builtin_ids.contains(&tool.id) {
            return Err(AppError::invalid_input(format!(
                "Custom-App-ID „{}“ ist ungültig oder kollidiert mit dem eingebauten Katalog.",
                tool.id
            )));
        }
        if tool.name.trim().is_empty() {
            return Err(AppError::invalid_input(
                "Custom-App-Name darf nicht leer sein.",
            ));
        }
        tool.is_custom = true;
        storage.save_custom_tool(&tool)?;
        count += 1;
    }
    Ok(count)
}

const BLOCKED_ENV_VARS: &[&str] = &[
    "LD_PRELOAD",
    "LD_LIBRARY_PATH",
    "DYLD_INSERT_LIBRARIES",
    "DYLD_LIBRARY_PATH",
    "DYLD_FRAMEWORK_PATH",
    "DYLD_FALLBACK_LIBRARY_PATH",
];

pub fn validate_tool_preference(pref: &ToolPreference) -> AppResult<()> {
    if pref.custom_args.len() > 32 {
        return Err(AppError::invalid_input(
            "Maximal 32 benutzerdefinierte Start-Argumente erlaubt.",
        ));
    }
    for arg in &pref.custom_args {
        if arg.len() > 512 || arg.contains('\0') {
            return Err(AppError::invalid_input(
                "Start-Argument ist zu lang oder enthält NUL-Zeichen.",
            ));
        }
    }

    if pref.custom_env.len() > 32 {
        return Err(AppError::invalid_input(
            "Maximal 32 Umgebungsvariablen erlaubt.",
        ));
    }
    for (k, v) in &pref.custom_env {
        let upper = k.to_ascii_uppercase();
        if BLOCKED_ENV_VARS.contains(&upper.as_str()) {
            return Err(AppError::invalid_input(format!(
                "Umgebungsvariable „{k}“ ist aus Sicherheitsgründen blockiert."
            )));
        }
        let valid_key = !k.is_empty()
            && k.len() <= 64
            && (k.as_bytes()[0].is_ascii_alphabetic() || k.as_bytes()[0] == b'_')
            && k.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_');
        if !valid_key {
            return Err(AppError::invalid_input(format!(
                "Ungültiger Variablenname: „{k}“."
            )));
        }
        if v.len() > 1024 || v.contains('\0') {
            return Err(AppError::invalid_input(
                "Ungültiger Wert für Umgebungsvariable.",
            ));
        }
    }

    if let Some(keep) = pref.keep_versions_override
        && keep > 10
    {
        return Err(AppError::invalid_input("Maximal 10 Vorversionen erlaubt."));
    }

    if let Some(ref alias) = pref.cli_alias
        && !alias.trim().is_empty()
    {
        validate_script_alias(alias)?;
    }

    Ok(())
}

pub fn validate_github_segment(seg: &str, label: &str) -> AppResult<String> {
    let trimmed = seg.trim();
    if trimmed.is_empty()
        || trimmed.len() > 100
        || !trimmed
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'))
    {
        return Err(AppError::invalid_input(format!(
            "Ungültiger GitHub-{label}: „{seg}“."
        )));
    }
    Ok(trimmed.to_string())
}

#[allow(clippy::too_many_arguments)]
pub fn build_custom_tool(
    storage: &Storage,
    owner: &str,
    repo: &str,
    name: &str,
    tagline: &str,
    category: ToolCategory,
    asset_prefix: &str,
    mac_app_name: &str,
) -> AppResult<CatalogTool> {
    let owner = validate_github_segment(owner, "Owner")?;
    let repo = validate_github_segment(repo, "Repo")?;
    let id = format!(
        "custom-{}",
        repo.to_ascii_lowercase()
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' {
                c
            } else {
                '-'
            })
            .collect::<String>()
    );
    let builtin_ids: Vec<String> = CatalogService::builtin_tools()?
        .into_iter()
        .map(|t| t.id)
        .collect();
    if builtin_ids.contains(&id) {
        return Err(AppError::invalid_input(
            "Eine Custom-App darf keine eingebaute Katalog-ID überschreiben.",
        ));
    }
    let clean_name = name.trim();
    if clean_name.is_empty() {
        return Err(AppError::invalid_input("Name darf nicht leer sein."));
    }
    let prefix = if asset_prefix.trim().is_empty() {
        clean_name.replace(' ', ".")
    } else {
        asset_prefix.trim().to_string()
    };
    let mac_name = if mac_app_name.trim().is_empty() {
        format!("{clean_name}.app")
    } else {
        mac_app_name.trim().to_string()
    };

    let url = format!("https://github.com/{owner}/{repo}");
    let description_i18n = BTreeMap::from([
        (
            "de".to_string(),
            format!("Benutzerdefinierte App aus {url}"),
        ),
        ("en".to_string(), format!("Custom app from {url}")),
        (
            "fr".to_string(),
            format!("Application personnalisée depuis {url}"),
        ),
        (
            "es".to_string(),
            format!("Aplicación personalizada de {url}"),
        ),
        ("pl".to_string(), format!("Własna aplikacja z {url}")),
        (
            "ru".to_string(),
            format!("Пользовательское приложение из {url}"),
        ),
    ]);

    let tool = CatalogTool {
        id,
        name: clean_name.to_string(),
        tagline: if tagline.trim().is_empty() {
            format!("GitHub-App {owner}/{repo}")
        } else {
            tagline.trim().to_string()
        },
        tagline_i18n: BTreeMap::new(),
        description: format!("Benutzerdefinierte App aus {url}"),
        description_i18n,
        category,
        github_owner: owner.clone(),
        github_repo: repo.clone(),
        bundle_identifier: format!(
            "io.github.{}.{}",
            owner.to_lowercase(),
            repo.to_lowercase().replace('-', "")
        ),
        mac_app_name: mac_name,
        windows_exe_names: vec![format!("{clean_name}.exe")],
        linux_binary_names: vec![repo.to_lowercase()],
        asset_prefixes: vec![prefix, repo.clone()],
        icon_key: "icon.svg".to_string(),
        app_data_dir_names: vec![],
        default_cli_alias: repo.to_lowercase(),
        default_local_repo_path: None,
        parent_tool_id: None,
        supports_cli_open_path: false,
        is_custom: true,
    };

    storage.save_custom_tool(&tool)?;
    Ok(tool)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_dangerous_loader_env_vars_and_accepts_safe_prefs() {
        let mut bad = ToolPreference::default_for("editlicious");
        bad.custom_env = vec![(
            "DYLD_INSERT_LIBRARIES".to_string(),
            "/tmp/x.dylib".to_string(),
        )];
        assert!(validate_tool_preference(&bad).is_err());

        let mut bad2 = ToolPreference::default_for("editlicious");
        bad2.custom_env = vec![("LD_PRELOAD".to_string(), "/tmp/x.so".to_string())];
        assert!(validate_tool_preference(&bad2).is_err());

        let mut good = ToolPreference::default_for("editlicious");
        good.custom_env = vec![("RUST_LOG".to_string(), "info".to_string())];
        good.custom_args = vec!["--new-window".to_string()];
        assert!(validate_tool_preference(&good).is_ok());
    }

    #[test]
    fn creates_lists_and_deletes_custom_github_tools() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        let added = build_custom_tool(
            &storage,
            "krocon",
            "comic-commander-tauri",
            "Comic Commander",
            "CBZ/CBR Comic-Reader",
            ToolCategory::Files,
            "Comic.Commander",
            "Comic Commander.app",
        )?;
        assert!(added.is_custom);
        assert_eq!(CatalogService::all_tools(&storage)?.len(), 15);

        storage.delete_custom_tool(&added.id)?;
        assert_eq!(CatalogService::all_tools(&storage)?.len(), 14);
        Ok(())
    }

    #[test]
    fn derives_proposal_and_roundtrips_custom_tools_json() -> AppResult<()> {
        let proposal = derive_custom_tool_proposal(
            "krocon",
            "comic-commander",
            Some("Desktop Comic Reader"),
            &[
                "Comic.Commander.app.tar.gz".to_string(),
                "SHA256SUMS.txt".to_string(),
            ],
        );
        assert_eq!(proposal.name, "Comic Commander");
        assert_eq!(proposal.asset_prefix, "Comic.Commander");
        assert_eq!(proposal.mac_app_name, "Comic Commander.app");
        assert_eq!(proposal.tagline, "Desktop Comic Reader");

        let storage = Storage::open_in_memory()?;
        let added = build_custom_tool(
            &storage,
            "krocon",
            "comic-commander",
            &proposal.name,
            &proposal.tagline,
            ToolCategory::Files,
            &proposal.asset_prefix,
            &proposal.mac_app_name,
        )?;
        let exported = export_custom_tools_json(&storage)?;
        let storage2 = Storage::open_in_memory()?;
        let imported = import_custom_tools_json(&storage2, &exported)?;
        assert_eq!(imported, 1);
        assert_eq!(
            CatalogService::find_tool(&storage2, &added.id)?.name,
            "Comic Commander"
        );
        Ok(())
    }
}

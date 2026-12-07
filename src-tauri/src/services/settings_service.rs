use crate::error::{AppError, AppResult};
use crate::models::settings::AppSettings;
use crate::services::storage::Storage;

const MIN_UPDATE_INTERVAL_MINUTES: u32 = 15;
const MAX_UPDATE_INTERVAL_MINUTES: u32 = 10_080; // 7 days
const MAX_KEEP_VERSIONS: u8 = 10;
const MAX_THEME_ID_LEN: usize = 48;

pub struct SettingsService;

impl SettingsService {
    pub fn load(storage: &Storage) -> AppResult<AppSettings> {
        match storage.get_settings_json()? {
            Some(raw) => serde_json::from_str::<AppSettings>(&raw)
                .map_err(|e| AppError::storage("Failed to deserialize persisted settings", e)),
            None => Ok(AppSettings::default()),
        }
    }

    pub fn validate(settings: &AppSettings) -> AppResult<()> {
        if settings.theme.is_empty()
            || settings.theme.len() > MAX_THEME_ID_LEN
            || !settings
                .theme
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return Err(AppError::invalid_input(
                "theme must be a valid lowercase theme identifier",
            ));
        }

        if !(MIN_UPDATE_INTERVAL_MINUTES..=MAX_UPDATE_INTERVAL_MINUTES)
            .contains(&settings.update_check_interval_minutes)
        {
            return Err(AppError::invalid_input(format!(
                "updateCheckIntervalMinutes must be between {MIN_UPDATE_INTERVAL_MINUTES} and {MAX_UPDATE_INTERVAL_MINUTES}"
            )));
        }

        if settings.keep_previous_versions > MAX_KEEP_VERSIONS {
            return Err(AppError::invalid_input(format!(
                "keepPreviousVersions must be at most {MAX_KEEP_VERSIONS}"
            )));
        }

        if settings.language.trim().is_empty() || settings.language.len() > 16 {
            return Err(AppError::invalid_input(
                "language must be a valid locale code",
            ));
        }

        if let Some(root) = &settings.install_root
            && (root.trim().is_empty() || root.contains('\0'))
        {
            return Err(AppError::invalid_input(
                "installRoot contains invalid characters",
            ));
        }

        if let Some(dir) = &settings.shell_scripts_dir
            && (dir.trim().is_empty() || dir.contains('\0'))
        {
            return Err(AppError::invalid_input(
                "shellScriptsDir contains invalid characters",
            ));
        }

        Ok(())
    }

    pub fn save(storage: &Storage, settings: &AppSettings) -> AppResult<AppSettings> {
        Self::validate(settings)?;
        let json = serde_json::to_string(settings)
            .map_err(|e| AppError::internal("Failed to serialize settings", e))?;
        storage.save_settings_json(&json)?;
        Ok(settings.clone())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::settings::WindowMode;

    #[test]
    fn loads_defaults_when_empty() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        let loaded = SettingsService::load(&storage)?;
        assert_eq!(loaded, AppSettings::default());
        Ok(())
    }

    #[test]
    fn roundtrips_settings_and_handles_missing_legacy_fields() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        storage.save_settings_json(r#"{"theme":"light"}"#)?;

        let loaded = SettingsService::load(&storage)?;
        assert_eq!(loaded.theme, "light");
        assert_eq!(loaded.window_mode, WindowMode::Popover);
        assert_eq!(loaded.update_check_interval_minutes, 60);

        let mut updated = loaded;
        updated.theme = "catppuccin-mocha".to_string();
        updated.window_mode = WindowMode::Window;
        updated.show_companion_tools = true;
        SettingsService::save(&storage, &updated)?;

        let reloaded = SettingsService::load(&storage)?;
        assert_eq!(reloaded, updated);
        Ok(())
    }

    #[test]
    fn rejects_out_of_range_values() -> AppResult<()> {
        let storage = Storage::open_in_memory()?;
        let bad = AppSettings {
            update_check_interval_minutes: 1,
            ..Default::default()
        };
        assert!(SettingsService::save(&storage, &bad).is_err());

        let bad2 = AppSettings {
            keep_previous_versions: 99,
            ..Default::default()
        };
        assert!(SettingsService::save(&storage, &bad2).is_err());

        let bad_theme = AppSettings {
            theme: "../invalid".to_string(),
            ..Default::default()
        };
        assert!(SettingsService::save(&storage, &bad_theme).is_err());
        Ok(())
    }
}

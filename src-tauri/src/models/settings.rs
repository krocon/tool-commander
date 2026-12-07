use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    #[default]
    System,
    Dark,
    Light,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum WindowMode {
    #[default]
    Popover,
    Window,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub theme: ThemeMode,
    pub window_mode: WindowMode,
    pub language: String,
    pub auto_check_updates: bool,
    pub update_check_interval_minutes: u32,
    pub install_root: Option<String>,
    pub shell_scripts_dir: Option<String>,
    pub show_companion_tools: bool,
    pub keep_previous_versions: u8,
    pub autostart: bool,
    pub global_shortcut: Option<String>,
    pub hide_popover_on_blur: bool,
    pub shell_scripts_enabled: bool,
    pub dev_mode_enabled: bool,
    pub dev_base_dir: Option<String>,
    pub auto_update_enabled: bool,
    pub notifications_enabled: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: ThemeMode::System,
            window_mode: WindowMode::Popover,
            language: "de".to_string(),
            auto_check_updates: true,
            update_check_interval_minutes: 60,
            install_root: None,
            shell_scripts_dir: None,
            show_companion_tools: false,
            keep_previous_versions: 2,
            autostart: false,
            global_shortcut: None,
            hide_popover_on_blur: true,
            shell_scripts_enabled: false,
            dev_mode_enabled: false,
            dev_base_dir: None,
            auto_update_enabled: false,
            notifications_enabled: true,
        }
    }
}

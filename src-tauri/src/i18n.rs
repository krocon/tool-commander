use std::sync::OnceLock;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Locale {
    De,
    En,
    Fr,
    Es,
    Pl,
    Ru,
}

impl Locale {
    pub const ALL: [Self; 6] = [Self::De, Self::En, Self::Fr, Self::Es, Self::Pl, Self::Ru];

    pub const fn as_code(self) -> &'static str {
        match self {
            Self::De => "de",
            Self::En => "en",
            Self::Fr => "fr",
            Self::Es => "es",
            Self::Pl => "pl",
            Self::Ru => "ru",
        }
    }

    pub fn from_setting(setting: &str) -> Self {
        resolve_locale(setting, Some(cached_system_locale()))
    }
}

pub fn resolve_locale(setting: &str, system_lang: Option<&str>) -> Locale {
    match setting.trim().to_ascii_lowercase().as_str() {
        "de" => return Locale::De,
        "en" => return Locale::En,
        "fr" => return Locale::Fr,
        "es" => return Locale::Es,
        "pl" => return Locale::Pl,
        "ru" => return Locale::Ru,
        _ => {}
    }

    let candidate = system_lang.unwrap_or("en").trim().to_ascii_lowercase();
    if candidate.starts_with("de") {
        Locale::De
    } else if candidate.starts_with("fr") {
        Locale::Fr
    } else if candidate.starts_with("es") {
        Locale::Es
    } else if candidate.starts_with("pl") {
        Locale::Pl
    } else if candidate.starts_with("ru") {
        Locale::Ru
    } else {
        Locale::En
    }
}

fn cached_system_locale() -> &'static str {
    static SYSTEM_LOCALE: OnceLock<String> = OnceLock::new();
    SYSTEM_LOCALE.get_or_init(detect_system_locale).as_str()
}

fn detect_system_locale() -> String {
    for key in ["LC_ALL", "LC_MESSAGES", "LANG"] {
        if let Ok(val) = std::env::var(key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() && !trimmed.eq_ignore_ascii_case("C") && trimmed != "POSIX" {
                return trimmed.to_string();
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(output) = std::process::Command::new("defaults")
            .args(["read", "-g", "AppleLanguages"])
            .output()
            && output.status.success()
        {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                let candidate = line
                    .trim()
                    .trim_matches(|c| matches!(c, '"' | ',' | '(' | ')'));
                if !candidate.is_empty()
                    && candidate
                        .chars()
                        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
                {
                    return candidate.to_string();
                }
            }
        }
    }

    "en".to_string()
}

pub struct TrayTexts {
    pub open_app: &'static str,
    pub check_updates: &'static str,
    pub toggle_mode: &'static str,
    pub quit_app: &'static str,
}

pub const fn tray_texts(locale: Locale) -> TrayTexts {
    match locale {
        Locale::De => TrayTexts {
            open_app: "Tool Commander öffnen",
            check_updates: "Nach Updates suchen",
            toggle_mode: "Fenster-Modus wechseln",
            quit_app: "Tool Commander beenden",
        },
        Locale::En => TrayTexts {
            open_app: "Open Tool Commander",
            check_updates: "Check for updates",
            toggle_mode: "Switch window mode",
            quit_app: "Quit Tool Commander",
        },
        Locale::Fr => TrayTexts {
            open_app: "Ouvrir Tool Commander",
            check_updates: "Vérifier les mises à jour",
            toggle_mode: "Changer le mode de fenêtre",
            quit_app: "Quitter Tool Commander",
        },
        Locale::Es => TrayTexts {
            open_app: "Abrir Tool Commander",
            check_updates: "Buscar actualizaciones",
            toggle_mode: "Cambiar modo de ventana",
            quit_app: "Salir de Tool Commander",
        },
        Locale::Pl => TrayTexts {
            open_app: "Otwórz Tool Commander",
            check_updates: "Sprawdź aktualizacje",
            toggle_mode: "Przełącz tryb okna",
            quit_app: "Zakończ Tool Commander",
        },
        Locale::Ru => TrayTexts {
            open_app: "Открыть Tool Commander",
            check_updates: "Проверить обновления",
            toggle_mode: "Переключить режим окна",
            quit_app: "Выйти из Tool Commander",
        },
    }
}

pub fn tray_launch_tool_label(locale: Locale, tool_name: &str, version: Option<&str>) -> String {
    let ver = version.map(|v| format!(" ({v})")).unwrap_or_default();
    match locale {
        Locale::De => format!("{tool_name} öffnen{ver}"),
        Locale::En => format!("Open {tool_name}{ver}"),
        Locale::Fr => format!("Ouvrir {tool_name}{ver}"),
        Locale::Es => format!("Abrir {tool_name}{ver}"),
        Locale::Pl => format!("Otwórz {tool_name}{ver}"),
        Locale::Ru => format!("Открыть {tool_name}{ver}"),
    }
}

pub fn tray_check_updates_label(locale: Locale, update_count: usize) -> String {
    if update_count == 0 {
        return tray_texts(locale).check_updates.to_string();
    }
    match locale {
        Locale::De => format!("Nach Updates suchen ({update_count} verfügbar)"),
        Locale::En => format!("Check for updates ({update_count} available)"),
        Locale::Fr => {
            if update_count == 1 {
                "Vérifier les mises à jour (1 disponible)".to_string()
            } else {
                format!("Vérifier les mises à jour ({update_count} disponibles)")
            }
        }
        Locale::Es => {
            if update_count == 1 {
                "Buscar actualizaciones (1 disponible)".to_string()
            } else {
                format!("Buscar actualizaciones ({update_count} disponibles)")
            }
        }
        Locale::Pl => {
            let suffix = polish_available_suffix(update_count);
            format!("Sprawdź aktualizacje ({update_count} {suffix})")
        }
        Locale::Ru => format!("Проверить обновления (доступно: {update_count})"),
    }
}

pub fn tray_tooltip(locale: Locale, update_count: usize) -> String {
    if update_count == 0 {
        return "Tool Commander".to_string();
    }
    match locale {
        Locale::De => {
            if update_count == 1 {
                "Tool Commander (1 Update verfügbar)".to_string()
            } else {
                format!("Tool Commander ({update_count} Updates verfügbar)")
            }
        }
        Locale::En => {
            if update_count == 1 {
                "Tool Commander (1 update available)".to_string()
            } else {
                format!("Tool Commander ({update_count} updates available)")
            }
        }
        Locale::Fr => {
            if update_count == 1 {
                "Tool Commander (1 mise à jour disponible)".to_string()
            } else {
                format!("Tool Commander ({update_count} mises à jour disponibles)")
            }
        }
        Locale::Es => {
            if update_count == 1 {
                "Tool Commander (1 actualización disponible)".to_string()
            } else {
                format!("Tool Commander ({update_count} actualizaciones disponibles)")
            }
        }
        Locale::Pl => {
            let phrase = polish_updates_phrase(update_count);
            format!("Tool Commander ({update_count} {phrase})")
        }
        Locale::Ru => {
            let phrase = russian_updates_phrase(update_count);
            format!("Tool Commander ({update_count} {phrase})")
        }
    }
}

pub const fn notif_auto_update_title(locale: Locale) -> &'static str {
    match locale {
        Locale::De => "Tool Commander – Auto-Update",
        Locale::En => "Tool Commander – Auto-Update",
        Locale::Fr => "Tool Commander – Mise à jour auto",
        Locale::Es => "Tool Commander – Actualización automática",
        Locale::Pl => "Tool Commander – Autoaktualizacja",
        Locale::Ru => "Tool Commander – Автообновление",
    }
}

pub fn notif_auto_update_body(locale: Locale, tool_name: &str, version: &str) -> String {
    match locale {
        Locale::De => format!("{tool_name} wurde auf v{version} aktualisiert."),
        Locale::En => format!("{tool_name} was updated to v{version}."),
        Locale::Fr => format!("{tool_name} a été mis à jour vers v{version}."),
        Locale::Es => format!("{tool_name} se actualizó a v{version}."),
        Locale::Pl => format!("{tool_name} zaktualizowano do wersji v{version}."),
        Locale::Ru => format!("{tool_name} обновлён до версии v{version}."),
    }
}

pub const fn notif_updates_available_title(locale: Locale) -> &'static str {
    match locale {
        Locale::De => "Tool Commander – Updates verfügbar",
        Locale::En => "Tool Commander – Updates available",
        Locale::Fr => "Tool Commander – Mises à jour disponibles",
        Locale::Es => "Tool Commander – Actualizaciones disponibles",
        Locale::Pl => "Tool Commander – Dostępne aktualizacje",
        Locale::Ru => "Tool Commander – Доступны обновления",
    }
}

pub const fn notif_test_body(locale: Locale) -> &'static str {
    match locale {
        Locale::De => "System-Benachrichtigungen sind aktiv.",
        Locale::En => "System notifications are active.",
        Locale::Fr => "Les notifications système sont actives.",
        Locale::Es => "Las notificaciones del sistema están activas.",
        Locale::Pl => "Powiadomienia systemowe są aktywne.",
        Locale::Ru => "Системные уведомления активны.",
    }
}

pub const fn activity_app_started_title(locale: Locale) -> &'static str {
    match locale {
        Locale::De => "Tool Commander gestartet",
        Locale::En => "Tool Commander started",
        Locale::Fr => "Tool Commander démarré",
        Locale::Es => "Tool Commander iniciado",
        Locale::Pl => "Uruchomiono Tool Commander",
        Locale::Ru => "Tool Commander запущен",
    }
}

fn polish_available_suffix(count: usize) -> &'static str {
    let rem100 = count % 100;
    let rem10 = count % 10;
    if count == 1 {
        "dostępna"
    } else if (2..=4).contains(&rem10) && !(12..=14).contains(&rem100) {
        "dostępne"
    } else {
        "dostępnych"
    }
}

fn polish_updates_phrase(count: usize) -> &'static str {
    let rem100 = count % 100;
    let rem10 = count % 10;
    if count == 1 {
        "aktualizacja dostępna"
    } else if (2..=4).contains(&rem10) && !(12..=14).contains(&rem100) {
        "aktualizacje dostępne"
    } else {
        "aktualizacji dostępnych"
    }
}

fn russian_updates_phrase(count: usize) -> &'static str {
    let rem100 = count % 100;
    let rem10 = count % 10;
    if rem10 == 1 && rem100 != 11 {
        "обновление доступно"
    } else if (2..=4).contains(&rem10) && !(12..=14).contains(&rem100) {
        "обновления доступно"
    } else {
        "обновлений доступно"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_explicit_and_system_locales_with_fallback() {
        assert_eq!(resolve_locale("de", Some("en-US")), Locale::De);
        assert_eq!(resolve_locale("EN", Some("de-DE")), Locale::En);
        assert_eq!(resolve_locale("fr", Some("de-DE")), Locale::Fr);
        assert_eq!(resolve_locale("es", Some("de-DE")), Locale::Es);
        assert_eq!(resolve_locale("pl", Some("de-DE")), Locale::Pl);
        assert_eq!(resolve_locale("ru", Some("de-DE")), Locale::Ru);

        assert_eq!(resolve_locale("system", Some("de_AT.UTF-8")), Locale::De);
        assert_eq!(resolve_locale("system", Some("fr-CA")), Locale::Fr);
        assert_eq!(resolve_locale("system", Some("es-MX")), Locale::Es);
        assert_eq!(resolve_locale("system", Some("pl-PL")), Locale::Pl);
        assert_eq!(resolve_locale("system", Some("ru_RU.UTF-8")), Locale::Ru);
        assert_eq!(resolve_locale("system", Some("ja-JP")), Locale::En);
        assert_eq!(resolve_locale("system", None), Locale::En);
    }

    #[test]
    fn provides_non_empty_tray_and_notification_strings_for_all_locales() {
        for locale in Locale::ALL {
            let texts = tray_texts(locale);
            assert!(!texts.open_app.trim().is_empty());
            assert!(!texts.check_updates.trim().is_empty());
            assert!(!texts.toggle_mode.trim().is_empty());
            assert!(!texts.quit_app.trim().is_empty());

            let launch = tray_launch_tool_label(locale, "Editlicious", Some("1.3.0"));
            assert!(launch.contains("Editlicious"));
            assert!(launch.contains("(1.3.0)"));

            assert_eq!(tray_tooltip(locale, 0), "Tool Commander");
            assert!(tray_tooltip(locale, 1).contains('1'));
            assert!(tray_tooltip(locale, 3).contains('3'));
            assert!(tray_tooltip(locale, 5).contains('5'));

            assert_eq!(tray_check_updates_label(locale, 0), texts.check_updates);
            assert!(tray_check_updates_label(locale, 2).contains('2'));

            assert!(!notif_auto_update_title(locale).trim().is_empty());
            assert!(notif_auto_update_body(locale, "Dev Commander", "1.0.0").contains("1.0.0"));
            assert!(!notif_updates_available_title(locale).trim().is_empty());
            assert!(!notif_test_body(locale).trim().is_empty());
            assert!(!activity_app_started_title(locale).trim().is_empty());
        }
    }
}

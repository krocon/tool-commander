use crate::error::{AppError, AppResult};
use crate::models::settings::WindowMode;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Size2D {
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Point2D {
    pub x: i32,
    pub y: i32,
}

pub const POPOVER_SIZE: Size2D = Size2D {
    width: 460,
    height: 680,
};

pub const WINDOW_SIZE: Size2D = Size2D {
    width: 1000,
    height: 700,
};

/// Computes a screen-clamped physical coordinate for anchoring the popover window
/// cleanly next to the system tray icon across macOS, Windows, and Linux multi-monitor setups.
pub fn compute_popover_position(
    tray_rect: Rect,
    work_area: Rect,
    popover_size: Size2D,
    gap: i32,
) -> Point2D {
    let tray_w = i32::try_from(tray_rect.width).unwrap_or(24);
    let tray_h = i32::try_from(tray_rect.height).unwrap_or(24);
    let pop_w = i32::try_from(popover_size.width).unwrap_or(460);
    let pop_h = i32::try_from(popover_size.height).unwrap_or(680);
    let work_w = i32::try_from(work_area.width).unwrap_or(1280);
    let work_h = i32::try_from(work_area.height).unwrap_or(800);

    let work_left = work_area.x;
    let work_top = work_area.y;
    let work_right = work_area.x.saturating_add(work_w);
    let work_bottom = work_area.y.saturating_add(work_h);

    let tray_center_x = tray_rect.x.saturating_add(tray_w / 2);
    let tray_center_y = tray_rect.y.saturating_add(tray_h / 2);

    let dist_top = (tray_rect.y - work_top).abs();
    let dist_bottom = (work_bottom - tray_rect.y.saturating_add(tray_h)).abs();
    let dist_left = (tray_rect.x - work_left).abs();
    let dist_right = (work_right - tray_rect.x.saturating_add(tray_w)).abs();

    let min_vertical = dist_top.min(dist_bottom);
    let min_horizontal = dist_left.min(dist_right);

    let (raw_x, raw_y) = if min_vertical <= min_horizontal {
        let x = tray_center_x.saturating_sub(pop_w / 2);
        let y = if dist_top <= dist_bottom {
            tray_rect.y.saturating_add(tray_h).saturating_add(gap)
        } else {
            tray_rect.y.saturating_sub(pop_h).saturating_sub(gap)
        };
        (x, y)
    } else {
        let y = tray_center_y.saturating_sub(pop_h / 2);
        let x = if dist_left <= dist_right {
            tray_rect.x.saturating_add(tray_w).saturating_add(gap)
        } else {
            tray_rect.x.saturating_sub(pop_w).saturating_sub(gap)
        };
        (x, y)
    };

    let max_x = work_right.saturating_sub(pop_w).max(work_left);
    let max_y = work_bottom.saturating_sub(pop_h).max(work_top);

    Point2D {
        x: raw_x.clamp(work_left, max_x),
        y: raw_y.clamp(work_top, max_y),
    }
}

pub fn validate_shortcut_string(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err(AppError::invalid_input(
            "Tastenkürzel darf nicht leer oder länger als 64 Zeichen sein.",
        ));
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err(AppError::invalid_input(
            "Tastenkürzel enthält ungültige Steuerzeichen.",
        ));
    }
    let parts: Vec<&str> = trimmed.split('+').map(str::trim).collect();
    if parts.len() < 2 || parts.iter().any(|p| p.is_empty()) {
        return Err(AppError::invalid_input(
            "Tastenkürzel benötigt mindestens einen Modifikator und eine Taste (z. B. CmdOrCtrl+Shift+T).",
        ));
    }
    Ok(parts.join("+"))
}

/// Returns `true` when clicking the tray icon (or pressing the global shortcut)
/// should hide the main window rather than reveal/focus it. Minimized windows
/// must be restored instead of hidden.
pub fn should_hide_on_toggle(is_visible: bool, is_minimized: bool) -> bool {
    is_visible && !is_minimized
}

/// Returns `true` when losing window focus should auto-hide the popover window.
/// Ignores stale blur notifications that arrive while the window is already
/// focused again (e.g. immediately after an app-icon reopen).
pub fn should_hide_popover_on_blur(
    mode: WindowMode,
    hide_popover_on_blur: bool,
    pinned: bool,
    still_focused: bool,
) -> bool {
    !pinned && !still_focused && mode == WindowMode::Popover && hide_popover_on_blur
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn anchors_below_macos_top_menu_bar() {
        let work_area = Rect {
            x: 0,
            y: 38,
            width: 1728,
            height: 1079,
        };
        let tray = Rect {
            x: 1320,
            y: 0,
            width: 28,
            height: 38,
        };
        let pos = compute_popover_position(tray, work_area, POPOVER_SIZE, 6);
        assert_eq!(pos.x, 1320 + 14 - 230);
        assert_eq!(pos.y, 44);
    }

    #[test]
    fn anchors_above_windows_bottom_taskbar() {
        let work_area = Rect {
            x: 0,
            y: 0,
            width: 1920,
            height: 1040,
        };
        let tray = Rect {
            x: 1750,
            y: 1040,
            width: 32,
            height: 40,
        };
        let pos = compute_popover_position(tray, work_area, POPOVER_SIZE, 6);
        // Clamped so right edge stays within 1920
        assert_eq!(pos.x, 1920 - 460);
        assert_eq!(pos.y, 1040 - 680 - 6);
    }

    #[test]
    fn supports_negative_multi_monitor_coordinates() {
        let work_area = Rect {
            x: -1920,
            y: 0,
            width: 1920,
            height: 1080,
        };
        let tray = Rect {
            x: -1900,
            y: 0,
            width: 24,
            height: 28,
        };
        let pos = compute_popover_position(tray, work_area, POPOVER_SIZE, 4);
        assert_eq!(pos.x, -1920);
        assert_eq!(pos.y, 32);
    }

    #[test]
    fn clamps_when_screen_smaller_than_popover() {
        let work_area = Rect {
            x: 0,
            y: 0,
            width: 400,
            height: 600,
        };
        let tray = Rect {
            x: 200,
            y: 0,
            width: 20,
            height: 20,
        };
        let pos = compute_popover_position(tray, work_area, POPOVER_SIZE, 4);
        assert_eq!(pos.x, 0);
        assert_eq!(pos.y, 0);
    }

    #[test]
    fn anchors_beside_left_and_right_taskbars() {
        let work_area = Rect {
            x: 60,
            y: 0,
            width: 1860,
            height: 1080,
        };
        let left_tray = Rect {
            x: 0,
            y: 500,
            width: 60,
            height: 40,
        };
        let pos = compute_popover_position(left_tray, work_area, POPOVER_SIZE, 8);
        assert_eq!(pos.x, 68);
        assert_eq!(pos.y, 520 - 340);
    }

    #[test]
    fn validates_shortcuts() {
        assert_eq!(
            validate_shortcut_string(" CmdOrCtrl + Shift + T ")
                .ok()
                .as_deref(),
            Some("CmdOrCtrl+Shift+T")
        );
        assert!(validate_shortcut_string("").is_err());
        assert!(validate_shortcut_string("T").is_err());
        assert!(validate_shortcut_string("Ctrl+\nT").is_err());
    }

    #[test]
    fn toggle_restores_hidden_or_minimized_window() {
        assert!(should_hide_on_toggle(true, false));
        assert!(!should_hide_on_toggle(true, true));
        assert!(!should_hide_on_toggle(false, false));
        assert!(!should_hide_on_toggle(false, true));
    }

    #[test]
    fn blur_hides_only_unpinned_unfocused_popover() {
        assert!(should_hide_popover_on_blur(
            WindowMode::Popover,
            true,
            false,
            false
        ));
        assert!(!should_hide_popover_on_blur(
            WindowMode::Popover,
            true,
            false,
            true
        ));
        assert!(!should_hide_popover_on_blur(
            WindowMode::Popover,
            true,
            true,
            false
        ));
        assert!(!should_hide_popover_on_blur(
            WindowMode::Popover,
            false,
            false,
            false
        ));
        assert!(!should_hide_popover_on_blur(
            WindowMode::Window,
            true,
            false,
            false
        ));
    }
}

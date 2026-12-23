use std::sync::atomic::Ordering;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::menu::{Menu, MenuBuilder, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Size};

use crate::AppState;
use crate::error::{AppError, AppResult};
use crate::i18n::{
    Locale, tray_check_updates_label, tray_launch_tool_label, tray_texts, tray_tooltip,
};
use crate::models::settings::WindowMode;
use crate::services::settings_service::SettingsService;
use crate::services::window_layout::{
    POPOVER_SIZE, Rect, Size2D, WINDOW_SIZE, compute_popover_position, should_hide_on_toggle,
};

pub const MAIN_TRAY_ID: &str = "main-tray";
const BLUR_DEBOUNCE_MS: u64 = 200;

#[derive(Debug, Clone)]
pub struct TrayQuickTool {
    pub id: String,
    pub name: String,
    pub version: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct TraySnapshot {
    pub quick_tools: Vec<TrayQuickTool>,
    pub update_count: usize,
}

pub fn now_epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}

fn active_locale(app: &AppHandle) -> Locale {
    let setting = app
        .try_state::<AppState>()
        .and_then(|s| SettingsService::load(&s.storage).ok())
        .map(|s| s.language)
        .unwrap_or_else(|| "de".to_string());
    Locale::from_setting(&setting)
}

pub fn setup_tray(app: &AppHandle) -> AppResult<()> {
    let locale = active_locale(app);
    let menu = build_tray_menu(app, &[], 0, locale)?;

    let mut builder = TrayIconBuilder::with_id(MAIN_TRAY_ID)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip("Tool Commander")
        .on_menu_event(|app, event| {
            handle_tray_menu_event(app, event.id().as_ref());
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                rect,
                ..
            } = event
            {
                let app = tray.app_handle();
                let tray_rect = tauri_rect_to_layout(&rect);
                let _ = toggle_main_window(app, Some(tray_rect));
            }
        });

    #[cfg(target_os = "macos")]
    {
        if let Ok(icon) =
            tauri::image::Image::from_bytes(include_bytes!("../icons/tray-template.png"))
        {
            builder = builder.icon_templated(icon);
        } else if let Some(icon) = app.default_window_icon().cloned() {
            builder = builder.icon_templated(icon);
        }
    }

    #[cfg(not(target_os = "macos"))]
    {
        if let Some(icon) = app.default_window_icon().cloned() {
            builder = builder.icon(icon);
        }
    }

    builder
        .build(app)
        .map_err(|e| AppError::internal("Failed to build system tray icon", e))?;

    Ok(())
}

pub fn rebuild_tray_menu(
    app: &AppHandle,
    quick_tools: &[TrayQuickTool],
    update_count: usize,
) -> AppResult<()> {
    if let Some(state) = app.try_state::<AppState>()
        && let Ok(mut snap) = state.tray_snapshot.lock()
    {
        snap.quick_tools = quick_tools.to_vec();
        snap.update_count = update_count;
    }

    let locale = active_locale(app);
    apply_tray_contents(app, quick_tools, update_count, locale)
}

pub fn refresh_tray_language(app: &AppHandle, language_setting: &str) -> AppResult<()> {
    let snapshot = app
        .try_state::<AppState>()
        .and_then(|s| s.tray_snapshot.lock().ok().map(|guard| guard.clone()))
        .unwrap_or_default();

    let locale = Locale::from_setting(language_setting);
    apply_tray_contents(app, &snapshot.quick_tools, snapshot.update_count, locale)
}

fn apply_tray_contents(
    app: &AppHandle,
    quick_tools: &[TrayQuickTool],
    update_count: usize,
    locale: Locale,
) -> AppResult<()> {
    let Some(tray) = app.tray_by_id(MAIN_TRAY_ID) else {
        return Ok(());
    };
    let menu = build_tray_menu(app, quick_tools, update_count, locale)?;
    tray.set_menu(Some(menu))
        .map_err(|e| AppError::internal("Failed to update tray menu", e))?;

    let tooltip = tray_tooltip(locale, update_count);
    let _ = tray.set_tooltip(Some(tooltip));
    Ok(())
}

fn build_tray_menu(
    app: &AppHandle,
    quick_tools: &[TrayQuickTool],
    update_count: usize,
    locale: Locale,
) -> AppResult<Menu<tauri::Wry>> {
    let texts = tray_texts(locale);
    let mut builder = MenuBuilder::new(app);

    let open_item = MenuItem::with_id(app, "tray_open", texts.open_app, true, None::<&str>)
        .map_err(|e| AppError::internal("Failed to create tray menu item", e))?;
    builder = builder.item(&open_item);

    if !quick_tools.is_empty() {
        let sep = PredefinedMenuItem::separator(app)
            .map_err(|e| AppError::internal("Failed to create tray separator", e))?;
        builder = builder.item(&sep);

        for tool in quick_tools.iter().take(10) {
            let label = tray_launch_tool_label(locale, &tool.name, tool.version.as_deref());
            let item = MenuItem::with_id(
                app,
                format!("tray_launch:{}", tool.id),
                label,
                true,
                None::<&str>,
            )
            .map_err(|e| AppError::internal("Failed to create quick-launch item", e))?;
            builder = builder.item(&item);
        }
    }

    let sep_mid = PredefinedMenuItem::separator(app)
        .map_err(|e| AppError::internal("Failed to create tray separator", e))?;
    builder = builder.item(&sep_mid);

    let updates_label = tray_check_updates_label(locale, update_count);
    let check_updates =
        MenuItem::with_id(app, "tray_check_updates", updates_label, true, None::<&str>)
            .map_err(|e| AppError::internal("Failed to create update menu item", e))?;
    let toggle_mode = MenuItem::with_id(
        app,
        "tray_toggle_mode",
        texts.toggle_mode,
        true,
        None::<&str>,
    )
    .map_err(|e| AppError::internal("Failed to create mode menu item", e))?;
    let sep_end = PredefinedMenuItem::separator(app)
        .map_err(|e| AppError::internal("Failed to create tray separator", e))?;
    let quit_item = MenuItem::with_id(app, "tray_quit", texts.quit_app, true, None::<&str>)
        .map_err(|e| AppError::internal("Failed to create quit menu item", e))?;

    builder
        .item(&check_updates)
        .item(&toggle_mode)
        .item(&sep_end)
        .item(&quit_item)
        .build()
        .map_err(|e| AppError::internal("Failed to assemble tray menu", e))
}

fn handle_tray_menu_event(app: &AppHandle, id: &str) {
    match id {
        "tray_open" => {
            let _ = show_main_window(app, None);
        }
        "tray_check_updates" => {
            let _ = show_main_window(app, None);
            let _ = app.emit("tray://check-updates", ());
        }
        "tray_toggle_mode" => {
            if let Some(state) = app.try_state::<AppState>()
                && let Ok(mut settings) = SettingsService::load(&state.storage)
            {
                settings.window_mode = match settings.window_mode {
                    WindowMode::Popover => WindowMode::Window,
                    WindowMode::Window => WindowMode::Popover,
                };
                if let Ok(saved) = SettingsService::save(&state.storage, &settings) {
                    let _ = apply_window_mode(app, saved.window_mode);
                    let _ = app.emit("settings://changed", &saved);
                }
            }
        }
        "tray_quit" => {
            if let Some(state) = app.try_state::<AppState>() {
                state.is_quitting.store(true, Ordering::SeqCst);
            }
            app.exit(0);
        }
        other if other.starts_with("tray_launch:") => {
            if let Some(tool_id) = other.strip_prefix("tray_launch:") {
                if let Some(state) = app.try_state::<AppState>() {
                    let _ = crate::commands::tools::launch_tool_internal(&state, tool_id, None);
                }
                let _ = app.emit("tray://launch-tool", tool_id.to_string());
            }
        }
        _ => {}
    }
}

pub fn toggle_main_window(app: &AppHandle, tray_rect: Option<Rect>) -> AppResult<()> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    let is_visible = window.is_visible().unwrap_or(false);
    let is_minimized = window.is_minimized().unwrap_or(false);
    if should_hide_on_toggle(is_visible, is_minimized) {
        let _ = window.hide();
        let _ = app.emit("window://visibility", false);
        return Ok(());
    }

    if let Some(state) = app.try_state::<AppState>() {
        let last_blur = state.last_blur_ms.load(Ordering::SeqCst);
        if now_epoch_ms().saturating_sub(last_blur) < BLUR_DEBOUNCE_MS {
            return Ok(());
        }
    }

    show_main_window(app, tray_rect)
}

pub fn show_main_window(app: &AppHandle, tray_rect: Option<Rect>) -> AppResult<()> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };

    let mode = app
        .try_state::<AppState>()
        .and_then(|s| SettingsService::load(&s.storage).ok())
        .map(|s| s.window_mode)
        .unwrap_or(WindowMode::Popover);

    if mode == WindowMode::Popover
        && let Some(rect) = tray_rect
        && let Ok(Some(monitor)) = window.current_monitor()
    {
        let area = monitor.work_area();
        let work_rect = Rect {
            x: area.position.x,
            y: area.position.y,
            width: area.size.width,
            height: area.size.height,
        };
        let scale = monitor.scale_factor();
        let pop_physical = Size2D {
            width: (f64::from(POPOVER_SIZE.width) * scale).round() as u32,
            height: (f64::from(POPOVER_SIZE.height) * scale).round() as u32,
        };
        let pos = compute_popover_position(rect, work_rect, pop_physical, 6);
        let _ = window.set_position(PhysicalPosition::new(pos.x, pos.y));
    }

    #[cfg(target_os = "macos")]
    let _ = app.show();

    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
    let _ = app.emit("window://visibility", true);
    Ok(())
}

pub fn apply_window_mode(app: &AppHandle, mode: WindowMode) -> AppResult<()> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };

    match mode {
        WindowMode::Popover => {
            let _ = window.set_size(Size::Logical(LogicalSize::new(
                f64::from(POPOVER_SIZE.width),
                f64::from(POPOVER_SIZE.height),
            )));
            let _ = window.set_always_on_top(true);
        }
        WindowMode::Window => {
            let _ = window.set_always_on_top(false);
            let _ = window.set_size(Size::Logical(LogicalSize::new(
                f64::from(WINDOW_SIZE.width),
                f64::from(WINDOW_SIZE.height),
            )));
            let _ = window.center();
        }
    }
    #[cfg(target_os = "macos")]
    let _ = app.show();

    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
    Ok(())
}

fn tauri_rect_to_layout(rect: &tauri::Rect) -> Rect {
    let (x, y) = match rect.position {
        tauri::Position::Physical(p) => (p.x, p.y),
        tauri::Position::Logical(p) => (p.x.round() as i32, p.y.round() as i32),
    };
    let (width, height) = match rect.size {
        tauri::Size::Physical(s) => (s.width, s.height),
        tauri::Size::Logical(s) => (s.width.round() as u32, s.height.round() as u32),
    };
    Rect {
        x,
        y,
        width,
        height,
    }
}

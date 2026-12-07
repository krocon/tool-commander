# Architektur – Tool Commander

## Schichtenmodell

1. **Frontend (`src/`):** Angular 22 (zoneless, Signals, Standalone, `OnPush`). Kommuniziert ausschließlich über die abstrakte Fassade `BackendApi` (`TauriBackendApi` in Produktion, `FakeBackendApi` in Tests).
2. **Tauri-Adapter (`src-tauri/src/lib.rs`, `commands/`, `tray.rs`):** Dünne Command-Schicht, native System-Tray-/Menüleisten-Steuerung, Single-Instance, Autostart, Global Hotkey und Event-Emission.
3. **Domänen-Services (`src-tauri/src/services/`):** Frei von Tauri-Abhängigkeiten, vollständig offline unit-testbar (`Storage`, `SettingsService`, `window_layout`, sowie Katalog, Discovery, GitHub, Downloads, Installer, Projects, Shell-Scripts, Scheduler).
4. **Persistenz:** SQLite (`WAL`, `PRAGMA foreign_keys = ON`, `STRICT`-Tabellen) unter `<app_data_dir>/tool-commander.sqlite`, verwaltet über `PRAGMA user_version`-Migrationen.

## Tray- & Fenster-Architektur

- **Popover-Modus (`popover`, 460 × 680):** Verankert sich über `compute_popover_position` sauber neben dem Tray-Icon (Multi-Monitor- und HiDPI-sicher), blendet optional bei Fokusverlust aus (pausierbar per Pin-Button) und nutzt einen 200-ms-Blur-Debounce gegen Flackern beim Klick aufs Tray-Icon.
- **Vollfenster-Modus (`window`, 1000 × 700):** Reguläres Desktop-Fenster mit `tauri-plugin-window-state`.
- **Schließen vs. Beenden:** `CloseRequested` blendet das Fenster ins Tray aus; echtes Beenden erfolgt über das Tray-Menü oder `window_quit`.

## SQLite-Schema

- **v1:** `settings`, `activity_events`
- **v2:** `tool_preferences`, `installed_versions`
- **v3:** `release_cache`, `github_rate_limit`
- **v4:** `project_roots`, `project_preferences`
- **v5:** `notified_releases` + `idx_activity_events_tool`

## App-Icons

Die Icons unter `public/app-icons/` stammen aus den jeweiligen Schwester-Repositories von Marc Kronberg (MIT-Lizenz).

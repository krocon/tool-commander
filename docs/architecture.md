# Architektur – Tool Commander

## Schichtenmodell

1. **Frontend (`src/`):** Angular 22 (zoneless, Signals, Standalone, `OnPush`). Kommuniziert ausschließlich über die abstrakte Fassade `BackendApi` (`TauriBackendApi` in Produktion, `FakeBackendApi` in Tests).
2. **Tauri-Adapter (`src-tauri/src/lib.rs`, `commands/`, `tray.rs`):** Dünne Command-Schicht, Fenster-/Tray-Steuerung und Event-Emission.
3. **Domänen-Services (`src-tauri/src/services/`):** Frei von Tauri-Abhängigkeiten, vollständig offline unit-testbar (`Storage`, `SettingsService`, später Katalog, Discovery, GitHub, Downloads, Installer, Projects, Shell-Scripts, Scheduler).
4. **Persistenz:** SQLite (`WAL`, `PRAGMA foreign_keys = ON`, `STRICT`-Tabellen) unter `<app_data_dir>/tool-commander.sqlite`, verwaltet über `PRAGMA user_version`-Migrationen.

## SQLite-Schema

- **v1:** `settings`, `activity_events`

# Prompt 001: Projekt-Grundgerüst, App-Shell, SQLite, Settings & Themes

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/001-projekt-grundgeruest-und-shell.md` aus.“
> **Phase:** 1 (Fundament) · **Prio:** P0 · **Größe:** M-L
> **Voraussetzung:** Leeres Repo `/Users/marckronberg/dev.nosync/tool-commander` (mit Remote `https://github.com/krocon/tool-commander.git`).
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Das technische Fundament für **Tool Commander** steht komplett lauffähig, getestet und lint-frei: ein modernes **Tauri 2 + Angular 22 (zoneless) + Rust (Edition 2024)**-Projekt mit strengem TypeScript, `pnpm check`-Qualitätsgate, typisierter `BackendApi`/`FakeBackendApi`-Grenze, SQLite-Persistenz mit Migrations-Engine, Dark-/Light-Design-System (inkl. automatischem Kontrast-Check `pnpm contrast`), zentralem Aktions-/Tastatursystem und der 3-Tab-Grundshell (**Tools**, **Projects**, **Activity** + **Einstellungen**).

Als technische Stil- und Strukturvorlagen im gleichen Workspace dienen `/Users/marckronberg/dev.nosync/network-commander` und `/Users/marckronberg/dev.nosync/editlicious` (MIT, gleicher Autor).

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Angular-Setup | Angular 22.2+, `provideZonelessChangeDetection()`, kein `zone.js`, Standalone Components, `ChangeDetectionStrategy.OnPush`, Signals, Vitest 5 über `ng test` | Maximale Performance im dauerhaft laufenden Tray-Client und 1:1 konsistent mit Marcs Suite. |
| Tauri-2-Sicherheit | Bundle-ID `io.github.krocon.toolcommander`, minimale Capabilities in `capabilities/default.json`; WebView bekommt **keine** Rechte für `fs`, `shell`, `http` oder `process` | Zero-Trust-WebView: alle sensiblen Zugriffe passieren typisiert und validiert in Rust. |
| Rust-Lints | `edition = "2024"`, `unsafe_code = "forbid"`, `clippy::unwrap_used = "deny"`, `clippy::expect_used = "deny"`, `clippy::panic = "deny"` | Verhindert stille Panics im Hintergrund-Dienst und sichert hohe Code-Qualität ab Tag 1. |
| Persistenz | SQLite (`rusqlite` mit `bundled`, `WAL`, `foreign_keys = ON`, `STRICT`-Tabellen) in `<app_data_dir>/tool-commander.sqlite` + `PRAGMA user_version` | Atomare Updates für Katalog-Cache, Installationen, Rollback-Historie, Projekte, Activity-Feed und Settings. |
| Design-Tokens & Kontrast | CSS Custom Properties in `src/styles.scss` für `dark` und `light` (Toolbox-inspirierte klare Karten- & Listen-Ästhetik), maschinell geprüft durch `scripts/contrast-check.mjs` (`pnpm contrast`) | Garantiert WCAG-AA-Kontrast ab dem ersten Commit und verhindert kontrastarme Badges. |

---

## Backend (Rust – `src-tauri/`)

1. **Projekt-Setup (`src-tauri/Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`):**
   - `productName`: `"Tool Commander"`, `identifier`: `"io.github.krocon.toolcommander"`, `version`: `"../package.json"`.
   - Startfenster `main`: `title: "Tool Commander"`, initial `width: 460`, `height: 680`, `minWidth: 380`, `minHeight: 520`, `resizable: true`, `decorations: true` (Feintuning Popover vs. Vollfenster folgt in Prompt `002`).
   - Strenge CSP in `tauri.conf.json` (`default-src 'self'; img-src 'self' data: asset: https://asset.localhost; style-src 'self' 'unsafe-inline'; script-src 'self'`).
   - App-Icon-Basis unter `src-tauri/icons/` (vorläufiges klares SVG-Icon + PNG-Set, später jederzeit mit AppIconic austauschbar).
2. **Fehlervertrag (`src-tauri/src/error.rs`):**
   - `AppError { code: ErrorCode, message: String, details: Option<String> }` (`Serialize`).
   - `ErrorCode`: `InvalidInput`, `NotFound`, `PermissionDenied`, `NetworkError`, `RateLimited`, `ChecksumMismatch`, `ArchiveError`, `InstallFailed`, `AlreadyRunning`, `StorageError`, `Cancelled`, `Internal`.
3. **SQLite-Storage (`src-tauri/src/services/storage.rs`, frei von Tauri):**
   - `Storage::open(path)` und `Storage::open_in_memory()` (für schnelle Unit-Tests).
   - Migration `1`:
     - `settings` (`key TEXT PRIMARY KEY`, `value_json TEXT NOT NULL`, `updated_at TEXT NOT NULL`) `STRICT`
     - `activity_events` (`id INTEGER PRIMARY KEY AUTOINCREMENT`, `ts TEXT NOT NULL`, `level TEXT NOT NULL`, `kind TEXT NOT NULL`, `tool_id TEXT`, `title TEXT NOT NULL`, `detail TEXT`) `STRICT`
   - Methoden: `get_settings_json()`, `save_settings_json()`, `record_event()`, `list_events(limit, offset)`.
4. **Einstellungen (`src-tauri/src/models/settings.rs`, `src-tauri/src/services/settings_service.rs`):**
   - `AppSettings`: `theme: ThemeMode` (`system` | `dark` | `light`), `windowMode: WindowMode` (`popover` | `window`), `language: String` (`"de"`), `autoCheckUpdates: bool` (`true`), `updateCheckIntervalMinutes: u32` (`60`), `installRoot: Option<String>`, `shellScriptsDir: Option<String>`, `showCompanionTools: bool` (`false`), `keepPreviousVersions: u8` (`2`), `autostart: bool` (`false`), `globalShortcut: Option<String>`.
   - Fehlende Felder beim Laden über `#[serde(default)]` abwärtskompatibel ergänzen.
5. **Basis-Commands (`src-tauri/src/commands/system.rs`):**
   - `app_info() -> AppInfo` (Name, Version, OS, Arch, `appDataDir`, `defaultInstallDir`)
   - `settings_get() -> AppSettings`
   - `settings_update(patch: AppSettings) -> AppSettings` (validiert Eingaben, persistiert, emittiert Event `settings://changed`)
   - `activity_list(limit: u32, offset: u32) -> Vec<ActivityEvent>`

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Workspace & Tooling (`package.json`, `angular.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.editorconfig`, `.gitignore`):**
   - Skripte: `start`, `build`, `test`, `lint`, `format`, `format:check`, `contrast`, `rust:fmt`, `rust:lint`, `rust:test`, `tauri:dev`, `check` (führt alle Frontend- & Rust-Checks gebündelt aus).
   - Keine `zone.js` in `package.json`, `angular.json` oder `tsconfig`.
2. **Backend-Brücke (`src/app/core/`):**
   - `backend/call.ts` (einziger Ort für `invoke()`, mappt Backend-Fehler sauber auf `AppError`).
   - `backend/events.ts` (einziger Ort für `listen()`, liefert typisierte Cleanup-Funktionen).
   - `api/backend-api.ts` (abstrakter Angular InjectionToken / Klasse `BackendApi`) + `tauri-backend-api.ts` + `src/testing/fake-backend-api.ts`.
   - `models/app.models.ts` (spiegelt `AppInfo`, `AppSettings`, `ActivityEvent`, `AppError`).
3. **Theme & Kontrast (`src/styles.scss`, `src/app/core/theme/`):**
   - Vollständige semantische Design-Tokens (`--bg-app`, `--bg-surface`, `--bg-surface-hover`, `--bg-elevated`, `--border-subtle`, `--border-strong`, `--text-primary`, `--text-secondary`, `--text-muted`, `--accent`, `--accent-hover`, `--accent-fg`, `--status-success`, `--status-warning`, `--status-danger`, `--status-info`, `--focus-ring`) für **Dark** (Default-Vibe wie JetBrains Toolbox) und **Light**.
   - `ThemeService` folgt `system` (`prefers-color-scheme`), `dark` oder `light` über `data-theme`-Attribut auf `document.documentElement`.
   - `scripts/contrast-check.mjs` + `contrast-pairs.json`: prüft alle definierten Text-/Hintergrund-Paare gegen WCAG AA (≥ 4.5:1 für Normaltext, ≥ 3:1 für UI-Elemente) für beide Themes.
4. **Aktionssystem & Tastatur (`src/app/core/actions/`):**
   - `action-catalog.ts`: initiale Aktionen `NAV_TOOLS` (`Cmd/Ctrl+1`), `NAV_PROJECTS` (`Cmd/Ctrl+2`), `NAV_ACTIVITY` (`Cmd/Ctrl+3`), `NAV_SETTINGS` (`Cmd/Ctrl+,`), `FOCUS_SEARCH` (`Cmd/Ctrl+K`), `TOGGLE_THEME`.
   - `keymap.ts` & `action.service.ts` (zentraler Key-Dispatcher, respektiert Eingabefelder sinnvoll).
5. **App-Shell (`src/app/app.ts` + Lazy-Feature-Stubs):**
   - Kompakter Toolbox-Header: Logo + „Tool Commander“, Tabs (`Tools`, `Projects`, `Activity`), rechts Aktionsbuttons (Refresh-Platzhalter für `004`, Theme-Toggle, Einstellungen-Zahnrad).
   - Responsive Layout-Verhalten: funktioniert sauber ab `380 px` Breite (Popover-Modus) bis `1440 px+` (Vollfenster-Modus).
   - Ehrliche, saubere Leerzustände auf den Feature-Seiten (`ToolsPage`, `ProjectsPage`, `ActivityPage`), funktionsfähige `SettingsPage` (Theme, Sprache, Fenster-Modus, Update-Intervall, Begleit-Tools-Schalter) verbunden mit `SettingsStore` → SQLite!

---

## Fallen & Randfälle

- **Angular 22 + Vitest:** Sicherstellen, dass `ng test` mit Vitest und `provideZonelessChangeDetection()` ohne Zone.js-Import läuft (`TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] })`).
- **Tauri-Umgebung im Browser (`pnpm start`):** Wenn das Frontend ohne Tauri-Host im Browser geöffnet wird (z. B. für schnelles UI-Debugging oder Playwright E2E), darf die App nicht crashen — erkennbar über `window.__TAURI_INTERNALS__` und klarer Fehlermeldung bzw. injizierbarem `FakeBackendApi` im Testmodus.
- **SQLite-Pfad-Erstellung:** Vor `Storage::open` unbedingt `std::fs::create_dir_all(parent)` aufrufen.

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:** `Storage` Migration v1 (idempotent bei erneutem Öffnen), `SettingsService` Default/Roundtrip/Abwärtskompatibilität bei fehlenden Feldern, `ActivityEvent` Schreiben & Lesen.
2. **Frontend-Specs:** `SettingsStore` (laden, aktualisieren, Fehlerbehandlung via `FakeBackendApi`), `ThemeService` (system/dark/light), `ActionService` (Shortcut-Dispatch), `App` Shell Rendering & Tab-Navigation.
3. **Echte App (`pnpm tauri:dev`):** Startet ohne Konsolenfehler, Theme-Wechsel und Settings-Änderung überleben einen Neustart (SQLite), Layout sauber bei 440×680 px und 1000×720 px, hell und dunkel.
4. **Doku angelegt:** Basis-`README.md`, `CLAUDE.md`, `docs/architecture.md`, `docs/themes.md`.

---

## Definition of Done

- [ ] `pnpm check` läuft komplett grün (`format:check`, `lint`, `contrast`, `test`, `build`, `rust:fmt`, `rust:lint`, `rust:test`)
- [ ] Keine `zone.js`, kein `unsafe`, kein `unwrap()`/`expect()`/`panic!()` im Produktionscode
- [ ] WebView-Capabilities minimal (kein `fs`/`shell`/`http`)
- [ ] Settings-Persistenz in SQLite nach App-Neustart verifiziert
- [ ] `prompts/README.md` aktualisiert und dieser Prompt nach `prompts/done/` verschoben

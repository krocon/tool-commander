# Tool Commander — Architektur & Sicherheitsmodell

> [English](../architecture.md) · **[Deutsch](architecture.md)** · [Français](../fr/architecture.md) · [Español](../es/architecture.md) · [Polski](../pl/architecture.md) · [Русский](../ru/architecture.md)

## 1. Schichtenarchitektur

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Angular 22 Frontend (zoneless, Signals, Standalone, OnPush)          │
│  - Shell (app.ts): Topbar, Popover/Window-Toggle, Self-Update-Banner │
│  - Features: Tools, Projects, Activity, Settings (+ Unter-Panels)    │
│  - Core: BackendApi (abstract) ← TauriBackendApi / Fake / E2eMock    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Tauri IPC (invoke + events)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Dünne Command-Schicht (src-tauri/src/commands/*)                     │
│  system · window · tools · releases · downloads · install · projects │
│  developer · activity · tool_settings · diagnostics                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Reine Rust-Services (ohne Tauri)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Domain-Services (src-tauri/src/services/*)                           │
│  Catalog · Discovery · Launcher · GitHub (ETag) · AssetMatcher       │
│  VersionResolver · MarkdownAst · Checksum · Download · ArchiveExtract│
│  Installer · Projects · ShellScripts · DevWorkspace · Scheduler      │
│  ToolSettings · StorageCleanup · SelfUpdate · Diagnostics · Backup   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ Persistenz & OS-Integration                                          │
│  SQLite (WAL, STRICT, v6) · OS-Schlüsselbund (keyring) · Native Tray │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. SQLite-Schema-Historie (`user_version = 6`)

| Version | Hinzugefügte Tabellen / Spalten                                                               | Zweck                                                                     |
| ------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **v1**  | `settings`, `activity_events`                                                                 | Globale Einstellungen als JSON & zeitgestempeltes Aktivitätsprotokoll     |
| **v2**  | `tool_preferences`, `installed_versions`                                                      | Per-Tool-Pin/Hide/Channel/Auto-Update/Args & verwaltete Installationen    |
| **v3**  | `release_cache`, `github_rate_limit`                                                          | Per-Repo-ETag + GitHub-Releases-Cache & API-Kontingent-Snapshot           |
| **v4**  | `project_roots`, `project_preferences`                                                        | Konfigurierte Git-Scan-Ordner & Projekt-Pin/Hide/Standard-Tool-Overrides  |
| **v5**  | `notified_releases`, `idx_activity_events_tool`                                               | Deduplizierung von OS-Benachrichtigungen & indizierte Aktivitätsfilterung |
| **v6**  | `tool_preferences` (`custom_env_json`, `keep_versions_override`, `cli_alias`), `custom_tools` | Per-Tool-Env/Rollback/Alias-Overrides & benutzerdefinierte GitHub-Apps    |

## 3. Sicherheitskontrollen

- **Minimale Capabilities:** `src-tauri/capabilities/default.json` erlaubt ausschließlich `core:event:allow-listen` und `core:event:allow-unlisten`.
- **Rust-Speicher- & Panic-Disziplin:** `#![forbid(unsafe_code)]`, `#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]`.
- **Sichere Archiv-Extraktion (`archive_extract.rs`):** Lehnt `..`-Pfad-Traversal, absolute Pfade, Symlink-Ausbrüche und Archive über 2 GiB entpackt ab; erhält Unix-Ausführungsrechte.
- **Sichere Downloads (`download_service.rs`):** Erzwingt eine strikte HTTPS-Host-Allowlist bei jedem Redirect-Hop, streamt in `.part`-Dateien mit parallelem SHA-256-Hashing und verifiziert gegen `SHA256SUMS.txt`.
- **Schutz laufender Apps (`install.rs`, `scheduler_service.rs`):** Überschreibt oder deinstalliert niemals eine laufende Anwendung.
- **Diagnose & Backups (`diagnostics_service.rs`, `backup_service.rs`):** Alle Diagnosen durchlaufen `redact_secrets()` (entfernt `ghp_`, `github_pat_`, `Bearer`). Konfigurations-Backups enthalten niemals Tokens und werden atomar in einer SQLite-Transaktion importiert.

## 4. Plattform-Installer

- **macOS:** Entpackt `.app.tar.gz` / `.app.zip` oder mountet `.dmg` über `hdiutil` mit einem RAII-`DmgMountGuard`, installiert versionierte Kopien unter `<installRoot>/<toolId>/<version>/`, pflegt aktive Symlinks in `~/Applications/Tool Commander Apps/` und unterstützt sofortigen Rollback.
- **Windows:** Startet NSIS- (`/S`, `/D=...`) oder MSI-Installer (`msiexec /i ... /qn`) ohne Shell-Aufruf.
- **Linux:** Installiert ausführbare `.AppImage`-Dateien und verwaltet mehrsprachige XDG-`.desktop`-Einträge.

# Tool Commander — Architecture & Security Model

> **[English](architecture.md)** · [Deutsch](de/architecture.md) · [Français](fr/architecture.md) · [Español](es/architecture.md) · [Polski](pl/architecture.md) · [Русский](ru/architecture.md)

## 1. Layered Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Angular 22 Frontend (zoneless, Signals, Standalone, OnPush)          │
│  - Shell (app.ts): Topbar, Popover/Window toggle, Self-Update banner │
│  - Features: Tools, Projects, Activity, Settings (+ sub-panels)      │
│  - Core: BackendApi (abstract) ← TauriBackendApi / Fake / E2eMock    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Tauri IPC (invoke + events)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Thin Command Layer (src-tauri/src/commands/*)                        │
│  system · window · tools · releases · downloads · install · projects │
│  developer · activity · tool_settings · diagnostics                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Pure Rust Services (Tauri-free)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Domain Services (src-tauri/src/services/*)                           │
│  Catalog · Discovery · Launcher · GitHub (ETag) · AssetMatcher       │
│  VersionResolver · MarkdownAst · Checksum · Download · ArchiveExtract│
│  Installer · Projects · ShellScripts · DevWorkspace · Scheduler      │
│  ToolSettings · StorageCleanup · SelfUpdate · Diagnostics · Backup   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ Persistence & OS Integration                                         │
│  SQLite (WAL, STRICT, v6) · OS Keychain (keyring) · Native Tray      │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. SQLite Schema History (`user_version = 6`)

| Version | Tables / Columns Added                                                                        | Purpose                                                               |
| ------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **v1**  | `settings`, `activity_events`                                                                 | Global settings JSON & timestamped activity log                       |
| **v2**  | `tool_preferences`, `installed_versions`                                                      | Per-tool pin/hide/channel/auto-update/args & managed installations    |
| **v3**  | `release_cache`, `github_rate_limit`                                                          | Per-repo ETag + GitHub releases cache & API quota snapshot            |
| **v4**  | `project_roots`, `project_preferences`                                                        | Configured Git scan roots & project pin/hide/preferred-tool overrides |
| **v5**  | `notified_releases`, `idx_activity_events_tool`                                               | OS notification deduplication & indexed activity filtering            |
| **v6**  | `tool_preferences` (`custom_env_json`, `keep_versions_override`, `cli_alias`), `custom_tools` | Per-tool env/rollback/alias overrides & user-defined GitHub apps      |

## 3. Security Controls

- **Minimal Capabilities:** `src-tauri/capabilities/default.json` grants only `core:event:allow-listen` and `core:event:allow-unlisten`.
- **Rust Memory & Panic Discipline:** `#![forbid(unsafe_code)]`, `#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]`.
- **Safe Extraction (`archive_extract.rs`):** Rejects `..` path traversal, absolute paths, symlink escapes, and archives exceeding 2 GiB unpacked; preserves Unix executable permissions.
- **Safe Downloads (`download_service.rs`):** Enforces strict HTTPS host allowlist on every redirect hop, streams to `.part` files with concurrent SHA-256 hashing, and verifies against `SHA256SUMS.txt`.
- **Running-App Guard (`install.rs`, `scheduler_service.rs`):** Never overwrites or uninstalls a running application.
- **Diagnostics & Backups (`diagnostics_service.rs`, `backup_service.rs`):** All diagnostics pass through `redact_secrets()` (stripping `ghp_`, `github_pat_`, `Bearer`). Configuration backups never include tokens and import atomically in a single SQLite transaction.

## 4. Platform Installers

- **macOS:** Extracts `.app.tar.gz` / `.app.zip` or mounts `.dmg` via `hdiutil` with an RAII `DmgMountGuard`, installs versioned copies under `<installRoot>/<toolId>/<version>/`, maintains active symlinks in `~/Applications/Tool Commander Apps/`, and supports instant rollback.
- **Windows:** Launches NSIS (`/S`, `/D=...`) or MSI (`msiexec /i ... /qn`) installers without invoking a shell.
- **Linux:** Installs executable `.AppImage` files and manages XDG `.desktop` entries.

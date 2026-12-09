# Tool Commander — Architektura i model bezpieczeństwa

> [English](../architecture.md) · [Deutsch](../de/architecture.md) · [Français](../fr/architecture.md) · [Español](../es/architecture.md) · **[Polski](architecture.md)** · [Русский](../ru/architecture.md)

## 1. Architektura warstwowa

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Frontend Angular 22 (zoneless, Signals, Standalone, OnPush)          │
│  - Shell (app.ts): Górny pasek, Popover/Okno, baner Self-Update      │
│  - Features: Tools, Projects, Activity, Settings (+ podpanele)       │
│  - Core: BackendApi (abstract) ← TauriBackendApi / Fake / E2eMock    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Tauri IPC (invoke + events)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Cienka warstwa komend (src-tauri/src/commands/*)                     │
│  system · window · tools · releases · downloads · install · projects │
│  developer · activity · tool_settings · diagnostics                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Czyste serwisy Rust (bez Tauri)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Serwisy domenowe (src-tauri/src/services/*)                          │
│  Catalog · Discovery · Launcher · GitHub (ETag) · AssetMatcher       │
│  VersionResolver · MarkdownAst · Checksum · Download · ArchiveExtract│
│  Installer · Projects · ShellScripts · DevWorkspace · Scheduler      │
│  ToolSettings · StorageCleanup · SelfUpdate · Diagnostics · Backup   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ Trwałość i integracja z systemem                                     │
│  SQLite (WAL, STRICT, v6) · Pęk kluczy OS (keyring) · Natywny Tray   │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Historia schematu SQLite (`user_version = 6`)

| Wersja | Dodane tabele / kolumny                                                                       | Cel                                                                               |
| ------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **v1** | `settings`, `activity_events`                                                                 | Globalne ustawienia JSON i dziennik aktywności ze znacznikami czasu               |
| **v2** | `tool_preferences`, `installed_versions`                                                      | Ustawienia per narzędzie (pin/ukrycie/kanał/auto-update/args) i zarządzane wersje |
| **v3** | `release_cache`, `github_rate_limit`                                                          | Pamięć podręczna ETag + wydań GitHub per repozytorium i stan limitu API           |
| **v4** | `project_roots`, `project_preferences`                                                        | Skonfigurowane katalogi skanowania Git i preferencje projektów                    |
| **v5** | `notified_releases`, `idx_activity_events_tool`                                               | Deduplikacja powiadomień systemowych i indeksowane filtrowanie aktywności         |
| **v6** | `tool_preferences` (`custom_env_json`, `keep_versions_override`, `cli_alias`), `custom_tools` | Nadpisania env/rollback/aliasu per narzędzie oraz własne aplikacje GitHub         |

## 3. Mechanizmy bezpieczeństwa

- **Minimalne uprawnienia:** `src-tauri/capabilities/default.json` przyznaje wyłącznie `core:event:allow-listen` oraz `core:event:allow-unlisten`.
- **Dyscyplina pamięci i braku panik w Rust:** `#![forbid(unsafe_code)]`, `#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]`.
- **Bezpieczne rozpakowywanie (`archive_extract.rs`):** Odrzuca ścieżki `..`, ścieżki bezwzględne, ucieczki przez dowiązania symboliczne oraz archiwa przekraczające 2 GiB po rozpakowaniu; zachowuje uprawnienia wykonywalne Unix.
- **Bezpieczne pobieranie (`download_service.rs`):** Wymusza ścisłą listę dozwolonych hostów HTTPS przy każdym przekierowaniu, strumieniuje do plików `.part` z równoległym haszowaniem SHA-256 i weryfikuje względem `SHA256SUMS.txt`.
- **Ochrona uruchomionych aplikacji (`install.rs`, `scheduler_service.rs`):** Nigdy nie nadpisuje ani nie odinstalowuje działającej aplikacji.
- **Diagnostyka i kopie zapasowe (`diagnostics_service.rs`, `backup_service.rs`):** Cała diagnostyka przechodzi przez `redact_secrets()` (usuwając `ghp_`, `github_pat_`, `Bearer`). Kopie konfiguracji nigdy nie zawierają tokenów i są importowane atomowo w jednej transakcji SQLite.

## 4. Instalatory platformowe

- **macOS:** Rozpakowuje `.app.tar.gz` / `.app.zip` lub montuje `.dmg` przez `hdiutil` ze strażnikiem RAII `DmgMountGuard`, instaluje wersjonowane kopie w `<installRoot>/<toolId>/<version>/`, utrzymuje aktywne dowiązania symboliczne w `~/Applications/Tool Commander Apps/` i wspiera natychmiastowy rollback.
- **Windows:** Uruchamia instalatory NSIS (`/S`, `/D=...`) lub MSI (`msiexec /i ... /qn`) bez wywoływania powłoki.
- **Linux:** Instaluje wykonywalne pliki `.AppImage` i zarządza wielojęzycznymi wpisami XDG `.desktop`.

# Tool Commander — Arquitectura y modelo de seguridad

> [English](../architecture.md) · [Deutsch](../de/architecture.md) · [Français](../fr/architecture.md) · **[Español](architecture.md)** · [Polski](../pl/architecture.md) · [Русский](../ru/architecture.md)

## 1. Arquitectura por capas

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Frontend Angular 22 (zoneless, Signals, Standalone, OnPush)          │
│  - Shell (app.ts): Barra superior, Popover/Ventana, Self-Update      │
│  - Features: Tools, Projects, Activity, Settings (+ subpaneles)      │
│  - Core: BackendApi (abstract) ← TauriBackendApi / Fake / E2eMock    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Tauri IPC (invoke + events)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Capa fina de comandos (src-tauri/src/commands/*)                     │
│  system · window · tools · releases · downloads · install · projects │
│  developer · activity · tool_settings · diagnostics                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Servicios Rust puros (sin Tauri)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Servicios de dominio (src-tauri/src/services/*)                      │
│  Catalog · Discovery · Launcher · GitHub (ETag) · AssetMatcher       │
│  VersionResolver · MarkdownAst · Checksum · Download · ArchiveExtract│
│  Installer · Projects · ShellScripts · DevWorkspace · Scheduler      │
│  ToolSettings · StorageCleanup · SelfUpdate · Diagnostics · Backup   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ Persistencia e integración con el SO                                 │
│  SQLite (WAL, STRICT, v6) · Llavero del SO (keyring) · Bandeja nativa│
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Historial del esquema SQLite (`user_version = 6`)

| Versión | Tablas / columnas añadidas                                                                    | Propósito                                                                           |
| ------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **v1**  | `settings`, `activity_events`                                                                 | Ajustes globales en JSON y registro de actividad con marca de tiempo                |
| **v2**  | `tool_preferences`, `installed_versions`                                                      | Preferencias por herramienta (fijar/ocultar/canal/auto-update/args) e instalaciones |
| **v3**  | `release_cache`, `github_rate_limit`                                                          | Caché ETag + releases de GitHub por repositorio e instantánea de cuota API          |
| **v4**  | `project_roots`, `project_preferences`                                                        | Carpetas raíz de escaneo Git y preferencias por proyecto                            |
| **v5**  | `notified_releases`, `idx_activity_events_tool`                                               | Deduplicación de notificaciones del SO y filtrado indexado de actividad             |
| **v6**  | `tool_preferences` (`custom_env_json`, `keep_versions_override`, `cli_alias`), `custom_tools` | Anulaciones de env/rollback/alias por herramienta y apps personalizadas de GitHub   |

## 3. Controles de seguridad

- **Capacidades mínimas:** `src-tauri/capabilities/default.json` concede únicamente `core:event:allow-listen` y `core:event:allow-unlisten`.
- **Disciplina de memoria y pánicos en Rust:** `#![forbid(unsafe_code)]`, `#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]`.
- **Extracción segura (`archive_extract.rs`):** Rechaza recorridos `..`, rutas absolutas, escapes por enlace simbólico y archivos superiores a 2 GiB descomprimidos; conserva los permisos ejecutables Unix.
- **Descargas seguras (`download_service.rs`):** Impone una lista blanca estricta de hosts HTTPS en cada redirección, escribe en streaming a `.part` con cálculo SHA-256 concurrente y verifica frente a `SHA256SUMS.txt`.
- **Protección de apps en ejecución (`install.rs`, `scheduler_service.rs`):** Nunca sobrescribe ni desinstala una aplicación en ejecución.
- **Diagnóstico y copias de seguridad (`diagnostics_service.rs`, `backup_service.rs`):** Todos los diagnósticos pasan por `redact_secrets()` (eliminando `ghp_`, `github_pat_`, `Bearer`). Las copias de seguridad nunca incluyen tokens y se importan atómicamente en una transacción SQLite.

## 4. Instaladores por plataforma

- **macOS:** Extrae `.app.tar.gz` / `.app.zip` o monta `.dmg` con `hdiutil` usando un guardia RAII `DmgMountGuard`, instala copias versionadas en `<installRoot>/<toolId>/<version>/`, mantiene enlaces simbólicos activos en `~/Applications/Tool Commander Apps/` y permite rollback instantáneo.
- **Windows:** Ejecuta instaladores NSIS (`/S`, `/D=...`) o MSI (`msiexec /i ... /qn`) sin invocar un shell.
- **Linux:** Instala archivos `.AppImage` ejecutables y gestiona entradas XDG `.desktop` multilingües.

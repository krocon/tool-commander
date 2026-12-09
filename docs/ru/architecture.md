# Tool Commander — Архитектура и модель безопасности

> [English](../architecture.md) · [Deutsch](../de/architecture.md) · [Français](../fr/architecture.md) · [Español](../es/architecture.md) · [Polski](../pl/architecture.md) · **[Русский](architecture.md)**

## 1. Многослойная архитектура

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Фронтенд Angular 22 (zoneless, Signals, Standalone, OnPush)          │
│  - Shell (app.ts): Верхняя панель, Popover/Окно, баннер Self-Update  │
│  - Features: Tools, Projects, Activity, Settings (+ подпанели)       │
│  - Core: BackendApi (abstract) ← TauriBackendApi / Fake / E2eMock    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Tauri IPC (invoke + events)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Тонкий слой команд (src-tauri/src/commands/*)                        │
│  system · window · tools · releases · downloads · install · projects │
│  developer · activity · tool_settings · diagnostics                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Чистые Rust-сервисы (без Tauri)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Доменные сервисы (src-tauri/src/services/*)                          │
│  Catalog · Discovery · Launcher · GitHub (ETag) · AssetMatcher       │
│  VersionResolver · MarkdownAst · Checksum · Download · ArchiveExtract│
│  Installer · Projects · ShellScripts · DevWorkspace · Scheduler      │
│  ToolSettings · StorageCleanup · SelfUpdate · Diagnostics · Backup   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ Хранение данных и интеграция с ОС                                    │
│  SQLite (WAL, STRICT, v6) · Хранилище ключей (keyring) · Трей ОС     │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. История схемы SQLite (`user_version = 6`)

| Версия | Добавленные таблицы / столбцы                                                                 | Назначение                                                                         |
| ------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **v1** | `settings`, `activity_events`                                                                 | Глобальные настройки JSON и журнал активности с временными метками                 |
| **v2** | `tool_preferences`, `installed_versions`                                                      | Настройки инструментов (закрепление/скрытие/канал/автообновление/args) и установки |
| **v3** | `release_cache`, `github_rate_limit`                                                          | Кэш ETag + релизов GitHub по репозиториям и снимок лимитов API                     |
| **v4** | `project_roots`, `project_preferences`                                                        | Настроенные корневые папки Git и предпочтения проектов                             |
| **v5** | `notified_releases`, `idx_activity_events_tool`                                               | Дедупликация системных уведомлений и индексированная фильтрация активности         |
| **v6** | `tool_preferences` (`custom_env_json`, `keep_versions_override`, `cli_alias`), `custom_tools` | Переопределения env/rollback/алиасов и пользовательские GitHub-приложения          |

## 3. Меры безопасности

- **Минимальные разрешения:** `src-tauri/capabilities/default.json` предоставляет только `core:event:allow-listen` и `core:event:allow-unlisten`.
- **Дисциплина памяти и отсутствия паник в Rust:** `#![forbid(unsafe_code)]`, `#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]`.
- **Безопасная распаковка (`archive_extract.rs`):** Отклоняет переходы `..`, абсолютные пути, выход через символические ссылки и архивы свыше 2 ГиБ после распаковки; сохраняет Unix-права на выполнение.
- **Безопасные загрузки (`download_service.rs`):** Проверяет строгий белый список HTTPS-хостов на каждом редиректе, записывает поток в `.part` с одновременным хешированием SHA-256 и сверяет с `SHA256SUMS.txt`.
- **Защита запущенных приложений (`install.rs`, `scheduler_service.rs`):** Никогда не перезаписывает и не удаляет работающее приложение.
- **Диагностика и резервные копии (`diagnostics_service.rs`, `backup_service.rs`):** Вся диагностика проходит через `redact_secrets()` (удаление `ghp_`, `github_pat_`, `Bearer`). Резервные копии конфигурации никогда не содержат токенов и импортируются атомарно в одной транзакции SQLite.

## 4. Платформенные установщики

- **macOS:** Распаковывает `.app.tar.gz` / `.app.zip` или монтирует `.dmg` через `hdiutil` с RAII-стражем `DmgMountGuard`, устанавливает версионированные копии в `<installRoot>/<toolId>/<version>/`, поддерживает активные симлинки в `~/Applications/Tool Commander Apps/` и мгновенный откат.
- **Windows:** Запускает установщики NSIS (`/S`, `/D=...`) или MSI (`msiexec /i ... /qn`) без вызова командной оболочки.
- **Linux:** Устанавливает исполняемые `.AppImage` и управляет многоязычными XDG-файлами `.desktop`.

# Tool Commander — Architecture et modèle de sécurité

> [English](../architecture.md) · [Deutsch](../de/architecture.md) · **[Français](architecture.md)** · [Español](../es/architecture.md) · [Polski](../pl/architecture.md) · [Русский](../ru/architecture.md)

## 1. Architecture en couches

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Frontend Angular 22 (zoneless, Signals, Standalone, OnPush)          │
│  - Shell (app.ts) : Barre supérieure, Popover/Fenêtre, Self-Update   │
│  - Features : Tools, Projects, Activity, Settings (+ sous-panneaux)  │
│  - Core : BackendApi (abstract) ← TauriBackendApi / Fake / E2eMock   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Tauri IPC (invoke + events)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Couche de commandes fine (src-tauri/src/commands/*)                  │
│  system · window · tools · releases · downloads · install · projects │
│  developer · activity · tool_settings · diagnostics                  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Services Rust purs (sans Tauri)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Services métier (src-tauri/src/services/*)                           │
│  Catalog · Discovery · Launcher · GitHub (ETag) · AssetMatcher       │
│  VersionResolver · MarkdownAst · Checksum · Download · ArchiveExtract│
│  Installer · Projects · ShellScripts · DevWorkspace · Scheduler      │
│  ToolSettings · StorageCleanup · SelfUpdate · Diagnostics · Backup   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ Persistance & intégration système                                    │
│  SQLite (WAL, STRICT, v6) · Trousseau OS (keyring) · Tray natif      │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Historique du schéma SQLite (`user_version = 6`)

| Version | Tables / colonnes ajoutées                                                                    | Rôle                                                                                    |
| ------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **v1**  | `settings`, `activity_events`                                                                 | Paramètres globaux JSON et journal d'activité horodaté                                  |
| **v2**  | `tool_preferences`, `installed_versions`                                                      | Préférences par outil (épingle/masquage/canal/auto-update/args) et installations gérées |
| **v3**  | `release_cache`, `github_rate_limit`                                                          | Cache ETag + releases GitHub par dépôt et instantané du quota API                       |
| **v4**  | `project_roots`, `project_preferences`                                                        | Racines de scan Git configurées et préférences par projet                               |
| **v5**  | `notified_releases`, `idx_activity_events_tool`                                               | Déduplication des notifications système et filtrage indexé des activités                |
| **v6**  | `tool_preferences` (`custom_env_json`, `keep_versions_override`, `cli_alias`), `custom_tools` | Surcharges env/rollback/alias par outil et applications GitHub personnalisées           |

## 3. Contrôles de sécurité

- **Capacités minimales :** `src-tauri/capabilities/default.json` n'accorde que `core:event:allow-listen` et `core:event:allow-unlisten`.
- **Discipline mémoire et paniques Rust :** `#![forbid(unsafe_code)]`, `#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]`.
- **Extraction sûre (`archive_extract.rs`) :** Rejette les traversées `..`, chemins absolus, échappements par lien symbolique et archives dépassant 2 Gio décompressés ; préserve les permissions exécutables Unix.
- **Téléchargements sûrs (`download_service.rs`) :** Applique une liste blanche HTTPS stricte à chaque redirection, écrit en streaming vers `.part` avec hachage SHA-256 concurrent et vérifie `SHA256SUMS.txt`.
- **Protection des applications actives (`install.rs`, `scheduler_service.rs`) :** N'écrase ni ne désinstalle jamais une application en cours d'exécution.
- **Diagnostics et sauvegardes (`diagnostics_service.rs`, `backup_service.rs`) :** Tous les diagnostics passent par `redact_secrets()` (suppression de `ghp_`, `github_pat_`, `Bearer`). Les sauvegardes de configuration n'incluent jamais de jetons et sont importées atomiquement dans une seule transaction SQLite.

## 4. Installeurs par plateforme

- **macOS :** Extrait `.app.tar.gz` / `.app.zip` ou monte `.dmg` via `hdiutil` avec un garde RAII `DmgMountGuard`, installe des copies versionnées dans `<installRoot>/<toolId>/<version>/`, maintient les liens symboliques actifs dans `~/Applications/Tool Commander Apps/` et permet un rollback instantané.
- **Windows :** Lance les installeurs NSIS (`/S`, `/D=...`) ou MSI (`msiexec /i ... /qn`) sans invoquer de shell.
- **Linux :** Installe les fichiers exécutables `.AppImage` et gère des entrées XDG `.desktop` multilingues.

# Master-Spezifikation: Tool Commander

> Zentrale Desktop- & Tray-Anwendung zur Verwaltung, Aktualisierung und Nutzung aller Commander-/Krocon-Tools – konzipiert nach dem Vorbild der **JetBrains Toolbox App**.
>
> **Tech-Stack:** Tauri 2 · Rust (Edition 2024) · Angular 22 (zoneless, Signals, Standalone, `OnPush`) · TypeScript ~6.0 · SQLite · pnpm
> **Plattformen:** macOS (primär, Apple Silicon & Intel Universal), Windows (x64), Linux (x64)

---

## 1. Vision & JetBrains-Toolbox-Parität

Die **JetBrains Toolbox App** löst ein klares Alltagsproblem: Wer mehrere Desktop-Werkzeuge einer Suite nutzt (und entwickelt), möchte sie nicht einzeln auf GitHub zusammensuchen, manuell herunterladen, entpacken, aktuell halten oder zwischen Versionen wechseln.

**Tool Commander** überträgt dieses Konzept vollständig auf Marcs Tauri-2-/Angular-22-App-Suite:

| JetBrains-Toolbox-Funktion | Umsetzung in Tool Commander | Prompt |
|---|---|---|
| **System-Tray / Menüleiste + Popover** | Native Tray-Icon mit Status-Badge, kompaktes Popover (~440×680 px) am Tray + umschaltbarer Vollfenster-Modus (~960×700 px), Quick-Launch-Kontextmenü, Global Hotkey, Autostart | `002` |
| **Tools-Tab (Installed / Available)** | Alle 8 Haupt-Apps (+ optionale Dev-Commander-Begleit-Apps) gruppiert nach *Installiert* / *Verfügbar*, Live-Laufstatus („Läuft“), Suche, Kategorien, Pinning, Ein-Klick-Start | `003` |
| **Update-Erkennung & Release Notes** | GitHub-Releases-API mit ETag-Caching & optionalem PAT (OS-Keychain), Kanäle (*Stable* / *Pre-release*), sichere Markdown-Release-Notes vor dem Update | `004` |
| **Fortschrittliche Downloads** | Parallele Download-Queue mit Live-Fortschritt (MB/s, ETA), Abbrechen/Wiederholen, HTTPS-Host-Allowlist & automatischer `SHA256SUMS.txt`-Prüfung | `005` |
| **Ein-Klick-Install, Update All, Side-by-Side & Rollback** | Isolierte Versionsordner (`apps/<tool>/<version>/`), aktive Verknüpfung/Alias, parallele Versionen, Ein-Klick-Rollback auf Vorversionen, saubere Deinstallation | `006` |
| **Projects-Tab** | Aggregierte Liste zuletzt genutzter Projekte/Dateien aus allen Commander-Apps + lokaler Git-Repo-Scanner, Suche, Pinning, „Öffnen mit <App>“ | `007` |
| **Shell Scripts (CLI-Launcher)** | Generiert ausführbare Starter-Skripte in einem `PATH`-Verzeichnis (z. B. `~/.local/bin`) + installiert die `dc`-CLI von Dev Commander | `008` |
| **Local Dev-Workspace-Modus** *(Bonus)* | Verknüpft lokale Git-Checkouts (`/Users/marckronberg/dev.nosync/*`) mit Katalog-Einträgen: Branch/Tag vs. Release, lokaler Build/Dev-Start (essenziell u. a. für `AppIconic`) | `008` |
| **Auto-Update & Benachrichtigungen** | Hintergrund-Prüfung mit Intervall, optionales Auto-Update (nur wenn App nicht läuft), native OS-Notifications & persistenter Activity-Feed | `009` |
| **Per-Tool-Settings & Speicherbereinigung** | Pro Tool: Channel, Launch-Argumente, Rollback-Tiefe, App-Daten öffnen; zentraler Storage-Manager für Cache & Altversionen; eigene Custom GitHub Apps | `010` |
| **Self-Update & Diagnose** | Eigene Update-Prüfung (`krocon/tool-commander`), Rate-Limit-Anzeige, PATH- & System-Diagnose, Konfig-Export/-Import | `011` |

---

## 2. Standard-App-Katalog (alle 8 Ziel-Apps + Begleit-Suite)

Alle Metadaten wurden gegen die realen Repositories unter `/Users/marckronberg/dev.nosync/` und die veröffentlichten GitHub-Releases unter `https://github.com/krocon/*` verifiziert.

### 2.1 Haupt-Apps (8)

1. **`dev-commander` – Dev Commander**
   - **Repo:** `krocon/dev-commander`
   - **Bundle-ID:** `io.github.krocon.devcommander`
   - **Kategorie:** `ide` („Entwicklung“)
   - **Kurzbeschreibung:** Cross-Plattform-IDE im WebStorm-/IntelliJ-Stil mit Super-Editor, LSP, Git & Terminal.
   - **Asset-Präfixe (Release):** `Dev.Commander_` / `Dev.Commander-` (zusätzlich `SHA256SUMS.txt` & `dc-<platform>.tar.gz/.zip`)
   - **macOS `.app`-Name:** `Dev Commander.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/dev-commander` (`workspace.json`, `frecency.json`)
   - **Lokaler Dev-Pfad (Default-Vorschlag):** `/Users/marckronberg/dev.nosync/dev-commander`
   - **CLI-Alias-Vorschlag:** `dev-commander` (plus native `dc`-CLI)

2. **`log-commander` – Log Commander**
   - **Repo:** `krocon/log-commander`
   - **Bundle-ID:** `io.github.krocon.logcommander`
   - **Kategorie:** `diagnostics` („Analyse & Logs“)
   - **Kurzbeschreibung:** Schneller, farbiger Live-Log-Viewer (`tail -f` mit GUI) für Millionen Zeilen inkl. MCP-Sidecar.
   - **Asset-Präfixe:** `Log.Commander_` / `Log.Commander-` (`.app.tar.gz`, `.dmg`, `-setup.exe`, `.msi`, `.AppImage`, `.deb`)
   - **macOS `.app`-Name:** `Log Commander.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.logcommander`
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/log-commander`
   - **CLI-Alias-Vorschlag:** `log-commander`

3. **`schema-commander` – Schema Commander**
   - **Repo:** `krocon/schema-commander`
   - **Bundle-ID:** `io.github.krocon.schemacommander`
   - **Kategorie:** `database` („Datenbanken“)
   - **Kurzbeschreibung:** Tastaturorientierter SQL-Client für Postgres, MySQL, SQLite & DuckDB.
   - **Asset-Präfixe:** `Schema.Commander_` / `Schema.Commander-` (inkl. `SHA256SUMS.txt`)
   - **macOS `.app`-Name:** `Schema Commander.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.schemacommander` (`session.json`, `history.sqlite`)
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/schema-commander`
   - **CLI-Alias-Vorschlag:** `schema-commander`

4. **`color-commander` – Color Commander**
   - **Repo:** `krocon/color-commander`
   - **Bundle-ID:** `io.github.krocon.colorcommander`
   - **Kategorie:** `design` („Design & Medien“)
   - **Kurzbeschreibung:** Studio zum Extrahieren von Farben & CSS-Tokens aus Websites, PDFs & Bildern inkl. Kontrast-Tools.
   - **Asset-Präfixe:** `Color.Commander_` / `Color.Commander-`
   - **macOS `.app`-Name:** `Color Commander.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.colorcommander`
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/color-commander`
   - **CLI-Alias-Vorschlag:** `color-commander`

5. **`app-iconic` – AppIconic**
   - **Repo:** `krocon/app-iconic`
   - **Bundle-ID:** `io.github.krocon.appiconic`
   - **Kategorie:** `design` („Design & Medien“)
   - **Kurzbeschreibung:** Desktop-Editor für App-Icons im Apple-`.icon`-Format (Icon Composer) mit SVG-Ebenen & PNG-Export.
   - **Asset-Präfixe:** `AppIconic_` / `AppIconic-`
   - **macOS `.app`-Name:** `AppIconic.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.appiconic` (`recent.json`)
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/app-iconic`
   - **Besonderheit:** Derzeit noch kein veröffentlichtes GitHub-Release → Tool Commander zeigt transparent „Noch kein Release veröffentlicht“ und bietet lokalen Dev-Start bzw. manuelles Refresh an.
   - **CLI-Alias-Vorschlag:** `app-iconic`

6. **`network-commander` – Network Commander**
   - **Repo:** `krocon/network-commander`
   - **Bundle-ID:** `io.github.krocon.networkcommander`
   - **Kategorie:** `network` („Netzwerk“)
   - **Kurzbeschreibung:** LAN-Scanner, iPerf3-Speedtest, Packet Analyzer & Zabbix-Monitoring für den Desktop.
   - **Asset-Präfixe:** `Network-Commander_` / `Network.Commander_` / `Network-Commander-` (Achtung: Bindestrich im Asset-Namen, `.app.zip` & `.dmg`!)
   - **macOS `.app`-Name:** `Network Commander.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.networkcommander`
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/network-commander`
   - **CLI-Alias-Vorschlag:** `network-commander`

7. **`files-and-folders` – Files and Folders**
   - **Repo:** `krocon/files-and-folders-tauri`
   - **Bundle-ID:** `io.github.krocon.filesandfolders`
   - **Kategorie:** `files` („Dateien & Editor“)
   - **Kurzbeschreibung:** Schneller Dual-Pane-Dateimanager (FnF) für Power-User mit Tastatursteuerung, Multi-Rename & Tabs.
   - **Asset-Präfixe:** `Files.and.Folders_` / `Files.and.Folders-`
   - **macOS `.app`-Name:** `Files and Folders.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.filesandfolders` (`session.json`, `folder-memory.json`)
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/files-and-folders-tauri`
   - **CLI-Alias-Vorschlag:** `fnf`

8. **`editlicious` – editlicious**
   - **Repo:** `krocon/editlicious`
   - **Bundle-ID:** `io.github.krocon.editlicious`
   - **Kategorie:** `files` („Dateien & Editor“)
   - **Kurzbeschreibung:** Ruhiger, tastaturzentrierter Texteditor für riesige Dateien mit Millionen Zeilen & überlangen Zeilen.
   - **Asset-Präfixe:** `editlicious_` / `editlicious-` (inkl. `SHA256SUMS.txt`)
   - **macOS `.app`-Name:** `editlicious.app`
   - **App-Datenordner (macOS):** `~/Library/Application Support/io.github.krocon.editlicious` (`session.json`)
   - **Lokaler Dev-Pfad:** `/Users/marckronberg/dev.nosync/editlicious`
   - **CLI-Alias-Vorschlag:** `editlicious`

### 2.2 Optionale Begleit-Apps aus `krocon/dev-commander`

Das Release von `krocon/dev-commander` enthält zusätzlich 4 eigenständige Begleit-Apps sowie die `dc`-CLI. Sie sind im Katalog als **Begleit-Tools (`parentToolId: "dev-commander"`, standardmäßig einklappbar oder über Filter „Begleit-Tools anzeigen“ sichtbar)** modelliert, damit der Hauptkatalog übersichtlich bleibt, aber alle Release-Artefakte nutzbar sind:

- **`dev-commander-super-editor`** – *Super-Editor* (`io.github.krocon.devcommander.supereditor`, Prefix `Super-Editor`)
- **`dev-commander-file-compare`** – *File-Compare* (`io.github.krocon.devcommander.filecompare`, Prefix `File-Compare`)
- **`dev-commander-git-browser`** – *Git-Browser* (`io.github.krocon.devcommander.gitbrowser`, Prefix `Git-Browser`)
- **`dev-commander-shell`** – *Shell Console* (`io.github.krocon.devcommander.shell`, Prefix `Shell.Console`)

---

## 3. Ziel-Architektur

### 3.1 Verzeichnisstruktur

```text
tool-commander/
├── src/                                  # Angular 22 (zoneless, Signals, Standalone)
│   ├── main.ts                           # bootstrapApplication + provideZonelessChangeDetection
│   ├── styles.scss                       # Design-Tokens (dark & light), Typography, Focus
│   └── app/
│       ├── app.ts                        # Shell (Header, Tabs, Download-Statusbar, Dialog-Host)
│       ├── app.routes.ts                 # Lazy Routes: tools, projects, activity, settings
│       ├── core/
│       │   ├── api/                      # BackendApi (abstract) + TauriBackendApi
│       │   ├── backend/                  # call.ts (invoke), events.ts (listen), channels.ts
│       │   ├── errors/                   # AppError, ErrorCode
│       │   ├── models/                   # TS-DTOs 1:1 zu Rust-Models
│       │   ├── actions/                  # ActionCatalog, Keymap, ActionService
│       │   ├── settings/                 # SettingsStore, mergeSettings
│       │   └── theme/                    # ThemeService, tokens.ts
│       ├── features/
│       │   ├── tools/                    # ToolsStore, ToolsPage, ToolCard, ToolDetailDrawer, ReleaseNotesModal
│       │   ├── projects/                 # ProjectsStore, ProjectsPage, ProjectRow, OpenWithMenu
│       │   ├── activity/                 # ActivityStore, ActivityPage, DownloadQueueBar
│       │   └── settings/                 # SettingsPage (Allgemein, GitHub, Shell-Scripts, Dev-Modus, Speicher, Custom Apps, Diagnose)
│       └── shared/                       # Icon, Badge, ProgressBar, ConfirmDialog, MarkdownView (AST), EmptyState
├── src-tauri/                            # Tauri 2 + Rust (Edition 2024)
│   ├── Cargo.toml                        # strict lints: unsafe_code=forbid, unwrap/expect/panic=deny
│   ├── tauri.conf.json                   # identifier: io.github.krocon.toolcommander, CSP
│   ├── capabilities/default.json         # minimale Rechte (kein fs/shell/http im WebView!)
│   ├── resources/catalog.json            # Eingebetteter Standard-App-Katalog
│   └── src/
│       ├── lib.rs                        # Tauri-Builder, State, Plugin-Registrierung
│       ├── tray.rs                       # Native Tray-Icon, Menü, Popover-Positionierung
│       ├── error.rs                      # AppError + ErrorCode (serde)
│       ├── models/                       # Typisierte DTOs (catalog, release, install, project, activity, settings)
│       ├── commands/                     # Dünne #[tauri::command]-Adapter
│       └── services/                     # Tauri-freie Geschäftslogik (100 % unit-testbar!)
│           ├── storage.rs                # SQLite + Migrationen
│           ├── catalog_service.rs        # Standard- + Custom-Katalog + Asset-Matcher
│           ├── discovery_service.rs      # OS-App-Erkennung & Running-Process-Check
│           ├── github_service.rs         # Releases-API, ETag-Cache, Rate-Limit, Keychain-PAT
│           ├── download_service.rs       # Streaming-Queue, SHA-256, Host-Allowlist
│           ├── installer_service.rs      # macOS/Windows/Linux Install, Side-by-Side, Rollback, Uninstall
│           ├── launcher_service.rs       # App-Start mit Args/Env/Pfad + Show-in-Finder
│           ├── projects_service.rs       # Recent-Parser je App + Git-Repo-Scanner
│           ├── shell_script_service.rs   # PATH-Wrapper & dc-CLI-Installer
│           ├── dev_workspace_service.rs  # Lokale Git-Checkouts, Build- & Dev-Erkennung
│           ├── scheduler_service.rs      # Hintergrund-Update-Checks & Auto-Update-Guard
│           └── storage_cleanup_service.rs# Disk-Usage & Cache-/Altversionsbereinigung
├── public/app-icons/                     # Eingebettete Icons (SVG/PNG) der 8 Katalog-Apps
├── scripts/                              # contrast-check, license-report, release-helper
├── e2e/                                  # Playwright E2E-Suite
├── docs/                                 # architecture.md, themes.md, release.md
└── prompts/                              # Plan & Feature-Prompts (+ done/)
```

### 3.2 Dateisystem-Layout von Tool Commander (Laufzeit)

- **App-Datenverzeichnis (`<app_data_dir>`):**
  - macOS: `~/Library/Application Support/io.github.krocon.toolcommander/`
  - Windows: `%LOCALAPPDATA%\io.github.krocon.toolcommander\`
  - Linux: `${XDG_DATA_HOME:-~/.local/share}/io.github.krocon.toolcommander/`
- **Struktur darin:**
  - `tool-commander.sqlite` (Installationen, Release-Cache, ETag, Activity-Log, Custom Apps, gepinnte Tools/Projekte, Einstellungen)
  - `apps/<tool_id>/<version>/` (Side-by-Side installierte Versionen)
  - `cache/downloads/` (Zwischengespeicherte Installer + `.sha256`-Metadaten)
  - `cache/icons/` (Heruntergeladene Icons für Custom Apps)
  - `logs/` (Rotierende Diagnose-Logs)
- **Nutzer-sichtbare App-Verknüpfungen (konfigurierbar):**
  - macOS: `~/Applications/Tool Commander Apps/<ProductName>.app` (Symlink oder Bundle-Copy auf die aktive Version; optional `/Applications` wenn beschreibbar)
  - Windows: `%LOCALAPPDATA%\Tool Commander\Apps\<tool_id>\current\` + Startmenü-Verknüpfung
  - Linux: `~/.local/share/applications/tool-commander-<tool_id>.desktop` + Symlink in `~/.local/bin/`

### 3.3 Sicherheits- & Qualitätsprinzipien

1. **Zero-Trust-WebView:** Das Frontend bekommt keine Tauri-Capabilities für `fs`, `shell`, `http` oder `process`. Alle Datei-, Netzwerk- und Prozessoperationen laufen durch typisierte, validierte Rust-Commands.
2. **Kein Shell-Execution-Pfad:** Niemals `sh -c` oder `cmd /C`. Argumente werden als `Vec<String>` übergeben und streng validiert.
3. **Integrität vor Ausführung:** Existiert `SHA256SUMS.txt` im Release, wird der Download zwingend dagegen verifiziert; bei Mismatch wird die Datei verworfen und nie installiert. Existiert keine Checksum-Datei, wird der Status ehrlich als „Ungeprüft (keine SHA256SUMS.txt im Release)“ ausgewiesen.
4. **Respekt vor OS-Sicherheitsmechanismen:** macOS Gatekeeper / Quarantine-Flags werden nicht heimlich oder stillschweigend entfernt; falls eine unsignierte App beim Start blockiert wird, zeigt Tool Commander eine klare, ehrliche Anleitung (inkl. Öffnen im Finder).
5. **Ressourcenschonung im Tray:** Da Tool Commander dauerhaft in der Menüleiste/Tray läuft, gelten strenge Budgets: im Idle < 1 % CPU, kein Polling-Spam (event-getrieben + langer ETag-Check-Intervall), moderater Speicherbedarf (WebView bei ausgeblendetem Popover ruhend).
6. **Kontrast & Tastatur:** WCAG AA in Dark **und** Light (automatisch geprüft per `pnpm contrast`), vollständige Bedienung per Tastatur (`↑`/`↓`, `Enter`, `Cmd/Ctrl+K` Schnellsuche, `Cmd/Ctrl+,` Einstellungen).

---

## 4. Abhängigkeits- & Paketpolitik

- **Frontend:** Angular 22 (`@angular/core`, `@angular/common`, `@angular/router`, `@angular/platform-browser`), `@tauri-apps/api`, `lucide` (Icons). Keine überladenen UI-Frameworks – klares, leichtgewichtiges Design-System analog zu `network-commander` und `editlicious`.
- **Rust:** `tauri` 2 (`tray-icon`), `tauri-plugin-single-instance`, `tauri-plugin-window-state`, `tauri-plugin-autostart`, `tauri-plugin-global-shortcut`, `tauri-plugin-notification`, `tauri-plugin-dialog`, `tokio`, `reqwest` (rustls, streaming), `rusqlite` (bundled), `serde`/`serde_json`, `semver`, `sha2`, `hex`, `flate2`, `tar`, `zip`, `keyring`, `sysinfo`, `thiserror`, `chrono`, `tracing`/`log`.
- **Tests & Qualität:** Vitest 5 (`ng test`), Playwright, ESLint, Prettier, `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `pnpm contrast`.

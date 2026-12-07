# Tool Commander – Umsetzungsplan & Prompt-Roadmap

Umsetzungsplan für **Tool Commander** – eine zentrale Desktop- & Tray-Anwendung analog zur **JetBrains Toolbox App**, um alle eigenen Commander-/Krocon-Desktop-Apps (**Dev Commander**, **Log Commander**, **Schema Commander**, **Color Commander**, **AppIconic**, **Network Commander**, **Files and Folders**, **editlicious** sowie optionale Begleit- und Custom-Apps) zentral zu entdecken, installieren, aktualisieren, parallel zu verwalten, zurückzurollen und Projekte direkt in der passenden App zu öffnen.

- **Repository:** `https://github.com/krocon/tool-commander.git`
- **Lokaler Pfad:** `/Users/marckronberg/dev.nosync/tool-commander`
- **Architektur:** Tauri 2 (Rust, Edition 2024) + Angular 22 (vollständig zoneless, Signals, Standalone, `OnPush`) + SQLite + Native System Tray
- **Fachliches Vorbild:** [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/)

> **Vor dem Start jedes Prompts:** Zuerst [`000-arbeitsweise.md`](000-arbeitsweise.md) und die relevanten Abschnitte in [`000-tool-commander-spec.md`](000-tool-commander-spec.md) lesen!
> Erledigte Prompts nach Abschluss per `git mv` nach `prompts/done/` verschieben und den Status in dieser Tabelle aktualisieren.

---

## 1. Eingebundene Apps (Standard-Katalog)

| App | GitHub-Repo | Bundle-ID | Lokaler Dev-Pfad | Besonderheit |
|---|---|---|---|---|
| **Dev Commander** | `krocon/dev-commander` | `io.github.krocon.devcommander` | `/Users/marckronberg/dev.nosync/dev-commander` | Monorepo-Release enthält zusätzlich 4 Begleit-Apps (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) und die `dc` CLI |
| **Log Commander** | `krocon/log-commander` | `io.github.krocon.logcommander` | `/Users/marckronberg/dev.nosync/log-commander` | Live-Log-Viewer inkl. MCP-Sidecar |
| **Schema Commander** | `krocon/schema-commander` | `io.github.krocon.schemacommander` | `/Users/marckronberg/dev.nosync/schema-commander` | SQL-Client (`SHA256SUMS.txt` im Release) |
| **Color Commander** | `krocon/color-commander` | `io.github.krocon.colorcommander` | `/Users/marckronberg/dev.nosync/color-commander` | Farben-, Paletten- & Kontrast-Studio |
| **AppIconic** | `krocon/app-iconic` | `io.github.krocon.appiconic` | `/Users/marckronberg/dev.nosync/app-iconic` | Apple-`.icon`-Editor (noch kein veröffentlichtes GitHub-Release → Dev-Workspace-Modus!) |
| **Network Commander** | `krocon/network-commander` | `io.github.krocon.networkcommander` | `/Users/marckronberg/dev.nosync/network-commander` | LAN-Scanner, Speedtest, Packet Analyzer (`.app.zip` / `.dmg`) |
| **Files and Folders** | `krocon/files-and-folders-tauri` | `io.github.krocon.filesandfolders` | `/Users/marckronberg/dev.nosync/files-and-folders-tauri` | Dual-Pane-Dateimanager (FnF) |
| **editlicious** | `krocon/editlicious` | `io.github.krocon.editlicious` | `/Users/marckronberg/dev.nosync/editlicious` | Minimalistischer Texteditor für riesige Dateien (`SHA256SUMS.txt` im Release) |

---

## 2. Abhängigkeitsgraph & Phasen

Kritischer Kernpfad für ein nutzbares MVP: **`001 -> 002 -> 003 -> 004 -> 005 -> 006`**.
Danach können **Projects Hub (`007`)**, **Shell Scripts & Dev-Workspace-Modus (`008`)**, **Auto-Updates & Activity (`009`)**, **Per-Tool-Settings & Storage (`010`)** sowie **Self-Update & Diagnose (`011`)** weitgehend unabhängig voneinander umgesetzt werden. Den Abschluss bilden das **E2E-/A11y-/Perf-Gate (`012`)** und **CI/Release/Doku (`013`)**.

```text
001 (Grundgerüst, Shell, SQLite, Settings, Themes, Action-System)
 └─> 002 (System Tray, Popover- vs. Fenstermodus, Single-Instance, Autostart)
      └─> 003 (App-Katalog, Icons, Lokale Erkennung, Starten, Tools-UI)
           └─> 004 (GitHub-Releases-Feed, PAT/Keychain, Channels, Release Notes)
                └─> 005 (Download-Manager, Queue, SHA-256-Prüfung, Cache)
                     └─> 006 (Plattform-Installer, Update All, Parallel-Versionen, Rollback, Uninstall)
                          ├─> 007 (Projects Hub: Recent Workspaces aller Apps + Git-Repos)
                          ├─> 008 (Shell-Scripts / CLI-Launcher & Local Dev-Workspace-Modus)
                          ├─> 009 (Auto-Update-Scheduler, OS-Notifications & Activity Feed)
                          ├─> 010 (Per-Tool-Settings, Speicher-/Cache-Manager & Custom Apps)
                          └─> 011 (Self-Update, GitHub-Rate-Limit & System-Diagnose)
                               └─> 012 (Playwright E2E, Barrierefreiheit, Kontrast & Tray-Performance)
                                    └─> 013 (GitHub Actions CI/Release, Lizenzen, Doku & Produktseite)
```

---

## 3. Prompt-Übersicht

| Nr. | Prompt | Fokus / Ergebnis | Prio | Braucht | Größe | Status |
|---|---|---|---|---|---|---|
| 000 | [`000-arbeitsweise.md`](000-arbeitsweise.md) | Gemeinsame Arbeitsweise, Phasen, Sicherheits- & Qualitätsregeln, DoD | – | – | – | Referenz |
| 000 | [`000-tool-commander-spec.md`](000-tool-commander-spec.md) | Master-Spezifikation: JetBrains-Toolbox-Parität, App-Katalog, Architektur & Verträge | – | – | – | Referenz |
| 001 | [`done/001-projekt-grundgeruest-und-shell.md`](done/001-projekt-grundgeruest-und-shell.md) | Tauri-2 + Angular-22 (zoneless) Setup, `BackendApi`/`FakeBackendApi`, SQLite, Settings, Dark/Light-Tokens, 3-Tab-Shell, `pnpm check` | P0 | – | M-L | Erledigt |
| 002 | [`done/002-system-tray-popover-und-fenstermodus.md`](done/002-system-tray-popover-und-fenstermodus.md) | Native System-Tray / Menüleiste, Popover- (~440×680) vs. Vollfenster-Modus, Quick-Launch-Menü, Single-Instance, Autostart, Global Hotkey | P0 | 001 | M | Erledigt |
| 003 | [`done/003-app-katalog-und-lokale-erkennung.md`](done/003-app-katalog-und-lokale-erkennung.md) | Katalog aller 8 Apps (+ 4 Dev-Commander-Begleit-Apps), App-Icons, OS-Discovery (`/Applications`, `~/Applications`, Windows, Linux), Running-Status, Starten, Tools-Liste | P0 | 001, 002 | M-L | Erledigt |
| 004 | [`done/004-github-releases-feed-und-versionen.md`](done/004-github-releases-feed-und-versionen.md) | GitHub-Releases-Client mit ETag-Cache, optionaler PAT im OS-Keychain, Channels (`Stable`/`Pre-release`), Asset-Matching, SemVer-Update-Erkennung, sichere Release Notes | P0 | 003 | M-L | Erledigt |
| 005 | [`done/005-download-manager-und-integritaetspruefung.md`](done/005-download-manager-und-integritaetspruefung.md) | Parallele Download-Queue in Rust, Live-Fortschritt via `Channel`, Pause/Cancel/Retry, HTTPS-Host-Allowlist, `SHA256SUMS.txt`-Prüfung, Download-Cache | P0 | 004 | M-L | Erledigt |
| 006 | [`done/006-plattform-installer-update-und-rollback.md`](done/006-plattform-installer-update-und-rollback.md) | Installer für macOS (`.app.tar.gz`/`.app.zip`/`.dmg`), Windows (NSIS/MSI), Linux (`.AppImage`/`.desktop`), Side-by-Side-Versionen, Update All, Rollback & Clean Uninstall | P0 | 005 | L | Erledigt |
| 007 | [`done/007-projects-hub-und-recent-workspaces.md`](done/007-projects-hub-und-recent-workspaces.md) | Projects-Tab: Aggregation letzter Projekte/Sessions aus `dev-commander`, `editlicious`, `app-iconic`, `files-and-folders`, `schema-commander` + Git-Repo-Scanner, Pinning, „Öffnen mit …“ | P1 | 003, 006 | M-L | Erledigt |
| 008 | [`done/008-shell-scripts-cli-und-dev-workspace-modus.md`](done/008-shell-scripts-cli-und-dev-workspace-modus.md) | Shell-Script-Generator (`PATH`-Launcher + `dc`-CLI-Installation) & Local Dev-Workspace-Modus für lokale Git-Checkouts (`/Users/marckronberg/dev.nosync/*`) | P1 | 003, 006 | M | Erledigt |
| 009 | [`done/009-auto-updates-benachrichtigungen-und-aktivitaetslog.md`](done/009-auto-updates-benachrichtigungen-und-aktivitaetslog.md) | Hintergrund-Update-Scheduler, Quiet-Check (nicht bei laufender App überschreiben), native OS-Benachrichtigungen, Activity- & Benachrichtigungs-Feed | P1 | 006 | M | Erledigt |
| 010 | [`done/010-tool-einstellungen-speicher-und-custom-apps.md`](done/010-tool-einstellungen-speicher-und-custom-apps.md) | Per-Tool-Einstellungen (Channel, Launch-Args, Env, Rollback-Tiefe), Speicher-/Cache-Manager mit Ein-Klick-Bereinigung, Custom GitHub Apps & Katalog-Import/-Export | P1 | 006, 008 | M | Erledigt |
| 011 | [`done/011-self-update-und-system-diagnose.md`](done/011-self-update-und-system-diagnose.md) | Self-Update für Tool Commander (`krocon/tool-commander`), System-Diagnose (Rate-Limit, PATH, Berechtigungen, Support-Export), Konfig-Backup | P1 | 004, 006 | S-M | Erledigt |
| 012 | [`done/012-e2e-barrierefreiheit-performance-und-polish.md`](done/012-e2e-barrierefreiheit-performance-und-polish.md) | Playwright-E2E-Suite, WCAG-Kontrast- & Tastatur-Audit, Tray-Idle-RAM/CPU-Budget, Popover- & Vollfenster-Feinschliff | P1 | 001–011 | M-L | Erledigt |
| 013 | [`done/013-ci-release-pipeline-und-dokumentation.md`](done/013-ci-release-pipeline-und-dokumentation.md) | GitHub Actions `ci.yml` & `release.yml` (macOS/Win/Linux + `SHA256SUMS.txt`), `THIRD-PARTY-NOTICES.txt`, vollständige Doku & optionale `/site`-Landingpage | P1 | 012 | M | Erledigt |

---

## 4. Nutzung in neuen Coding-Sitzungen

Jeder Feature-Prompt ist für eine eigenständige Sitzung geschrieben. Beispiel-Startprompt:

> „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md`, prüfe die Voraussetzungen und führe `prompts/001-projekt-grundgeruest-und-shell.md` aus.“

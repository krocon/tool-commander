# Tool Commander

> [English](README.md) · **[Deutsch](README-de.md)** · [Français](README-fr.md) · [Español](README-es.md) · [Polski](README-pl.md) · [Русский](README-ru.md)

**Tool Commander** ist eine native Desktop- und System-Tray-Toolbox – nach dem Vorbild der [JetBrains Toolbox App](https://www.jetbrains.com/toolbox-app/) –, um alle eigenen Commander-/Krocon-Desktop-Apps sowie lokale Projekte zentral zu entdecken, installieren, aktualisieren, zurückzurollen und direkt zu starten.

Entwickelt mit **Tauri 2 (Rust, Edition 2024)**, **Angular 22 (vollständig zoneless mit Signals & Standalone `OnPush`)** und **SQLite**.

<p align="center">
  <img src="docs/screenshots/tools-dark.png" alt="Tool Commander — Tools-Ansicht im Dark Mode" width="880" />
</p>

<details>
<summary>Weitere Screenshots (Light Mode, Tray-Popover &amp; Projects Hub)</summary>

<p align="center">
  <img src="docs/screenshots/tools-light.png" alt="Tool Commander — Tools-Ansicht im Light Mode" width="820" />
</p>

<p align="center">
  <img src="docs/screenshots/popover-dark.png" alt="Tool Commander — Kompaktes Menüleisten-Popover (440x680)" width="360" />
  <img src="docs/screenshots/projects-dark.png" alt="Tool Commander — Projects Hub mit Git-Branches" width="520" />
</p>

</details>

---

## Eingebundene Apps (Standard-Katalog)

Tool Commander bringt einen vorkonfigurierten Katalog aller 13 Commander-/Krocon-Apps (sowie 4 optionale Dev-Commander-Begleit-Apps) mit und erlaubt das Hinzufügen beliebiger eigener GitHub-Desktop-Apps zur Laufzeit:

| App                      | Repository                                                                            | Kategorie        | Besonderheiten                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Dev Commander**        | [`krocon/dev-commander`](https://github.com/krocon/dev-commander)                     | IDE & Code       | Cross-Plattform-IDE + 4 Begleit-Apps (`Super-Editor`, `File-Compare`, `Git-Browser`, `Shell Console`) & `dc` CLI |
| **Log Commander**        | [`krocon/log-commander`](https://github.com/krocon/log-commander)                     | Diagnose         | Live-Log-Viewer mit Filter-Pipelines & MCP-Sidecar                                                               |
| **Schema Commander**     | [`krocon/schema-commander`](https://github.com/krocon/schema-commander)               | Datenbanken      | Moderner SQL-Client (`SHA256SUMS.txt`-geprüfte Releases)                                                         |
| **Color Commander**      | [`krocon/color-commander`](https://github.com/krocon/color-commander)                 | Design           | Farben-, Paletten- & WCAG-Kontrast-Studio                                                                        |
| **Screenshot Commander** | [`krocon/screenshot-commander`](https://github.com/krocon/screenshot-commander)       | Design           | Schneller Screenshot- & Markierungshelfer mit Text, Marker, Pfeilen & Freihandlinien                             |
| **AppIconic**            | [`krocon/app-iconic`](https://github.com/krocon/app-iconic)                           | Design           | Apple-`.icon`-Komposer (inkl. lokalem Dev-Workspace-Modus)                                                       |
| **Network Commander**    | [`krocon/network-commander`](https://github.com/krocon/network-commander)             | Netzwerk         | LAN-Scanner, Speedtest & Packet Analyzer                                                                         |
| **Files and Folders**    | [`krocon/files-and-folders-tauri`](https://github.com/krocon/files-and-folders-tauri) | Dateien & Editor | Dual-Pane-Dateimanager (FnF) mit Tastaturfokus                                                                   |
| **Editlicious**          | [`krocon/editlicious`](https://github.com/krocon/editlicious)                         | Dateien & Editor | Minimalistischer Texteditor für riesige Dateien                                                                  |
| **Task Commander**       | [`krocon/task-commander`](https://github.com/krocon/task-commander)                   | Diagnose         | Echtzeit-System- & Prozess-Monitor (CPU, GPU, RAM, Speicher, Netzwerk) mit 17 Themes                             |
| **Comic Commander**      | [`krocon/comic-commander-tauri`](https://github.com/krocon/comic-commander-tauri)     | Medien           | Comic-Browser mit Cover-Raster, Regal & eingebautem Leser (CBZ, CBR, CB7, CBT, PDF)                              |
| **FLAC Commander**       | [`krocon/flac-commander`](https://github.com/krocon/flac-commander)                   | Medien           | Musikplayer mit 47 Skins, lückenloser Wiedergabe & nativer Audio-Engine                                          |
| **Photo Commander**      | [`krocon/photo-commander`](https://github.com/krocon/photo-commander)                 | Medien           | Schneller Fotobetrachter (nur lesend) mit RAW/HEIC, Kameradaten & Histogramm                                     |

---

## Hauptfunktionen

- **System Tray & zwei Fenstermodi:** Läuft unauffällig in der Menüleiste / Taskleiste mit Quick-Launch-Menü. Nahtloser Wechsel zwischen kompaktem **Popover (`460×680`)** und **Vollfenster (`1000×700`)** – optional mit Autostart und globalem Tastenkürzel.
- **Lokale App-Erkennung & Live-Status:** Findet bereits installierte Apps (`/Applications`, `~/Applications`, Windows `%LOCALAPPDATA%`/Program Files, Linux `.AppImage`/PATH) und zeigt laufende Instanzen ohne Hintergrund-Polling bei ausgeblendetem Fenster.
- **GitHub-Releases-Feed & sichere Release Notes:** ETag-gecachte (`304 Not Modified`) Abfragen mit optionalem GitHub Personal Access Token ausschließlich im OS-Schlüsselbund (`5.000 Anfragen/Stunde`). Release Notes werden in Rust zu einem sicheren Markdown-AST geparst – kein `innerHTML`, kein XSS.
- **Verifizierte Download-Queue & Plattform-Installer:** Parallele Streaming-Downloads mit Geschwindigkeit/ETA, strenger HTTPS-Host-Allowlist und automatischer `SHA256SUMS.txt`-Verifikation. Unterstützt macOS (`.app.tar.gz`, `.app.zip`, `.dmg`), Windows (NSIS/MSI) und Linux (`.AppImage` + `.desktop`).
- **„Alle aktualisieren“, Parallel-Versionen & Rollback:** Behält Vorversionen für Ein-Klick-Rollback, unterstützt Side-by-Side-Installationen und schützt laufende Apps vor dem Überschreiben.
- **Projects Hub:** Aggregiert zuletzt genutzte Projekte & Sessions aus `dev-commander`, `editlicious`, `app-iconic` und `files-and-folders`, ergänzt um einen reinen Dateisystem-Git-Scanner inkl. Branch-Anzeige, Pinning und „Öffnen mit …“.
- **Shell-Scripts, `dc` CLI & Dev-Workspace-Modus:** Generiert sichere `PATH`-Launcher (fremde Dateien werden über einen Eigentums-Marker geschützt), installiert die `dc`-CLI und verknüpft lokale Git-Checkouts (`DEV`-Badge, Branch, lokale Version & Start lokaler Builds).
- **Auto-Updates, Speicher-Manager & Custom GitHub Apps:** Ruhiger Hintergrund-Scheduler mit nativen OS-Benachrichtigungen, Per-Tool-Channels (`Stable`/`Pre-release`), validierten Start-Argumenten & Umgebungsvariablen, Ein-Klick-Cache-/Rollback-Bereinigung sowie „Von GitHub erkennen“-Assistent für eigene Repos.
- **Self-Update, redigierte System-Diagnose & Konfig-Backup:** Prüft `krocon/tool-commander` auf neue Versionen, erstellt geheimnisfreie Diagnoseberichte als Markdown und exportiert/importiert Konfigurations-Backups transaktional (streng ohne Tokens).
- **Vollständige Mehrsprachigkeit (6 Sprachen):** Unterstützt Deutsch, Englisch, Französisch, Spanisch, Polnisch und Russisch (inkl. automatischer Systemsprachen-Erkennung) in der UI, im nativen System-Tray-Menü, in OS-Benachrichtigungen, im App-Katalog, in der Dokumentation und auf der Website.

---

## Tastenkürzel

| Tastenkürzel                     | Aktion                                         |
| -------------------------------- | ---------------------------------------------- |
| `Cmd/Ctrl + K`                   | Suchfeld fokussieren                           |
| `Cmd/Ctrl + 1 / 2 / 3`           | Wechsel zwischen Tools, Projekte und Aktivität |
| `Cmd/Ctrl + ,`                   | Einstellungen öffnen                           |
| `Pfeil hoch / runter`            | Durch die Tool-Liste navigieren                |
| `Enter`                          | Ausgewählte App / Projekt öffnen               |
| `Escape`                         | Dialog schließen oder Tray-Popover ausblenden  |
| Globales Kürzel (konfigurierbar) | Tool Commander systemweit ein-/ausblenden      |

---

## Installation

Lade das passende Paket für dein Betriebssystem unter [GitHub Releases](https://github.com/krocon/tool-commander/releases/latest) herunter und prüfe die Prüfsumme über `SHA256SUMS.txt`:

- **macOS (Apple Silicon & Intel):** `.dmg` oder `.app.tar.gz`
- **Windows (x64):** `-setup.exe` (NSIS) oder `.msi`
- **Linux (x64):** `.AppImage`, `.deb` oder `.rpm`

> **Hinweis zum Code-Signing:** Die macOS-App ist mit einer Apple Developer ID signiert und von Apple notarisiert, sie startet also wie jede andere App. Die Windows-Installer sind noch nicht signiert: unter Windows bei SmartScreen **Weitere Informationen → Trotzdem ausführen** wählen.

---

## Entwicklung

### Voraussetzungen

- **Node.js 24+** & **pnpm 10+**
- **Rust stable** (Edition 2024) + Tauri-2-Systemabhängigkeiten (Xcode CLT unter macOS; WebView2 unter Windows; `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libssl-dev` unter Linux)

### Wichtige Befehle

```bash
pnpm install              # Frontend-Abhängigkeiten installieren
pnpm tauri:dev            # Tool Commander lokal im Desktop-Dev-Modus starten
pnpm check                # Komplettes Qualitäts-Gate: Prettier, ESLint, WCAG-Kontrast, Vitest, ng build, rustfmt, clippy, cargo test
pnpm e2e                  # Playwright-E2E-Suite (6 Szenarien, Popover & Fenster, Dark & Light)
pnpm versions:check       # Prüft Gleichstand zwischen package.json und Cargo.toml
pnpm licenses:report      # Erzeugt THIRD-PARTY-NOTICES.txt neu
pnpm tauri:build          # Erzeugt native Release-Installer
```

---

## Dokumentation

- [Architektur & Sicherheitsmodell](docs/de/architecture.md)
- [Theme-Tokens & WCAG-AA-Kontrast](docs/de/themes.md)
- [Release-Checkliste & Code-Signing](docs/de/release.md)
- [Entwickler-Richtlinien (`CLAUDE.md`)](CLAUDE.md)

## Lizenz

MIT © Marc Kronberg – siehe [LICENSE](LICENSE) und [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

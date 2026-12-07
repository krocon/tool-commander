# Prompt 003: App-Katalog (alle 8 Apps + Begleit-Suite), Lokale Erkennung & Tools-UI

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/003-app-katalog-und-lokale-erkennung.md` aus.“
> **Phase:** 2 (Katalog & Discovery) · **Prio:** P0 · **Größe:** M-L
> **Voraussetzung:** `done/001-projekt-grundgeruest-und-shell.md` und `done/002-system-tray-popover-und-fenstermodus.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Tool Commander kennt alle **8 Haupt-Apps** aus Marcs Suite (**Dev Commander**, **Log Commander**, **Schema Commander**, **Color Commander**, **AppIconic**, **Network Commander**, **Files and Folders**, **editlicious**) sowie die **4 optionalen Begleit-Apps** aus `dev-commander` (**Super-Editor**, **File-Compare**, **Git-Browser**, **Shell Console**), zeigt deren echte App-Icons, erkennt **lokal bereits installierte Versionen** (sowohl von Tool Commander verwaltet als auch extern in `/Applications`, `~/Applications`, Windows `Program Files`/`%LOCALAPPDATA%` oder Linux-Standardpfaden), zeigt an, welche Apps aktuell **laufen**, erlaubt den **Ein-Klick-Start** (inkl. im Tray-Menü!) und „Im Finder/Explorer zeigen“.

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Eingebetteter Katalog | `src-tauri/resources/catalog.json` via `include_str!` einkompiliert + erweiterbar durch SQLite (`custom_tools` ab `010`) | Sofort offline lauffähig, keine Netzwerkabhängigkeit beim Start, deterministisch testbar. |
| App-Icons | Echte SVG-/PNG-Icons aus den 8 Schwester-Repos nach `public/app-icons/<tool-id>.(svg|png)` übernehmen (MIT, gleicher Autor, mit Herkunftsvermerk) | Sofortige Wiedererkennbarkeit wie in JetBrains Toolbox, scharf auf Retina, offline verfügbar. |
| Lokale Erkennung (macOS) | Prüft `<managed_apps_dir>/<tool_id>/`, `~/Applications/Tool Commander Apps/`, `/Applications/<AppName>.app`, `~/Applications/<AppName>.app`; liest `Contents/Info.plist` (`CFBundleIdentifier`, `CFBundleShortVersionString`, `CFBundleVersion`) mit dem `plist`-Crate | Exakte Versionserkennung ohne externes Tool oder `mdfind`-Flakiness; unterscheidet klar zwischen `managed` und `external`. |
| Laufstatus-Erkennung | `sysinfo` (nur gezielter Prozess-Refresh, kein Dauer-Polling – Refresh bei Fensterfokus, nach Start und alle ~15 s nur wenn Fenster sichtbar) | Zeigt ehrlichen „Läuft“-Indikator (und schützt später vor Überschreiben beim Update) bei minimaler CPU-Last. |
| App-Start | Plattform-spezifischer sicherer `LauncherService` (macOS: `/usr/bin/open -a <app_bundle>` bzw. direktes Binary; Windows: direkte `.exe`; Linux: direktes Binary/AppImage) – niemals über Shell! | Sauberes macOS-Bundle-Verhalten (bringt laufende Instanz nach vorn oder startet sauber entkoppelt). |

---

## Backend (Rust – `src-tauri/`)

1. **Katalog-Definition (`src-tauri/resources/catalog.json` & `src-tauri/src/models/catalog.rs`):**
   - Jeder `CatalogTool`-Eintrag enthält:
     - `id: String` (z. B. `"dev-commander"`, `"files-and-folders"`)
     - `name: String` (z. B. `"Dev Commander"`, `"Files and Folders"`)
     - `tagline: String`, `description: String`
     - `category: ToolCategory` (`Ide`, `Diagnostics`, `Database`, `Design`, `Network`, `Files`)
     - `githubOwner: String` (`"krocon"`), `githubRepo: String`
     - `bundleIdentifier: String` (z. B. `"io.github.krocon.logcommander"`)
     - `macAppName: String` (z. B. `"Log Commander.app"`)
     - `windowsExeNames: Vec<String>`, `linuxBinaryNames: Vec<String>`
     - `assetPrefixes: Vec<String>` (wichtig für `Network-Commander_` / `Network.Commander_` und für die 5 Apps im `dev-commander`-Release!)
     - `iconKey: String` (Referenz auf `public/app-icons/...`)
     - `appDataDirNames: Vec<String>` (z. B. `["dev-commander"]` bzw. `["io.github.krocon.logcommander"]`)
     - `defaultCliAlias: String` (z. B. `"fnf"`, `"editlicious"`)
     - `defaultLocalRepoPath: Option<String>` (z. B. `"/Users/marckronberg/dev.nosync/dev-commander"`)
     - `parentToolId: Option<String>` (`None` für die 8 Haupt-Apps, `Some("dev-commander")` für die 4 Begleit-Apps)
     - `supportsCliOpenPath: bool`
   - Vollständig befüllt gemäß Abschnitt 2 von `prompts/000-tool-commander-spec.md`.
2. **SQLite-Migration (`user_version = 2`):**
   - `tool_preferences` (`tool_id TEXT PRIMARY KEY`, `pinned INTEGER NOT NULL DEFAULT 0`, `sort_order INTEGER`, `hidden INTEGER NOT NULL DEFAULT 0`, `channel TEXT NOT NULL DEFAULT 'stable'`, `auto_update INTEGER NOT NULL DEFAULT 0`, `custom_args_json TEXT`, `local_repo_path TEXT`, `updated_at TEXT NOT NULL`) `STRICT`
   - `installed_versions` (`id INTEGER PRIMARY KEY AUTOINCREMENT`, `tool_id TEXT NOT NULL`, `version TEXT NOT NULL`, `install_path TEXT NOT NULL`, `executable_path TEXT NOT NULL`, `source TEXT NOT NULL`, `is_active INTEGER NOT NULL DEFAULT 1`, `installed_at TEXT NOT NULL`, `size_bytes INTEGER NOT NULL DEFAULT 0`, `sha256 TEXT`, `UNIQUE(tool_id, version, install_path)`) `STRICT`
3. **Discovery-Service (`src-tauri/src/services/discovery_service.rs`, frei von Tauri):**
   - Scannt `managed`-Installationen (aus `installed_versions` + Dateisystem-Validierung, ob Pfad noch existiert!) und `external`-Installationen auf der aktuellen Plattform:
     - **macOS:** prüft `/Applications` und `~/Applications` gegen `macAppName` und `CFBundleIdentifier` in `Contents/Info.plist`.
     - **Windows:** prüft `%LOCALAPPDATA%\Programs`, `%ProgramFiles%`, `%ProgramFiles(x86)%` sowie Uninstall-Registry-Einträge (unter `#[cfg(target_os = "windows")]`).
     - **Linux:** prüft `~/.local/share/applications/*.desktop`, `/usr/bin`, `/usr/local/bin`, `~/.local/bin`.
   - Kombiniert mit `ProcessInspector`-Trait (Implementierung über `sysinfo`, im Unit-Test durch Fake ersetzbar) → `isRunning: bool`, `runningPids: Vec<u32>`.
4. **Launcher-Service (`src-tauri/src/services/launcher_service.rs`, frei von Tauri):**
   - `launch_tool(tool_id, version: Option<String>, args: Vec<String>) -> LaunchResult`:
     - Prüft, dass der Pfad existiert und zu einer bekannten Installation gehört.
     - Startet entkoppelt ohne Shell (`Command::new("/usr/bin/open").arg("-a").arg(&app_path)...` unter macOS; direkt unter Windows/Linux).
     - Schreibt Eintrag in `activity_events` (`kind = "tool_launched"`).
   - `reveal_in_file_manager(path)` (macOS: `/usr/bin/open -R`, Windows: `explorer /select,`, Linux: `xdg-open` auf Elternordner).
   - `open_external_url(url)` (strenge Allowlist `https://github.com/krocon/...` oder validierte `https://`-URLs für Repo-/Release-Links).
5. **Commands (`src-tauri/src/commands/tools.rs`) & Tray-Sync:**
   - `tools_list() -> Vec<ToolOverview>` (Katalog + Präferenzen + lokale Installationen + Running-Status)
   - `tools_rescan() -> Vec<ToolOverview>` (erzwingt frischen Discovery-Lauf + aktualisiert Tray-Menü)
   - `tool_launch(tool_id, version: Option<String>) -> LaunchResult`
   - `tool_toggle_pin(tool_id, pinned: bool) -> ToolOverview`
   - `tool_reveal_location(tool_id, version: Option<String>) -> ()`
   - `tool_open_repo(tool_id) -> ()`
   - Nach jedem `tools_list`/`tools_rescan`/`tool_toggle_pin`: Tray-Kontextmenü (`tray.rs`) mit angehefteten & installierten Tools aktualisieren!

---

## Frontend (Angular 22 zoneless – `src/`)

1. **App-Icons übernehmen (`public/app-icons/`):**
   - Aus den 8 Schwester-Repos die jeweils saubersten Icons kopieren (z. B. `dev-commander` `app-icon.svg`, `log-commander` `app-icon.svg`, `schema-commander` `icon.svg`, `color-commander` `app-icon.png`, `app-iconic` `icon.svg`, `network-commander` `app-icon.svg`, `files-and-folders-tauri` `app-icon.png`, `editlicious` `icon.svg`) + Fallback-Icon für Begleit-/Custom-Apps. Herkunft in `docs/architecture.md` vermerken.
2. **Store & reine Logik (`src/app/features/tools/`):**
   - `tools-logic.ts` + `tools-logic.spec.ts`:
     - Gruppierung in **„Installiert“** (gepinnte zuerst, dann alphabetisch) und **„Verfügbar“** (mit optionalem Einblenden der `dev-commander`-Begleit-Apps gemäß Setting `showCompanionTools`).
     - Suche (Name, Beschreibung, Kategorie, Repo-Name, Alias) & Kategorie-Filter-Pills.
   - `tools.store.ts`: Signal-basiert (`tools`, `loading`, `searchQuery`, `selectedCategory`, `selectedToolId`, `error`, `computed` für `installedTools`, `availableTools`, `runningCount`).
3. **Tools-UI (JetBrains-Toolbox-Ästhetik):**
   - **Suchleiste** oben (`Cmd/Ctrl+K` fokussiert sie) + dezente Kategorie-Filter + Refresh-Button („Neu scannen“).
   - **Tool-Zeile (`ToolRowComponent`):**
     - Links: 36×36 px App-Icon mit kleinem grünem Statuspunkt + Screenreader-Text, wenn `isRunning === true`.
     - Mitte: App-Name, Versions-Badge (`v1.9.0` + Herkunfts-Tag `Verwaltet` vs. `Lokal erkannt` falls extern in `/Applications`), einzeilige Kurzbeschreibung.
     - Rechts: Primäraktion (**„Öffnen“** wenn installiert, sonst Platzhalter-freier Button „GitHub“ / ab `004`/`006` „Installieren“), Pin-Button (Stern/Pin), Kontextmenü (`⋯`: *Öffnen*, *Anheften/Lösen*, *Im Finder zeigen*, *GitHub-Repository öffnen*, *Details anzeigen*).
   - **Vollfenster-Modus:** Bei Breite ≥ 860 px rechts eine kompakte **Detail-Seitenleiste** für das ausgewählte Tool (großes Icon, vollständige Beschreibung, Installationspfad, Bundle-ID, Status, Quick-Actions); im Popover-Modus als zurücknavigierbare Detailansicht.
   - **Tastaturbedienung:** `↑`/`↓` bewegt die Auswahl durch die Tool-Liste, `Enter` startet das markierte installierte Tool (oder öffnet Details).

---

## Fallen & Randfälle

- **Asset-Präfix-Kollisionen bei `dev-commander`:** Sicherstellen, dass `Dev.Commander_` niemals `Super-Editor_` oder `Git-Browser_` matcht – das `assetPrefixes`-Schema sauber definieren (wird in `004` kritisch).
- **`dev-commander` App-Datenordner:** Anders als die anderen 7 Apps (`io.github.krocon.*`) liegt der Datenordner von Dev Commander unter `~/Library/Application Support/dev-commander` – exakt so im Katalog hinterlegen!
- **Externe Installationen nicht zerstören:** Apps, die extern in `/Applications` erkannt wurden, erhalten `source: "external"` und werden klar von Tool-Commander-verwalteten Versionen (`source: "managed"`) unterschieden.
- **Symlinks & fehlende `Info.plist`:** Defekte `.app`-Ordner ohne gültige `Info.plist` dürfen den Discovery-Lauf nicht abbrechen, sondern werden sauber geloggt und übersprungen.

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - Katalog-Validierungstest: `catalog.json` parst fehlerfrei, alle 8 Haupt-Apps + 4 Begleit-Apps haben eindeutige IDs, gültige Repos und nicht-leere `assetPrefixes`.
   - `DiscoveryService`-Tests mit `tempfile`: erkennt simulierte `.app`-Bundles mit `Info.plist` (Version & Bundle-ID), ignoriert defekte Bundles, erkennt entfernte `managed`-Pfade.
   - `Storage` Migration v2 + `tool_preferences` Pinning-Roundtrip.
2. **Frontend-Specs:** `tools-logic.spec.ts` (Gruppierung Installiert/Verfügbar, Pinning-Sortierung, Suche, Kategorie-Filter, Begleit-Tools-Toggle), `ToolsStore`-Specs mit `FakeBackendApi`.
3. **Echte App (`pnpm tauri:dev`):** Alle 8 Apps erscheinen mit echten Icons; eventuell lokal unter `/Applications` installierte Commander-Apps werden erkannt und lassen sich starten; Tray-Menü listet installierte/gepinnte Apps; Tastatur-Navigation (`Cmd+K`, `↑`/`↓`, `Enter`) funktioniert im Popover und Vollfenster.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Alle 8 Apps + 4 Dev-Commander-Begleit-Apps im Katalog mit echten Icons
- [ ] Lokale Erkennung, Running-Indikator, Pinning, Launch und „Im Finder zeigen“ verifiziert
- [ ] Tray-Menü synchronisiert sich mit installierten/gepinnten Tools
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

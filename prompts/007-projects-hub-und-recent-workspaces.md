# Prompt 007: Projects Hub – Recent Workspaces aller Apps & Git-Repository-Scanner

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/007-projects-hub-und-recent-workspaces.md` aus.“
> **Phase:** 4 (Produktivität & Integration) · **Prio:** P1 · **Größe:** M-L
> **Voraussetzung:** `done/003-app-katalog-und-lokale-erkennung.md` und `done/006-plattform-installer-update-und-rollback.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Der **Projects-Tab** ist neben dem Tools-Tab das beliebteste Feature der **JetBrains Toolbox App**: Ein Klick im Tray, Projekt eintippen, `Enter` drücken – und das Projekt öffnet sich sofort in der passenden App!
**Tool Commander** aggregiert dafür automatisch:
1. **Zuletzt geöffnete Workspaces, Ordner & Dateien** aus den echten lokalen Zustandsdateien der Commander-/Krocon-Apps (`dev-commander`, `editlicious`, `app-iconic`, `files-and-folders`, `schema-commander`),
2. **Lokale Git-Repositories** aus vom Nutzer konfigurierten Projekt-Wurzelverzeichnissen (z. B. `/Users/marckronberg/dev.nosync`),
3. **Manuell hinzugefügte oder angeheftete Projekte/Ordner** – inklusive Live-Suche, Git-Branch-Anzeige, Pinning und **„Öffnen mit …“** (Dev Commander, editlicious, Files and Folders, AppIconic usw.).

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Read-Only-Parser je App | Pro App ein defensiver, fehlertoleranter Reader in `src-tauri/src/services/project_readers/` (liest `dev-commander/workspace.json` & `frecency.json`, `editlicious/session.json`, `app-iconic/recent.json`, `files-and-folders/session.json` & `folder-memory.json`, `schema-commander/session.json`) | Ändert sich das interne JSON einer Schwester-App, darf Tool Commander nie crashen – jeder Reader fällt sauber auf „keine Einträge“ zurück und loggt eine Debug-Notiz. |
| Git-Scanner | Reines Dateisystem-Scanning bis konfigurierbare Tiefe (Standard: 2 Ebenen) nach `.git`-Ordnern/Dateien; aktueller Branch direkt aus `.git/HEAD` lesen (kein `git`-Subprozess-Storm für 50 Repos!) | Millisekunden-schnell, null Prozess-Overhead, funktioniert auch ohne installiertes `git` im `PATH`. |
| Deduplizierung | Kanonischer Pfad als Schlüssel: taucht ein Ordner sowohl im Git-Scan als auch in `dev-commander` und `files-and-folders` auf, wird er zu **einem** Projekt zusammengeführt – mit Badge des zuletzt verwendeten Tools und Quick-Menu für alle passenden Tools | Kein doppelter Listen-Müll; sofort sichtbar, womit das Projekt zuletzt geöffnet wurde. |
| „Öffnen mit …“ | `LauncherService::launch_with_path(tool_id, target_path)` prüft Pfadexistenz und startet die gewählte App sicher mit dem Zielpfad (macOS: `open -a <App> --args <path>` bzw. `open -a <App> <path>` je nach App-Fähigkeit; Windows/Linux: direktes Argument) | Ein-Klick-Start wie in JetBrains Toolbox, ohne Shell-Injection. |

---

## Backend (Rust – `src-tauri/`)

1. **SQLite-Migration (`user_version = 4`):**
   - `project_roots` (`id INTEGER PRIMARY KEY AUTOINCREMENT`, `path TEXT NOT NULL UNIQUE`, `max_depth INTEGER NOT NULL DEFAULT 2`, `enabled INTEGER NOT NULL DEFAULT 1`, `created_at TEXT NOT NULL`) `STRICT`
   - `project_preferences` (`canonical_path TEXT PRIMARY KEY`, `pinned INTEGER NOT NULL DEFAULT 0`, `preferred_tool_id TEXT`, `hidden INTEGER NOT NULL DEFAULT 0`, `last_opened_via_tc TEXT`, `custom_label TEXT`) `STRICT`
2. **App-Recent-Readers (`src-tauri/src/services/project_readers/`):**
   - Vor der Implementierung kurz die realen Dateien in `~/Library/Application Support/dev-commander/`, `io.github.krocon.editlicious/`, `io.github.krocon.appiconic/`, `io.github.krocon.filesandfolders/`, `io.github.krocon.schemacommander/` inspizieren, um die exakten JSON-Keys zu verifizieren (und das Schema defensiv gegen Varianten abzusichern!).
   - Jeder Reader liefert `Vec<DiscoveredProject>` (`path`, `name`, `kind`: `Workspace | GitRepo | File | IconBundle | Folder`, `sourceToolId`, `lastAccessedAt`).
   - Nicht mehr existierende Pfade werden standardmäßig ausgeblendet (oder optional als „Nicht gefunden“ mit „Entfernen“ markiert).
3. **Git-Repo-Scanner (`src-tauri/src/services/git_scanner.rs`):**
   - Scannt `project_roots` asynchron via `spawn_blocking` (ignoriert `node_modules`, `target`, `.git`, `dist`, `build`, versteckte Ordner).
   - Liest `.git/HEAD` (`ref: refs/heads/<branch>` oder Detached-HEAD-Short-Hash) und optional `.git/config` (`remote "origin"` URL) rein per Datei-Read.
4. **Projects-Service (`src-tauri/src/services/projects_service.rs`, frei von Tauri):**
   - Führt App-Recents, Git-Scan und `project_preferences` zusammen.
   - Bestimmt automatisch das Standard-Tool (`preferred_tool_id` → letztes `sourceToolId` → Heuristik: `.icon` → `app-iconic`, `.log` → `log-commander`, `.sql`/`.sqlite` → `schema-commander`, Git-Repo/Code-Ordner → `dev-commander`, Textdatei → `editlicious`, Ordner → `files-and-folders`) – wobei ein nicht installiertes Standard-Tool ehrlich gekennzeichnet wird.
   - Aktualisiert `last_opened_via_tc` beim Start über Tool Commander.
5. **Commands (`src-tauri/src/commands/projects.rs`):**
   - `projects_list() -> Vec<ProjectEntry>`
   - `projects_rescan() -> Vec<ProjectEntry>`
   - `project_open(path: String, tool_id: String) -> LaunchResult`
   - `project_toggle_pin(path: String, pinned: bool) -> ProjectEntry`
   - `project_set_preferred_tool(path: String, tool_id: String) -> ProjectEntry`
   - `project_hide(path: String) -> ()`
   - `project_roots_list() -> Vec<ProjectRoot>`
   - `project_root_add(path: String, max_depth: Option<u8>) -> ProjectRoot` (inkl. Command `pick_folder_dialog` über Rust-`tauri-plugin-dialog`, damit WebView weiterhin keine `dialog`/`fs`-Rechte braucht!)
   - `project_root_remove(id: i64) -> ()`

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Store & reine Logik (`src/app/features/projects/`):**
   - `projects-logic.ts` + `projects-logic.spec.ts`:
     - Sortierung: Angeheftete zuerst, dann nach `lastAccessedAt` / `lastOpenedViaTc` absteigend, dann alphabetisch.
     - Fuzzy-/Substring-Filter auf Projektname, Pfad, Git-Branch und Tool-Name.
     - Filter-Pills: *Alle*, *Angeheftet*, *Git-Repos*, sowie Filter nach App (z. B. *Dev Commander*, *editlicious*, *AppIconic*).
     - Pfad-Kürzung (`~/dev.nosync/...`) für schmale Popover-Breiten.
2. **Projects-UI (`ProjectsPage`, `ProjectRowComponent`):**
   - **Suchfeld** (`Cmd/Ctrl+K` fokussiert direkt, `↑`/`↓` + `Enter` öffnet sofort im Standard-Tool!).
   - **Leere-Wurzel-Hinweis:** Wenn noch kein Git-Scan-Ordner eingerichtet ist, freundliche Karte „Projekt-Ordner hinzufügen (z. B. `~/dev.nosync`)“ mit Ordner-Picker-Button.
   - **Projekt-Zeile:**
     - Links: Icon des zugeordneten Standard-Tools (sofort erkennbar wie in JetBrains Toolbox!).
     - Mitte: Projektname, Git-Branch-Pill (falls Git-Repo), gekürzter Pfad (mit vollständigem Tooltip), relatives Zugriffsdatum.
     - Rechts: Pin-Button, Kontextmenü (`⋯`: *Öffnen mit …* [Unterliste aller installierten passenden Tools], *Standard-Tool festlegen*, *Im Finder zeigen*, *Pfad kopieren*, *Ausblenden*).
   - **Projekt-Ordner verwalten:** Kompakter Dialog oder Settings-Sektion zum Hinzufügen/Entfernen von Scan-Ordnern inkl. Suchtiefe (1–4).

---

## Fallen & Randfälle

- **Fremde JSON-Strukturen:** Jede Schwester-App kann ihre `session.json` künftig ändern → Reader parsen tolerant mit `serde_json::Value`-Inspektion statt strengem Schema-Abbruch, testen mit kaputtem JSON, leeren Dateien und Unicode-Pfaden (Umlaute, Leerzeichen, Emoji).
- **Große Verzeichnisbäume:** Wenn ein Nutzer versehentlich `~` als Projekt-Root wählt, darf `git_scanner` nicht den Rechner lahmlegen → harte Schutzgrenzen (max. Tiefe 4, max. 5.000 besuchte Verzeichnisse pro Root, Überspringen bekannter Großordner wie `Library`, `node_modules`, `.cargo`, `target`, `.venv`).
- **Tauri-CLI-Argumente:** Nicht jede Tauri-App akzeptiert direkt Positionsargumente beim Start; im `catalog.json` pro Tool vermerken (`supportsCliOpenPath`) und bei Bedarf `open -a <App> <path>` (macOS `OpenDocuments`-Event) vs. `--args` sauber testen!

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - Fixture-Tests für jeden App-Recent-Reader (valide Dateien, leere/korrupte Dateien, nicht mehr existierende Pfade, Unicode-Pfade).
   - `git_scanner.rs`: findet verschachtelte `.git`-Ordner, liest Branch aus `.git/HEAD` & Detached HEAD, respektiert `max_depth` und Ausschlussliste.
   - `projects_service.rs`: Deduplizierung mehrerer Quellen auf denselben kanonischen Pfad, Standard-Tool-Heuristik, Pinning.
2. **Frontend-Specs:** `projects-logic.spec.ts` (Filter, Pinning, Pfad-Kürzung, Sortierung), `ProjectsStore` mit `FakeBackendApi`.
3. **Echte App (`pnpm tauri:dev`):** Aggregiert echte Einträge aus Marcs lokalem `~/Library/Application Support/` und (nach Hinzufügen von `/Users/marckronberg/dev.nosync`) alle lokalen Git-Repos inkl. Branch-Name; Klick / `Enter` öffnet das Projekt in der gewählten App.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Tolerante Recent-Reader für die Schwester-Apps + Git-Scanner mit Ressourcenlimits implementiert und getestet
- [ ] „Öffnen mit …“, Pinning, Tastatursteuerung (`Cmd+K`, `↑`/`↓`, `Enter`) in Popover & Vollfenster verifiziert
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

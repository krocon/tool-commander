# Prompt 010: Per-Tool-Einstellungen, Speicher-/Cache-Manager & Custom GitHub Apps

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/010-tool-einstellungen-speicher-und-custom-apps.md` aus.“
> **Phase:** 5 (Anpassbarkeit & Wartung) · **Prio:** P1 · **Größe:** M
> **Voraussetzung:** `done/006-plattform-installer-update-und-rollback.md` und `done/008-shell-scripts-cli-und-dev-workspace-modus.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Die drei fehlenden Komfort-Bausteine für volle **JetBrains-Toolbox-Reife** und Zukunftssicherheit von Marcs App-Suite:
1. **Per-Tool-Einstellungen** (Zahnrad-Icon an jeder App): individueller Release-Channel (*Stable* / *Pre-release*), Auto-Update-Toggle, Rollback-Tiefe, benutzerdefinierte Start-Argumente & Umgebungsvariablen, Shell-Script-Alias, direkter Zugriff auf App-Daten- & Log-Ordner.
2. **Speicher- & Cache-Manager** (analog zu JetBrains Toolbox *„Clean up storage“*): misst und visualisiert realen Plattenplatz je installierter App, Altversionen (Rollback-Reserve) und Download-Cache – mit sicherer Ein-Klick-Bereinigung!
3. **Custom GitHub Apps & Katalog-Verwaltung**: ermöglicht das Hinzufügen weiterer GitHub-basierter Tauri-/Desktop-Apps (z. B. `krocon/comic-commander`, `krocon/flac-commander`, `krocon/paste-commander`, `krocon/keyframe-notes` oder beliebige eigene Repos) ohne Tool Commander neu zu kompilieren – inkl. Katalog-Export/-Import als JSON.

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Per-Tool-Konfiguration | Erweitert `tool_preferences` in SQLite (statt verstreuter JSON-Dateien); sensible Validierung für `custom_args` (Array einzelner Strings, nie Shell-String!) und `custom_env` (Whitelist-Key-Format `[A-Z_][A-Z0-9_]*`, geblockte Gefahren-Variablen wie `DYLD_INSERT_LIBRARIES` / `LD_PRELOAD`!) | Verhindert Injection über Launch-Konfiguration und hält alle Tool-Overrides atomar in SQLite. |
| Speicher-Analyse | Asynchroner `StorageCleanupService` in `spawn_blocking`, der nur bekannte verwaltete Verzeichnisse (`apps/`, `cache/downloads/`, `cache/icons/`) sowie read-only die Größe bekannter App-Datenordner misst; Löschen ist standardmäßig nur für Download-Cache und inaktive Rollback-Versionen erlaubt | Klare Trennung zwischen gefahrlos regenerierbarem Cache und echten Nutzerdaten. |
| Custom Apps | Tabelle `custom_tools` in SQLite (`user_version = 6`), gleiches `CatalogTool`-Schema wie der eingebettete Katalog + „Aus GitHub-Repo vorbefüllen“-Assistent (fragt Repo-Beschreibung & neuestes Release ab und schlägt `assetPrefixes` automatisch vor!) | Macht das Einbinden einer neuen Krocon-App zu einer 10-Sekunden-Aktion. |

---

## Backend (Rust – `src-tauri/`)

1. **SQLite-Migration (`user_version = 6`):**
   - Erweiterung `tool_preferences` um `custom_env_json TEXT`, `keep_versions_override INTEGER`, `cli_alias TEXT`, `display_name_override TEXT`.
   - Neue Tabelle `custom_tools` (`id TEXT PRIMARY KEY`, `definition_json TEXT NOT NULL`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`) `STRICT`.
2. **Per-Tool-Settings (`src-tauri/src/services/tool_settings_service.rs`):**
   - Strenge Validierung:
     - `custom_args`: max. 32 Argumente, kein NUL-Byte, max. 512 Zeichen je Argument.
     - `custom_env`: Key-Regex `^[A-Za-z_][A-Za-z0-9_]{0,63}$`, explizite Blockliste sicherheitskritischer Loader-Variablen (`LD_PRELOAD`, `LD_LIBRARY_PATH`, `DYLD_INSERT_LIBRARIES`, `DYLD_LIBRARY_PATH`, `DYLD_FRAMEWORK_PATH`).
   - Übergibt `custom_args` und `custom_env` sauber an `LauncherService`.
   - Command `tool_open_app_data_dir(tool_id)` öffnet den realen App-Datenordner (z. B. `~/Library/Application Support/io.github.krocon.schemacommander`) im Finder/Explorer (nur wenn existent, sonst ehrlicher `NotFound`-Hinweis).
3. **Storage- & Cache-Manager (`src-tauri/src/services/storage_cleanup_service.rs`, frei von Tauri):**
   - `analyze_storage() -> StorageBreakdown`:
     - `downloadCacheBytes` + `downloadCacheFileCount`
     - `inactiveVersionsBytes` + Liste der entbehrlichen Vorversionen (`toolId`, `version`, `sizeBytes`)
     - `activeAppsBytes` + Aufschlüsselung pro Tool (`toolId`, `activeBytes`, `inactiveBytes`, `appDataBytes`)
     - `totalManagedBytes`
   - `clear_download_cache() -> CleanupResult` (löscht keine gerade laufenden `.part`-Downloads!)
   - `prune_inactive_versions(tool_id: Option<String>, keep_latest_inactive: u8) -> CleanupResult` (löscht nie die aktive Version!)
4. **Custom-Apps-Service (`src-tauri/src/services/custom_tools_service.rs`):**
   - `custom_tool_probe_github(owner: String, repo: String) -> CustomToolProposal`: validiert `owner`/`repo` (`^[A-Za-z0-9_.-]+$`), ruft GitHub-Repo- & Release-Metadaten ab und schlägt Name, Beschreibung, Asset-Präfixe und macOS-`.app`-Name vor.
   - CRUD: `custom_tool_save(tool)`, `custom_tool_delete(id)` (nur für Custom Tools, eingebaute Katalog-Apps lassen sich nur ausblenden, nicht löschen), `catalog_export_custom_json()`, `catalog_import_custom_json(path)`.
5. **Commands (`src-tauri/src/commands/tool_settings.rs`, `storage.rs`, `custom_tools.rs`):**
   - Alle oben genannten Operationen dünn exponiert + Events `catalog://changed` & `storage://updated`.

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Per-Tool-Einstellungsansicht (`src/app/features/tools/tool-settings-panel.ts`):**
   - Erreichbar über das Zahnrad-/Einstellungen-Icon an jeder App (wie in JetBrains Toolbox).
   - Abschnitte:
     - **Updates:** Channel (*Stable* / *Pre-release*), Schalter *Auto-Update*, Anzahl behaltener Vorversionen (Global-Default oder Override 0–5).
     - **Start & CLI:** Shell-Script-Alias, zusätzliche Start-Argumente (Tag-/Listen-Editor, kein roher Shell-String), Umgebungsvariablen (Key/Value-Paare mit Validierung).
     - **Ordner & Wartung:** Buttons *„Installationsordner öffnen“*, *„App-Datenordner öffnen“*, *„Alte Versionen bereinigen“*, *„Tool ausblenden / wieder einblenden“*.
2. **Speicher- & Cache-Manager (`src/app/features/settings/storage-settings.component.ts`):**
   - Übersichtliche Balken-/Tabellen-Aufschlüsselung: *Aktive Apps*, *Rollback-Versionen*, *Download-Cache* (inkl. Gesamtsumme in MB/GB).
   - Aktionen mit Bestätigung & sofortigem Refresh: **„Download-Cache leeren“**, **„Alle alten Rollback-Versionen entfernen“** sowie pro App „Alte Versionen löschen“.
3. **Custom-Apps-Verwaltung (`src/app/features/settings/custom-apps.component.ts`):**
   - Button **„Eigene GitHub-App hinzufügen“** → Dialog mit `owner/repo`-Eingabe + **„Von GitHub erkennen“**-Button (füllt Felder intelligent vor!), Kategorie-Auswahl, Asset-Präfixe, speichern → erscheint sofort im Tools-Tab!
   - Export-/Import-Buttons für benutzerdefinierte Katalog-Einträge.

---

## Fallen & Randfälle

- **Laufende Downloads beim Cache-Leeren:** `clear_download_cache()` muss aktiv gesperrte/laufende Dateien aus `DownloadService` auslassen, sonst brechen laufende Downloads ab.
- **Symlink-Doppelzählung beim Speicher-Messen:** Bei der Größenberechnung (`walkdir` ohne `follow_links`) Symlinks nicht verfolgen, damit keine Endlosschleifen oder doppelten Byte-Summen entstehen!
- **Custom-App-ID-Kollisionen:** Verhindern, dass eine Custom-App eine bestehende Built-in-ID überschreibt (`ErrorCode::InvalidInput`).

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - `tool_settings_service`: Validierung lehnt `DYLD_INSERT_LIBRARIES` / `LD_PRELOAD` und NUL-Bytes in Args ab; valide Env/Args werden gespeichert und an `LauncherService` übergeben.
   - `storage_cleanup_service`: exakte Größenmessung in `tempfile`, `clear_download_cache` schont `.part`-Dateien, `prune_inactive_versions` löscht niemals die aktive Version.
   - `custom_tools_service`: Probe-Heuristik, CRUD, Export/Import-Roundtrip, ID-Kollisionsschutz.
2. **Frontend-Specs:** `storage-logic.spec.ts` (Prozent-Aufteilung, Formatierung), `ToolSettingsPanel` Validierung, `CustomApps` Dialog-Flow.
3. **Echte App (`pnpm tauri:dev`):** Per-Tool-Channel auf `Pre-release` stellen (z. B. `schema-commander` zeigt sofort `v0.2.0` Pre-release), Speicher-Manager zeigt echte MB-Werte & leert Cache, Test-Custom-App (z. B. `krocon/comic-commander` oder ein anderes öffentliches Repo) über „Von GitHub erkennen“ hinzufügen und wieder entfernen.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Security-Review (Env-Blocklist, Arg-Validierung, kein Symlink-Follow beim Löschen, geschützte aktive Version) bestanden
- [ ] Per-Tool-Settings, Storage-Manager und Custom-Apps Ende-zu-Ende verifiziert
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

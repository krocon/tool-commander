# Prompt 011: Self-Update (Tool Commander), System-Diagnose & Konfig-Backup

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/011-self-update-und-system-diagnose.md` aus.“
> **Phase:** 5 (Betriebssicherheit & Wartbarkeit) · **Prio:** P1 · **Größe:** S-M
> **Voraussetzung:** `done/004-github-releases-feed-und-versionen.md` und `done/006-plattform-installer-update-und-rollback.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Tool Commander kann sich selbst aktuell halten und bei Problemen klare, datenschutzfreundliche Diagnose-Informationen liefern:
1. **Self-Update-Check für Tool Commander:** Prüft `krocon/tool-commander` über denselben ETag-gecachten GitHub-Releases-Client, meldet neue Versionen unaufdringlich im Header/Settings-Banner mit Release Notes und lädt das neue Paket mit `SHA256SUMS.txt`-Verifikation herunter (mit sauberem Update-/Öffnen-Flow bzw. vorbereitet für signiertes `tauri-plugin-updater` sobald Code-Signing-Keys vorliegen).
2. **System-Diagnose & Support-Bundle:** Eine übersichtliche Diagnose-Seite zeigt OS/Arch, Tool-Commander-Version, GitHub-API-Rate-Limit, Keychain-Status, Schreibrechte der verwalteten Ordner, `PATH`-Status, Anzahl erkannter Apps & Datenbank-Schema-Version – plus „Diagnosebericht kopieren (ohne Geheimnisse)“ und „Log-Ordner öffnen“.
3. **Konfigurations-Backup (Export/Import):** Exportiert/importiert Einstellungen, gepinnte Tools/Projekte, Projekt-Wurzelverzeichnisse, Tool-Präferenzen und Custom Apps als versioniertes JSON (strikt **ohne** GitHub-PAT!).

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Self-Update-Strategie | GitHub-Release-Check gegen `krocon/tool-commander` + Download & `SHA256SUMS.txt`-Prüfung über `DownloadService`; öffnet das verifizierte Update-Paket bzw. zeigt klare Schritt-für-Schritt-Anleitung (und dokumentierter Hook für `tauri-plugin-updater`, sobald Apple-/Updater-Signing-Keys eingerichtet sind) | Funktioniert zuverlässig auch ohne bezahltes Signing-Zertifikat, ohne OS-Sicherheit zu umgehen, und nutzt die bereits gehärtete Download-/Checksum-Pipeline. |
| Diagnose-Redaktion | Alle Diagnose-Ausgaben durchlaufen eine zentrale `redact_diagnostics()`-Funktion, die Tokens (`ghp_...`, `github_pat_...`, `Bearer ...`) und Home-Verzeichnis-Namen optional anonymisiert | Garantiert, dass beim Teilen eines Bug-Reports niemals Zugangsdaten geleakt werden. |
| Konfig-Backup-Schema | Versioniertes JSON (`schemaVersion: 1`, `exportedAt`, `appVersion`, `settings`, `toolPreferences`, `customTools`, `projectRoots`) mit Dry-Run-Vorschau vor Import | Ermöglicht stressfreien Gerätewechsel (z. B. MacBook → Mac Studio) inkl. kompletter App- und Projekt-Konfiguration. |

---

## Backend (Rust – `src-tauri/`)

1. **Self-Update-Service (`src-tauri/src/services/self_update_service.rs`):**
   - Nutzt `GithubService` für `krocon/tool-commander` (behandelt „noch kein Release veröffentlicht“ wie bei `AppIconic` sauber ohne Fehler).
   - Vergleicht gegen `env!("CARGO_PKG_VERSION")` per `semver`.
   - `self_update_check() -> SelfUpdateInfo` (`currentVersion`, `latestVersion`, `updateAvailable`, `releaseNotesAst`, `asset`, `hasChecksum`, `releaseUrl`).
   - `self_update_download() -> DownloadJob` (lädt verifiziertes Asset in Cache + liefert Pfad zum Öffnen im Finder/Installer).
2. **Diagnose-Service (`src-tauri/src/services/diagnostics_service.rs`, frei von Tauri):**
   - `collect_diagnostics() -> SystemDiagnostics`:
     - `appVersion`, `os`, `arch`, `osVersion`
     - `sqliteSchemaVersion`, `dbSizeBytes`
     - `githubRateLimit`, `githubTokenConfigured` (nur `bool`, nie Token!)
     - `managedPaths`: Liste aus `appDataDir`, `installRoot`, `downloadCacheDir`, `shellScriptsDir` jeweils mit `{ path, exists, writable, freeBytes }`
     - `shellDirInPath: bool`
     - `recentErrors: Vec<ActivityEvent>` (letzte 10 Fehler, redigiert)
   - `format_diagnostics_markdown(diag, anonymize_home: bool) -> String` (inkl. `redact_secrets`).
3. **Config-Backup-Service (`src-tauri/src/services/backup_service.rs`):**
   - `export_config_bundle() -> ConfigBackupBundle` (niemals Tokens, niemals Cache-Dateien).
   - `preview_config_import(path) -> ConfigImportPreview` (validiert `schemaVersion`, zeigt was geändert/hinzugefügt wird).
   - `apply_config_import(path, mode: Merge | Replace) -> ConfigImportResult` (in SQLite-Transaktion – alles oder nichts!).
4. **Commands (`src-tauri/src/commands/diagnostics.rs`):**
   - `self_update_check`, `self_update_download`, `diagnostics_collect`, `diagnostics_copy_markdown`, `diagnostics_open_logs_dir`, `config_export_dialog`, `config_import_preview_dialog`, `config_import_apply`.

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Self-Update-Banner (`src/app/app.ts`):**
   - Dezentes Banner im Header/Footer, sobald eine neue Version von **Tool Commander** verfügbar ist („Tool Commander vX.Y.Z verfügbar · Was ist neu · Herunterladen“), wegklickbar für diese Version.
2. **Einstellungen – Sektion „Über Tool Commander & Diagnose“:**
   - Version, Lizenz (MIT), GitHub-Link, Button „Nach Tool-Commander-Update suchen“.
   - Ampel-Diagnose-Tabelle (Datenbank, Schreibrechte, GitHub-Rate-Limit, Keychain, `PATH`).
   - Buttons: **„Diagnosebericht kopieren“** (mit Checkbox „Benutzername im Pfad anonymisieren“), **„Log-Ordner öffnen“**.
   - Backup-Bereich: **„Konfiguration exportieren…“** & **„Konfiguration importieren…“** (mit Vorschau-Dialog *Zusammenführen* vs. *Ersetzen*).

---

## Fallen & Randfälle

- **Transaktionaler Import:** Ein beschädigtes oder halb gültiges Backup-JSON darf die SQLite-Datenbank niemals in einen inkonsistenten Zustand bringen → strikt vorab validieren und innerhalb einer einzigen SQLite-Transaktion schreiben.
- **Redaktion in Tests beweisen:** Explizite Unit-Tests mit echten GitHub-Token-Mustern (`ghp_...`, `github_pat_...`, `Authorization: Bearer ...`) müssen belegen, dass kein Secret im Markdown-Report landet.

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - `self_update_service`: SemVer-Vergleich (`0.1.0` vs `0.2.0`), `NoReleasePublished`.
   - `diagnostics_service`: Secret-Redaktion (`ghp_`, `github_pat_`, `Bearer`), Home-Pfad-Anonymisierung.
   - `backup_service`: Export → Import (`Merge` & `Replace`) Roundtrip, Ablehnung unbekannter `schemaVersion` und korrupter Dateien, Verifikation dass keine Tokens im Export stehen.
2. **Frontend-Specs:** Self-Update-Banner-Logik, Diagnose-Ampel-Darstellung, Import-Preview-Dialog.
3. **Echte App (`pnpm tauri:dev`):** Diagnose-Seite zeigt echte Systemwerte, „Diagnosebericht kopieren“ liefert sauberes Markdown, Konfig-Export & Re-Import funktioniert ohne Fehler.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Secret-Redaktion und transaktionaler Konfig-Import durch Tests abgesichert
- [ ] Self-Update-Check, Diagnose-Ansicht und Backup-Flow Ende-zu-Ende verifiziert
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

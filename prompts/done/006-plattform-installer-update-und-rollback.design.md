# Design 006: Plattform-Installer, Side-by-Side, Update All & Rollback

- **Status:** Abgeschlossen & umgesetzt
- **Datum:** 2026-12-07

## Entscheidungen & Sicherheitsverträge

1. **Isoliertes Versions-Layout:** Alle verwalteten Versionen liegen unter `<install_root>/<tool_id>/<version>/` (Staging in `.staging-<uuid>`, atomarer Move bei Erfolg, Cleanup bei Fehler).
2. **Aktive Exponierung:**
   - **macOS:** Atomarer Symlink `~/Applications/Tool Commander Apps/<ProductName>.app` → aktive `.app`. Keine stille Entfernung von `com.apple.quarantine`.
   - **Windows:** NSIS (`/S`, `/D=<target>`) oder MSI (`msiexec.exe /i`) ohne Shell.
   - **Linux:** `.AppImage` (`0755`) + `.desktop`-Datei unter `~/.local/share/applications/tool-commander-<id>.desktop`.
3. **Archiv-Sicherheit (`archive_extract.rs`):** Tar-Slip- und Zip-Slip-Prüfung (kein absoluter Pfad, kein `..`, Symlink-Ziele strikt im Zielordner), 2-GiB- & 25.000-Dateien-Limit (Zip-Bomb-Schutz), Erhalt von Unix-Executable-Bits (`0755`).
4. **DMG-Sicherheit:** `/usr/bin/hdiutil attach -nobrowse -readonly -plist` + RAII-Guard für garantiertes `hdiutil detach` + Symlink-erhaltende Kopie.
5. **Running-App-Guard:** Update, Rollback und Uninstall verweigern mit `ErrorCode::AlreadyRunning`, solange ein Prozess der Ziel-App aktiv ist.
6. **Rollback & Pruning:** Beim Update werden gemäß `settings.keepPreviousVersions` bis zu N Vorversionen lokal behalten; `tool_switch_version` schaltet in < 1 s ohne erneuten Download um.

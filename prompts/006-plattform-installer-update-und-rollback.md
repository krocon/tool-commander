# Prompt 006: Plattform-Installer, Update All, Parallel-Versionen, Rollback & Clean Uninstall

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/006-plattform-installer-update-und-rollback.md` aus.“
> **Phase:** 3 (Core-Lifecycle – **Design-Dokument vor Umsetzung erforderlich!** 🛑) · **Prio:** P0 · **Größe:** L
> **Voraussetzung:** `done/005-download-manager-und-integritaetspruefung.md` umgesetzt.
> **Nach Abschluss:** Prompt & `*.design.md` nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Das Herzstück der **JetBrains-Toolbox-Parität**: Tool Commander kann jede unterstützte App mit einem Klick **herunterladen & installieren**, über **„Aktualisieren“** bzw. **„Alle aktualisieren“** auf den neuesten Stand bringen, **mehrere Versionen parallel (Side-by-Side)** verwalten, bei Problemen mit einem Klick ein **Rollback auf eine vorherige Version** durchführen und Apps sauber **deinstallieren** (optional inkl. App-Daten/Cache).

> 🛑 **Phase-1-Haltepunkt:** Da dieser Prompt plattformspezifische Dateisystem- und Bundle-Operationen (macOS `.dmg`/`.app.tar.gz`/`.app.zip`, Windows NSIS/MSI, Linux `.AppImage`/`.desktop`) ausführt, zuerst `prompts/006-plattform-installer-update-und-rollback.design.md` mit den exakten Verträgen, Verzeichnis-Layouts und Sicherheitsprüfungen erstellen und kurz absegnen lassen!

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Versions-Layout | Alle verwalteten Versionen liegen isoliert in `<install_root>/<tool_id>/<version>/` (Default `<app_data_dir>/apps/<tool_id>/<version>/`). Die aktive Version wird atomar umgeschaltet | Ermöglicht sofortiges Side-by-Side und sekundenschnelles Rollback ohne erneuten Download! |
| macOS App-Exposition | In `~/Applications/Tool Commander Apps/<ProductName>.app` wird ein Symlink (bzw. auf Wunsch konfigurierbar) auf die aktive Version in `<install_root>/<tool_id>/<version>/<ProductName>.app` angelegt | Die Apps erscheinen normal in Spotlight/Finder/Launchpad, und ein Versionswechsel/Rollback tauscht nur den Symlink atomar! |
| macOS Formate | 1. `.app.tar.gz` (`flate2` + `tar`, mit strengem Tar-Slip-Check), 2. `.app.zip` (`zip`, mit strengem Zip-Slip-Check), 3. `.dmg` (über `/usr/bin/hdiutil attach -nobrowse -readonly -plist <dmg>`, Mount-Point aus Plist parsen, `.app` rekursiv mit Rechten/Symlinks kopieren, garantiert `hdiutil detach` in RAII-Guard!). | Deckt 100 % der realen Releases aller 8 Krocon-Apps ab (inkl. `dev-commander` `.dmg` und `network-commander` `.app.zip`). |
| Windows Formate | Bevorzugt NSIS `*-setup.exe` mit strukturierten Argumenten (`/S`, `/D=<target_dir>` – ohne Shell!), Fallback `.msi` über `msiexec.exe` (`/i`, `<msi>`, `/qn` oder UI-Modus bei UAC-Bedarf) + Startmenü-Verknüpfung | Saubere User-Space-Installation ohne unnötige Admin-Prompts, soweit der Installer es erlaubt. |
| Linux Formate | Bevorzugt `.AppImage`: direkt nach `<install_root>/<tool_id>/<version>/<name>.AppImage` kopieren, `chmod 0755`, Icon extrahieren/hinterlegen und `.desktop`-Datei in `~/.local/share/applications/tool-commander-<tool_id>.desktop` auf aktive Version schreiben | Perfektes Side-by-Side ohne `sudo`/`apt`/`rpm`-Rechte; `.deb`/`.rpm` nur als expliziter „Im System-Installer öffnen“-Fallback. |
| Running-App-Schutz | Vor Update/Rollback/Uninstall prüft `DiscoveryService`, ob die Ziel-App gerade läuft. Läuft sie, warnt Tool Commander ehrlich (`ErrorCode::AlreadyRunning`) und bietet „App jetzt schließen & fortfahren“ (sanftes Beenden, kein blindes `kill -9`) oder „Abbrechen“ an | Verhindert kaputte laufende Bundles und Datenverlust in offenen Projekten. |
| Gatekeeper / SmartScreen | macOS-Quarantine-Attribute (`com.apple.quarantine`) werden **nicht heimlich entfernt**! Falls das Betriebssystem eine unsignierte App beim Start blockiert, zeigt Tool Commander einen klaren Hinweis-Dialog mit „Im Finder zeigen“ und der offiziellen Anleitung | Sicherheitsregel: OS-Schutzmechanismen werden respektiert und transparent kommuniziert. |

---

## Backend (Rust – `src-tauri/`)

1. **Sichere Archiv-Entpacker (`src-tauri/src/services/archive_extract.rs`, frei von Tauri):**
   - `extract_tar_gz_safe(archive_path, dest_dir)` und `extract_zip_safe(archive_path, dest_dir)`:
     - Prüft jeden Eintrag: kein absoluter Pfad, kein `..`, normalisierter Zielpfad muss innerhalb `dest_dir` liegen.
     - Bei Symlinks innerhalb von macOS `.app`-Bundles (z. B. Frameworks): Symlink-Ziele dürfen das extrahierte Bundle-Verzeichnis nicht verlassen!
     - Maximale entpackte Gesamtgröße & Dateianzahl begrenzen (Zip-Bomb-Schutz, z. B. 2 GiB Limit).
     - Dateiberechtigungen (insbes. Executable-Bits `0755` für `Contents/MacOS/*` und Sidecars wie `log-commander-mcp`) korrekt erhalten!
2. **Plattform-Installer (`src-tauri/src/services/installer/`):**
   - `mod.rs`: `InstallerBackend`-Trait (`install`, `activate_version`, `uninstall_version`), Orchestrator `InstallService` mit Staging-Ordner (`.staging-<uuid>`) + atomarem Rename nach `<install_root>/<tool_id>/<version>/` + Rollback bei Fehler (räumt Staging immer auf!).
   - `macos.rs`: `.app.tar.gz`, `.app.zip`, `.dmg` (mit RAII-`DmgMountGuard`, der `hdiutil detach` garantiert ausführt), liest reale Version aus `Info.plist`, pflegt Symlink in `~/Applications/Tool Commander Apps/`.
   - `windows.rs` (`#[cfg(target_os = "windows")]` + reine Argument-Builder-Tests cross-platform): NSIS/MSI-Ausführung, Erkennung installierter `.exe`.
   - `linux.rs` (`#[cfg(target_os = "linux")]` + reine `.desktop`-Generator-Tests cross-platform): `.AppImage` + `0755` + `.desktop`-Datei-Generator (mit korrektem Escaping).
3. **Lifecycle-Operationen (`InstallService`):**
   - `install_tool(tool_id, version, make_active: bool)` (nutzt `DownloadService` + `InstallerBackend` + schreibt `installed_versions` + `activity_events` + triggert Tray-Update).
   - `update_tool(tool_id)` (installiert neueste Version, schaltet aktiv, behält gemäß `settings.keepPreviousVersions` die letzten N Versionen für Rollback und entfernt ältere erst nach erfolgreichem Switch!).
   - `update_all()` (startet Updates für alle Tools mit `UpdateAvailable`, überspringt laufende Tools sauber mit Rückmeldung im Report statt alles abzubrechen).
   - `activate_version(tool_id, version)` (**Rollback / Versionswechsel** zwischen installierten Side-by-Side-Versionen in < 1 Sekunde!).
   - `uninstall_version(tool_id, version, remove_app_data: bool)` (wenn aktive Version entfernt wird, automatisch auf verbleibende neueste Version umschalten oder Symlink entfernen; `remove_app_data` löscht ausschließlich verifizierte bekannte `appDataDirNames` des Tools nach expliziter Bestätigung).
   - Live-Phasen-Events `install://progress` (`Downloading` → `Verifying` → `Extracting` → `Installing` → `Activating` → `Completed` / `Failed`).
4. **Commands (`src-tauri/src/commands/install.rs`):**
   - `tool_install(tool_id, version: Option<String>, make_active: Option<bool>) -> InstallJobResult`
   - `tool_update(tool_id) -> InstallJobResult`
   - `tools_update_all() -> BatchUpdateResult`
   - `tool_switch_version(tool_id, version: String) -> ToolOverview`
   - `tool_uninstall(tool_id, version: Option<String>, remove_app_data: bool) -> ToolOverview`

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Tools-Liste & Update-All-Banner:**
   - **„Alle aktualisieren (N)“**-Button im Update-Banner aktiv schalten (mit Fortschrittsstatus).
   - Primärbutton in jeder `ToolRowComponent`:
     - Nicht installiert + Release vorhanden → **„Installieren“**
     - Update verfügbar → **„Aktualisieren“** (mit Sekundäraktion „Öffnen“ weiterhin direkt erreichbar!)
     - Aktuell installiert → **„Öffnen“**
     - Während Download/Extraktion/Installation → Phasen-Label („Lädt…“, „Prüft SHA-256…“, „Installiert…“) + Fortschrittsbalken.
2. **Side-by-Side & Rollback-UI (in Tool-Details & Kontextmenü `⋯`):**
   - Sektion **„Installierte Versionen“**: listet alle lokal vorhandenen Versionen (`Aktiv`-Badge, Quelle `Verwaltet` vs. `Extern`, Speichergröße), mit Buttons **„Öffnen“**, **„Als aktiv setzen / Rollback“** und **„Entfernen“**.
   - Sektion **„Andere Versionen installieren“**: aus der Release-Liste (`004`) direkt eine beliebige ältere oder Pre-release-Version zusätzlich (Side-by-Side) installieren.
3. **Bestätigungsdialoge (`shared/confirm-dialog.ts`, natives `<dialog>`):**
   - **Deinstallieren-Dialog:** Zeigt exakt, welche Version und welcher Pfad entfernt wird, mit unmarkierter Checkbox „Auch App-Einstellungen & Caches löschen (`<pfad>`)“.
   - **App-läuft-Dialog:** Falls ein Update/Uninstall auf eine laufende App trifft, ehrlicher Dialog mit Hinweis, ungespeicherte Arbeit zu sichern.

---

## Fallen & Randfälle

- **Externe Installationen in `/Applications`:** Ein Nutzer hat evtl. bereits `Files and Folders.app` manuell in `/Applications` installiert. Tool Commander darf diese **nicht** ungefragt löschen oder überschreiben — es installiert verwaltete Versionen sauber in `<install_root>` + `~/Applications/Tool Commander Apps/` und zeigt beide transparent an (oder weist auf den Unterschied hin).
- **Executable-Bits in ZIP-Archiven:** `zip::ZipFile::unix_mode()` muss unter macOS/Linux explizit ausgewertet und per `std::fs::Permissions::from_mode` angewendet werden — sonst startet `Network Commander.app` nach dem Entpacken von `.app.zip` nicht!
- **macOS Symlinks in `.app`-Bundles:** Beim Kopieren aus einem gemounteten `.dmg` dürfen Symlinks innerhalb von `Contents/` nicht dereferenziert werden (sonst explodiert die Bundle-Größe oder Code-Signaturen brechen).
- **Teilschläge bei `update_all`:** Wenn 1 von 4 Tools fehlschlägt (z. B. Netzwerkabbruch oder läuft gerade), müssen die anderen 3 trotzdem sauber abschließen und das Ergebnis transparent im Bericht + Activity-Log stehen.

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - `archive_extract.rs`: Zip-Slip (`../evil`), Tar-Slip (`/etc/passwd`, Symlink-Ausbruch), Zip-Bomb-Limit, Erhalt von `0755`-Executable-Bits, valide Fake-`.app`-Extraktion.
   - `installer`: Vollständiger Install → Update → Side-by-Side → Rollback → Auto-Cleanup nach `keepPreviousVersions` → Uninstall-Lebenszyklus in `tempfile`-Verzeichnis!
   - `linux.rs`: `.desktop`-Generierung & Escaping; `windows.rs`: NSIS/MSI-Argument-Builder.
2. **Frontend-Specs:** Install-/Update-/Rollback-Zustandsmaschine, `ConfirmDialog` (Fokusfalle, Escape, Checkbox default `false`), Update-All-Status.
3. **Echte App (`pnpm tauri:dev` auf macOS):**
   - Mindestens zwei echte Apps (z. B. `editlicious` via `.app.tar.gz` mit `SHA256SUMS.txt` und `network-commander` via `.app.zip` oder `dev-commander` via `.dmg`) über Tool Commander installieren, starten, auf Vorversion (z. B. `editlicious` `v1.2.0` ↔ `v1.3.0`) zurückrollen und wieder sauber deinstallieren!

---

## Definition of Done

- [ ] Design-Dokument `prompts/006-plattform-installer-update-und-rollback.design.md` erstellt und freigegeben 🛑
- [ ] `pnpm check` grün
- [ ] Security-Review (Tar-Slip, Zip-Slip, Symlink-Sicherheit, `hdiutil`-Cleanup, keine Shell-Aufrufe, sicheres `remove_app_data`) bestanden
- [ ] Echter Install-, Launch-, Rollback- und Uninstall-Zyklus unter macOS verifiziert
- [ ] `prompts/README.md` aktualisiert und Prompt + Design-Doc nach `prompts/done/` verschoben

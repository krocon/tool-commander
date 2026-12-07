# Prompt 005: Download-Manager, Queue, Live-Fortschritt & SHA-256-Integritätsprüfung

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/005-download-manager-und-integritaetspruefung.md` aus.“
> **Phase:** 3 (Download & Integrität) · **Prio:** P0 · **Größe:** M-L
> **Voraussetzung:** `done/004-github-releases-feed-und-versionen.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Tool Commander besitzt eine robuste, sichere **Download-Engine in Rust**: parallele Download-Queue mit konfigurierbarer Gleichzeitigkeit (Standard: 2), gestreamte Downloads mit **Live-Fortschritt** (Bytes, Prozent, MB/s, ETA) über Tauri-Events/Channels, **Abbrechen & Wiederholen**, strenger **HTTPS-Host-Allowlist** (inkl. Redirect-Prüfung!), Speicherplatz-Prüfung vor dem Start, automatischem Herunterladen & Verifizieren gegen **`SHA256SUMS.txt`** (wo vorhanden) sowie einem persistenten Download-Cache mit übersichtlicher Queue-Leiste im Frontend.

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Host-Allowlist & Redirects | Eigene `reqwest::redirect::Policy::custom`, die **jeden Redirect-Hop** gegen die Allowlist (`github.com`, `api.github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`) und `https://` prüft | GitHub Release Downloads leiten auf `objects.githubusercontent.com` / `release-assets.githubusercontent.com` um; eine naive Redirect-Policy könnte auf unsichere/fremde Hosts umleiten. |
| Atomares Schreiben | Download in `<cache_dir>/<tool_id>-<version>-<asset>.part`, während des Streamings direkt mit `sha2::Sha256` mit-hashen, erst nach vollständigem Download + Checksum-Prüfung atomar nach Zielname umbenennen | Kein halbfertiges Artefakt im Cache, kein zweiter Disk-Read fürs Hashing. |
| Checksum-Verifikation | Wenn das Release `SHA256SUMS.txt` enthält (z. B. `dev-commander`, `schema-commander`, `editlicious`), wird der berechnete Hash zwingend verglichen; Mismatch → `.part` löschen, `ErrorCode::ChecksumMismatch`, Abbruch! Ohne `SHA256SUMS.txt` → Status `Unverified` transparent anzeigen | Echte Supply-Chain-Hygiene ohne Apps ohne Checksum-Datei auszusperren. |
| Fortschritts-Throttling | Fortschritt-Events max. alle ~120 ms (oder bei Zustandswechsel) ans Frontend melden | Vermeidet IPC-Flooding und hält CPU-Last im Tray extrem niedrig. |
| Abbruch | Pro Job ein `tokio_util::sync::CancellationToken`; sauberer Abbruch räumt `.part`-Datei optional auf | Sofortige Reaktion auf Nutzer-Cancel ohne Zombie-Streams. |

---

## Backend (Rust – `src-tauri/`)

1. **Checksum-Parser (`src-tauri/src/services/checksum.rs`, reine Logik):**
   - Parst Standard-`SHA256SUMS.txt`-Formate (`<64-hex>  <filename>`, `<64-hex> *<filename>`, optionale `./`- oder Pfadpräfixe, CRLF/LF, Kommentare/Leerzeilen).
   - Validiert exakte Länge (64 Hex-Zeichen) und liefert `HashMap<String, String>` (Dateiname → lowercase SHA-256).
2. **Download-Manager (`src-tauri/src/services/download_service.rs`, frei von Tauri):**
   - Datenmodell `DownloadJob`: `id`, `toolId`, `version`, `assetName`, `url`, `expectedSize`, `downloadedBytes`, `speedBytesPerSec`, `etaSeconds`, `status` (`Queued`, `Downloading`, `Verifying`, `Completed`, `Failed`, `Cancelled`), `verification` (`Verified { sha256 }`, `Unverified { sha256 }`, `Mismatch`), `cachedPath`, `error`.
   - **Vorprüfung:**
     - URL muss `https` sein und Host in Allowlist (für Custom Apps ab `010` erweiterbar).
     - Wenn dieselbe Datei bereits vollständig im Cache liegt und SHA-256 stimmt (Cache-Hit), sofort `Completed` ohne erneuten Download!
     - Freien Speicherplatz im Cache-Verzeichnis prüfen (mind. `2 × expectedSize + 100 MiB` Sicherheitsreserve, falls `expectedSize` bekannt).
   - **Queue & Nebenläufigkeit:**
     - `Semaphore` mit `max_concurrent = 2`.
     - Bei aktivem GitHub-PAT für private Repos: Auth-Header für API-Asset-Endpoint korrekt setzen (und beim Redirect zu `objects.githubusercontent.com` **kein** `Authorization`-Header mitschleppen – Sicherheits- & S3-Kompatibilitätsregel!).
   - **Fortschritts-Callback:** Emittiert Event `downloads://progress` (throttled ~120 ms) und `downloads://changed` bei Zustandswechseln; schreibt abgeschlossene/fehlgeschlagene Jobs in `activity_events`.
3. **Commands (`src-tauri/src/commands/downloads.rs`):**
   - `download_enqueue(tool_id: String, version: String, asset_name: Option<String>) -> DownloadJob`
   - `download_cancel(job_id: String) -> ()`
   - `download_retry(job_id: String) -> DownloadJob`
   - `download_list() -> Vec<DownloadJob>`
   - `download_clear_finished() -> ()`

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Store & reine Logik (`src/app/features/activity/downloads.store.ts`, `downloads-logic.ts`):**
   - Signal-Store für alle `DownloadJob`s, abonniert `downloads://progress` und `downloads://changed`.
   - Reine Formatter in `downloads-logic.ts` + Spec: `formatBytes`, `formatSpeed`, `formatEta`, `calcProgressPercent`, `activeDownloadForTool(toolId)`.
2. **Globale Download-Leiste (`src/app/shared/download-queue-bar.ts`):**
   - Erscheint kompakt am unteren Rand der App-Shell, sobald Downloads laufen oder in der Queue warten (wie in JetBrains Toolbox).
   - Zeigt Anzahl aktiver Jobs, Gesamtfortschrittsbalken (`role="progressbar"`, `aria-valuenow`), aktuelle Datei, Geschwindigkeit/ETA und „Abbrechen“-Button; Klick öffnet den Activity-/Downloads-Tab.
3. **Integration in Tool-Zeilen & Activity-Tab:**
   - Läuft für ein Tool gerade ein Download, zeigt die `ToolRowComponent` direkt einen sauberen Fortschrittsbalken + Cancel-Icon statt des Aktionsbuttons.
   - `ActivityPage` zeigt oben die laufenden/kürzlichen Downloads mit Verifikations-Badge (`SHA-256 verifiziert` mit Schild-Icon vs. `Ungeprüft`) und „Erneut versuchen“-Button bei Fehlern.

---

## Sicherheit & Fallen

- **Authorization-Header-Leak bei Redirects:** `reqwest` entfernt `Authorization` bei Cross-Origin-Redirects meist automatisch, aber das muss explizit per Test gegen einen lokalen Redirect-Mock abgesichert werden!
- **Dateinamen-Sanitization:** `assetName` aus der GitHub-API niemals blind an einen Pfad anhängen (`Path::new(name).file_name()` + Whitelist für Zeichen), um Path-Traversal durch manipulierte Asset-Namen auszuschließen.
- **Unbekannte `Content-Length`:** Progress-Bar muss sauber in den Indeterminate-Modus fallen, wenn `expectedSize` fehlt oder `0` ist.

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - `checksum.rs`: diverse `SHA256SUMS.txt`-Formate, ungültige Zeilen, fehlender Eintrag.
   - `download_service.rs` gegen lokalen `tokio::net::TcpListener`-Mock-Server:
     - Erfolgreicher Download + SHA-256-Match → `Verified` + Cache-Hit beim 2. Aufruf.
     - Manipulierte Bytes → `ChecksumMismatch`, `.part`-Datei gelöscht, kein Artefakt im Cache.
     - Redirect auf verbotenen Host → sofort blockiert (`InvalidInput` / `PermissionDenied`).
     - Cancel mitten im Stream → bricht deterministisch ab (`Cancelled`), räumt `.part` auf.
2. **Frontend-Specs:** `downloads-logic.spec.ts` (Bytes/Speed/ETA/Prozent), `DownloadsStore` mit `FakeBackendApi` & simulierten Progress-Events.
3. **Echte App (`pnpm tauri:dev`):** Echter Download eines Releases (z. B. `editlicious` inkl. `SHA256SUMS.txt`) zeigt Live-Fortschritt, prüft SHA-256 erfolgreich und zeigt `SHA-256 verifiziert` im Activity-Tab.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Security-Review durchgeführt: Host-Allowlist (inkl. Redirects), kein Auth-Leak, Dateinamen-Sanitization, SHA-256-Enforcement
- [ ] Offline-Integrationstests gegen lokalen Mock-Server vollständig grün
- [ ] Live-Download inkl. Cancel & Checksum-Verifikation in `pnpm tauri:dev` verifiziert
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

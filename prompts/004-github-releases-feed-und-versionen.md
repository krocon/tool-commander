# Prompt 004: GitHub-Releases-Feed, Keychain-PAT, Channels, Asset-Matching & Release Notes

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/004-github-releases-feed-und-versionen.md` aus.“
> **Phase:** 2 (Release-Discovery) · **Prio:** P0 · **Größe:** M-L
> **Voraussetzung:** `done/003-app-katalog-und-lokale-erkennung.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Tool Commander fragt die **GitHub Releases API** aller Katalog-Apps ressourcenschonend (mit **ETag-Caching** und optionalem **GitHub Personal Access Token** sicher im OS-Keychain) ab, ordnet Release-Assets deterministisch der aktuellen Plattform und dem jeweiligen Tool zu (inkl. Multi-App-Releases wie `krocon/dev-commander`), vergleicht per **SemVer** gegen lokal installierte Versionen, markiert verfügbare Updates in der Tools-Liste und am **Tray-Icon-Badge**, zeigt **alle verfügbaren Versionen** (inkl. Channel-Filter *Stable* vs. *Pre-release*) und rendert **Release Notes** sicher ohne `innerHTML`.

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| HTTP-Client | `reqwest` (rustls, `gzip`, strikte Timeouts, User-Agent `Tool-Commander/<version>`) ausschließlich in Rust | Kein CORS, kein HTTP-Recht im WebView, saubere TLS-Verifikation ohne OpenSSL-Systemabhängigkeit. |
| Rate-Limit-Schutz | Persistenter ETag- & JSON-Cache pro Repo in SQLite (`release_cache`), bedingte Requests mit `If-None-Match` (`304 Not Modified` kostet **kein** GitHub-Rate-Limit!) + Tracking von `X-RateLimit-Remaining` / `X-RateLimit-Reset` | Ohne PAT erlaubt GitHub nur 60 Requests/Stunde; bei 8 Repos wäre das ohne ETag nach 7 Refreshes erschöpft. |
| GitHub-PAT | Optionales Token im nativen OS-Keychain (`keyring` Crate, Service `"io.github.krocon.toolcommander"`, Account `"github-pat"`) | Erhöht Limit auf 5.000 Req/h und erlaubt private Repos; niemals im Klartext in SQLite oder Logs! |
| Asset-Priorität je OS | **macOS:** `.app.tar.gz` > `.app.zip` > `.dmg` (universal bevorzugt, dann aktuelle Arch `aarch64`/`x86_64`); **Windows:** `-setup.exe` (NSIS) > `.msi`; **Linux:** `.AppImage` > `.deb` > `.rpm`. Zusätzlich immer `SHA256SUMS.txt` erkennen! | `.app.tar.gz`/`.app.zip` installieren extrem schnell ohne `hdiutil`-Mount; `.dmg` funktioniert universell als Fallback (wie bei `dev-commander` & `network-commander`). |
| Sichere Release Notes | Markdown-Body in Rust (`pulldown-cmark`) oder reinem TS-Parser in ein typsicheres Block-/Inline-AST (`Heading`, `Paragraph`, `List`, `CodeBlock`, `Link` mit `https://`-Check, `InlineCode`, `Bold`, `Italic`) umwandeln und über Angular-Control-Flow rendern | Null XSS-Angriffsfläche, absolut kein `innerHTML`, sauberes Dark-/Light-Styling. |

---

## Backend (Rust – `src-tauri/`)

1. **SQLite-Migration (`user_version = 3`):**
   - `release_cache` (`repo TEXT PRIMARY KEY`, `etag TEXT`, `payload_json TEXT NOT NULL`, `fetched_at TEXT NOT NULL`, `last_status INTEGER NOT NULL`) `STRICT`
   - `github_rate_limit` (`id INTEGER PRIMARY KEY CHECK(id = 1)`, `limit_total INTEGER NOT NULL`, `remaining INTEGER NOT NULL`, `reset_at TEXT NOT NULL`, `authenticated INTEGER NOT NULL`) `STRICT`
2. **Asset-Matcher (`src-tauri/src/services/asset_matcher.rs`, reine Logik, 100 % unit-testbar):**
   - `select_assets_for_tool(tool: &CatalogTool, release: &GithubRelease, platform: TargetPlatform) -> MatchedReleaseAssets`:
     - Filtert Assets streng nach `tool.assetPrefixes` (case-insensitive Präfix-Match mit Wort-/Trennzeichen-Grenze `_`, `-`, `.`), sodass in `krocon/dev-commander` jedes der 5 Tools exakt seine eigenen Assets bekommt und `dc-<platform>.*` als optionales `cliAsset` zugeordnet wird.
     - Findet `checksumAsset` (`SHA256SUMS.txt`, case-insensitive).
     - Sortiert Plattform-Kandidaten nach Priorität (z. B. macOS: `.app.tar.gz` → `.app.zip` → `.dmg`, `universal` vor `arm64`/`aarch64` bzw. `x64`/`x86_64`).
     - Liefert `primaryAsset: Option<ReleaseAsset>`, `alternativeAssets: Vec<ReleaseAsset>`, `checksumAsset: Option<ReleaseAsset>`, `cliAsset: Option<ReleaseAsset>`, `compatibilityStatus: Compatible | UnsupportedPlatform | NoAssets`.
3. **SemVer- & Update-Resolver (`src-tauri/src/services/version_resolver.rs`):**
   - Normalisiert Tags (`v1.10.0` → `1.10.0`, Pre-Releases wie `v0.2.0-beta.1`).
   - Filtert nach Tool-Channel (`Stable` ignoriert `prerelease == true` und `draft == true`; `Prerelease` schließt Pre-Releases ein).
   - Berechnet je Tool `UpdateStatus`: `UpToDate`, `UpdateAvailable { current, latest }`, `NotInstalled { latest }`, `NoReleasePublished` (wichtig für `AppIconic`!), `Unknown` (offline ohne Cache).
4. **GitHub-Service (`src-tauri/src/services/github_service.rs`, frei von Tauri):**
   - Trait `HttpTransport` (echte `reqwest`-Implementierung + Mock für Offline-Unit-Tests).
   - Dedupliziert Requests pro `owner/repo` (damit `dev-commander` + 4 Begleit-Apps zusammen nur **1** API-Call auslösen!).
   - Begrenzte Parallelität (`tokio::sync::Semaphore`, max. 4 gleichzeitig).
   - Liest `If-None-Match` aus `release_cache`; bei `304 Not Modified` wird der Cache behalten und `fetched_at` aktualisiert.
   - Behandelt `404` / leere Liste sauber als „Noch kein Release veröffentlicht“ (kein roter Fehler-Spam für `AppIconic`!).
   - Behandelt `403`/`429` Rate-Limit sauber mit `ErrorCode::RateLimited` inkl. lesbarer Reset-Zeit (`reset_at`).
5. **Keychain-Token-Service (`src-tauri/src/services/credentials_service.rs`):**
   - `set_github_token(token: String)`, `delete_github_token()`, `has_github_token() -> bool` (gibt **niemals** das Token zurück ans Frontend, höchstens maskierte Bestätigung + Live-Test via `/rate_limit`!).
6. **Commands (`src-tauri/src/commands/releases.rs`):**
   - `releases_refresh(force: bool) -> RefreshSummary` (aktualisiert Cache, emittiert `releases://updated`, aktualisiert Tray-Badge mit Anzahl verfügbarer Updates!)
   - `tool_releases_list(tool_id: String) -> Vec<ToolRelease>` (alle bekannten Releases des Tools inkl. gematchter Plattform-Assets, SemVer, Datum, `isPrerelease`, geparstem `releaseNotesAst`)
   - `github_rate_limit_get() -> Option<RateLimitInfo>`
   - `github_token_status() -> TokenStatus` (`configured: bool`, `rateLimit: Option<RateLimitInfo>`)
   - `github_token_set(token: String) -> TokenStatus`
   - `github_token_clear() -> TokenStatus`

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Models & API:**
   - `ToolOverview` erweitern um `latestRelease`, `updateStatus`, `availableReleaseCount`, `hasChecksum`.
   - `ToolRelease`, `ReleaseAsset`, `MarkdownBlock`, `RateLimitInfo`, `TokenStatus` in `core/models/release.models.ts`.
   - `BackendApi` + `FakeBackendApi` erweitern.
2. **Tools-UI-Erweiterung (`src/app/features/tools/`):**
   - **Header-Refresh-Button** („Nach Updates suchen“, mit Spinner & Zeitstempel „Zuletzt geprüft vor …“).
   - **Update-Banner** oben in der Tools-Liste, sobald ≥ 1 Update vorliegt (z. B. „2 Updates verfügbar“ – Button „Alle aktualisieren“ wird in `006` scharfgeschaltet bzw. bis dahin als Info-Sektion mit Sprung zu den betroffenen Tools).
   - **Tool-Zeile:**
     - Zeigt bei `UpdateAvailable` klares Badge (`v1.9.0 → v1.10.0`) + „Was ist neu?“-Link.
     - Zeigt bei `NotInstalled` die neueste verfügbare Version (z. B. `v1.0.0`).
     - Zeigt bei `NoReleasePublished` ehrlich und unaufgeregt „Noch kein Release“ (z. B. für `AppIconic`).
   - **Tool-Detailansicht & „Verfügbare Versionen“:**
     - Zeigt Channel-Badge (`Stable` / `Pre-release`), vollständige Versionsliste mit Datum, Asset-Typ (`.app.tar.gz`, `.dmg`, `.AppImage` …), Dateigröße und Checksum-Indikator (`SHA-256 verfügbar` vs. `Keine Checksumme`).
   - **Release-Notes-Modal / -Panel (`shared/markdown-view.ts`):**
     - Rendert das typisierte Markdown-AST (Überschriften, Listen, Inline-Code, Code-Blöcke, sichere Links via `tool_open_url`) komplett ohne `innerHTML`!
3. **Einstellungen – Sektion „GitHub & Updates“:**
   - Statusanzeige: GitHub API Rate-Limit (`58 / 60` bzw. `4992 / 5000`, Reset-Uhrzeit).
   - Eingabefeld (Passwort-Typ) zum Speichern eines optionalen GitHub PAT im OS-Keychain + „Verbindung testen“ + „Token entfernen“.
   - Hinweis: „Für öffentliche Repos optional – empfohlen für häufige Checks oder private Repos.“

---

## Fallen & Randfälle

- **Reale Asset-Namen testen:** Unbedingt Unit-Tests mit den **echten** Asset-Listen aller 8 Repos aus `github.com/krocon/*` anlegen (insbesondere `krocon/dev-commander` mit 5 Apps + `dc` CLI + `SHA256SUMS.txt` sowie `krocon/network-commander` mit Bindestrich `Network-Commander_1.0.0_universal.app.zip`!).
- **Offline-Start:** Wenn beim Start kein Internet verfügbar ist, lädt Tool Commander nahtlos den letzten SQLite-Cache und zeigt ein dezentes Offline-Banner statt Fehler-Popups.
- **PAT-Sicherheit:** Das eingegebene Token nach dem Speichern im Frontend-Input-Signal sofort leeren; in Rust niemals mit `debug!`/`info!` loggen (`Debug`-Impl redigieren!).

---

## Akzeptanzkriterien & Tests

1. **Rust-Unit-Tests:**
   - `asset_matcher.rs`: Tests mit echten Asset-Listen von `dev-commander`, `log-commander`, `schema-commander`, `color-commander`, `network-commander`, `files-and-folders-tauri`, `editlicious` auf macOS (arm64/x64), Windows (x64) und Linux (x64).
   - `version_resolver.rs`: SemVer-Vergleiche, `v`-Präfix, Pre-Release-Channel-Filter, `NoReleasePublished`.
   - `github_service.rs`: ETag `304 Not Modified` gegen lokalen Mock-Server, Deduplizierung bei `dev-commander`, `404`/leere Liste, `403` Rate-Limit.
   - Markdown-AST-Parser: ignoriert rohes HTML und `javascript:`-Links.
2. **Frontend-Specs:** `MarkdownViewComponent` (kein `innerHTML`, sichere Links), Update-Gruppierung/Filter, Rate-Limit-Anzeige.
3. **Echte App (`pnpm tauri:dev`):** Live-Refresh gegen `github.com/krocon/*` zeigt echte Releases für 7 Repos, zeigt für `AppIconic` sauber „Noch kein Release“, Release Notes öffnen sauber im Modal, zweiter Refresh liefert `304` ohne Rate-Limit-Verbrauch.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Asset-Matching für alle 8 Haupt-Apps + 4 Dev-Commander-Begleit-Apps durch Unit-Tests abgedeckt
- [ ] ETag-Caching & Rate-Limit-Tracking funktionieren live gegen GitHub
- [ ] PAT ausschließlich im OS-Keychain, niemals in SQLite oder Logs
- [ ] Release Notes komplett ohne `innerHTML` gerendert
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

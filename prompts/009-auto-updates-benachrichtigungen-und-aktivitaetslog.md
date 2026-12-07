# Prompt 009: Auto-Update-Scheduler, OS-Benachrichtigungen & Activity Feed

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/009-auto-updates-benachrichtigungen-und-aktivitaetslog.md` aus.“
> **Phase:** 5 (Automatisierung & Transparenz) · **Prio:** P1 · **Größe:** M
> **Voraussetzung:** `done/006-plattform-installer-update-und-rollback.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Tool Commander arbeitet unauffällig im Hintergrund wie die **JetBrains Toolbox App**:
- Prüft im konfigurierbaren Intervall (Standard: alle 60 Minuten, mit Jitter & ETag-Caching!) automatisch auf neue Releases.
- Aktualisiert Tools mit aktiviertem **Auto-Update** still im Hintergrund – **aber nur, wenn die Ziel-App gerade nicht läuft** (läuft sie, wird das Update sicher vorgemerkt und gemeldet).
- Sendet sparsame, sinnvolle **native OS-Benachrichtigungen** (`tauri-plugin-notification`) bei neuen Updates, abgeschlossenen Auto-Updates oder Fehlern (konfigurierbar, kein Spam für dieselbe Version).
- Bietet im **Activity-Tab** eine vollständige, filterbare und exportierbare Historie aller Ereignisse (Downloads, Installationen, Updates, Rollbacks, Checksummen, Fehler).

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Scheduler-Design | Ein einziger `tokio::spawn`-Task in `services/scheduler_service.rs` mit `tokio::select!` auf `CancellationToken`, `Notify` (bei Einstellungsänderung) und adaptivem Timer (mit ±10 % Jitter) | Minimaler Ressourcenverbrauch im Idle, reagiert sofort auf geändertes Intervall oder App-Shutdown. |
| Auto-Update-Schutz | Zwei Guardrails: 1. Globaler Schalter `autoUpdateEnabled` **und** Opt-in pro Tool (Default `false` bei Erststart, pro Tool mit einem Klick aktivierbar), 2. Sicherheitsprüfung `isRunning == false` vor Start des Updates | Niemals unerwartete Überraschungs-Updates oder überschriebene laufende Apps. |
| Notification-Deduplizierung | Persistente Tabelle `notified_releases` (`tool_id`, `version`, `notified_at`) in SQLite | Der Nutzer wird für z. B. `Files and Folders v1.11.0` exakt **einmal** benachrichtigt, nicht stündlich aufs Neue! |
| Activity-Aufbewahrung | Ring-Limit / Pruning älterer Einträge (z. B. letzte 1.000 Events oder 90 Tage, konfigurierbar) + JSON/Markdown-Export via Rust-Save-Dialog | SQLite wächst im Dauerbetrieb nicht unbegrenzt an. |

---

## Backend (Rust – `src-tauri/`)

1. **SQLite-Migration (`user_version = 5`):**
   - `notified_releases` (`tool_id TEXT NOT NULL`, `version TEXT NOT NULL`, `notified_at TEXT NOT NULL`, `PRIMARY KEY (tool_id, version)`) `STRICT`
   - Index `idx_activity_events_ts` auf `activity_events(ts DESC)` und `idx_activity_events_tool` auf `activity_events(tool_id, ts DESC)`.
2. **Scheduler-Service (`src-tauri/src/services/scheduler_service.rs`, frei von Tauri über `SchedulerHooks`-Trait):**
   - Führt zyklisch `releases_refresh(force: false)` aus, sofern `settings.autoCheckUpdates == true` und Rate-Limit-Reserve ausreicht (`remaining > 10` oder ETag vorhanden).
   - Ermittelt neu entdeckte Updates:
     - Hat das Tool `autoUpdate == true` **und** läuft nicht (`!isRunning`) → startet `InstallService::update_tool(tool_id)` und sendet nach Abschluss Benachrichtigung „<App> auf vX.Y.Z aktualisiert“.
     - Hat das Tool `autoUpdate == true`, läuft aber gerade → trägt „Update wartet auf Beenden von <App>“ als Status/Event ein (wird beim nächsten Zyklus erneut geprüft).
     - Hat das Tool `autoUpdate == false` → sendet (falls noch nicht in `notified_releases`) eine gebündelte Notification („2 Updates verfügbar: Files and Folders, editlicious“).
   - Aktualisiert Tray-Badge (`set_tray_update_badge`).
3. **Notifications (`src-tauri/src/services/notification_service.rs`):**
   - Kapselt `tauri-plugin-notification` (im Test No-Op-Mock). Respektiert `settings.notificationsEnabled` und `settings.notifyOnAutoUpdate`.
   - Prüft OS-Berechtigungsstatus ehrlich (`Granted` / `Denied` / `PromptRequired`) und meldet ihn ans Frontend.
4. **Commands (`src-tauri/src/commands/activity.rs`):**
   - `scheduler_status() -> SchedulerStatus` (`running`, `lastCheckAt`, `nextCheckAt`, `pendingAutoUpdates`)
   - `scheduler_trigger_now() -> RefreshSummary`
   - `activity_query(filter: ActivityFilter) -> ActivityPageResult` (Filter nach `level`, `toolId`, `kind`, Freitext, Paginierung)
   - `activity_clear_older_than(days: u32) -> u64`
   - `activity_export_json() -> Option<String>` (speichert über Rust-Dialog, kein WebView-FS-Recht)
   - `notifications_permission_status() -> NotificationPermissionStatus`

---

## Frontend (Angular 22 zoneless – `src/`)

1. **Activity-Tab (`src/app/features/activity/`):**
   - Oben: Aktive Downloads & laufende Installationen (falls vorhanden) + Statuszeile des Schedulers („Nächste Update-Prüfung in 42 Min · Jetzt prüfen“).
   - Filterleiste: Suchfeld, Tool-Dropdown, Level-Pills (*Alle*, *Erfolg*, *Warnung*, *Fehler*).
   - Chronologische Ereignisliste mit Icon je Typ (Install, Update, Rollback, Checksum-OK, Launch, Fehler), Zeitstempel (relativ + exakter Tooltip), aufklappbarem Detailtext und „Exportieren“ / „Alte Einträge bereinigen“.
   - Ungelesene-Fehler-/Update-Zähler als dezentes Badge am Activity-Tab (zurückgesetzt beim Öffnen des Tabs).
2. **Einstellungen – Sektion „Auto-Updates & Benachrichtigungen“:**
   - Schalter *„Automatisch nach Updates suchen“* + Intervall-Auswahl (30 Min / 1 Std / 4 Std / Täglich).
   - Schalter *„Automatische Hintergrund-Updates erlauben“* (mit klarem Hinweis: „Aktualisiert nur Tools mit aktiviertem Auto-Update und nur, solange sie nicht laufen“).
   - Schalter *„System-Benachrichtigungen anzeigen“* + ehrlicher OS-Berechtigungsstatus + „Test-Benachrichtigung senden“-Button.

---

## Fallen & Randfälle

- **Ruhezustand (macOS Sleep / Wake):** Nach dem Aufwachen aus dem Ruhezustand darf der Scheduler keinen Sturm von Nachhol-Requests auslösen — ein einzelner verzögerter Check (~10 s nach Wake, damit WLAN/Netz wieder stabil ist) reicht.
- **Rate-Limit respektieren:** Fällt `remaining` unter den Schwellwert (ohne PAT), verdoppelt der Scheduler sein Backoff automatisch bis `reset_at` statt Fehler im Activity-Log zu spammen.
- **Notification-Permission unter macOS:** Im `tauri dev`-Modus verhalten sich macOS-Notifications teils anders als im gebündelten `.app` → klar in `docs/architecture.md` und im Abschlussbericht vermerken.

---

## Akzeptanzkriterien & Tests

1. **Rust-Tests:**
   - `scheduler_service.rs` mit Fake-Clock/Hooks: Deduplizierung über `notified_releases`, Auto-Update wird bei `isRunning == true` übersprungen und bei `isRunning == false` ausgeführt, Rate-Limit-Backoff greift sauber.
   - `activity_query` Filter (Level, Tool, Suche, Paginierung) und Pruning in SQLite.
2. **Frontend-Specs:** `activity-logic.spec.ts` (Filter, relative Zeitformatierung, Unread-Badge), `ActivityStore` mit `FakeBackendApi`.
3. **Echte App (`pnpm tauri:dev`):** Manueller „Jetzt prüfen“-Trigger aktualisiert Scheduler-Status & Activity-Log; Test-Benachrichtigung funktioniert; Filter & JSON-Export laufen fehlerfrei.

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Scheduler-Logik (Deduplizierung, Running-Guard, Rate-Limit-Backoff) durch deterministische Unit-Tests ohne `sleep` verifiziert
- [ ] Activity-Tab vollständig filterbar, exportierbar und barrierefrei
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

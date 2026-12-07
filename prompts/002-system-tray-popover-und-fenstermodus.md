# Prompt 002: System-Tray, Popover- vs. Vollfenster-Modus, Single-Instance & Autostart

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/002-system-tray-popover-und-fenstermodus.md` aus.“
> **Phase:** 1 (Fundament & Desktop-Integration) · **Prio:** P0 · **Größe:** M
> **Voraussetzung:** `done/001-projekt-grundgeruest-und-shell.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

**Tool Commander** verhält sich wie die **JetBrains Toolbox App**: Es lebt unauffällig in der **Menüleiste (macOS) bzw. System Tray (Windows/Linux)**, öffnet per Klick ein schlankes, am Tray-Icon ausgerichtetes **Popover-Fenster (~440 × 680 px)**, lässt sich per Knopfdruck in ein reguläres, frei verschiebbares **Vollfenster (~960 × 700 px)** umschalten, bleibt beim Schließen des Fensters im Hintergrund aktiv, verhindert Doppelstarts (**Single Instance**) und unterstützt optionalen **Autostart beim Login** sowie ein **globales Tastenkürzel** zum Ein-/Ausblenden.

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Tray-API | Eingebautes Tauri-2-Feature `tray-icon` (inkl. `image-png`) in `src-tauri/src/tray.rs` | Offizielle Tauri-2-API ohne externe Drittanbieter-Crates; native Template-Icons unter macOS. |
| Popover vs. Vollfenster | Zwei explizite Modi in `AppSettings.windowMode`: `popover` (kompakt, rahmenlos oder minimale Titelleiste, am Tray positioniert, schließt optional bei Focus-Loss) und `window` (reguläres Desktop-Fenster mit `tauri-plugin-window-state`) | Manche Nutzer lieben das klassische Toolbox-Menüleisten-Popover, andere bevorzugen ein festes Fenster auf dem zweiten Monitor. |
| Schließen vs. Beenden | Fenster schließen (`CloseRequested`) blendet das Fenster aus (`hide()`), statt die App zu beenden; echtes Beenden über Tray-Menü „Beenden“ oder `Cmd/Ctrl+Q` | Kernverhalten einer Toolbox-Tray-App, damit Hintergrund-Downloads und Update-Checks weiterlaufen. |
| Single Instance | `tauri-plugin-single-instance` aktiviert als allererstes Plugin in `lib.rs` | Ein zweiter Start von Tool Commander fokussiert/zeigt sofort das laufende Fenster. |
| Autostart & Global Shortcut | `tauri-plugin-autostart` (Opt-in, Default `false`) + `tauri-plugin-global-shortcut` (optional, konfigurierbar, Default `None` oder `CmdOrCtrl+Shift+T` mit Konfliktfang) | Komfort wie JetBrains Toolbox, ohne ungefragt globale Kürzel anderer Apps zu kapern. |

---

## Backend (Rust – `src-tauri/`)

1. **Dependencies & Plugins (`Cargo.toml`, `lib.rs`):**
   - `tauri` mit Features `["tray-icon", "image-png"]` (und unter macOS `macos-private-api` nur falls wirklich benötigt – bevorzugt ohne private API!).
   - `tauri-plugin-single-instance`, `tauri-plugin-window-state`, `tauri-plugin-autostart`, `tauri-plugin-global-shortcut`.
2. **Tray-Modul (`src-tauri/src/tray.rs`):**
   - Eigenes monochromes macOS-Template-Icon (`icon_as_template(true)`) + farbige Tray-Variante für Windows/Linux; zusätzlich eine zweite Icon-Variante mit kleinem Update-Punkt (`set_tray_update_badge(count: usize)` – wird ab Prompt `004` gespeist).
   - **Linksklick auf Tray-Icon:** Toggelt Sichtbarkeit des Hauptfensters; im `popover`-Modus wird das Fenster vor dem Anzeigen sauber unter/über der Tray-Icon-Position (`TrayIconEvent::Click { rect, .. }`) innerhalb des sichtbaren Monitor-Arbeitsbereichs positioniert (Multi-Monitor- und HiDPI-sicher!).
   - **Rechtsklick-Kontextmenü:**
     - „Tool Commander öffnen“
     - Trennlinie + dynamische Sektion **„Angeheftete / Installierte Tools“** (Hook `rebuild_tray_menu(tools)` – in `002` zunächst leer/Platzhalter-frei, ab `003` live befüllt)
     - Trennlinie + „Nach Updates suchen“ (emittiert Event `tray://check-updates`)
     - „Fenster-Modus wechseln (Popover / Vollfenster)“
     - Trennlinie + „Tool Commander beenden“
3. **Fenster-Controller (`src-tauri/src/services/window_layout.rs` + `src-tauri/src/commands/window.rs`):**
   - Reine Berechnungsfunktion `compute_popover_position(tray_rect, monitor_work_area, popover_size) -> (i32, i32)` in `services/window_layout.rs` (vollständig unit-testbar für macOS-Menüleiste oben, Windows-Taskleiste unten/rechts/links, Multi-Monitor mit negativen Koordinaten, HiDPI-Skalierung!).
   - Commands:
     - `window_set_mode(mode: WindowMode) -> WindowMode` (schaltet zwischen Popover 440×680 und Vollfenster 960×700 um, speichert Einstellung)
     - `window_hide() -> ()`
     - `window_quit() -> ()` (setzt `is_quitting`-Flag und beendet sauber)
     - `autostart_status() -> bool` / `autostart_set(enabled: bool) -> bool`
     - `shortcut_set(shortcut: Option<String>) -> ShortcutStatus` (validiert Syntax, registriert/deregistriert sauber, liefert bei Belegung durch OS einen verständlichen Fehler statt zu crashen)
4. **Focus-Loss-Verhalten im Popover-Modus:**
   - Optionaler Schalter `hidePopoverOnBlur: bool` (Default `true`, automatisch pausiert während ein nativer Datei-Dialog offen ist oder der Nutzer das Popover temporär anpinnt).

---

## Frontend (Angular 22 zoneless – `src/`)

1. **API & Models:**
   - `BackendApi` + `FakeBackendApi` erweitern um `windowSetMode`, `windowHide`, `windowQuit`, `autostartStatus`, `autostartSet`, `shortcutSet`.
   - `AppSettings` um `hidePopoverOnBlur: boolean` und `globalShortcut: string | null` erweitern (inkl. Fallback in `mergeSettings`).
2. **Header-Integration (`src/app/app.ts`):**
   - Umschalt-Button im Header: **Popover ↔ Vollfenster** (mit Tooltip & `aria-pressed`) sowie optionaler „Immer im Vordergrund / Anheften“-Button im Popover-Modus.
   - `Escape` im Popover-Modus blendet das Popover aus (sofern kein Dialog und kein Suchfeld mit Text aktiv ist – über `ActionService` gesteuert).
   - Host-Klasse `.mode-popover` vs. `.mode-window` am Root-Container, damit das Layout in beiden Modi optimal skaliert (einspaltig kompakt im Popover, zweispaltig Master/Detail ab `003` im Vollfenster).
3. **Settings-Erweiterung (`src/app/features/settings/`):**
   - Sektion **„System & Fenster“**:
     - Modus: *Menüleisten-Popover* vs. *Reguläres Fenster*
     - Schalter: *Popover bei Fokusverlust ausblenden*
     - Schalter: *Beim Systemstart automatisch starten* (liest echten Status vom Backend)
     - Eingabe/Recorder: *Globales Tastenkürzel* (mit „Löschen“-Button und ehrlicher Anzeige, falls ein Kürzel nicht registriert werden konnte)

---

## Fallen & Randfälle

- **macOS Dock-Icon vs. Menüleiste:** Im reinen Popover-Modus erwarten viele Nutzer kein dauerhaftes Dock-Icon, im Vollfenster-Modus dagegen schon. Dokumentieren und sauber behandeln (Standard: reguläres App-Verhalten oder optionaler `ActivationPolicy`-Switch ohne Absturz beim Fokuswechsel).
- **Multi-Monitor / Retina-Koordinaten:** `TrayIconEvent` liefert physische Pixel, Tauri-Fensterpositionen müssen konsistent als `PhysicalPosition` gesetzt und gegen `monitor.work_area()` geclampt werden, damit das Popover nie halb außerhalb des Bildschirms hängt.
- **Blur-Race beim Tray-Klick:** Klickt der Nutzer auf das Tray-Icon, während das Popover offen ist, feuert oft erst `Focused(false)` und Millisekunden später `TrayIconEvent::Click`. Ohne kurzen Debounce (~180 ms) schließt und öffnet sich das Popover sofort wieder! Diesen Debounce sauber in Rust lösen und dokumentieren.
- **Linux Wayland:** Globale Shortcuts und exakte Tray-Fensterpositionierung sind unter Wayland eingeschränkt → defensiver Fallback (zentriertes Fenster + ehrlicher Hinweis in Settings).

---

## Akzeptanzkriterien & Tests

1. **Rust-Unit-Tests (`services/window_layout.rs`):** Popover-Positionierung für Menüleiste oben, Taskleiste unten/links/rechts, Multi-Monitor mit negativer X-Koordinate, kleiner Monitor (Clamping), Retina-Scale 2.0.
2. **Frontend-Specs:** Modus-Toggle-Logik, Settings-Migration für `hidePopoverOnBlur` & `globalShortcut`, `Escape`-Verhalten über `ActionService`.
3. **Echte App (`pnpm tauri:dev`):**
   - Tray-Icon erscheint in der macOS-Menüleiste; Klick öffnet und schließt das Popover ohne Doppel-Flackern.
   - Fenster-Schließen (`Cmd+W` / X) minimiert ins Tray, Prozess läuft weiter; Tray → „Beenden“ beendet sauber.
   - Umschalten zwischen Popover- und Vollfenster-Modus funktioniert reibungslos und bleibt nach Neustart erhalten.
   - Zweiter Start fokussiert die laufende Instanz (Single Instance).

---

## Definition of Done

- [ ] `pnpm check` grün
- [ ] Popover-Positionierung + Blur-Debounce manuell unter macOS getestet
- [ ] Tray-Menü, Autostart-Toggle und Global-Shortcut-Validierung verifiziert
- [ ] `docs/architecture.md` um Tray-/Fenster-Architektur ergänzt
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

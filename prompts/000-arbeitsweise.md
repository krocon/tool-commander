# Prompt 000: Gemeinsame Arbeitsweise für alle Feature-Prompts

> Gilt für alle Prompts in `prompts/` (ab `001`). Index und Reihenfolge: `prompts/README.md`.
> Master-Spezifikation: `prompts/000-tool-commander-spec.md`.
> Jeder Feature-Prompt beschreibt nur, was für sein Feature dazukommt; Reihenfolge, Phase und Voraussetzungen stehen in
> seinem Kopf. **Zuerst diese Datei lesen, dann den Feature-Prompt.** Bei Widersprüchen gilt der Feature-Prompt, wenn er
> ausdrücklich abweicht, sonst diese Datei.

---

## 1. Vor dem Start

- Sobald vorhanden: `CLAUDE.md` vollständig lesen, dazu `docs/architecture.md`, `docs/themes.md` und `prompts/000-tool-commander-spec.md`.
- **Voraussetzungen prüfen:** Der Kopf des Prompts nennt, was vorher umgesetzt sein muss (`prompts/README.md` → Status, Erledigtes liegt in `prompts/done/`). Fehlt etwas: anhalten und fragen, nicht nebenbei mitbauen.
- Prüfen, ob es schon einen Stand gibt (Branch `feat/<slug>`, Design-Dokument `prompts/NNN-<slug>.design.md`, abgehakte Punkte im Prompt).
- Toolchain prüfen: `node -v` ≥ 22, `pnpm -v` ≥ 10, `cargo -V` (stable ≥ 1.93). Ab Prompt `002`: `pnpm install` und einmal `pnpm check`. Ist etwas schon vor dem Start rot, ist das ein eigener Befund für den Bericht und wird nicht stillschweigend mitrepariert.
- Arbeit auf einem Branch `feat/<slug>` bzw. `fix/<slug>` von `main` (bei Prompt `001` direkt auf `main` oder `feat/grundgeruest` nach Absprache). **Kein Commit, kein Push, kein Release ohne Rückfrage**, sofern der Nutzer nicht ausdrücklich etwas anderes erlaubt hat.
- Taskliste mit einem Eintrag je Phase führen.

---

## 2. Phasen

| Phase | Ergebnis | Haltepunkt |
|---|---|---|
| 1 | Bestand gelesen, Verträge & Entscheidungen klar; bei komplexen Prompts Design-Dokument `prompts/NNN-<slug>.design.md` | 🛑 nur, wenn der Prompt es verlangt oder offene Fragen bestehen |
| 2 | Rust: Tests zuerst, dann Umsetzung | |
| 3 | Frontend: Specs zuerst, dann Umsetzung | |
| 4 | Integration & Ende-zu-Ende in der echten App | |
| 5 | Doku & Prompt nach `prompts/done/` | |
| 6 | Abschlussprüfung (`pnpm check`) und Bericht | Commit/Push nur nach Rückfrage |

Kleine Features legen Phasen zusammen. Reine Frontend-Features lassen Phase 2 aus.

### Phase 1: Bestand prüfen und entscheiden

- Die im Prompt genannten Code-Stellen lesen. Stimmen Zeilen- oder Dateinamen nach früheren Prompts nicht mehr, die aktuelle Stelle suchen und im Bericht vermerken.
- Für jede offene Frage im Prompt: Optionen, Empfehlung, Begründung. Was der Prompt schon entschieden hat, nicht neu aufrollen, außer der Code widerlegt eine Annahme. Dann anhalten und fragen.
- **Verträge zuerst:** Rust-Commands (Name, Parameter, Rückgabe, Fehlercodes, Events/Channels), passende DTOs in `src-tauri/src/models/` und `src/app/core/models/`, Fehlercodes in `src-tauri/src/error.rs` und `src/app/core/errors/app-error.ts`, SQLite-Migrationen (`PRAGMA user_version`), Tastenkürzel, ARIA-Rollen.
- Verlangt der Prompt ein Design-Dokument (`prompts/NNN-<slug>.design.md` mit Status, Datum, Entscheidungen, Risiko-/Sicherheitsanalyse und Abschnitt „Fortschritt“): **danach anhalten** und Freigabe abwarten.

### Phase 2: Rust (`src-tauri/`)

- **Trennung von Logik und Tauri:** Domänenlogik liegt in `src-tauri/src/services/` (oder Workspace-Crate `tc-core`) ohne Tauri-Abhängigkeit, sodass `cargo test` schnell und ohne GUI läuft. Nur `lib.rs`, `tray.rs` und `commands/` kennen Tauri. Commands bleiben dünn.
- **Kein Blockieren auf Async-Runtime-Threads:** Datei-, Archiv-, Hashing-, Prozess- oder SQLite-Arbeit über `tokio::task::spawn_blocking` (oder dedizierten Worker) ausführen.
- **Kein Shell-Aufruf, nirgends:** Externe Prozesse (`hdiutil`, `open`, App-Binaries, `git`, Windows-Installer, `chmod`) laufen ausschließlich über `Command::new(abs_path).args(&validated_args)` – kein `sh -c`, kein `cmd /C`, kein zusammengesetzter Befehlsstring.
- **Sicherheit & Integrität:**
  - Kein `unsafe` (`unsafe_code = "forbid"` in `Cargo.toml`, oder höchstens begründetes `deny` falls plattformspezifischer FFI nötig ist).
  - Kein `unwrap()`, `expect()`, `panic!()` im Produktionscode (`Cargo.toml`-Lints verbieten sie).
  - **Pfadsicherheit:** Keine Path-Traversal-Lücken (`..`, Symlink-Ausbruch). Archiv-Extraktion (`.tar.gz`, `.zip`) prüft jeden Eintrag gegen das Zielverzeichnis (Zip-Slip / Tar-Slip).
  - **Netzwerksicherheit:** Downloads und API-Aufrufe laufen nur aus Rust (WebView hat keinen freien HTTP-Zugriff), ausschließlich über HTTPS und eine strikte Host-Allowlist (`api.github.com`, `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, plus explizit vom Nutzer konfigurierte Custom-Hosts).
  - **Geheimnisse:** GitHub-PATs liegen ausschließlich im OS-Schlüsselbund (`keyring`), niemals im Klartext in SQLite, `settings.json`, Logs, Events oder Fehlermeldungen.
- **SQLite (`Storage`):** Neue Tabellen und Indizes nur als neue Einträge in `MIGRATIONS` (`STRICT`-Tabellen, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`). Bestehende Migrationen nie rückwirkend ändern.
- **Deterministische Tests:** Keine fixen `sleep`-Pausen. HTTP-Clients, Dateisystem und Installer in Unit-/Integrationstests gegen lokale Fixtures / Mock-HTTP-Server (`wiremock` oder lokalen `tokio::net::TcpListener`) testen, sodass `pnpm rust:test` offline und deterministisch grün läuft.
- Checks: `pnpm rust:fmt`, `pnpm rust:lint`, `pnpm rust:test` grün.

### Phase 3: Frontend (`src/`)

- **Backend-Grenze:** Kommunikation ausschließlich über `BackendApi` (`src/app/core/api/backend-api.ts`) und `FakeBackendApi` (`src/testing/fake-backend-api.ts`) in Tests. `invoke()` nur in `src/app/core/backend/call.ts`, `listen()` nur in `src/app/core/backend/events.ts`.
- **Angular 22, vollständig zoneless:** `provideZonelessChangeDetection()`, `ChangeDetectionStrategy.OnPush` überall, Standalone Components, Signals (`signal`, `computed`, `effect`, `linkedSignal`), neue Control-Flow-Syntax (`@if`, `@for`, `@switch`), Lazy Routes wo sinnvoll. Keine `NgModules`, kein `Zone.js`, kein unnötiges `any`.
- **Reine Logik trennen:** Sortierung, Filterung, Status-Ableitung, Versionsvergleiche und Pfadformatierung gehören in reine `*-logic.ts`-Dateien mit eigenen `*-logic.spec.ts`-Tests – Komponenten rendern und delegieren nur. Keine Dateien > ~400 Zeilen (kein God-Object).
- **Einstellungen:** Neue Felder in `src/app/core/settings/settings.models.ts` immer mit Fallback in `mergeSettings`, damit ältere Stände abwärtskompatibel laden.
- **Tastatur & Aktionen:** Neue Kürzel nur über `src/app/core/actions/action-catalog.ts` (stabile ID `SCREAMING_SNAKE`), Default in `keymap.ts` und Handler per `ActionService.register` – keine verstreuten `document.addEventListener('keydown', ...)`.
- **Sicherheit im DOM:** Fremddaten (GitHub Release Notes, App-Namen, Dateipfade, Fehlertexte) **niemals** per `innerHTML` rendern. Markdown für Release Notes wird in Rust oder TS in ein typsicheres AST geparst und per Angular-Template gerendert.
- **Keine Platzhalterdaten:** Keine Fake-Installationszustände, keine erfundenen Release-Nummern, keine dekorativen Buttons ohne Funktion. Fehlt ein Release (wie aktuell bei `AppIconic`), zeigt die UI das ehrlich an.
- **Design, Farben & Kontrast:** Alle Farben als CSS Custom Properties in `src/styles.scss` für **dark und light**, dokumentiert in `core/theme/tokens.ts`, `contrast-pairs.json` und `docs/themes.md`. Danach `pnpm contrast` grün. Status nie nur über Farbe transportieren (immer zusätzlich Icon oder Text-Label).
- **Barrierefreiheit:** Sichtbarer Fokusring, vollständige Tastaturbedienbarkeit (inkl. Tab-/Pfeiltasten in Tool-Listen), `<dialog>` mit `aria-modal` und Fokusrückgabe, `aria-live="polite"`/`role="status"` für Downloads & Updates, `role="alert"` für Fehler.
- **Sprache:** UI-Texte auf Deutsch (i18n-fähig vorbereitet; Produktnamen und etablierte Fachbegriffe wie „Stable“, „Pre-release“, „Rollback“ unverändert), Code, Typen, Dateinamen und Kommentare auf Englisch.
- Checks: `pnpm format:check`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm contrast` grün.

### Phase 4: Integration & Ende-zu-Ende

- Die App wirklich starten (`pnpm tauri:dev`) und jedes Akzeptanzkriterium im **Popover-Modus** (~440 × 680 px) **und** im **Vollfenster-Modus** (mind. 960 × 700 px) prüfen – hell **und** dunkel.
- Ab Prompt `012` (oder früher angelegt): neue Akzeptanzkriterien in der Playwright-E2E-Suite ergänzen, ohne bestehende Tests abzuschwächen.
- Nicht Prüfbares (z. B. Windows-NSIS oder Linux-AppImage von macOS aus) ausdrücklich im Abschlussbericht benennen.

### Phase 5: Dokumentation & Aufräumen

- `README.md`, `CLAUDE.md`, `docs/architecture.md`, `docs/themes.md` (bei neuen Tokens) und `prompts/README.md` (Status-Spalte) aktualisieren.
- **Fertige Prompts nach `prompts/done/` verschieben** (`git mv` für Prompt, `*.design.md` und zugehörige Screenshots) und den Link in `prompts/README.md` auf `done/...` umstellen.

### Phase 6: Abschlussprüfung

```bash
pnpm check
```

Bei sicherheitsrelevanten Änderungen (Downloads, Archiv-Entpackung, Installer, Process-Spawning, Keychain/PAT, Shell-Script-Generierung, Self-Update) zusätzlich ein fokussiertes Security-Review durchführen (Pfad-Traversal, Zip-/Tar-Slip, Argument-Injection, Host-Allowlist, Token-Leaks, Dateiberechtigungen).

**Abschlussbericht** (kurz, konkret): Was wurde geändert (Dateien)? Welche Befehle liefen wirklich und sind grün? Messwerte (z. B. Startup/RAM, wo relevant). Offene Punkte / nicht getestete Plattformen. Abweichungen vom Prompt mit Begründung. Nächster empfohlener Prompt.

---

## 3. Definition of Done (zusätzlich zu der des Feature-Prompts)

- [ ] Design-Dokument freigegeben, falls der Prompt eines verlangt 🛑
- [ ] `pnpm check` grün (`format:check`, `lint`, `contrast`, `test`, `build`, `rust:fmt`, `rust:lint`, `rust:test`)
- [ ] In Popover- und Vollfenstergröße geprüft, hell **und** dunkel, Tastatur & Fokus geprüft
- [ ] Keine Shell-Aufrufe, keine Platzhalterdaten, kein `innerHTML` mit Fremddaten, keine Secrets in Logs/SQLite
- [ ] Doku & `prompts/README.md` aktualisiert, Prompt nach `prompts/done/` verschoben
- [ ] Kein Commit, kein Push ohne ausdrückliche Freigabe

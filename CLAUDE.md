# CLAUDE.md – Tool Commander

## Architektur & Regeln

- **Tech-Stack:** Tauri 2 (Rust Edition 2024), Angular 22 (vollständig zoneless, Signals, Standalone Components, `ChangeDetectionStrategy.OnPush`), SQLite (`rusqlite` bundled), Vitest 5, pnpm.
- **Zero-Trust-WebView:** `src-tauri/capabilities/default.json` erlaubt nur Event-Listening. Kein `fs`, `shell`, `http` oder `process` im WebView. Alle Backend-Aufrufe laufen über `BackendApi` (`src/app/core/api/backend-api.ts`) → `call.ts` (`invoke`) und `events.ts` (`listen`).
- **Rust-Sicherheit:** `unsafe_code = "forbid"`, `unwrap_used = "deny"`, `expect_used = "deny"`, `panic = "deny"`. Keine Shell-Aufrufe (`sh -c`, `cmd /C`). Geschäftslogik liegt Tauri-frei in `src-tauri/src/services/`.
- **DOM-Sicherheit:** Keine Fremddaten (Release Notes, Pfade, Fehler) in `innerHTML`.
- **Qualitätsgate:** `pnpm check` muss immer grün sein.
- **Browser-Support (Tauri WebView):** Moderne Web-APIs (native `<dialog>`, `color-scheme`, CSS Custom Properties, `:focus-visible`) werden direkt genutzt.

## Befehle

```bash
pnpm check        # Alle Checks (Format, Lint, Kontrast, Tests, Build, Rust fmt/clippy/test)
pnpm tauri:dev    # Lokale Desktop-App starten
pnpm test         # Angular/Vitest Unit-Tests
pnpm rust:test    # Rust Unit- & Integrationstests
pnpm contrast     # WCAG AA Kontrastprüfung für Dark & Light
```

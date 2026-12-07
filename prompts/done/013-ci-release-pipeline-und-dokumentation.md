# Prompt 013: CI/Release-Pipeline (macOS/Windows/Linux), Lizenzen, Doku & Produktseite

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/013-ci-release-pipeline-und-dokumentation.md` aus.“
> **Phase:** 6 (Release-Readiness & Veröffentlichung) · **Prio:** P1 · **Größe:** M
> **Voraussetzung:** `done/012-e2e-barrierefreiheit-performance-und-polish.md` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

**Tool Commander** ist vollständig release-fähig nach exakt demselben hohen Standard wie `editlicious`, `schema-commander` und `files-and-folders-tauri`:
- Automatisierte **GitHub Actions CI** (`ci.yml`) für jeden Push/PR.
- Reproduzierbare **Cross-Platform-Release-Pipeline** (`release.yml`) mit `dry-run` und `draft`-Modus (niemals automatisches Veröffentlichen – Marc gibt das Draft-Release manuell frei!), die Pakete für **macOS (universal `.dmg` + `.app.tar.gz`)**, **Windows (`.msi` + NSIS `-setup.exe`)** und **Linux (`.AppImage`, `.deb`, `.rpm`)** samt **`SHA256SUMS.txt`** und generierten Release Notes baut.
- Vollständige **Open-Source-Lizenz-Compliance** (`LICENSE`, `THIRD-PARTY-NOTICES.txt` per Skript erzeugt & im Bundle mitgeliefert).
- Saubere, aktuelle **Dokumentation** (`README.md`, `CLAUDE.md`, `docs/architecture.md`, `docs/themes.md`, `docs/release.md`) sowie eine schlanke statische **Produktseite** unter `site/` (optional für GitHub Pages, analog zu `editlicious` / `files-and-folders-tauri`).

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Release-Vorlage | An `.github/workflows/release.yml` von `/Users/marckronberg/dev.nosync/editlicious` orientieren (Preflight-Versionsprüfung, Matrix für macOS universal / Windows x64 / Linux x64, `SHA256SUMS.txt`, Draft-Release) | Bewährt in Marcs anderen 7 Repos; `Tool Commander` selbst passt damit ab v1.0.0 sofort in sein eigenes Self-Update-Schema! |
| Release-Sicherheit | `mode: dry-run` als Default bei manuellem `workflow_dispatch`; `draft` bei Tag `v*` oder expliziter Auswahl; **kein** automatisches Publish | Verhindert versehentliche Releases; Marc prüft Draft + Checksummen in Ruhe vor der Freigabe. |
| Third-Party-Notices | Skript `scripts/generate-notices.mjs` (sammelt JS/TS-Lizenzen aus `pnpm` + Rust-Crates über `cargo metadata`), prüft Lizenz-Allowlist und schreibt `THIRD-PARTY-NOTICES.txt` (in `tauri.conf.json` unter `bundle.resources` eingebettet) | Saubere MIT-Compliance für alle verteilten Installer. |
| Produktseite (`site/`) | Schlanke, responsive statische HTML/CSS-Seite (Dark/Light, null externe Tracker/CDNs) mit Übersicht über Tool Commander, Screenshots/Feature-Karten, die 8 unterstützten Commander-Apps und direkten Link auf GitHub Releases | Einheitlicher Außenauftritt wie bei `editlicious`, `log-commander` und `files-and-folders-tauri`. |

---

## Umsetzung

1. **GitHub Actions CI (`.github/workflows/ci.yml`):**
   - Job `frontend`: `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm contrast`, `pnpm test`, `pnpm build`.
   - Job `rust` (Matrix `ubuntu-latest`, `macos-latest`, `windows-latest`): `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`.
   - Job `e2e`: `pnpm e2e` mit Playwright-Report-Upload bei Fehler.
2. **GitHub Actions Release (`.github/workflows/release.yml`):**
   - **Pre-flight:** Prüft, dass `package.json`, `src-tauri/Cargo.toml` und (bei Tag-Push) `v<version>` exakt übereinstimmen; prüft `THIRD-PARTY-NOTICES.txt`; generiert Release Notes aus der Git-Historie seit dem vorherigen Tag.
   - **Build-Matrix:**
     - `macos-latest`: `--target universal-apple-darwin --bundles app,dmg` + erzeugt `Tool.Commander_<ver>_universal.app.tar.gz` (damit Tool Commander Self-Update auch `.app.tar.gz` nutzen kann!).
     - `windows-latest`: `--bundles msi,nsis`.
     - `ubuntu-22.04` (ältere glibc-Kompatibilität): `--bundles appimage,deb,rpm`.
   - **Finalize:** Sammelt alle Artefakte, berechnet `SHA256SUMS.txt`, prüft erwartete Artefakt-Anzahl je Plattform und lädt alles (nur bei `mode == draft` oder Tag `v*`) an ein **Draft-GitHub-Release** hoch.
3. **Skripte & Lizenzprüfung (`scripts/`):**
   - `scripts/check-versions.mjs` (prüft Gleichstand von `package.json` & `Cargo.toml`).
   - `scripts/generate-notices.mjs` (`pnpm licenses:report`) + `LICENSE` (MIT, Marc Kronberg).
   - `tauri.conf.json` `bundle.resources` bindet `THIRD-PARTY-NOTICES.txt` ein.
4. **Dokumentation vollständig auf Stand bringen:**
   - `README.md`: Produktübersicht, Liste aller 8 eingebundenen Apps (+ Begleit-Apps), Feature-Matrix (JetBrains-Toolbox-Parität), Tastenkürzel, Installation (inkl. ehrlichem Hinweis zu unsignierten Builds / macOS Gatekeeper / Windows SmartScreen), Entwicklung (`pnpm check`, `pnpm tauri:dev`, `pnpm e2e`).
   - `CLAUDE.md`: Architektur-Überblick, Befehle, Sicherheitsregeln, Conventions für künftige Erweiterungen.
   - `docs/architecture.md`: Vollständiges Schichtendiagramm, SQLite-Schema (v1–v6), Sicherheitsmodell, Plattform-Installer-Details.
   - `docs/themes.md`: Token-Referenz für Dark & Light + Kontrastgarantie.
   - `docs/release.md`: Schritt-für-Schritt-Release-Checkliste (`dry-run` → Tag `v1.0.0` → Draft prüfen → veröffentlichen).
5. **Produktseite (`site/`):**
   - `site/index.html`, `site/styles.css`, eingebettete App-Icons der 8 Apps, Hero-Bereich, Feature-Sektionen (Tray-Popover, One-Click-Updates & Rollback, Projects Hub, Shell-Scripts & Dev-Modus), Download-Links zu `https://github.com/krocon/tool-commander/releases/latest`.
   - Kontrast & Barrierefreiheit auch auf `site/` sicherstellen, keine externen Tracker oder Drittanbieter-Fonts.

---

## Fallen & Randfälle

- **macOS `universal-apple-darwin`:** Beide Rust-Targets (`aarch64-apple-darwin` und `x86_64-apple-darwin`) in `release.yml` installieren und sicherstellen, dass alle Crates (insbes. `rusqlite` bundled, `ring`/`aws-lc-rs`/rustls, `keyring`) sauber universal kompilieren.
- **Linux System-Dependencies:** `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev` (wichtig für `tray-icon` unter Linux!), `librsvg2-dev`, `libxdo-dev`, `libssl-dev`, `patchelf`, `rpm` in `ci.yml` und `release.yml` installieren.
- **Kein automatisches Push/Release:** Workflows und Skripte lokal prüfen (`actionlint` falls installiert, `node scripts/check-versions.mjs`, `pnpm tauri build --debug --no-bundle`), aber keinen Tag pushen und kein Release auslösen ohne ausdrückliche Freigabe!

---

## Akzeptanzkriterien & Tests

1. `pnpm check`, `pnpm e2e`, `pnpm licenses:report` und `node scripts/check-versions.mjs` laufen komplett grün.
2. Lokaler Debug-/Release-Build auf macOS (`pnpm tauri build --debug --no-bundle`) kompiliert fehlerfrei.
3. YAML-Syntax von `ci.yml` und `release.yml` validiert; `site/index.html` im Browser lokal geprüft (Desktop & Mobil, hell & dunkel).
4. Alle Doku-Dateien (`README.md`, `CLAUDE.md`, `docs/*`) aktuell und ohne tote Links.

---

## Definition of Done

- [ ] `ci.yml` & `release.yml` vollständig, syntaktisch geprüft, `dry-run` als Standard-Modus
- [ ] `LICENSE` und `THIRD-PARTY-NOTICES.txt` aktuell und im Bundle eingebunden
- [ ] `README.md`, `CLAUDE.md`, `docs/architecture.md`, `docs/themes.md`, `docs/release.md` und `site/` vollständig
- [ ] `pnpm check` & `pnpm e2e` grün
- [ ] `prompts/README.md` aktualisiert (alle Prompts auf `Erledigt`) und Prompt nach `prompts/done/` verschoben

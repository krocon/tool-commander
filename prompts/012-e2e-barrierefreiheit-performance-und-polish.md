# Prompt 012: E2E-Testsuite (Playwright), Barrierefreiheit, Kontrast & Tray-Performance

> **Start in neuer Sitzung:** „Lies `prompts/000-arbeitsweise.md` und `prompts/000-tool-commander-spec.md` und führe `prompts/012-e2e-barrierefreiheit-performance-und-polish.md` aus.“
> **Phase:** 6 (Qualitäts-Gate & Feinschliff) · **Prio:** P1 · **Größe:** M-L
> **Voraussetzung:** Prompts `001` bis `011` umgesetzt.
> **Nach Abschluss:** Prompt nach `prompts/done/` verschieben und Status in `prompts/README.md` aktualisieren.

---

## Ziel

Tool Commander erreicht Produktionsqualität auf dem Niveau von Marcs ausgereiften Apps (`editlicious`, `files-and-folders-tauri`, `network-commander`):
1. Eine schnelle, deterministische **Playwright-E2E-Suite** deckt alle Kernabläufe in beiden Fenstergrößen (**Popover 440×680** und **Vollfenster 1040×720**) sowie **Dark und Light** ab.
2. Ein vollständiges **Barrierefreiheits- & Tastatur-Audit** stellt sicher, dass jede Funktion ohne Maus bedienbar ist, alle Kontraste WCAG AA erfüllen (`pnpm contrast`) und Fokusfallen/ARIA-Rollen sauber sitzen.
3. Ein **Ressourcen- & Performance-Check** verifiziert die Tray-Eignung (niedriger Idle-CPU- & RAM-Verbrauch, flüssiges Scrollen/Filtern, schnelle Startzeit).

---

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| E2E-Architektur | Playwright gegen den Angular-Dev-/Preview-Server mit injiziertem, vollständig deterministischem `E2eMockBackendApi` (via `window.__TC_E2E_SCENARIO__` oder Test-Provider-Build-Flag) – ergänzt durch Rust-Integrationstests für die echten OS-Schichten | Läuft stabil und schnell (in Sekunden, ohne Flakiness) lokal und in GitHub Actions auf Linux/macOS/Windows! |
| Viewport-Matrix | Jeder Kern-Flow wird im **Popover-Viewport (`440×680`)** und im **Vollfenster-Viewport (`1040×720`)** getestet – ohne horizontales Overflow! | Gerade schmale Tray-Popover brechen leicht bei langen App-Namen, Versions-Badges oder deutschen UI-Texten. |
| Flaky-Prevention | Keine `waitForTimeout`-Sleeps in Playwright; ausschließlich rollen-/aria-basierte Locator (`getByRole`, `getByLabel`) und zustandsbasierte Assertions (`expect(...).toBeVisible()`) | Garantiert zuverlässige CI-Läufe und prüft nebenbei direkt die ARIA-Semantik! |
| Idle-Budget | Bei ausgeblendetem Tray-Popover: kein Frontend-`setInterval`, Prozess-Refresh pausiert sobald Fenster versteckt, Scheduler nutzt echten Rust-Timer | Sichert < 1 % Idle-CPU und minimalen Akku-Verbrauch auf Laptops. |

---

## Umsetzung

1. **Playwright-E2E-Suite (`e2e/` + `playwright.config.ts` + `pnpm e2e`):**
   - **Szenario 1 – Tools & Suche:** Alle 8 Haupt-Apps sichtbar, Begleit-Tools ein-/ausblendbar, Suche (`Cmd/Ctrl+K`), Kategorie-Filter, Pinning ändert Reihenfolge, `AppIconic` zeigt ehrlich „Noch kein Release“.
   - **Szenario 2 – Update, Release Notes, Download, Install & Rollback:** Update-Banner („Alle aktualisieren“), Release-Notes-Modal öffnen (sicheres AST-Rendering, kein HTML-Injection bei feindseligem Fixture `<img src=x onerror=alert(1)>`!), Download-Fortschritt → Installation → Side-by-Side-Versionen → Rollback → Deinstallieren mit `<dialog>`-Bestätigung.
   - **Szenario 3 – Projects Hub:** Aggregierte Projekte + Git-Branch-Badges, Suche, Pinning, „Öffnen mit …“, Projekt-Ordner hinzufügen.
   - **Szenario 4 – Settings, Shell-Scripts, Dev-Modus, Storage & Custom Apps:** Theme-Wechsel (Dark ↔ Light), GitHub-PAT-Status, Shell-Script-Konflikt-Anzeige, Speicher-Bereinigung, Custom-App hinzufügen.
   - **Szenario 5 – Activity & Diagnose:** Filterung im Activity-Feed, Fehler-Alert, Diagnose-Ansicht, Self-Update-Banner.
   - **Szenario 6 – Tastatur & Layout-Integrität:** Vollständige Navigation per `Tab` / `Shift+Tab` / `↑` / `↓` / `Enter` / `Escape`, null horizontales Overflow (`scrollWidth <= clientWidth`) bei `440×680` und `1040×720` in Dark **und** Light.
2. **A11y- & Kontrast-Audit:**
   - Alle CSS-Token-Paare in `contrast-pairs.json` abgleichen (inkl. neuer Badges aus `003`–`011`: Running-Dot-Label, Update-Badge, DEV-Badge, Pre-release-Badge, SHA-256-Verified-Badge, Progress-Bar) → `pnpm contrast` grün.
   - Prüfen: `prefers-reduced-motion: reduce` deaktiviert Spinner-/Übergangs-Animationen sauber.
   - Prüfen: Jeder Icon-only-Button hat ein klares `aria-label` (und Tooltip).
3. **Tray-Performance- & Leak-Check:**
   - Überprüfen, dass alle `listen()`-Listener bei `DestroyRef.onDestroy` sauber abgemeldet werden (kein Listener-Leak bei Route-Wechseln).
   - Überprüfen, dass `DiscoveryService`-Running-Check pausiert, solange das Fenster versteckt ist (Event `window://visibility`), und beim Öffnen des Popovers sofort 1× aktualisiert.
   - Messwerte in realer `pnpm tauri build --debug` / `--release` erfassen und im Bericht dokumentieren (Kaltstartzeit bis First Paint, Idle-RAM, Idle-CPU bei geschlossenem Popover).
4. **Visueller Feinschliff (JetBrains-Toolbox-Gefühl):**
   - Konsistente Abstände, Mikro-Interaktionen (sanfte Hover-Zustände, klare Trennung Installiert vs. Verfügbar, saubere Truncation langer Pfade mit `text-overflow: ellipsis`, konsistente Lucide-Icon-Strichstärken).

---

## Fallen & Randfälle

- **XSS-Regressionstest in E2E:** Im Release-Notes-Fixture bewusst gefährliches Markdown (`<script>window.__xss=1</script>`, `[click](javascript:alert(1))`, `<img onerror=...>`) einbauen und in Playwright prüfen, dass `window.__xss` `undefined` bleibt und kein `javascript:`-Link gerendert wird!
- **Lange deutsche Texte im 440px-Popover:** Buttons wie „Aktualisieren“, „Zurückrollen“, „Alle aktualisieren“ auf Zeilenumbrüche und Überlappungen testen.

---

## Akzeptanzkriterien & Tests

1. `pnpm e2e` läuft komplett grün (alle 6 Szenarien, beide Viewports, Dark & Light) und 3× hintereinander ohne Flakiness.
2. `pnpm check` (inkl. `pnpm contrast`) komplett grün.
3. Echter Test in `pnpm tauri:dev`: Fenster ausblenden → CPU-Last im Idle < 1 %; keine Memory-/Listener-Leaks nach 20× Tab-Wechsel & Popover-Open/Close.

---

## Definition of Done

- [ ] `pnpm check` und `pnpm e2e` komplett grün (inkl. XSS-Test & Viewport-Overflow-Prüfung)
- [ ] Tastatur-, Fokus-, `reduced-motion`- und Kontrast-Audit bestanden
- [ ] Performance- & Idle-Messwerte erhoben und dokumentiert
- [ ] `prompts/README.md` aktualisiert und Prompt nach `prompts/done/` verschoben

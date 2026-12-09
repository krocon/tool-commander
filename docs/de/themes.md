# Themes & WCAG-AA-Kontrast

> [English](../themes.md) · **[Deutsch](themes.md)** · [Français](../fr/themes.md) · [Español](../es/themes.md) · [Polski](../pl/themes.md) · [Русский](../ru/themes.md)

Tool Commander liefert **14 kuratierte Farbschemata** (plus **System folgen**), definiert in [`src/app/core/theme/builtin-themes.json`](../../src/app/core/theme/builtin-themes.json). Die Tokens des aktiven Themes werden auf `:root` angewendet – gekoppelt mit `data-theme="dark" | "light"`, `data-theme-id="<id>"`, `color-scheme` und `<meta name="color-scheme" content="light dark">`, sodass native Scrollbars, Formular-Elemente und `<dialog>`-Backdrops immer passen.

## Eingebaute Themes

| Gruppe             | Theme                                 | Polarität |
| ------------------ | ------------------------------------- | --------- |
| Modern             | `dark` — Modern Dark                  | Dunkel    |
| Modern             | `light` — Modern Light                | Hell      |
| Modern             | `midnight-indigo` — Midnight Indigo   | Dunkel    |
| Modern             | `nord` — Nord Frost                   | Dunkel    |
| Modern             | `paper-warm` — Warm Paper             | Hell      |
| Modern             | `rose-dawn` — Rosé Pine Dawn          | Hell      |
| Editor & Klassiker | `one-dark` — One Dark                 | Dunkel    |
| Editor & Klassiker | `catppuccin-mocha` — Catppuccin Mocha | Dunkel    |
| Editor & Klassiker | `everforest` — Everforest             | Dunkel    |
| Editor & Klassiker | `crimson` — Crimson                   | Dunkel    |
| Editor & Klassiker | `true-black` — True Black             | Dunkel    |
| Editor & Klassiker | `amber` — Amber Terminal              | Dunkel    |
| Editor & Klassiker | `solarized-light` — Solarized Light   | Hell      |
| Editor & Klassiker | `true-light` — True Light             | Hell      |

## Kontrast-Garantie

Jedes Vordergrund-/Hintergrund-Paar in [`src/app/core/theme/contrast-pairs.json`](../../src/app/core/theme/contrast-pairs.json) wird bei `pnpm contrast` und `pnpm check` automatisch über **alle 14 Themes** geprüft:

- Normaler UI-Text (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`): **≥ 4,5:1** (WCAG AA)
- Statustext auf getönten Badge-Hintergründen (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`): **≥ 4,5:1**
- Interaktive Icons, Fokusringe (`--focus-ring`), Scrollbars (`--scrollbar-thumb`) und Akzente auf Flächen: **≥ 3,0:1**
- Strukturelle Rahmen (`--border-strong`): **≥ 2,0:1**

## Reduzierte Bewegung

Räumliche Transformationen, Modal-Skalierungen und Status-Pulsanimationen sind Opt-in innerhalb von `@media (prefers-reduced-motion: no-preference)`, während sanfte Farb-/Opazitätsübergänge unter `@media (prefers-reduced-motion: reduce)` sauber verkürzt werden.

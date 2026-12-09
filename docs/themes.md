# Themes & WCAG AA Contrast

> **[English](themes.md)** · [Deutsch](de/themes.md) · [Français](fr/themes.md) · [Español](es/themes.md) · [Polski](pl/themes.md) · [Русский](ru/themes.md)

Tool Commander ships with **14 curated color themes** (plus **Follow system**) defined in [`src/app/core/theme/builtin-themes.json`](../src/app/core/theme/builtin-themes.json). The active theme's tokens are applied onto `:root`, paired with `data-theme="dark" | "light"`, `data-theme-id="<id>"`, `color-scheme`, and `<meta name="color-scheme" content="light dark">` so native scrollbars, form controls, and `<dialog>` backdrops always match.

## Built-in Themes

| Group             | Theme                                 | Polarity |
| ----------------- | ------------------------------------- | -------- |
| Modern            | `dark` — Modern Dark                  | Dark     |
| Modern            | `light` — Modern Light                | Light    |
| Modern            | `midnight-indigo` — Midnight Indigo   | Dark     |
| Modern            | `nord` — Nord Frost                   | Dark     |
| Modern            | `paper-warm` — Warm Paper             | Light    |
| Modern            | `rose-dawn` — Rosé Pine Dawn          | Light    |
| Editor & Classics | `one-dark` — One Dark                 | Dark     |
| Editor & Classics | `catppuccin-mocha` — Catppuccin Mocha | Dark     |
| Editor & Classics | `everforest` — Everforest             | Dark     |
| Editor & Classics | `crimson` — Crimson                   | Dark     |
| Editor & Classics | `true-black` — True Black             | Dark     |
| Editor & Classics | `amber` — Amber Terminal              | Dark     |
| Editor & Classics | `solarized-light` — Solarized Light   | Light    |
| Editor & Classics | `true-light` — True Light             | Light    |

## Contrast Guarantee

Every foreground/background pair in [`src/app/core/theme/contrast-pairs.json`](../src/app/core/theme/contrast-pairs.json) is verified across **all 14 themes** automatically during `pnpm contrast` and `pnpm check`:

- Normal UI text (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`): **≥ 4.5:1** (WCAG AA)
- Status text on tinted badge backgrounds (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`): **≥ 4.5:1**
- Interactive icons, focus rings (`--focus-ring`), scrollbars (`--scrollbar-thumb`), and accents on surfaces: **≥ 3.0:1**
- Structural control borders (`--border-strong`): **≥ 2.0:1**

## Reduced Motion

Spatial transforms, modal scale transitions, and status pulse animations are opt-in inside `@media (prefers-reduced-motion: no-preference)`, while gentle color/opacity feedback shortens cleanly under `@media (prefers-reduced-motion: reduce)`.

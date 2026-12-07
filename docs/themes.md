# Themes & WCAG AA Contrast

Tool Commander supports **System**, **Dark**, and **Light** color schemes via `:root[data-theme='dark']` and `:root[data-theme='light']` in [`src/styles.scss`](../src/styles.scss), paired with `<meta name="color-scheme" content="light dark">` so native scrollbars, form controls, and `<dialog>` backdrops match automatically.

## Contrast Guarantee

Every foreground/background pair is defined in [`src/app/core/theme/contrast-pairs.json`](../src/app/core/theme/contrast-pairs.json) and verified automatically during `pnpm contrast` and `pnpm check`:

- Normal UI text (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`): **≥ 4.5:1** (WCAG AA)
- Status text on tinted badge backgrounds (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`): **≥ 4.5:1**
- Interactive icons, focus rings (`--focus-ring`), and accents on surfaces: **≥ 3.0:1**
- Structural control borders (`--border-strong`): **≥ 2.0:1**

## Reduced Motion

`src/styles.scss` honors `@media (prefers-reduced-motion: reduce)` by disabling animations and transitions cleanly.

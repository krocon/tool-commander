# Temas y contraste WCAG AA

> [English](../themes.md) · [Deutsch](../de/themes.md) · [Français](../fr/themes.md) · **[Español](themes.md)** · [Polski](../pl/themes.md) · [Русский](../ru/themes.md)

Tool Commander incluye **14 temas de color seleccionados** (más **Seguir sistema**) definidos en [`src/app/core/theme/builtin-themes.json`](../../src/app/core/theme/builtin-themes.json). Los tokens del tema activo se aplican en `:root` junto con `data-theme="dark" | "light"`, `data-theme-id="<id>"`, `color-scheme` y `<meta name="color-scheme" content="light dark">` para que las barras de desplazamiento nativas, los controles de formulario y los fondos de `<dialog>` coincidan siempre.

## Temas integrados

| Grupo             | Tema                                  | Polaridad |
| ----------------- | ------------------------------------- | --------- |
| Moderno           | `dark` — Modern Dark                  | Oscuro    |
| Moderno           | `light` — Modern Light                | Claro     |
| Moderno           | `midnight-indigo` — Midnight Indigo   | Oscuro    |
| Moderno           | `nord` — Nord Frost                   | Oscuro    |
| Moderno           | `paper-warm` — Warm Paper             | Claro     |
| Moderno           | `rose-dawn` — Rosé Pine Dawn          | Claro     |
| Editor y clásicos | `one-dark` — One Dark                 | Oscuro    |
| Editor y clásicos | `catppuccin-mocha` — Catppuccin Mocha | Oscuro    |
| Editor y clásicos | `everforest` — Everforest             | Oscuro    |
| Editor y clásicos | `crimson` — Crimson                   | Oscuro    |
| Editor y clásicos | `true-black` — True Black             | Oscuro    |
| Editor y clásicos | `amber` — Amber Terminal              | Oscuro    |
| Editor y clásicos | `solarized-light` — Solarized Light   | Claro     |
| Editor y clásicos | `true-light` — True Light             | Claro     |

## Garantía de contraste

Cada par primer plano/fondo en [`src/app/core/theme/contrast-pairs.json`](../../src/app/core/theme/contrast-pairs.json) se verifica automáticamente en **los 14 temas** durante `pnpm contrast` y `pnpm check`:

- Texto normal de la interfaz (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`): **≥ 4.5:1** (WCAG AA)
- Texto de estado sobre fondos de insignia (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`): **≥ 4.5:1**
- Iconos interactivos, anillos de enfoque (`--focus-ring`), barras de desplazamiento (`--scrollbar-thumb`) y acentos: **≥ 3.0:1**
- Bordes estructurales (`--border-strong`): **≥ 2.0:1**

## Movimiento reducido

Las transformaciones espaciales, transiciones de escala en modales y animaciones de pulso son opcionales dentro de `@media (prefers-reduced-motion: no-preference)`, mientras que los cambios suaves de color/opacidad se acortan bajo `@media (prefers-reduced-motion: reduce)`.

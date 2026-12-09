# Темы оформления и контраст WCAG AA

> [English](../themes.md) · [Deutsch](../de/themes.md) · [Français](../fr/themes.md) · [Español](../es/themes.md) · [Polski](../pl/themes.md) · **[Русский](themes.md)**

Tool Commander включает **14 подобранных цветовых тем** (плюс **Как в системе**), описанных в [`src/app/core/theme/builtin-themes.json`](../../src/app/core/theme/builtin-themes.json). Токены активной темы применяются к `:root` вместе с `data-theme="dark" | "light"`, `data-theme-id="<id>"`, `color-scheme` и `<meta name="color-scheme" content="light dark">`, благодаря чему нативные полосы прокрутки, элементы форм и подложки `<dialog>` всегда соответствуют теме.

## Встроенные темы

| Группа               | Тема                                  | Полярность |
| -------------------- | ------------------------------------- | ---------- |
| Современные          | `dark` — Modern Dark                  | Тёмная     |
| Современные          | `light` — Modern Light                | Светлая    |
| Современные          | `midnight-indigo` — Midnight Indigo   | Тёмная     |
| Современные          | `nord` — Nord Frost                   | Тёмная     |
| Современные          | `paper-warm` — Warm Paper             | Светлая    |
| Современные          | `rose-dawn` — Rosé Pine Dawn          | Светлая    |
| Редакторы и классика | `one-dark` — One Dark                 | Тёмная     |
| Редакторы и классика | `catppuccin-mocha` — Catppuccin Mocha | Тёмная     |
| Редакторы и классика | `everforest` — Everforest             | Тёмная     |
| Редакторы и классика | `crimson` — Crimson                   | Тёмная     |
| Редакторы и классика | `true-black` — True Black             | Тёмная     |
| Редакторы и классика | `amber` — Amber Terminal              | Тёмная     |
| Редакторы и классика | `solarized-light` — Solarized Light   | Светлая    |
| Редакторы и классика | `true-light` — True Light             | Светлая    |

## Гарантия контрастности

Каждая пара переднего плана и фона в [`src/app/core/theme/contrast-pairs.json`](../../src/app/core/theme/contrast-pairs.json) автоматически проверяется для **всех 14 тем** при запуске `pnpm contrast` и `pnpm check`:

- Обычный текст интерфейса (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`): **≥ 4,5:1** (WCAG AA)
- Текст статусов на тонированных бейджах (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`): **≥ 4,5:1**
- Интерактивные иконки, контуры фокуса (`--focus-ring`), полосы прокрутки (`--scrollbar-thumb`) и акценты: **≥ 3,0:1**
- Структурные границы (`--border-strong`): **≥ 2,0:1**

## Уменьшение движения

Пространственные трансформации, масштабирование модальных окон и пульсация индикаторов включаются только внутри `@media (prefers-reduced-motion: no-preference)`, а плавные переходы цвета и прозрачности сокращаются при `@media (prefers-reduced-motion: reduce)`.

# Motywy i kontrast WCAG AA

> [English](../themes.md) · [Deutsch](../de/themes.md) · [Français](../fr/themes.md) · [Español](../es/themes.md) · **[Polski](themes.md)** · [Русский](../ru/themes.md)

Tool Commander zawiera **14 dopracowanych motywów kolorystycznych** (plus **Zgodnie z systemem**) zdefiniowanych w [`src/app/core/theme/builtin-themes.json`](../../src/app/core/theme/builtin-themes.json). Tokeny aktywnego motywu są nakładane na `:root` wraz z `data-theme="dark" | "light"`, `data-theme-id="<id>"`, `color-scheme` oraz `<meta name="color-scheme" content="light dark">`, dzięki czemu natywne paski przewijania, kontrolki formularzy i tła `<dialog>` są zawsze spójne.

## Wbudowane motywy

| Grupa            | Motyw                                 | Jasność |
| ---------------- | ------------------------------------- | ------- |
| Nowoczesne       | `dark` — Modern Dark                  | Ciemny  |
| Nowoczesne       | `light` — Modern Light                | Jasny   |
| Nowoczesne       | `midnight-indigo` — Midnight Indigo   | Ciemny  |
| Nowoczesne       | `nord` — Nord Frost                   | Ciemny  |
| Nowoczesne       | `paper-warm` — Warm Paper             | Jasny   |
| Nowoczesne       | `rose-dawn` — Rosé Pine Dawn          | Jasny   |
| Edytor i klasyki | `one-dark` — One Dark                 | Ciemny  |
| Edytor i klasyki | `catppuccin-mocha` — Catppuccin Mocha | Ciemny  |
| Edytor i klasyki | `everforest` — Everforest             | Ciemny  |
| Edytor i klasyki | `crimson` — Crimson                   | Ciemny  |
| Edytor i klasyki | `true-black` — True Black             | Ciemny  |
| Edytor i klasyki | `amber` — Amber Terminal              | Ciemny  |
| Edytor i klasyki | `solarized-light` — Solarized Light   | Jasny   |
| Edytor i klasyki | `true-light` — True Light             | Jasny   |

## Gwarancja kontrastu

Każda para kolorów tekst/tło w [`src/app/core/theme/contrast-pairs.json`](../../src/app/core/theme/contrast-pairs.json) jest automatycznie weryfikowana we **wszystkich 14 motywach** podczas `pnpm contrast` i `pnpm check`:

- Zwykły tekst interfejsu (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`): **≥ 4,5:1** (WCAG AA)
- Tekst statusu na barwionych tłach etykiet (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`): **≥ 4,5:1**
- Interaktywne ikony, pierścienie fokusu (`--focus-ring`), paski przewijania (`--scrollbar-thumb`) i akcenty: **≥ 3,0:1**
- Obramowania strukturalne (`--border-strong`): **≥ 2,0:1**

## Ograniczony ruch

Transformacje przestrzenne, animacje skali okien modalnych i pulsowanie statusu są włączane tylko w `@media (prefers-reduced-motion: no-preference)`, natomiast łagodne przejścia koloru/przezroczystości ulegają skróceniu przy `@media (prefers-reduced-motion: reduce)`.

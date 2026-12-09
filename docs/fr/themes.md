# Thèmes et contraste WCAG AA

> [English](../themes.md) · [Deutsch](../de/themes.md) · **[Français](themes.md)** · [Español](../es/themes.md) · [Polski](../pl/themes.md) · [Русский](../ru/themes.md)

Tool Commander propose **14 thèmes de couleurs soignés** (plus **Suivre le système**) définis dans [`src/app/core/theme/builtin-themes.json`](../../src/app/core/theme/builtin-themes.json). Les jetons du thème actif sont appliqués sur `:root` avec `data-theme="dark" | "light"`, `data-theme-id="<id>"`, `color-scheme` et `<meta name="color-scheme" content="light dark">` afin que les barres de défilement natives, les champs de formulaire et les arrière-plans de `<dialog>` soient toujours harmonisés.

## Thèmes intégrés

| Groupe               | Thème                                 | Polarité |
| -------------------- | ------------------------------------- | -------- |
| Moderne              | `dark` — Modern Dark                  | Sombre   |
| Moderne              | `light` — Modern Light                | Clair    |
| Moderne              | `midnight-indigo` — Midnight Indigo   | Sombre   |
| Moderne              | `nord` — Nord Frost                   | Sombre   |
| Moderne              | `paper-warm` — Warm Paper             | Clair    |
| Moderne              | `rose-dawn` — Rosé Pine Dawn          | Clair    |
| Éditeur & Classiques | `one-dark` — One Dark                 | Sombre   |
| Éditeur & Classiques | `catppuccin-mocha` — Catppuccin Mocha | Sombre   |
| Éditeur & Classiques | `everforest` — Everforest             | Sombre   |
| Éditeur & Classiques | `crimson` — Crimson                   | Sombre   |
| Éditeur & Classiques | `true-black` — True Black             | Sombre   |
| Éditeur & Classiques | `amber` — Amber Terminal              | Sombre   |
| Éditeur & Classiques | `solarized-light` — Solarized Light   | Clair    |
| Éditeur & Classiques | `true-light` — True Light             | Clair    |

## Garantie de contraste

Chaque paire premier plan/arrière-plan dans [`src/app/core/theme/contrast-pairs.json`](../../src/app/core/theme/contrast-pairs.json) est vérifiée automatiquement sur **les 14 thèmes** lors de `pnpm contrast` et `pnpm check` :

- Texte d'interface standard (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent-fg`) : **≥ 4,5:1** (WCAG AA)
- Texte de statut sur fonds teintés (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`) : **≥ 4,5:1**
- Icônes interactives, anneaux de focus (`--focus-ring`), barres de défilement (`--scrollbar-thumb`) et accents : **≥ 3,0:1**
- Bordures structurelles (`--border-strong`) : **≥ 2,0:1**

## Mouvement réduit

Les transformations spatiales, transitions d'échelle de modales et pulsations de statut sont activées uniquement dans `@media (prefers-reduced-motion: no-preference)`, tandis que les transitions douces de couleur/opacité sont raccourcies sous `@media (prefers-reduced-motion: reduce)`.

# Themes & Kontrast – Tool Commander

Tool Commander unterstützt **System**, **Dunkel (`dark`)** und **Hell (`light`)** über `:root[data-theme='dark' | 'light']` in `src/styles.scss` inklusive `color-scheme`-Deklaration.

Alle semantischen Farbpaare sind in `src/app/core/theme/contrast-pairs.json` hinterlegt und werden durch `pnpm contrast` (`scripts/contrast-check.mjs`) gegen WCAG AA (≥ 4.5:1 für Text, ≥ 3.0:1 für UI-Komponenten/Fokus) verifiziert.

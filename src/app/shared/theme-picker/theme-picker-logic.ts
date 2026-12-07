import { ThemeDefinition, ThemeGroup, ThemeMode } from '../../core/theme/builtin-themes';
import { DESIGN_TOKENS } from '../../core/theme/tokens';

export type PickerGroup = 'system' | ThemeGroup;
export type PolarityFilter = 'all' | 'dark' | 'light';

export interface PickerCard {
  readonly id: ThemeMode;
  readonly name: string;
  readonly dark: boolean;
  readonly group: PickerGroup;
}

export interface ThemeFilterWords {
  readonly light: string;
  readonly dark: string;
  readonly group: string;
}

export function matchesThemeFilter(
  card: PickerCard,
  filter: string,
  polarity: PolarityFilter,
  words: ThemeFilterWords,
): boolean {
  if (polarity !== 'all' && card.id !== 'system') {
    if (polarity === 'dark' && !card.dark) {
      return false;
    }
    if (polarity === 'light' && card.dark) {
      return false;
    }
  }
  const trimmed = filter.trim();
  if (trimmed === '') {
    return true;
  }
  const polarityTerms =
    card.id === 'system'
      ? `system ${words.light} ${words.dark} light dark`
      : card.dark
        ? `dark ${words.dark}`
        : `light ${words.light}`;
  const hay = `${card.name} ${card.id} ${polarityTerms} ${card.group} ${words.group}`.toLowerCase();
  return trimmed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => hay.includes(word));
}

export function thumbCssVars(theme: Pick<ThemeDefinition, 'tokens'>): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const token of DESIGN_TOKENS) {
    vars[token.replace('--', '--thumb-')] = theme.tokens[token];
  }
  return vars;
}

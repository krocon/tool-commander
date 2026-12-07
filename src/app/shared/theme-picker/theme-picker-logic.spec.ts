import { DARK_THEME, LIGHT_THEME } from '../../core/theme/builtin-themes';
import { DESIGN_TOKENS } from '../../core/theme/tokens';
import { PickerCard, matchesThemeFilter, thumbCssVars } from './theme-picker-logic';

describe('theme-picker-logic', () => {
  const words = { light: 'hell', dark: 'dunkel', group: 'Modern' };

  const darkCard: PickerCard = {
    id: 'nord',
    name: 'Nord Frost',
    dark: true,
    group: 'modern',
  };

  const lightCard: PickerCard = {
    id: 'paper-warm',
    name: 'Warm Paper',
    dark: false,
    group: 'modern',
  };

  const systemCard: PickerCard = {
    id: 'system',
    name: 'System folgen',
    dark: true,
    group: 'system',
  };

  it('matches by name, localized polarity word, and group', () => {
    expect(matchesThemeFilter(darkCard, 'nord', 'all', words)).toBe(true);
    expect(matchesThemeFilter(darkCard, 'dunkel frost', 'all', words)).toBe(true);
    expect(matchesThemeFilter(darkCard, 'hell', 'all', words)).toBe(false);
    expect(matchesThemeFilter(lightCard, 'hell paper', 'all', words)).toBe(true);
    expect(matchesThemeFilter(lightCard, 'modern', 'all', words)).toBe(true);
  });

  it('filters by polarity pill while keeping system visible on empty search', () => {
    expect(matchesThemeFilter(darkCard, '', 'dark', words)).toBe(true);
    expect(matchesThemeFilter(darkCard, '', 'light', words)).toBe(false);
    expect(matchesThemeFilter(lightCard, '', 'light', words)).toBe(true);
    expect(matchesThemeFilter(systemCard, '', 'light', words)).toBe(true);
  });

  it('maps every design token to --thumb-* variables', () => {
    const darkVars = thumbCssVars(DARK_THEME);
    const lightVars = thumbCssVars(LIGHT_THEME);
    expect(Object.keys(darkVars).length).toBe(DESIGN_TOKENS.length);
    expect(darkVars['--thumb-bg-app']).toBe(DARK_THEME.tokens['--bg-app']);
    expect(lightVars['--thumb-accent']).toBe(LIGHT_THEME.tokens['--accent']);
  });
});

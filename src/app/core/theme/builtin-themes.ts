import rawThemes from './builtin-themes.json';
import { DesignToken } from './tokens';

export type ThemeGroup = 'modern' | 'editor';

export type BuiltinThemeId =
  | 'dark'
  | 'light'
  | 'midnight-indigo'
  | 'nord'
  | 'paper-warm'
  | 'rose-dawn'
  | 'one-dark'
  | 'catppuccin-mocha'
  | 'everforest'
  | 'crimson'
  | 'true-black'
  | 'amber'
  | 'solarized-light'
  | 'true-light';

export type ThemeMode = 'system' | BuiltinThemeId;

export interface ThemeDefinition {
  readonly id: BuiltinThemeId;
  readonly name: string;
  readonly dark: boolean;
  readonly group: ThemeGroup;
  readonly tokens: Readonly<Record<DesignToken, string>>;
}

export const BUILTIN_THEMES: readonly ThemeDefinition[] =
  rawThemes as unknown as readonly ThemeDefinition[];

const BY_ID = new Map<string, ThemeDefinition>(BUILTIN_THEMES.map((t) => [t.id, t]));

export const DARK_THEME: ThemeDefinition = BY_ID.get('dark') ?? BUILTIN_THEMES[0];
export const LIGHT_THEME: ThemeDefinition = BY_ID.get('light') ?? BUILTIN_THEMES[1];

export function findThemeById(id: string): ThemeDefinition | undefined {
  return BY_ID.get(id);
}

export function isKnownThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || (typeof value === 'string' && BY_ID.has(value));
}

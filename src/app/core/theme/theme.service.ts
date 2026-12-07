import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';

import { ThemeMode } from '../models/app.models';
import { SettingsStore } from '../settings/settings.store';
import {
  BUILTIN_THEMES,
  DARK_THEME,
  LIGHT_THEME,
  ThemeDefinition,
  findThemeById,
} from './builtin-themes';
import { DESIGN_TOKENS } from './tokens';

export type ResolvedTheme = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly settingsStore = inject(SettingsStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly themes = BUILTIN_THEMES;
  readonly systemPrefersDark = signal<boolean>(this.readSystemDark());
  readonly preview = signal<ThemeDefinition | null>(null);
  readonly pickerOpen = signal<boolean>(false);

  readonly mode = computed<ThemeMode>(() => this.settingsStore.settings().theme);

  readonly activeTheme = computed<ThemeDefinition>(() => this.resolveModeToTheme(this.mode()));

  readonly appliedTheme = computed<ThemeDefinition>(() => this.preview() ?? this.activeTheme());

  readonly resolved = computed<ResolvedTheme>(() => (this.appliedTheme().dark ? 'dark' : 'light'));

  readonly systemPair = { light: LIGHT_THEME, dark: DARK_THEME } as const;

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = (event: MediaQueryListEvent) => {
        this.systemPrefersDark.set(event.matches);
      };
      media.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => media.removeEventListener('change', onChange));
    }

    effect(() => {
      this.applyTheme(this.appliedTheme());
    });
  }

  find(id: string): ThemeDefinition | undefined {
    return findThemeById(id);
  }

  resolveModeToTheme(mode: ThemeMode): ThemeDefinition {
    if (mode === 'system') {
      return this.systemPrefersDark() ? DARK_THEME : LIGHT_THEME;
    }
    return findThemeById(mode) ?? (this.systemPrefersDark() ? DARK_THEME : LIGHT_THEME);
  }

  openPicker(): void {
    this.pickerOpen.set(true);
  }

  closePicker(): void {
    this.preview.set(null);
    this.pickerOpen.set(false);
  }

  async selectTheme(mode: ThemeMode): Promise<void> {
    await this.settingsStore.patch({ theme: mode });
  }

  async cycleTheme(): Promise<void> {
    const next: ThemeMode = this.resolved() === 'dark' ? 'light' : 'dark';
    await this.selectTheme(next);
  }

  private applyTheme(theme: ThemeDefinition): void {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    const polarity: ResolvedTheme = theme.dark ? 'dark' : 'light';
    root.setAttribute('data-theme', polarity);
    root.setAttribute('data-theme-id', theme.id);
    root.style.colorScheme = polarity;

    for (const token of DESIGN_TOKENS) {
      root.style.setProperty(token, theme.tokens[token]);
    }

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = theme.tokens['--bg-app'];
  }

  private readSystemDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
}

import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';

import { ThemeMode } from '../models/app.models';
import { SettingsStore } from '../settings/settings.store';

export type ResolvedTheme = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly settingsStore = inject(SettingsStore);
  private readonly destroyRef = inject(DestroyRef);

  private readonly systemPrefersDark = signal<boolean>(this.readSystemDark());

  readonly mode = computed<ThemeMode>(() => this.settingsStore.settings().theme);
  readonly resolved = computed<ResolvedTheme>(() => {
    const mode = this.mode();
    if (mode === 'dark' || mode === 'light') {
      return mode;
    }
    return this.systemPrefersDark() ? 'dark' : 'light';
  });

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
      const theme = this.resolved();
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', theme);
      }
    });
  }

  async cycleTheme(): Promise<void> {
    const next: ThemeMode = this.resolved() === 'dark' ? 'light' : 'dark';
    await this.settingsStore.patch({ theme: next });
  }

  private readSystemDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
}

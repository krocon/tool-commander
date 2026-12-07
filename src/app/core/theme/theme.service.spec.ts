import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../api/backend-api';
import { SettingsStore } from '../settings/settings.store';
import { BUILTIN_THEMES } from './builtin-themes';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let fakeApi: FakeBackendApi;

  beforeEach(() => {
    fakeApi = new FakeBackendApi();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    });
  });

  it('cycles between dark and light themes and updates document attributes', async () => {
    const settings = TestBed.inject(SettingsStore);
    const theme = TestBed.inject(ThemeService);

    fakeApi.settings = { ...fakeApi.settings, theme: 'dark' };
    await settings.init();
    TestBed.flushEffects();

    expect(theme.resolved()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe('dark');

    await theme.cycleTheme();
    TestBed.flushEffects();

    expect(theme.resolved()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe('light');
  });

  it('applies named themes and supports temporary live preview', async () => {
    const settings = TestBed.inject(SettingsStore);
    const theme = TestBed.inject(ThemeService);

    fakeApi.settings = { ...fakeApi.settings, theme: 'nord' };
    await settings.init();
    TestBed.flushEffects();

    expect(theme.themes.length).toBe(BUILTIN_THEMES.length);
    expect(theme.activeTheme().id).toBe('nord');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe('nord');

    const solarized = theme.find('solarized-light');
    expect(solarized).toBeDefined();
    theme.preview.set(solarized!);
    TestBed.flushEffects();

    expect(theme.resolved()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe('solarized-light');

    theme.closePicker();
    TestBed.flushEffects();

    expect(theme.resolved()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe('nord');
  });
});

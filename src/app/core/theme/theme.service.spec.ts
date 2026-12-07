import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../api/backend-api';
import { SettingsStore } from '../settings/settings.store';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let fakeApi: FakeBackendApi;

  beforeEach(() => {
    fakeApi = new FakeBackendApi();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    });
  });

  it('cycles between dark and light themes and updates document attribute', async () => {
    const settings = TestBed.inject(SettingsStore);
    const theme = TestBed.inject(ThemeService);

    fakeApi.settings = { ...fakeApi.settings, theme: 'dark' };
    await settings.init();
    TestBed.flushEffects();

    expect(theme.resolved()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await theme.cycleTheme();
    TestBed.flushEffects();

    expect(theme.resolved()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});

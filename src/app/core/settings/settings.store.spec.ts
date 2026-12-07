import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../api/backend-api';
import { AppError } from '../errors/app-error';
import { SettingsStore } from './settings.store';

describe('SettingsStore', () => {
  let fakeApi: FakeBackendApi;
  let store: SettingsStore;

  beforeEach(() => {
    fakeApi = new FakeBackendApi();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    });
    store = TestBed.inject(SettingsStore);
  });

  it('loads appInfo and settings from BackendApi', async () => {
    fakeApi.settings = { ...fakeApi.settings, theme: 'light', showCompanionTools: true };

    await store.init();

    expect(store.appInfo()?.name).toBe('Tool Commander');
    expect(store.settings().theme).toBe('light');
    expect(store.settings().showCompanionTools).toBe(true);
    expect(store.error()).toBeNull();
  });

  it('persists patched settings and reports backend errors', async () => {
    await store.init();

    const ok = await store.patch({ windowMode: 'window', keepPreviousVersions: 3 });
    expect(ok).toBe(true);
    expect(store.settings().windowMode).toBe('window');
    expect(store.settings().keepPreviousVersions).toBe(3);

    fakeApi.failNextUpdate = new AppError('INVALID_INPUT', 'Ungültiger Wert');
    const failed = await store.patch({ updateCheckIntervalMinutes: 1 });
    expect(failed).toBe(false);
    expect(store.error()).toBe('Ungültiger Wert');
  });
});

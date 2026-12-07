import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../../core/api/backend-api';
import { ToolsStore } from './tools.store';

describe('ToolsStore', () => {
  let fakeApi: FakeBackendApi;
  let store: ToolsStore;

  beforeEach(() => {
    fakeApi = new FakeBackendApi();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    });
    store = TestBed.inject(ToolsStore);
  });

  it('loads tools, toggles pinning, launches, installs side-by-side, switches, and uninstalls', async () => {
    await store.load();
    expect(store.tools().length).toBe(2);
    expect(store.runningCount()).toBe(1);

    await store.togglePin('editlicious', true);
    expect(store.tools().find((t) => t.tool.id === 'editlicious')?.preference.pinned).toBe(true);

    await store.launch('dev-commander');
    expect(fakeApi.launchedTools).toEqual(['dev-commander']);

    await store.install('editlicious', '1.2.0', true);
    await store.install('editlicious', '1.3.0', true);
    expect(
      store.tools().find((t) => t.tool.id === 'editlicious')?.activeInstallation?.version,
    ).toBe('1.3.0');

    await store.switchVersion('editlicious', '1.2.0');
    expect(
      store.tools().find((t) => t.tool.id === 'editlicious')?.activeInstallation?.version,
    ).toBe('1.2.0');

    await store.uninstall('editlicious', '1.2.0', false);
    expect(
      store.tools().find((t) => t.tool.id === 'editlicious')?.activeInstallation?.version,
    ).toBe('1.3.0');
  });
});

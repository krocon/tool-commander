import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../../core/api/backend-api';
import { StatusService } from '../../core/status/status.service';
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

  it('reports a launch as a short confirmation and a failed launch as an error that stays', async () => {
    const status = TestBed.inject(StatusService);
    await store.load();

    await store.launch('dev-commander');
    expect(status.message()).toMatchObject({
      kind: 'info',
      lifetime: 'short',
      text: 'Dev Commander wurde gestartet.',
    });

    await store.launch('no-such-tool');
    expect(status.message()).toMatchObject({ kind: 'error', lifetime: 'sticky' });
    expect(status.message()?.text).toContain('no-such-tool');

    // A background reload must not wipe the error of another action …
    await store.load(true);
    expect(status.message()?.kind).toBe('error');

    // … but the next action of the user does.
    await store.togglePin('editlicious', true);
    expect(status.message()).toBeNull();
  });

  it('syncs and removes conflicting external installations', async () => {
    await store.load();
    const dev = fakeApi.tools.find((t) => t.tool.id === 'dev-commander')!;
    const extPath = '/Applications/Dev Commander.app';
    dev.activeInstallation!.codeSigned = true;
    dev.installations.push({
      toolId: 'dev-commander',
      version: '1.0.0',
      installPath: extPath,
      executablePath: `${extPath}/Contents/MacOS/dev-commander`,
      source: 'external',
      isActive: false,
      installedAt: '',
      sizeBytes: 0,
      sha256: null,
      codeSigned: false,
    });
    await store.load(true);

    await store.syncExternal('dev-commander', extPath);
    const afterSync = store
      .tools()
      .find((t) => t.tool.id === 'dev-commander')
      ?.installations.find((i) => i.source === 'external');
    expect(afterSync?.version).toBe(dev.activeInstallation?.version);
    expect(afterSync?.codeSigned).toBe(true);

    await store.removeExternal('dev-commander', extPath);
    const afterRemove = store
      .tools()
      .find((t) => t.tool.id === 'dev-commander')
      ?.installations.find((i) => i.source === 'external');
    expect(afterRemove).toBeUndefined();
  });
});

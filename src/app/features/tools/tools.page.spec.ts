import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../../core/api/backend-api';
import { BatchUpdateResult, InstallJobResult } from '../../core/models/install.models';
import { ToolsPage } from './tools.page';
import { ToolsStore } from './tools.store';

describe('ToolsPage updating state', () => {
  let fakeApi: FakeBackendApi;
  let fixture: ComponentFixture<ToolsPage>;
  let host: HTMLElement;

  beforeEach(async () => {
    fakeApi = new FakeBackendApi();
    const dev = fakeApi.tools.find((t) => t.tool.id === 'dev-commander')!;
    dev.updateStatus = { status: 'updateAvailable', current: '1.0.0', latest: '1.1.0' };

    await TestBed.configureTestingModule({
      imports: [ToolsPage],
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    }).compileComponents();

    await TestBed.inject(ToolsStore).load();
    fixture = TestBed.createComponent(ToolsPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('replaces the update-all button with a non-button label while updating', async () => {
    let resolveUpdateAll!: (value: BatchUpdateResult) => void;
    fakeApi.updateAllTools = () =>
      new Promise<BatchUpdateResult>((resolve) => {
        resolveUpdateAll = resolve;
      });

    const banner = host.querySelector('.banner.update') as HTMLElement;
    const updateAllBtn = banner.querySelector('button') as HTMLButtonElement;
    expect(updateAllBtn.textContent?.trim()).toBe('Alle aktualisieren');

    updateAllBtn.click();
    await fixture.whenStable();

    expect(banner.querySelector('button')).toBeNull();
    const label = banner.querySelector('.updating-label') as HTMLElement;
    expect(label).not.toBeNull();
    expect(label.tagName).toBe('SPAN');
    expect(label.textContent?.trim()).toBe('Aktualisiere…');

    resolveUpdateAll({ updated: [], skippedRunning: [], failed: [] });
    await fixture.whenStable();
  });

  it('shows a non-button label in the banner and detail pane while updating a single tool', async () => {
    let resolveUpdate!: (value: InstallJobResult) => void;
    fakeApi.updateTool = () =>
      new Promise<InstallJobResult>((resolve) => {
        resolveUpdate = resolve;
      });

    const rowUpdateBtn = host.querySelector(
      '.tool-row button[aria-label="Dev Commander Aktualisieren"]',
    ) as HTMLButtonElement;
    expect(rowUpdateBtn).not.toBeNull();

    rowUpdateBtn.click();
    await fixture.whenStable();

    const banner = host.querySelector('.banner.update') as HTMLElement;
    expect(banner.querySelector('button')).toBeNull();
    expect(banner.querySelector('.updating-label')?.textContent?.trim()).toBe('Aktualisiere…');

    const detailActions = host.querySelector('.detail-actions') as HTMLElement;
    const detailLabel = detailActions.querySelector('.updating-label') as HTMLElement;
    expect(detailLabel).not.toBeNull();
    expect(detailLabel.tagName).toBe('SPAN');
    expect(detailLabel.textContent?.trim()).toBe('Aktualisiere…');
    expect(
      Array.from(detailActions.querySelectorAll('button')).some((b) =>
        b.textContent?.includes('aktualisieren'),
      ),
    ).toBe(false);

    resolveUpdate({
      toolId: 'dev-commander',
      version: '1.1.0',
      installPath: '/Applications/Dev Commander.app',
      executablePath: '/Applications/Dev Commander.app/Contents/MacOS/dev-commander',
      sha256: 'a'.repeat(64),
      activated: true,
    });
    await fixture.whenStable();
  });
});

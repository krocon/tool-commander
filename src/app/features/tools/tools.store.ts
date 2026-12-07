import { Injectable, computed, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { RefreshSummary, ToolRelease } from '../../core/models/release.models';
import { ToolOverview } from '../../core/models/tool.models';
import { SettingsStore } from '../../core/settings/settings.store';
import { CategoryFilter, filterAndGroupTools } from './tools-logic';

@Injectable({ providedIn: 'root' })
export class ToolsStore {
  private readonly api = inject(BackendApi);
  private readonly settingsStore = inject(SettingsStore);

  readonly tools = signal<ToolOverview[]>([]);
  readonly loading = signal(false);
  readonly refreshingReleases = signal(false);
  readonly lastRefresh = signal<RefreshSummary | null>(null);
  readonly selectedToolReleases = signal<ToolRelease[]>([]);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly selectedCategory = signal<CategoryFilter>('all');
  readonly selectedToolId = signal<string | null>(null);

  readonly grouped = computed(() =>
    filterAndGroupTools(this.tools(), {
      query: this.searchQuery(),
      category: this.selectedCategory(),
      showCompanions: this.settingsStore.settings().showCompanionTools,
    }),
  );

  readonly selectedTool = computed<ToolOverview | null>(() => {
    const id = this.selectedToolId();
    if (!id) {
      return this.grouped().flat[0] ?? null;
    }
    return this.tools().find((t) => t.tool.id === id) ?? this.grouped().flat[0] ?? null;
  });

  readonly runningCount = computed(() => this.tools().filter((t) => t.isRunning).length);
  readonly updatesAvailable = computed(() =>
    this.tools().filter((t) => t.updateStatus.status === 'updateAvailable'),
  );

  private loadedOnce = false;

  async load(force = false): Promise<void> {
    if (this.loadedOnce && !force) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = force ? await this.api.rescanTools() : await this.api.listTools();
      this.tools.set(list);
      this.loadedOnce = true;
      const sel = this.selectedTool();
      if (sel) {
        await this.loadReleasesForTool(sel.tool.id);
      }
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  async refreshReleases(force = false): Promise<void> {
    this.refreshingReleases.set(true);
    this.error.set(null);
    this.notice.set(null);
    try {
      const summary = await this.api.refreshReleases(force);
      this.lastRefresh.set(summary);
      await this.load(true);
      if (summary.errors.length > 0) {
        this.error.set(summary.errors[0]);
      } else {
        this.notice.set(
          `Releases geprüft: ${summary.checkedRepos} Repos (${summary.updatesAvailable} Updates verfügbar).`,
        );
      }
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.refreshingReleases.set(false);
    }
  }

  async selectTool(toolId: string): Promise<void> {
    this.selectedToolId.set(toolId);
    await this.loadReleasesForTool(toolId);
  }

  async loadReleasesForTool(toolId: string): Promise<void> {
    try {
      const list = await this.api.listToolReleases(toolId);
      this.selectedToolReleases.set(list);
    } catch {
      this.selectedToolReleases.set([]);
    }
  }

  async launch(toolId: string, version?: string): Promise<void> {
    this.error.set(null);
    this.notice.set(null);
    try {
      const res = await this.api.launchTool(toolId, version);
      const name = this.tools().find((t) => t.tool.id === res.toolId)?.tool.name ?? res.toolId;
      this.notice.set(`${name} wurde gestartet.`);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  async togglePin(toolId: string, pinned: boolean): Promise<void> {
    this.error.set(null);
    try {
      const updated = await this.api.toggleToolPin(toolId, pinned);
      this.tools.update((list) => list.map((item) => (item.tool.id === toolId ? updated : item)));
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  async reveal(toolId: string, version?: string): Promise<void> {
    this.error.set(null);
    try {
      await this.api.revealToolLocation(toolId, version);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  async openRepo(toolId: string): Promise<void> {
    this.error.set(null);
    try {
      await this.api.openToolRepo(toolId);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  moveSelection(delta: number): void {
    const flat = this.grouped().flat;
    if (flat.length === 0) {
      return;
    }
    const currentId = this.selectedTool()?.tool.id;
    const idx = Math.max(
      0,
      flat.findIndex((t) => t.tool.id === currentId),
    );
    const nextIdx = (idx + delta + flat.length) % flat.length;
    void this.selectTool(flat[nextIdx].tool.id);
  }
}

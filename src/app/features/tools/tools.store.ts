import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { I18nService, TranslationKey } from '../../core/i18n/i18n.service';
import { DevWorkspaceInfo } from '../../core/models/developer.models';
import { InstallProgressEvent } from '../../core/models/install.models';
import { RefreshSummary, ToolRelease } from '../../core/models/release.models';
import { ToolCategory, ToolOverview, ToolPreference } from '../../core/models/tool.models';
import { SettingsStore } from '../../core/settings/settings.store';
import { StatusService } from '../../core/status/status.service';
import { CategoryFilter, filterAndGroupTools } from './tools-logic';

const CATEGORY_KEY_MAP: Record<ToolCategory, TranslationKey> = {
  ide: 'cat.ide',
  files: 'cat.files',
  database: 'cat.database',
  diagnostics: 'cat.diagnostics',
  design: 'cat.design',
  network: 'cat.network',
  media: 'cat.media',
};

/** Tag of errors from (background) reloads: the next reload clears only its own error. */
const LOAD_SOURCE = 'tools.load';

@Injectable({ providedIn: 'root' })
export class ToolsStore {
  private readonly api = inject(BackendApi);
  private readonly settingsStore = inject(SettingsStore);
  private readonly i18n = inject(I18nService);
  private readonly status = inject(StatusService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tools = signal<ToolOverview[]>([]);
  readonly loading = signal(false);
  readonly refreshingReleases = signal(false);
  readonly updatingAll = signal(false);
  readonly activeInstallByTool = signal<Record<string, InstallProgressEvent>>({});
  readonly devWorkspacesByTool = signal<Record<string, DevWorkspaceInfo>>({});
  readonly lastRefresh = signal<RefreshSummary | null>(null);
  readonly selectedToolReleases = signal<ToolRelease[]>([]);
  readonly searchQuery = signal('');
  readonly selectedCategory = signal<CategoryFilter>('all');
  readonly selectedToolId = signal<string | null>(null);

  readonly grouped = computed(() =>
    filterAndGroupTools(this.tools(), {
      query: this.searchQuery(),
      category: this.selectedCategory(),
      showCompanions: this.settingsStore.settings().showCompanionTools,
      locale: this.i18n.locale(),
      categoryLabelFn: (cat) => this.i18n.t(CATEGORY_KEY_MAP[cat]),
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
    this.grouped().installed.filter((t) => t.updateStatus.status === 'updateAvailable'),
  );

  private loadedOnce = false;
  private listenerAttached = false;
  private initialReleaseCheckDone = false;

  async load(force = false): Promise<void> {
    if (!this.listenerAttached) {
      this.listenerAttached = true;
      const unlisten = await this.api.onInstallProgress((event) => {
        this.activeInstallByTool.update((map) => {
          const next = { ...map };
          if (event.phase === 'completed' || event.phase === 'failed') {
            delete next[event.toolId];
          } else {
            next[event.toolId] = event;
          }
          return next;
        });
      });
      const unlistenCatalog = await this.api.onCatalogChanged(() => {
        void this.load(true);
      });
      const unlistenReleases = await this.api.onReleasesUpdated((summary) => {
        this.lastRefresh.set(summary);
        if (!this.refreshingReleases()) {
          void this.load(true);
        }
      });
      const unlistenVisibility = await this.api.onWindowVisibility((visible) => {
        if (visible && this.loadedOnce) {
          void this.load(true);
        }
      });
      this.destroyRef.onDestroy(() => {
        unlisten();
        unlistenCatalog();
        unlistenReleases();
        unlistenVisibility();
      });
    }

    if (this.loadedOnce && !force) {
      return;
    }
    this.loading.set(true);
    this.status.clearSource(LOAD_SOURCE);
    try {
      const list = force ? await this.api.rescanTools() : await this.api.listTools();
      this.tools.set(list);
      this.loadedOnce = true;
      if (this.settingsStore.settings().devModeEnabled) {
        await this.loadDevWorkspaces();
      }
      const sel = this.selectedTool();
      if (sel) {
        await this.loadReleasesForTool(sel.tool.id);
      }

      if (!this.initialReleaseCheckDone) {
        this.initialReleaseCheckDone = true;
        const needsReleaseCheck =
          list.some((t) => t.updateStatus.status === 'unknown') ||
          this.settingsStore.settings().autoCheckUpdates;
        if (needsReleaseCheck) {
          void this.refreshReleases(false, true);
        }
      }
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message, { source: LOAD_SOURCE });
    } finally {
      this.loading.set(false);
    }
  }

  async refreshReleases(force = false, silent = false): Promise<void> {
    if (this.refreshingReleases()) {
      return;
    }
    this.refreshingReleases.set(true);
    if (!silent) {
      this.status.clear();
    }
    try {
      const summary = await this.api.refreshReleases(force);
      this.lastRefresh.set(summary);
      await this.load(true);
      if (!silent) {
        if (summary.errors.length > 0) {
          this.status.error(summary.errors[0]);
        } else {
          this.status.info(
            `Releases geprüft: ${summary.checkedRepos} Repos (${summary.updatesAvailable} Updates verfügbar).`,
            { lifetime: 'long' },
          );
        }
      }
    } catch (err: unknown) {
      if (!silent) {
        this.status.error(AppError.fromUnknown(err).message);
      }
    } finally {
      this.refreshingReleases.set(false);
    }
  }

  async install(toolId: string, version?: string, makeActive = true): Promise<void> {
    this.status.clear();
    this.setBusy(toolId, version ?? 'neueste', 'Installiere…');
    try {
      const res = await this.api.installTool(toolId, version, makeActive);
      await this.load(true);
      this.status.info(`v${res.version} wurde erfolgreich installiert.`, { lifetime: 'long' });
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    } finally {
      this.clearBusy(toolId);
    }
  }

  async update(toolId: string): Promise<void> {
    this.status.clear();
    this.setBusy(toolId, 'Update', 'Aktualisiere…');
    try {
      const res = await this.api.updateTool(toolId);
      await this.load(true);
      this.status.info(`Auf v${res.version} aktualisiert.`, { lifetime: 'long' });
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    } finally {
      this.clearBusy(toolId);
    }
  }

  async updateAll(): Promise<void> {
    this.updatingAll.set(true);
    this.status.clear();
    try {
      const report = await this.api.updateAllTools();
      await this.load(true);
      const parts = [`${report.updated.length} aktualisiert`];
      if (report.skippedRunning.length > 0) {
        parts.push(`${report.skippedRunning.length} übersprungen (läuft)`);
      }
      if (report.failed.length > 0) {
        parts.push(`${report.failed.length} fehlgeschlagen`);
      }
      const summary = `Batch-Update abgeschlossen: ${parts.join(', ')}.`;
      if (report.skippedRunning.length > 0 || report.failed.length > 0) {
        // Something was left out: stays until the user has seen it.
        this.status.warn(summary);
      } else {
        this.status.info(summary, { lifetime: 'long' });
      }
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    } finally {
      this.updatingAll.set(false);
    }
  }

  async switchVersion(toolId: string, version: string): Promise<void> {
    this.status.clear();
    try {
      const updated = await this.api.switchToolVersion(toolId, version);
      this.tools.update((list) => list.map((item) => (item.tool.id === toolId ? updated : item)));
      this.status.info(`${updated.tool.name} auf v${version} umgeschaltet.`);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async uninstall(toolId: string, version?: string, removeAppData = false): Promise<void> {
    this.status.clear();
    try {
      const updated = await this.api.uninstallTool(toolId, version, removeAppData);
      this.tools.update((list) => list.map((item) => (item.tool.id === toolId ? updated : item)));
      this.status.info(`${updated.tool.name} wurde entfernt.`);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async syncExternal(toolId: string, externalPath: string): Promise<void> {
    this.status.clear();
    try {
      const updated = await this.api.syncExternalTool(toolId, externalPath);
      this.tools.update((list) => list.map((item) => (item.tool.id === toolId ? updated : item)));
      const ver = updated.activeInstallation?.version ?? '';
      this.status.info(
        ver
          ? `${updated.tool.name} extern auf v${ver} aktualisiert.`
          : `Externe Kopie von ${updated.tool.name} aktualisiert.`,
        { lifetime: 'long' },
      );
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async removeExternal(toolId: string, externalPath: string): Promise<void> {
    this.status.clear();
    try {
      const updated = await this.api.removeExternalTool(toolId, externalPath);
      this.tools.update((list) => list.map((item) => (item.tool.id === toolId ? updated : item)));
      this.status.info(`Externe Kopie von ${updated.tool.name} wurde entfernt.`, {
        lifetime: 'long',
      });
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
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
    this.status.clear();
    try {
      const res = await this.api.launchTool(toolId, version);
      const name = this.tools().find((t) => t.tool.id === res.toolId)?.tool.name ?? res.toolId;
      this.status.info(`${name} wurde gestartet.`);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async togglePin(toolId: string, pinned: boolean): Promise<void> {
    this.status.clear();
    try {
      const updated = await this.api.toggleToolPin(toolId, pinned);
      this.tools.update((list) => list.map((item) => (item.tool.id === toolId ? updated : item)));
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async reveal(toolId: string, version?: string): Promise<void> {
    this.status.clear();
    try {
      await this.api.revealToolLocation(toolId, version);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async loadDevWorkspaces(): Promise<void> {
    try {
      const infos = await this.api.listDevWorkspaces();
      const map: Record<string, DevWorkspaceInfo> = {};
      for (const info of infos) {
        map[info.toolId] = info;
      }
      this.devWorkspacesByTool.set(map);
    } catch {
      this.devWorkspacesByTool.set({});
    }
  }

  async launchLocalDev(toolId: string): Promise<void> {
    this.status.clear();
    try {
      await this.api.launchLocalDevBuild(toolId);
      this.status.info(`Lokaler Dev-Build für ${toolId} gestartet.`);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async openRepo(toolId: string): Promise<void> {
    this.status.clear();
    try {
      await this.api.openToolRepo(toolId);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async updatePreference(pref: ToolPreference): Promise<void> {
    this.status.clear();
    try {
      const updated = await this.api.updateToolPreference(pref);
      this.tools.update((list) =>
        list.map((item) => (item.tool.id === pref.toolId ? updated : item)),
      );
      await this.loadReleasesForTool(pref.toolId);
      this.status.info(`Einstellungen für ${updated.tool.name} gespeichert.`);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async openAppDataDir(toolId: string): Promise<void> {
    this.status.clear();
    try {
      await this.api.openToolAppDataDir(toolId);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async pruneInactiveForTool(toolId: string): Promise<void> {
    this.status.clear();
    try {
      const res = await this.api.pruneInactiveVersions(toolId);
      await this.load(true);
      this.status.info(`${res.removedItems} ältere Versionen bereinigt.`, { lifetime: 'long' });
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async deleteCustomTool(toolId: string): Promise<void> {
    this.status.clear();
    try {
      await this.api.deleteCustomTool(toolId);
      await this.load(true);
      this.status.info('Custom-App aus dem Katalog entfernt.');
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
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

  private setBusy(toolId: string, version: string, message: string): void {
    this.activeInstallByTool.update((map) => ({
      ...map,
      [toolId]: { toolId, version, phase: 'installing', message },
    }));
  }

  private clearBusy(toolId: string): void {
    this.activeInstallByTool.update((map) => {
      const copy = { ...map };
      delete copy[toolId];
      return copy;
    });
  }
}

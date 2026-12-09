import { Injectable, computed, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { ProjectEntry, ProjectRoot } from '../../core/models/project.models';
import { StatusService } from '../../core/status/status.service';
import { ProjectFilterMode, filterProjects } from './projects-logic';

/** Tag of errors from reloads: the next reload clears only its own error. */
const LOAD_SOURCE = 'projects.load';

@Injectable({ providedIn: 'root' })
export class ProjectsStore {
  private readonly api = inject(BackendApi);
  private readonly status = inject(StatusService);

  readonly entries = signal<ProjectEntry[]>([]);
  readonly roots = signal<ProjectRoot[]>([]);
  readonly loading = signal(false);
  readonly searchQuery = signal('');
  readonly filterMode = signal<ProjectFilterMode>('all');
  readonly selectedPath = signal<string | null>(null);

  readonly filtered = computed(() =>
    filterProjects(this.entries(), this.searchQuery(), this.filterMode()),
  );

  async load(force = false): Promise<void> {
    this.loading.set(true);
    this.status.clearSource(LOAD_SOURCE);
    try {
      const [list, roots] = await Promise.all([
        force ? this.api.rescanProjects() : this.api.listProjects(),
        this.api.listProjectRoots(),
      ]);
      this.entries.set(list);
      this.roots.set(roots);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message, { source: LOAD_SOURCE });
    } finally {
      this.loading.set(false);
    }
  }

  async addRootViaPicker(): Promise<void> {
    this.status.clear();
    try {
      const folder = await this.api.pickFolderDialog();
      if (!folder) {
        return;
      }
      await this.api.addProjectRoot(folder, 2);
      await this.load(true);
      this.status.info(`Projekt-Ordner hinzugefügt: ${folder}`, { lifetime: 'long' });
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async removeRoot(id: number): Promise<void> {
    this.status.clear();
    try {
      await this.api.removeProjectRoot(id);
      await this.load(true);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async open(path: string, toolId: string): Promise<void> {
    this.status.clear();
    try {
      await this.api.openProject(path, toolId);
      this.status.info(`Projekt in ${toolId} geöffnet.`);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }

  async togglePin(entry: ProjectEntry): Promise<void> {
    await this.api.toggleProjectPin(entry.path, !entry.pinned);
    this.entries.update((list) =>
      list.map((p) => (p.path === entry.path ? { ...p, pinned: !entry.pinned } : p)),
    );
  }

  async setPreferredTool(path: string, toolId: string): Promise<void> {
    await this.api.setProjectPreferredTool(path, toolId);
    this.entries.update((list) =>
      list.map((p) => (p.path === path ? { ...p, defaultToolId: toolId } : p)),
    );
  }

  async hide(path: string): Promise<void> {
    await this.api.hideProject(path);
    this.entries.update((list) => list.filter((p) => p.path !== path));
  }

  async reveal(path: string): Promise<void> {
    try {
      await this.api.revealProjectInFinder(path);
    } catch (err: unknown) {
      this.status.error(AppError.fromUnknown(err).message);
    }
  }
}

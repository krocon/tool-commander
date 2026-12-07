import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { DownloadJob } from '../../core/models/download.models';
import { isActiveDownload } from './downloads-logic';

@Injectable({ providedIn: 'root' })
export class DownloadsStore {
  private readonly api = inject(BackendApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly jobs = signal<DownloadJob[]>([]);
  readonly error = signal<string | null>(null);

  readonly activeJobs = computed(() => this.jobs().filter(isActiveDownload));
  readonly hasActiveDownloads = computed(() => this.activeJobs().length > 0);

  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    try {
      const [existing, unlisten] = await Promise.all([
        this.api.listDownloads(),
        this.api.onDownloadProgress((job) => this.upsertJob(job)),
      ]);
      this.jobs.set(existing);
      this.destroyRef.onDestroy(() => unlisten());
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  activeDownloadForTool(toolId: string): DownloadJob | null {
    return this.activeJobs().find((j) => j.toolId === toolId) ?? null;
  }

  async cancel(jobId: string): Promise<void> {
    this.error.set(null);
    try {
      await this.api.cancelDownload(jobId);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  async retry(jobId: string): Promise<void> {
    this.error.set(null);
    try {
      const next = await this.api.retryDownload(jobId);
      this.upsertJob(next);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  async clearFinished(): Promise<void> {
    await this.api.clearFinishedDownloads();
    this.jobs.update((list) => list.filter(isActiveDownload));
  }

  private upsertJob(job: DownloadJob): void {
    this.jobs.update((list) => {
      const idx = list.findIndex((item) => item.id === job.id);
      if (idx >= 0) {
        const copy = [...list];
        copy[idx] = job;
        return copy;
      }
      return [job, ...list];
    });
  }
}

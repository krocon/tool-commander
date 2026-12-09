import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import { BackendApi } from '../api/backend-api';
import { AppError } from '../errors/app-error';
import { AppInfo, AppSettings } from '../models/app.models';
import { StatusService } from '../status/status.service';
import { DEFAULT_SETTINGS, mergeSettings } from './settings.models';

const STATUS_SOURCE = 'settings';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly api = inject(BackendApi);
  private readonly status = inject(StatusService);
  private readonly destroyRef = inject(DestroyRef);

  readonly settings = signal<AppSettings>({ ...DEFAULT_SETTINGS });
  readonly appInfo = signal<AppInfo | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    this.loading.set(true);
    this.setError(null);

    try {
      const [info, loaded, unlisten] = await Promise.all([
        this.api.getAppInfo(),
        this.api.getSettings(),
        this.api.onSettingsChanged((next) => {
          this.settings.set(mergeSettings(next));
        }),
      ]);
      this.appInfo.set(info);
      this.settings.set(mergeSettings(loaded));
      this.destroyRef.onDestroy(() => unlisten());
    } catch (err: unknown) {
      this.setError(AppError.fromUnknown(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  async patch(partial: Partial<AppSettings>): Promise<boolean> {
    const next = mergeSettings({ ...this.settings(), ...partial });
    this.saving.set(true);
    this.setError(null);
    try {
      const saved = await this.api.updateSettings(next);
      this.settings.set(mergeSettings(saved));
      return true;
    } catch (err: unknown) {
      this.setError(AppError.fromUnknown(err).message);
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  /** Keeps `error` for callers and shows it in the status line (cleared by the next attempt). */
  private setError(message: string | null): void {
    this.error.set(message);
    if (message === null) {
      this.status.clearSource(STATUS_SOURCE);
    } else {
      this.status.error(message, { source: STATUS_SOURCE });
    }
  }
}

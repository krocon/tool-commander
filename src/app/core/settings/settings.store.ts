import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import { BackendApi } from '../api/backend-api';
import { AppError } from '../errors/app-error';
import { AppInfo, AppSettings } from '../models/app.models';
import { DEFAULT_SETTINGS, mergeSettings } from './settings.models';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly api = inject(BackendApi);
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
    this.error.set(null);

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
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  async patch(partial: Partial<AppSettings>): Promise<boolean> {
    const next = mergeSettings({ ...this.settings(), ...partial });
    this.saving.set(true);
    this.error.set(null);
    try {
      const saved = await this.api.updateSettings(next);
      this.settings.set(mergeSettings(saved));
      return true;
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}

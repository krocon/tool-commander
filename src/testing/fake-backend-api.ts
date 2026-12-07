import { BackendApi } from '../app/core/api/backend-api';
import { UnlistenFn } from '../app/core/backend/events';
import { ActivityEvent, AppInfo, AppSettings } from '../app/core/models/app.models';
import { DEFAULT_SETTINGS, mergeSettings } from '../app/core/settings/settings.models';

export class FakeBackendApi extends BackendApi {
  appInfo: AppInfo = {
    name: 'Tool Commander',
    version: '0.1.0',
    os: 'macos',
    arch: 'aarch64',
    appDataDir: '/tmp/tool-commander-test',
    defaultInstallDir: '/tmp/tool-commander-test/apps',
  };

  settings: AppSettings = { ...DEFAULT_SETTINGS };
  activity: ActivityEvent[] = [];
  failNextUpdate: Error | null = null;

  private settingsListeners = new Set<(settings: AppSettings) => void>();

  override async getAppInfo(): Promise<AppInfo> {
    return { ...this.appInfo };
  }

  override async getSettings(): Promise<AppSettings> {
    return { ...this.settings };
  }

  override async updateSettings(patch: AppSettings): Promise<AppSettings> {
    if (this.failNextUpdate) {
      const err = this.failNextUpdate;
      this.failNextUpdate = null;
      throw err;
    }
    this.settings = mergeSettings(patch);
    for (const listener of this.settingsListeners) {
      listener({ ...this.settings });
    }
    return { ...this.settings };
  }

  override async listActivity(limit = 100, offset = 0): Promise<ActivityEvent[]> {
    return this.activity.slice(offset, offset + limit);
  }

  override async onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn> {
    this.settingsListeners.add(handler);
    return () => {
      this.settingsListeners.delete(handler);
    };
  }
}

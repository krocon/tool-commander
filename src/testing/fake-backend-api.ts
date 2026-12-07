import { BackendApi } from '../app/core/api/backend-api';
import { UnlistenFn } from '../app/core/backend/events';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  ShortcutStatus,
  WindowMode,
} from '../app/core/models/app.models';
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
  popoverPinned = false;
  windowHiddenCount = 0;
  quitCount = 0;
  failNextUpdate: Error | null = null;

  private settingsListeners = new Set<(settings: AppSettings) => void>();
  private visibilityListeners = new Set<(visible: boolean) => void>();
  private trayCheckListeners = new Set<() => void>();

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
    this.emitSettings();
    return { ...this.settings };
  }

  override async listActivity(limit = 100, offset = 0): Promise<ActivityEvent[]> {
    return this.activity.slice(offset, offset + limit);
  }

  override async setWindowMode(mode: WindowMode): Promise<WindowMode> {
    this.settings = mergeSettings({ ...this.settings, windowMode: mode });
    this.emitSettings();
    return mode;
  }

  override async hideWindow(): Promise<void> {
    this.windowHiddenCount += 1;
  }

  override async quitApp(): Promise<void> {
    this.quitCount += 1;
  }

  override async setPopoverPinned(pinned: boolean): Promise<boolean> {
    this.popoverPinned = pinned;
    return pinned;
  }

  override async getAutostartStatus(): Promise<boolean> {
    return this.settings.autostart;
  }

  override async setAutostart(enabled: boolean): Promise<boolean> {
    this.settings = mergeSettings({ ...this.settings, autostart: enabled });
    this.emitSettings();
    return enabled;
  }

  override async setGlobalShortcut(shortcut: string | null): Promise<ShortcutStatus> {
    const clean = shortcut?.trim() ? shortcut.trim() : null;
    this.settings = mergeSettings({ ...this.settings, globalShortcut: clean });
    this.emitSettings();
    return {
      shortcut: clean,
      registered: clean !== null,
      message: clean
        ? `Globales Tastenkürzel „${clean}“ aktiv.`
        : 'Globales Tastenkürzel deaktiviert.',
    };
  }

  override async onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn> {
    this.settingsListeners.add(handler);
    return () => {
      this.settingsListeners.delete(handler);
    };
  }

  override async onWindowVisibility(handler: (visible: boolean) => void): Promise<UnlistenFn> {
    this.visibilityListeners.add(handler);
    return () => {
      this.visibilityListeners.delete(handler);
    };
  }

  override async onTrayCheckUpdates(handler: () => void): Promise<UnlistenFn> {
    this.trayCheckListeners.add(handler);
    return () => {
      this.trayCheckListeners.delete(handler);
    };
  }

  private emitSettings(): void {
    for (const listener of this.settingsListeners) {
      listener({ ...this.settings });
    }
  }
}

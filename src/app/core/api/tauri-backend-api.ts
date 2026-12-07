import { Injectable } from '@angular/core';

import { callBackend } from '../backend/call';
import { listenBackend, UnlistenFn } from '../backend/events';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  ShortcutStatus,
  WindowMode,
} from '../models/app.models';
import { BackendApi } from './backend-api';

@Injectable()
export class TauriBackendApi extends BackendApi {
  override getAppInfo(): Promise<AppInfo> {
    return callBackend<AppInfo>('app_info');
  }

  override getSettings(): Promise<AppSettings> {
    return callBackend<AppSettings>('settings_get');
  }

  override updateSettings(patch: AppSettings): Promise<AppSettings> {
    return callBackend<AppSettings>('settings_update', { patch });
  }

  override listActivity(limit = 100, offset = 0): Promise<ActivityEvent[]> {
    return callBackend<ActivityEvent[]>('activity_list', { limit, offset });
  }

  override setWindowMode(mode: WindowMode): Promise<WindowMode> {
    return callBackend<WindowMode>('window_set_mode', { mode });
  }

  override hideWindow(): Promise<void> {
    return callBackend<void>('window_hide');
  }

  override quitApp(): Promise<void> {
    return callBackend<void>('window_quit');
  }

  override setPopoverPinned(pinned: boolean): Promise<boolean> {
    return callBackend<boolean>('window_set_popover_pinned', { pinned });
  }

  override getAutostartStatus(): Promise<boolean> {
    return callBackend<boolean>('autostart_status');
  }

  override setAutostart(enabled: boolean): Promise<boolean> {
    return callBackend<boolean>('autostart_set', { enabled });
  }

  override setGlobalShortcut(shortcut: string | null): Promise<ShortcutStatus> {
    return callBackend<ShortcutStatus>('shortcut_set', { shortcut });
  }

  override onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn> {
    return listenBackend<AppSettings>('settings://changed', handler);
  }

  override onWindowVisibility(handler: (visible: boolean) => void): Promise<UnlistenFn> {
    return listenBackend<boolean>('window://visibility', handler);
  }

  override onTrayCheckUpdates(handler: () => void): Promise<UnlistenFn> {
    return listenBackend<void>('tray://check-updates', () => handler());
  }
}

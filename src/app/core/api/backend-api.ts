import { UnlistenFn } from '../backend/events';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  ShortcutStatus,
  WindowMode,
} from '../models/app.models';

export abstract class BackendApi {
  abstract getAppInfo(): Promise<AppInfo>;
  abstract getSettings(): Promise<AppSettings>;
  abstract updateSettings(patch: AppSettings): Promise<AppSettings>;
  abstract listActivity(limit?: number, offset?: number): Promise<ActivityEvent[]>;
  abstract setWindowMode(mode: WindowMode): Promise<WindowMode>;
  abstract hideWindow(): Promise<void>;
  abstract quitApp(): Promise<void>;
  abstract setPopoverPinned(pinned: boolean): Promise<boolean>;
  abstract getAutostartStatus(): Promise<boolean>;
  abstract setAutostart(enabled: boolean): Promise<boolean>;
  abstract setGlobalShortcut(shortcut: string | null): Promise<ShortcutStatus>;
  abstract onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn>;
  abstract onWindowVisibility(handler: (visible: boolean) => void): Promise<UnlistenFn>;
  abstract onTrayCheckUpdates(handler: () => void): Promise<UnlistenFn>;
}

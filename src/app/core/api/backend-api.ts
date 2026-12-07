import { UnlistenFn } from '../backend/events';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  ShortcutStatus,
  WindowMode,
} from '../models/app.models';
import { LaunchResult, ToolOverview } from '../models/tool.models';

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

  abstract listTools(): Promise<ToolOverview[]>;
  abstract rescanTools(): Promise<ToolOverview[]>;
  abstract launchTool(toolId: string, version?: string): Promise<LaunchResult>;
  abstract toggleToolPin(toolId: string, pinned: boolean): Promise<ToolOverview>;
  abstract revealToolLocation(toolId: string, version?: string): Promise<void>;
  abstract openToolRepo(toolId: string): Promise<void>;
  abstract openExternalUrl(url: string): Promise<void>;

  abstract onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn>;
  abstract onWindowVisibility(handler: (visible: boolean) => void): Promise<UnlistenFn>;
  abstract onTrayCheckUpdates(handler: () => void): Promise<UnlistenFn>;
}

import type { ThemeMode } from '../theme/builtin-themes';

export type { ThemeMode };
export type WindowMode = 'popover' | 'window';
export type ActivityLevel = 'info' | 'success' | 'warning' | 'error';

export interface AppInfo {
  name: string;
  version: string;
  os: string;
  arch: string;
  appDataDir: string;
  defaultInstallDir: string;
}

export interface AppSettings {
  theme: ThemeMode;
  windowMode: WindowMode;
  language: string;
  autoCheckUpdates: boolean;
  updateCheckIntervalMinutes: number;
  installRoot: string | null;
  shellScriptsDir: string | null;
  showCompanionTools: boolean;
  keepPreviousVersions: number;
  autostart: boolean;
  globalShortcut: string | null;
  hidePopoverOnBlur: boolean;
  shellScriptsEnabled: boolean;
  devModeEnabled: boolean;
  devBaseDir: string | null;
  autoUpdateEnabled: boolean;
  notificationsEnabled: boolean;
}

export interface ActivityEvent {
  id: number;
  ts: string;
  level: ActivityLevel;
  kind: string;
  toolId: string | null;
  title: string;
  detail: string | null;
}

export interface ShortcutStatus {
  shortcut: string | null;
  registered: boolean;
  message: string | null;
}

export interface SchedulerStatus {
  running: boolean;
  lastCheckAt: string | null;
  nextCheckAt: string | null;
  pendingAutoUpdates: string[];
}

import { AppSettings, ThemeMode, WindowMode } from '../models/app.models';
import { isKnownThemeMode } from '../theme/builtin-themes';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  windowMode: 'popover',
  language: 'de',
  autoCheckUpdates: true,
  updateCheckIntervalMinutes: 60,
  installRoot: null,
  shellScriptsDir: null,
  showCompanionTools: false,
  keepPreviousVersions: 2,
  autostart: false,
  globalShortcut: null,
  hidePopoverOnBlur: true,
  shellScriptsEnabled: false,
  devModeEnabled: false,
  devBaseDir: null,
  autoUpdateEnabled: false,
  notificationsEnabled: true,
};

function isThemeMode(value: unknown): value is ThemeMode {
  return isKnownThemeMode(value);
}

function isWindowMode(value: unknown): value is WindowMode {
  return value === 'popover' || value === 'window';
}

export function mergeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  if (!raw) {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    theme: isThemeMode(raw.theme) ? raw.theme : DEFAULT_SETTINGS.theme,
    windowMode: isWindowMode(raw.windowMode) ? raw.windowMode : DEFAULT_SETTINGS.windowMode,
    language:
      typeof raw.language === 'string' && raw.language.trim().length > 0
        ? raw.language
        : DEFAULT_SETTINGS.language,
    autoCheckUpdates:
      typeof raw.autoCheckUpdates === 'boolean'
        ? raw.autoCheckUpdates
        : DEFAULT_SETTINGS.autoCheckUpdates,
    updateCheckIntervalMinutes:
      typeof raw.updateCheckIntervalMinutes === 'number' &&
      Number.isFinite(raw.updateCheckIntervalMinutes)
        ? raw.updateCheckIntervalMinutes
        : DEFAULT_SETTINGS.updateCheckIntervalMinutes,
    installRoot: typeof raw.installRoot === 'string' ? raw.installRoot : null,
    shellScriptsDir: typeof raw.shellScriptsDir === 'string' ? raw.shellScriptsDir : null,
    showCompanionTools:
      typeof raw.showCompanionTools === 'boolean'
        ? raw.showCompanionTools
        : DEFAULT_SETTINGS.showCompanionTools,
    keepPreviousVersions:
      typeof raw.keepPreviousVersions === 'number' && Number.isFinite(raw.keepPreviousVersions)
        ? raw.keepPreviousVersions
        : DEFAULT_SETTINGS.keepPreviousVersions,
    autostart: typeof raw.autostart === 'boolean' ? raw.autostart : DEFAULT_SETTINGS.autostart,
    globalShortcut: typeof raw.globalShortcut === 'string' ? raw.globalShortcut : null,
    hidePopoverOnBlur:
      typeof raw.hidePopoverOnBlur === 'boolean'
        ? raw.hidePopoverOnBlur
        : DEFAULT_SETTINGS.hidePopoverOnBlur,
    shellScriptsEnabled:
      typeof raw.shellScriptsEnabled === 'boolean'
        ? raw.shellScriptsEnabled
        : DEFAULT_SETTINGS.shellScriptsEnabled,
    devModeEnabled:
      typeof raw.devModeEnabled === 'boolean'
        ? raw.devModeEnabled
        : DEFAULT_SETTINGS.devModeEnabled,
    devBaseDir: typeof raw.devBaseDir === 'string' ? raw.devBaseDir : null,
    autoUpdateEnabled:
      typeof raw.autoUpdateEnabled === 'boolean'
        ? raw.autoUpdateEnabled
        : DEFAULT_SETTINGS.autoUpdateEnabled,
    notificationsEnabled:
      typeof raw.notificationsEnabled === 'boolean'
        ? raw.notificationsEnabled
        : DEFAULT_SETTINGS.notificationsEnabled,
  };
}

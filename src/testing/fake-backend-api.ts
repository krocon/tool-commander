import { BackendApi } from '../app/core/api/backend-api';
import { AppError } from '../app/core/errors/app-error';
import { UnlistenFn } from '../app/core/backend/events';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  ShortcutStatus,
  WindowMode,
} from '../app/core/models/app.models';
import { LaunchResult, ToolOverview } from '../app/core/models/tool.models';
import { DEFAULT_SETTINGS, mergeSettings } from '../app/core/settings/settings.models';

export function makeSampleTools(): ToolOverview[] {
  return [
    {
      tool: {
        id: 'dev-commander',
        name: 'Dev Commander',
        tagline: 'Cross-Plattform-IDE mit Super-Editor, LSP & Git',
        description: 'Moderne IDE für Softwareentwicklung.',
        category: 'ide',
        githubOwner: 'krocon',
        githubRepo: 'dev-commander',
        bundleIdentifier: 'io.github.krocon.devcommander',
        macAppName: 'Dev Commander.app',
        windowsExeNames: ['Dev Commander.exe'],
        linuxBinaryNames: ['dev-commander'],
        assetPrefixes: ['Dev.Commander'],
        iconKey: 'app-icons/dev-commander.svg',
        appDataDirNames: ['dev-commander'],
        defaultCliAlias: 'dev-commander',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/dev-commander',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: {
        toolId: 'dev-commander',
        pinned: true,
        hidden: false,
        channel: 'stable',
        autoUpdate: false,
        customArgs: [],
        localRepoPath: null,
      },
      installations: [
        {
          toolId: 'dev-commander',
          version: '1.0.0',
          installPath: '/Applications/Dev Commander.app',
          executablePath: '/Applications/Dev Commander.app/Contents/MacOS/dev-commander',
          source: 'external',
          isActive: true,
          installedAt: '2026-12-07T10:00:00Z',
          sizeBytes: 120_000_000,
          sha256: null,
        },
      ],
      activeInstallation: {
        toolId: 'dev-commander',
        version: '1.0.0',
        installPath: '/Applications/Dev Commander.app',
        executablePath: '/Applications/Dev Commander.app/Contents/MacOS/dev-commander',
        source: 'external',
        isActive: true,
        installedAt: '2026-12-07T10:00:00Z',
        sizeBytes: 120_000_000,
        sha256: null,
      },
      isRunning: true,
      runningPids: [1010],
    },
    {
      tool: {
        id: 'editlicious',
        name: 'editlicious',
        tagline: 'Texteditor für riesige Dateien',
        description: 'Minimalistischer Texteditor.',
        category: 'files',
        githubOwner: 'krocon',
        githubRepo: 'editlicious',
        bundleIdentifier: 'io.github.krocon.editlicious',
        macAppName: 'editlicious.app',
        windowsExeNames: ['editlicious.exe'],
        linuxBinaryNames: ['editlicious'],
        assetPrefixes: ['editlicious'],
        iconKey: 'app-icons/editlicious.svg',
        appDataDirNames: ['io.github.krocon.editlicious'],
        defaultCliAlias: 'editlicious',
        defaultLocalRepoPath: '/Users/marckronberg/dev.nosync/editlicious',
        parentToolId: null,
        supportsCliOpenPath: true,
      },
      preference: {
        toolId: 'editlicious',
        pinned: false,
        hidden: false,
        channel: 'stable',
        autoUpdate: false,
        customArgs: [],
        localRepoPath: null,
      },
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
    },
  ];
}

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
  tools: ToolOverview[] = makeSampleTools();
  popoverPinned = false;
  windowHiddenCount = 0;
  quitCount = 0;
  launchedTools: string[] = [];
  openedUrls: string[] = [];
  revealedTools: string[] = [];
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

  override async listTools(): Promise<ToolOverview[]> {
    return structuredClone(this.tools);
  }

  override async rescanTools(): Promise<ToolOverview[]> {
    return structuredClone(this.tools);
  }

  override async launchTool(toolId: string): Promise<LaunchResult> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found || !found.activeInstallation) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} ist nicht installiert.`);
    }
    this.launchedTools.push(toolId);
    return {
      toolId,
      launchedPath: found.activeInstallation.installPath,
      pid: 9999,
    };
  }

  override async toggleToolPin(toolId: string, pinned: boolean): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    found.preference.pinned = pinned;
    return structuredClone(found);
  }

  override async revealToolLocation(toolId: string): Promise<void> {
    this.revealedTools.push(toolId);
  }

  override async openToolRepo(toolId: string): Promise<void> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (found) {
      this.openedUrls.push(`https://github.com/${found.tool.githubOwner}/${found.tool.githubRepo}`);
    }
  }

  override async openExternalUrl(url: string): Promise<void> {
    this.openedUrls.push(url);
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

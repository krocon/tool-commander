import { BackendApi } from '../app/core/api/backend-api';
import { UnlistenFn } from '../app/core/backend/events';
import { AppError } from '../app/core/errors/app-error';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  SchedulerStatus,
  ShortcutStatus,
  WindowMode,
} from '../app/core/models/app.models';
import {
  CliInstallResult,
  DevWorkspaceBinding,
  DevWorkspaceInfo,
  ShellScriptsStatus,
  ShellSyncReport,
} from '../app/core/models/developer.models';
import {
  ConfigImportDialogSelection,
  ConfigImportResult,
  SelfUpdateInfo,
  SystemDiagnostics,
} from '../app/core/models/diagnostics.models';
import { DownloadJob } from '../app/core/models/download.models';
import {
  BatchUpdateResult,
  InstallJobResult,
  InstallProgressEvent,
} from '../app/core/models/install.models';
import { ProjectEntry, ProjectRoot } from '../app/core/models/project.models';
import {
  RateLimitInfo,
  RefreshSummary,
  TokenStatus,
  ToolRelease,
} from '../app/core/models/release.models';
import {
  AddCustomToolInput,
  CleanupResult,
  CustomToolProposal,
  StorageBreakdown,
} from '../app/core/models/storage.models';
import {
  CatalogTool,
  LaunchResult,
  ToolOverview,
  ToolPreference,
} from '../app/core/models/tool.models';
import { DEFAULT_SETTINGS, mergeSettings } from '../app/core/settings/settings.models';

export function makeSampleRelease(
  tagName: string,
  version: string,
  assetName: string,
): ToolRelease {
  return {
    tagName,
    version,
    title: `Release ${tagName}`,
    publishedAt: '2026-12-06T12:00:00Z',
    htmlUrl: `https://github.com/krocon/editlicious/releases/tag/${tagName}`,
    isPrerelease: false,
    assets: {
      primaryAsset: {
        name: assetName,
        size: 18_500_000,
        downloadUrl: `https://github.com/krocon/editlicious/releases/download/${tagName}/${assetName}`,
        kind: 'macAppTarGz',
      },
      alternativeAssets: [],
      checksumAsset: {
        name: 'SHA256SUMS.txt',
        size: 512,
        downloadUrl: `https://github.com/krocon/editlicious/releases/download/${tagName}/SHA256SUMS.txt`,
        kind: 'checksum',
      },
      cliAsset: null,
      compatibilityStatus: 'compatible',
    },
    releaseNotesAst: [
      { kind: 'heading', level: 2, inlines: [{ kind: 'text', text: 'Neuerungen' }] },
      {
        kind: 'list',
        ordered: false,
        items: [[{ kind: 'text', text: 'Stabilitäts- und Performance-Verbesserungen.' }]],
      },
    ],
  };
}

export function makeSampleTools(): ToolOverview[] {
  const dcRelease = makeSampleRelease('v1.0.0', '1.0.0', 'Dev.Commander_1.0.0_universal.dmg');
  const edRelease = makeSampleRelease('v1.3.0', '1.3.0', 'editlicious_universal.app.tar.gz');
  return [
    {
      tool: {
        id: 'dev-commander',
        name: 'Dev Commander',
        tagline: 'Cross-Plattform-IDE mit Super-Editor, LSP & Git',
        taglineI18n: {
          de: 'Cross-Plattform-IDE mit Super-Editor, LSP & Git',
          en: 'Cross-platform IDE with Super-Editor, LSP & Git',
          fr: 'IDE multiplateforme avec Super-Editor, LSP et Git',
          es: 'IDE multiplataforma con Super-Editor, LSP y Git',
          pl: 'Wieloplatformowe IDE z Super-Editorem, LSP i Gitem',
          ru: 'Кроссплатформенная IDE с Super-Editor, LSP и Git',
        },
        description: 'Moderne IDE für Softwareentwicklung.',
        descriptionI18n: {
          de: 'Moderne IDE für Softwareentwicklung.',
          en: 'Modern IDE for software development.',
          fr: 'IDE moderne pour le développement logiciel.',
          es: 'IDE moderno para desarrollo de software.',
          pl: 'Nowoczesne IDE do tworzenia oprogramowania.',
          ru: 'Современная IDE для разработки ПО.',
        },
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
      latestRelease: dcRelease,
      updateStatus: { status: 'upToDate' },
      availableReleaseCount: 1,
      hasChecksum: true,
    },
    {
      tool: {
        id: 'editlicious',
        name: 'Editlicious',
        tagline: 'Texteditor für riesige Dateien',
        taglineI18n: {
          de: 'Texteditor für riesige Dateien',
          en: 'Text editor for huge files',
          fr: 'Éditeur de texte pour fichiers volumineux',
          es: 'Editor de texto para archivos enormes',
          pl: 'Edytor tekstu do ogromnych plików',
          ru: 'Текстовый редактор для огромных файлов',
        },
        description: 'Minimalistischer Texteditor.',
        descriptionI18n: {
          de: 'Minimalistischer Texteditor.',
          en: 'Minimalist text editor.',
          fr: 'Éditeur de texte minimaliste.',
          es: 'Editor de texto minimalista.',
          pl: 'Minimalistyczny edytor tekstu.',
          ru: 'Минималистичный текстовый редактор.',
        },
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
      latestRelease: edRelease,
      updateStatus: { status: 'notInstalled', latest: '1.3.0' },
      availableReleaseCount: 2,
      hasChecksum: true,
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
  downloads: DownloadJob[] = [];
  projects: ProjectEntry[] = [
    {
      path: '/Users/marckronberg/dev.nosync/tool-commander',
      name: 'tool-commander',
      kind: 'gitRepo',
      gitBranch: 'main',
      sourceToolIds: ['dev-commander'],
      defaultToolId: 'dev-commander',
      pinned: true,
      lastAccessedAt: '2026-12-07T12:00:00Z',
    },
  ];
  projectRoots: ProjectRoot[] = [];
  tools: ToolOverview[] = makeSampleTools();
  rateLimit: RateLimitInfo | null = {
    limitTotal: 60,
    remaining: 54,
    resetAt: '2026-12-07T14:00:00Z',
    authenticated: false,
  };
  tokenConfigured = false;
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
  private releasesListeners = new Set<(summary: RefreshSummary) => void>();
  private downloadListeners = new Set<(job: DownloadJob) => void>();
  private installListeners = new Set<(event: InstallProgressEvent) => void>();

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

  override async refreshReleases(): Promise<RefreshSummary> {
    const updates = this.tools.filter((t) => t.updateStatus.status === 'updateAvailable').length;
    const summary: RefreshSummary = {
      checkedRepos: this.tools.length,
      updatedRepos: this.tools.length,
      cachedRepos: 0,
      updatesAvailable: updates,
      errors: [],
      checkedAt: new Date().toISOString(),
    };
    for (const listener of this.releasesListeners) {
      listener(summary);
    }
    return summary;
  }

  override async listToolReleases(toolId: string): Promise<ToolRelease[]> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    return found?.latestRelease ? [structuredClone(found.latestRelease)] : [];
  }

  override async getGithubRateLimit(): Promise<RateLimitInfo | null> {
    return this.rateLimit ? { ...this.rateLimit } : null;
  }

  override async getGithubTokenStatus(): Promise<TokenStatus> {
    return {
      configured: this.tokenConfigured,
      rateLimit: this.rateLimit ? { ...this.rateLimit } : null,
    };
  }

  override async setGithubToken(token: string): Promise<TokenStatus> {
    if (!token.trim()) {
      throw new AppError('INVALID_INPUT', 'Token darf nicht leer sein.');
    }
    this.tokenConfigured = true;
    this.rateLimit = {
      limitTotal: 5000,
      remaining: 4999,
      resetAt: '2026-12-07T14:00:00Z',
      authenticated: true,
    };
    return this.getGithubTokenStatus();
  }

  override async clearGithubToken(): Promise<TokenStatus> {
    this.tokenConfigured = false;
    return this.getGithubTokenStatus();
  }

  override async enqueueDownload(
    toolId: string,
    version: string,
    assetName?: string,
  ): Promise<DownloadJob> {
    const job: DownloadJob = {
      id: `dl-${this.downloads.length + 1}`,
      toolId,
      version,
      assetName: assetName ?? `${toolId}-${version}.tar.gz`,
      url: `https://github.com/krocon/${toolId}/releases/download/v${version}/${assetName ?? 'app.tar.gz'}`,
      checksumUrl: null,
      expectedSize: 10_000_000,
      downloadedBytes: 10_000_000,
      speedBytesPerSec: 5_000_000,
      etaSeconds: 0,
      status: 'completed',
      verification: { state: 'verified', sha256: 'a'.repeat(64) },
      cachedPath: `/tmp/${toolId}-${version}.tar.gz`,
      error: null,
    };
    this.downloads.unshift(job);
    for (const listener of this.downloadListeners) {
      listener(structuredClone(job));
    }
    return structuredClone(job);
  }

  override async cancelDownload(jobId: string): Promise<void> {
    const found = this.downloads.find((j) => j.id === jobId);
    if (found) {
      found.status = 'cancelled';
      for (const listener of this.downloadListeners) {
        listener(structuredClone(found));
      }
    }
  }

  override async retryDownload(jobId: string): Promise<DownloadJob> {
    const existing = this.downloads.find((j) => j.id === jobId);
    return this.enqueueDownload(
      existing?.toolId ?? 'editlicious',
      existing?.version ?? '1.3.0',
      existing?.assetName,
    );
  }

  override async listDownloads(): Promise<DownloadJob[]> {
    return structuredClone(this.downloads);
  }

  override async clearFinishedDownloads(): Promise<void> {
    this.downloads = this.downloads.filter(
      (j) => j.status === 'queued' || j.status === 'downloading' || j.status === 'verifying',
    );
  }

  override async installTool(
    toolId: string,
    version?: string,
    makeActive = true,
  ): Promise<InstallJobResult> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    const ver = version ?? found.latestRelease?.version ?? '1.0.0';
    const inst = {
      toolId,
      version: ver,
      installPath: `/tmp/tool-commander/apps/${toolId}/${ver}/${found.tool.macAppName}`,
      executablePath: `/tmp/tool-commander/apps/${toolId}/${ver}/${found.tool.macAppName}/Contents/MacOS/app`,
      source: 'managed' as const,
      isActive: makeActive,
      installedAt: new Date().toISOString(),
      sizeBytes: 25_000_000,
      sha256: 'a'.repeat(64),
    };
    if (makeActive) {
      for (const existing of found.installations) {
        existing.isActive = false;
      }
      found.activeInstallation = inst;
      found.updateStatus = { status: 'upToDate' };
    }
    found.installations = [inst, ...found.installations.filter((i) => i.version !== ver)];
    return {
      toolId,
      version: ver,
      installPath: inst.installPath,
      executablePath: inst.executablePath,
      sha256: inst.sha256,
      activated: makeActive,
    };
  }

  override async updateTool(toolId: string): Promise<InstallJobResult> {
    return this.installTool(toolId, undefined, true);
  }

  override async updateAllTools(): Promise<BatchUpdateResult> {
    const updated = [];
    for (const item of this.tools) {
      if (item.updateStatus.status === 'updateAvailable') {
        const res = await this.installTool(item.tool.id, item.updateStatus.latest, true);
        updated.push({
          toolId: item.tool.id,
          toolName: item.tool.name,
          version: res.version,
          reason: null,
        });
      }
    }
    return { updated, skippedRunning: [], failed: [] };
  }

  override async switchToolVersion(toolId: string, version: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    for (const inst of found.installations) {
      inst.isActive = inst.version === version;
      if (inst.isActive) {
        found.activeInstallation = inst;
      }
    }
    return structuredClone(found);
  }

  override async uninstallTool(toolId: string, version?: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    const targetVer = version ?? found.activeInstallation?.version;
    found.installations = found.installations.filter((i) => i.version !== targetVer);
    found.activeInstallation = found.installations[0] ?? null;
    if (found.activeInstallation) {
      found.activeInstallation.isActive = true;
    } else if (found.latestRelease) {
      found.updateStatus = { status: 'notInstalled', latest: found.latestRelease.version };
    }
    return structuredClone(found);
  }

  override async syncExternalTool(toolId: string, externalPath: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found || !found.activeInstallation) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    const active = found.activeInstallation;
    found.installations = found.installations.map((i) =>
      i.source === 'external' && i.installPath === externalPath
        ? { ...i, version: active.version, codeSigned: active.codeSigned }
        : i,
    );
    return structuredClone(found);
  }

  override async removeExternalTool(toolId: string, externalPath: string): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${toolId} nicht gefunden.`);
    }
    found.installations = found.installations.filter(
      (i) => !(i.source === 'external' && i.installPath === externalPath),
    );
    return structuredClone(found);
  }

  override async listProjects(): Promise<ProjectEntry[]> {
    return structuredClone(this.projects);
  }

  override async rescanProjects(): Promise<ProjectEntry[]> {
    return structuredClone(this.projects);
  }

  override async openProject(path: string, toolId: string): Promise<LaunchResult> {
    this.launchedTools.push(`${toolId}:${path}`);
    return { toolId, launchedPath: path, pid: 7777 };
  }

  override async toggleProjectPin(path: string, pinned: boolean): Promise<void> {
    const found = this.projects.find((p) => p.path === path);
    if (found) {
      found.pinned = pinned;
    }
  }

  override async setProjectPreferredTool(path: string, toolId: string): Promise<void> {
    const found = this.projects.find((p) => p.path === path);
    if (found) {
      found.defaultToolId = toolId;
    }
  }

  override async hideProject(path: string): Promise<void> {
    this.projects = this.projects.filter((p) => p.path !== path);
  }

  override async revealProjectInFinder(path: string): Promise<void> {
    this.revealedTools.push(path);
  }

  override async listProjectRoots(): Promise<ProjectRoot[]> {
    return structuredClone(this.projectRoots);
  }

  override async addProjectRoot(path: string, maxDepth = 2): Promise<ProjectRoot> {
    const next: ProjectRoot = {
      id: this.projectRoots.length + 1,
      path,
      maxDepth,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    this.projectRoots.push(next);
    return structuredClone(next);
  }

  override async removeProjectRoot(id: number): Promise<void> {
    this.projectRoots = this.projectRoots.filter((r) => r.id !== id);
  }

  override async pickFolderDialog(): Promise<string | null> {
    return '/Users/marckronberg/dev.nosync';
  }

  override async getShellScriptsStatus(): Promise<ShellScriptsStatus> {
    return {
      enabled: this.settings.shellScriptsEnabled,
      dir: this.settings.shellScriptsDir ?? '/Users/marc/.local/bin',
      exists: true,
      writable: true,
      inPath: true,
      shellHint: 'export PATH="/Users/marc/.local/bin:$PATH"',
      managedScripts: ['dev-commander'],
      dcCliInstalled: false,
    };
  }

  override async configureShellScripts(
    enabled: boolean,
    dir?: string | null,
  ): Promise<ShellScriptsStatus> {
    this.settings = mergeSettings({
      ...this.settings,
      shellScriptsEnabled: enabled,
      shellScriptsDir: dir ?? this.settings.shellScriptsDir,
    });
    this.emitSettings();
    return this.getShellScriptsStatus();
  }

  override async syncShellScripts(): Promise<ShellSyncReport> {
    return { written: ['dev-commander'], removed: [], conflicts: [] };
  }

  override async installDcCli(): Promise<CliInstallResult> {
    return { binaryPath: '/Users/marc/.local/bin/dc', version: '1.0.0' };
  }

  override async scanDevWorkspaceBase(baseDir: string): Promise<DevWorkspaceBinding[]> {
    this.settings = mergeSettings({ ...this.settings, devModeEnabled: true, devBaseDir: baseDir });
    this.emitSettings();
    return [{ toolId: 'dev-commander', repoPath: `${baseDir}/dev-commander` }];
  }

  override async listDevWorkspaces(): Promise<DevWorkspaceInfo[]> {
    return [
      {
        toolId: 'dev-commander',
        repoPath: '/Users/marckronberg/dev.nosync/dev-commander',
        branch: 'main',
        localVersion: '1.0.0',
        localBundlePath: null,
        localAheadOfRelease: false,
      },
    ];
  }

  override async launchLocalDevBuild(toolId: string): Promise<LaunchResult> {
    this.launchedTools.push(`dev:${toolId}`);
    return { toolId, launchedPath: `/tmp/dev/${toolId}.app`, pid: 8888 };
  }

  override async getSchedulerStatus(): Promise<SchedulerStatus> {
    return {
      running: this.settings.autoCheckUpdates,
      lastCheckAt: '2026-12-07T12:00:00Z',
      nextCheckAt: '2026-12-07T13:00:00Z',
      pendingAutoUpdates: [],
    };
  }

  override async triggerSchedulerNow(): Promise<RefreshSummary> {
    return this.refreshReleases();
  }

  override async queryActivity(filter: {
    level?: string;
    toolId?: string;
    query?: string;
    limit?: number;
    offset?: number;
  }): Promise<ActivityEvent[]> {
    return this.activity.filter((ev) => {
      if (filter.level && ev.level !== filter.level) return false;
      if (filter.toolId && ev.toolId !== filter.toolId) return false;
      if (filter.query && !ev.title.toLowerCase().includes(filter.query.toLowerCase())) {
        return false;
      }
      return true;
    });
  }

  override async clearActivityOlderThan(): Promise<number> {
    return 0;
  }

  override async exportActivityJson(): Promise<string | null> {
    return '/tmp/tool-commander-activity.json';
  }

  override async sendTestNotification(): Promise<void> {
    return;
  }

  override async updateToolPreference(pref: ToolPreference): Promise<ToolOverview> {
    const found = this.tools.find((t) => t.tool.id === pref.toolId);
    if (!found) {
      throw new AppError('NOT_FOUND', `Tool ${pref.toolId} nicht gefunden.`);
    }
    found.preference = structuredClone(pref);
    return structuredClone(found);
  }

  override async openToolAppDataDir(toolId: string): Promise<void> {
    this.revealedTools.push(`appdata:${toolId}`);
  }

  override async analyzeStorage(): Promise<StorageBreakdown> {
    return {
      downloadCacheBytes: 18_500_000,
      downloadCacheFileCount: 1,
      activeAppsBytes: 120_000_000,
      inactiveVersionsBytes: 24_000_000,
      totalManagedBytes: 162_500_000,
      perTool: [
        {
          toolId: 'dev-commander',
          toolName: 'Dev Commander',
          activeBytes: 120_000_000,
          inactiveBytes: 24_000_000,
          inactiveVersionCount: 1,
          appDataBytes: 4_200_000,
        },
      ],
    };
  }

  override async clearDownloadCache(): Promise<CleanupResult> {
    return { removedItems: 1, freedBytes: 18_500_000 };
  }

  override async pruneInactiveVersions(): Promise<CleanupResult> {
    return { removedItems: 1, freedBytes: 24_000_000 };
  }

  override async addCustomTool(input: AddCustomToolInput): Promise<CatalogTool> {
    const tool: CatalogTool = {
      id: `custom-${input.repo.toLowerCase()}`,
      name: input.name,
      tagline: input.tagline || `GitHub-App ${input.owner}/${input.repo}`,
      description: `Benutzerdefinierte App aus https://github.com/${input.owner}/${input.repo}`,
      category: input.category,
      githubOwner: input.owner,
      githubRepo: input.repo,
      bundleIdentifier: `io.github.${input.owner}.${input.repo}`,
      macAppName: input.macAppName || `${input.name}.app`,
      windowsExeNames: [`${input.name}.exe`],
      linuxBinaryNames: [input.repo.toLowerCase()],
      assetPrefixes: [input.assetPrefix || input.name],
      iconKey: 'icon.svg',
      appDataDirNames: [],
      defaultCliAlias: input.repo.toLowerCase(),
      defaultLocalRepoPath: null,
      parentToolId: null,
      supportsCliOpenPath: false,
      isCustom: true,
    };
    this.tools.push({
      tool,
      preference: {
        toolId: tool.id,
        pinned: false,
        hidden: false,
        channel: 'stable',
        autoUpdate: false,
        customArgs: [],
        localRepoPath: null,
        customEnv: [],
        keepVersionsOverride: null,
        cliAlias: null,
      },
      installations: [],
      activeInstallation: null,
      isRunning: false,
      runningPids: [],
      latestRelease: null,
      updateStatus: { status: 'unknown' },
      availableReleaseCount: 0,
      hasChecksum: false,
    });
    return structuredClone(tool);
  }

  override async deleteCustomTool(toolId: string): Promise<void> {
    this.tools = this.tools.filter((t) => t.tool.id !== toolId);
  }

  override async probeCustomToolGithub(owner: string, repo: string): Promise<CustomToolProposal> {
    const cleanName = repo
      .split(/[-_.]/)
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');
    return {
      owner,
      repo,
      name: cleanName,
      tagline: `GitHub-App ${owner}/${repo}`,
      assetPrefix: cleanName.replace(/ /g, '.'),
      macAppName: `${cleanName}.app`,
      detectedAssetCount: 3,
    };
  }

  override async exportCustomCatalogJson(): Promise<string> {
    const custom = this.tools.filter((t) => t.tool.isCustom).map((t) => t.tool);
    return JSON.stringify(custom, null, 2);
  }

  override async importCustomCatalogJson(rawJson: string): Promise<number> {
    const parsed = JSON.parse(rawJson) as CatalogTool[];
    return parsed.length;
  }

  override async checkSelfUpdate(): Promise<SelfUpdateInfo> {
    return {
      currentVersion: this.appInfo.version,
      latestVersion: null,
      updateAvailable: false,
      releaseNotesAst: [],
      assetName: null,
      assetDownloadUrl: null,
      assetSize: 0,
      checksumUrl: null,
      hasChecksum: false,
      releaseUrl: null,
    };
  }

  override async downloadSelfUpdate(): Promise<DownloadJob> {
    return this.enqueueDownload('tool-commander', '0.2.0', 'Tool.Commander_0.2.0.dmg');
  }

  override async collectDiagnostics(): Promise<SystemDiagnostics> {
    return {
      appVersion: this.appInfo.version,
      os: this.appInfo.os,
      arch: this.appInfo.arch,
      sqliteSchemaVersion: 6,
      dbSizeBytes: 65_536,
      githubRateLimit: this.rateLimit,
      githubTokenConfigured: this.tokenConfigured,
      managedPaths: [
        { label: 'App-Daten', path: this.appInfo.appDataDir, exists: true, writable: true },
        { label: 'Installationsordner', path: '/tmp/tc/apps', exists: true, writable: true },
      ],
      shellDirInPath: true,
      recentErrors: [],
    };
  }

  override async formatDiagnosticsMarkdown(anonymizeHome: boolean): Promise<string> {
    return `# Tool Commander – System-Diagnose\n\n- Version: v${this.appInfo.version}\n- Anonymisiert: ${anonymizeHome}`;
  }

  override async openLogsDir(): Promise<void> {
    return;
  }

  override async exportConfigDialog(): Promise<string | null> {
    return '/tmp/tool-commander-backup.json';
  }

  override async previewConfigImportDialog(): Promise<ConfigImportDialogSelection | null> {
    return {
      path: '/tmp/tool-commander-backup.json',
      preview: {
        schemaVersion: 1,
        exportedAt: '2026-12-07T12:00:00Z',
        appVersion: this.appInfo.version,
        toolPreferenceCount: 2,
        customToolCount: 1,
        projectRootCount: 1,
      },
    };
  }

  override async applyConfigImport(): Promise<ConfigImportResult> {
    return { importedPreferences: 2, importedCustomTools: 1, importedProjectRoots: 1 };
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

  override async onReleasesUpdated(
    handler: (summary: RefreshSummary) => void,
  ): Promise<UnlistenFn> {
    this.releasesListeners.add(handler);
    return () => {
      this.releasesListeners.delete(handler);
    };
  }

  override async onDownloadProgress(handler: (job: DownloadJob) => void): Promise<UnlistenFn> {
    this.downloadListeners.add(handler);
    return () => {
      this.downloadListeners.delete(handler);
    };
  }

  override async onInstallProgress(
    handler: (event: InstallProgressEvent) => void,
  ): Promise<UnlistenFn> {
    this.installListeners.add(handler);
    return () => {
      this.installListeners.delete(handler);
    };
  }

  override async onCatalogChanged(): Promise<UnlistenFn> {
    return () => {
      /* noop */
    };
  }

  private emitSettings(): void {
    for (const listener of this.settingsListeners) {
      listener({ ...this.settings });
    }
  }
}

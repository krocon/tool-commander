import { UnlistenFn } from '../backend/events';
import {
  ActivityEvent,
  AppInfo,
  AppSettings,
  SchedulerStatus,
  ShortcutStatus,
  WindowMode,
} from '../models/app.models';
import {
  CliInstallResult,
  DevWorkspaceBinding,
  DevWorkspaceInfo,
  ShellScriptsStatus,
  ShellSyncReport,
} from '../models/developer.models';
import {
  ConfigImportDialogSelection,
  ConfigImportMode,
  ConfigImportResult,
  SelfUpdateInfo,
  SystemDiagnostics,
} from '../models/diagnostics.models';
import { DownloadJob } from '../models/download.models';
import {
  BatchUpdateResult,
  InstallJobResult,
  InstallProgressEvent,
} from '../models/install.models';
import { ProjectEntry, ProjectRoot } from '../models/project.models';
import { RateLimitInfo, RefreshSummary, TokenStatus, ToolRelease } from '../models/release.models';
import {
  AddCustomToolInput,
  CleanupResult,
  CustomToolProposal,
  StorageBreakdown,
} from '../models/storage.models';
import { CatalogTool, LaunchResult, ToolOverview, ToolPreference } from '../models/tool.models';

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

  abstract refreshReleases(force?: boolean): Promise<RefreshSummary>;
  abstract listToolReleases(toolId: string): Promise<ToolRelease[]>;
  abstract getGithubRateLimit(): Promise<RateLimitInfo | null>;
  abstract getGithubTokenStatus(): Promise<TokenStatus>;
  abstract setGithubToken(token: string): Promise<TokenStatus>;
  abstract clearGithubToken(): Promise<TokenStatus>;

  abstract enqueueDownload(
    toolId: string,
    version: string,
    assetName?: string,
  ): Promise<DownloadJob>;
  abstract cancelDownload(jobId: string): Promise<void>;
  abstract retryDownload(jobId: string): Promise<DownloadJob>;
  abstract listDownloads(): Promise<DownloadJob[]>;
  abstract clearFinishedDownloads(): Promise<void>;

  abstract installTool(
    toolId: string,
    version?: string,
    makeActive?: boolean,
  ): Promise<InstallJobResult>;
  abstract updateTool(toolId: string): Promise<InstallJobResult>;
  abstract updateAllTools(): Promise<BatchUpdateResult>;
  abstract switchToolVersion(toolId: string, version: string): Promise<ToolOverview>;
  abstract uninstallTool(
    toolId: string,
    version?: string,
    removeAppData?: boolean,
  ): Promise<ToolOverview>;
  abstract syncExternalTool(toolId: string, externalPath: string): Promise<ToolOverview>;
  abstract removeExternalTool(toolId: string, externalPath: string): Promise<ToolOverview>;

  abstract listProjects(): Promise<ProjectEntry[]>;
  abstract rescanProjects(): Promise<ProjectEntry[]>;
  abstract openProject(path: string, toolId: string): Promise<LaunchResult>;
  abstract toggleProjectPin(path: string, pinned: boolean): Promise<void>;
  abstract setProjectPreferredTool(path: string, toolId: string): Promise<void>;
  abstract hideProject(path: string): Promise<void>;
  abstract revealProjectInFinder(path: string): Promise<void>;
  abstract listProjectRoots(): Promise<ProjectRoot[]>;
  abstract addProjectRoot(path: string, maxDepth?: number): Promise<ProjectRoot>;
  abstract removeProjectRoot(id: number): Promise<void>;
  abstract pickFolderDialog(): Promise<string | null>;

  abstract getShellScriptsStatus(): Promise<ShellScriptsStatus>;
  abstract configureShellScripts(
    enabled: boolean,
    dir?: string | null,
  ): Promise<ShellScriptsStatus>;
  abstract syncShellScripts(): Promise<ShellSyncReport>;
  abstract installDcCli(): Promise<CliInstallResult>;
  abstract scanDevWorkspaceBase(baseDir: string): Promise<DevWorkspaceBinding[]>;
  abstract listDevWorkspaces(): Promise<DevWorkspaceInfo[]>;
  abstract launchLocalDevBuild(toolId: string): Promise<LaunchResult>;

  abstract getSchedulerStatus(): Promise<SchedulerStatus>;
  abstract triggerSchedulerNow(): Promise<RefreshSummary>;
  abstract queryActivity(filter: {
    level?: string;
    toolId?: string;
    query?: string;
    limit?: number;
    offset?: number;
  }): Promise<ActivityEvent[]>;
  abstract clearActivityOlderThan(days: number): Promise<number>;
  abstract exportActivityJson(): Promise<string | null>;
  abstract sendTestNotification(): Promise<void>;

  abstract updateToolPreference(pref: ToolPreference): Promise<ToolOverview>;
  abstract openToolAppDataDir(toolId: string): Promise<void>;
  abstract analyzeStorage(): Promise<StorageBreakdown>;
  abstract clearDownloadCache(): Promise<CleanupResult>;
  abstract pruneInactiveVersions(toolId?: string): Promise<CleanupResult>;
  abstract addCustomTool(input: AddCustomToolInput): Promise<CatalogTool>;
  abstract deleteCustomTool(toolId: string): Promise<void>;
  abstract probeCustomToolGithub(owner: string, repo: string): Promise<CustomToolProposal>;
  abstract exportCustomCatalogJson(): Promise<string>;
  abstract importCustomCatalogJson(rawJson: string): Promise<number>;

  abstract checkSelfUpdate(): Promise<SelfUpdateInfo>;
  abstract downloadSelfUpdate(): Promise<DownloadJob>;
  abstract collectDiagnostics(): Promise<SystemDiagnostics>;
  abstract formatDiagnosticsMarkdown(anonymizeHome: boolean): Promise<string>;
  abstract openLogsDir(): Promise<void>;
  abstract exportConfigDialog(): Promise<string | null>;
  abstract previewConfigImportDialog(): Promise<ConfigImportDialogSelection | null>;
  abstract applyConfigImport(path: string, mode: ConfigImportMode): Promise<ConfigImportResult>;

  abstract onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn>;
  abstract onWindowVisibility(handler: (visible: boolean) => void): Promise<UnlistenFn>;
  abstract onTrayCheckUpdates(handler: () => void): Promise<UnlistenFn>;
  abstract onReleasesUpdated(handler: (summary: RefreshSummary) => void): Promise<UnlistenFn>;
  abstract onDownloadProgress(handler: (job: DownloadJob) => void): Promise<UnlistenFn>;
  abstract onInstallProgress(handler: (event: InstallProgressEvent) => void): Promise<UnlistenFn>;
  abstract onCatalogChanged(handler: () => void): Promise<UnlistenFn>;
}

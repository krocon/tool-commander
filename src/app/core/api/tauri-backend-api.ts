import { Injectable } from '@angular/core';

import { callBackend } from '../backend/call';
import { listenBackend, UnlistenFn } from '../backend/events';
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

  override listTools(): Promise<ToolOverview[]> {
    return callBackend<ToolOverview[]>('tools_list');
  }

  override rescanTools(): Promise<ToolOverview[]> {
    return callBackend<ToolOverview[]>('tools_rescan');
  }

  override launchTool(toolId: string, version?: string): Promise<LaunchResult> {
    return callBackend<LaunchResult>('tool_launch', { toolId, version: version ?? null });
  }

  override toggleToolPin(toolId: string, pinned: boolean): Promise<ToolOverview> {
    return callBackend<ToolOverview>('tool_toggle_pin', { toolId, pinned });
  }

  override revealToolLocation(toolId: string, version?: string): Promise<void> {
    return callBackend<void>('tool_reveal_location', { toolId, version: version ?? null });
  }

  override openToolRepo(toolId: string): Promise<void> {
    return callBackend<void>('tool_open_repo', { toolId });
  }

  override openExternalUrl(url: string): Promise<void> {
    return callBackend<void>('open_external_url', { url });
  }

  override refreshReleases(force = false): Promise<RefreshSummary> {
    return callBackend<RefreshSummary>('releases_refresh', { force });
  }

  override listToolReleases(toolId: string): Promise<ToolRelease[]> {
    return callBackend<ToolRelease[]>('tool_releases_list', { toolId });
  }

  override getGithubRateLimit(): Promise<RateLimitInfo | null> {
    return callBackend<RateLimitInfo | null>('github_rate_limit_get');
  }

  override getGithubTokenStatus(): Promise<TokenStatus> {
    return callBackend<TokenStatus>('github_token_status');
  }

  override setGithubToken(token: string): Promise<TokenStatus> {
    return callBackend<TokenStatus>('github_token_set', { token });
  }

  override clearGithubToken(): Promise<TokenStatus> {
    return callBackend<TokenStatus>('github_token_clear');
  }

  override enqueueDownload(
    toolId: string,
    version: string,
    assetName?: string,
  ): Promise<DownloadJob> {
    return callBackend<DownloadJob>('download_enqueue', {
      toolId,
      version,
      assetName: assetName ?? null,
    });
  }

  override cancelDownload(jobId: string): Promise<void> {
    return callBackend<void>('download_cancel', { jobId });
  }

  override retryDownload(jobId: string): Promise<DownloadJob> {
    return callBackend<DownloadJob>('download_retry', { jobId });
  }

  override listDownloads(): Promise<DownloadJob[]> {
    return callBackend<DownloadJob[]>('download_list');
  }

  override clearFinishedDownloads(): Promise<void> {
    return callBackend<void>('download_clear_finished');
  }

  override installTool(
    toolId: string,
    version?: string,
    makeActive = true,
  ): Promise<InstallJobResult> {
    return callBackend<InstallJobResult>('tool_install', {
      toolId,
      version: version ?? null,
      makeActive,
    });
  }

  override updateTool(toolId: string): Promise<InstallJobResult> {
    return callBackend<InstallJobResult>('tool_update', { toolId });
  }

  override updateAllTools(): Promise<BatchUpdateResult> {
    return callBackend<BatchUpdateResult>('tools_update_all');
  }

  override switchToolVersion(toolId: string, version: string): Promise<ToolOverview> {
    return callBackend<ToolOverview>('tool_switch_version', { toolId, version });
  }

  override uninstallTool(
    toolId: string,
    version?: string,
    removeAppData = false,
  ): Promise<ToolOverview> {
    return callBackend<ToolOverview>('tool_uninstall', {
      toolId,
      version: version ?? null,
      removeAppData,
    });
  }

  override syncExternalTool(toolId: string, externalPath: string): Promise<ToolOverview> {
    return callBackend<ToolOverview>('tool_sync_external', { toolId, externalPath });
  }

  override removeExternalTool(toolId: string, externalPath: string): Promise<ToolOverview> {
    return callBackend<ToolOverview>('tool_remove_external', { toolId, externalPath });
  }

  override listProjects(): Promise<ProjectEntry[]> {
    return callBackend<ProjectEntry[]>('projects_list');
  }

  override rescanProjects(): Promise<ProjectEntry[]> {
    return callBackend<ProjectEntry[]>('projects_rescan');
  }

  override openProject(path: string, toolId: string): Promise<LaunchResult> {
    return callBackend<LaunchResult>('project_open', { path, toolId });
  }

  override toggleProjectPin(path: string, pinned: boolean): Promise<void> {
    return callBackend<void>('project_toggle_pin', { path, pinned });
  }

  override setProjectPreferredTool(path: string, toolId: string): Promise<void> {
    return callBackend<void>('project_set_preferred_tool', { path, toolId });
  }

  override hideProject(path: string): Promise<void> {
    return callBackend<void>('project_hide', { path });
  }

  override revealProjectInFinder(path: string): Promise<void> {
    return callBackend<void>('project_reveal_in_finder', { path });
  }

  override listProjectRoots(): Promise<ProjectRoot[]> {
    return callBackend<ProjectRoot[]>('project_roots_list');
  }

  override addProjectRoot(path: string, maxDepth = 2): Promise<ProjectRoot> {
    return callBackend<ProjectRoot>('project_root_add', { path, maxDepth });
  }

  override removeProjectRoot(id: number): Promise<void> {
    return callBackend<void>('project_root_remove', { id });
  }

  override pickFolderDialog(): Promise<string | null> {
    return callBackend<string | null>('pick_folder_dialog');
  }

  override getShellScriptsStatus(): Promise<ShellScriptsStatus> {
    return callBackend<ShellScriptsStatus>('shell_scripts_status');
  }

  override configureShellScripts(
    enabled: boolean,
    dir?: string | null,
  ): Promise<ShellScriptsStatus> {
    return callBackend<ShellScriptsStatus>('shell_scripts_configure', {
      enabled,
      dir: dir ?? null,
    });
  }

  override syncShellScripts(): Promise<ShellSyncReport> {
    return callBackend<ShellSyncReport>('shell_scripts_sync');
  }

  override installDcCli(): Promise<CliInstallResult> {
    return callBackend<CliInstallResult>('dc_cli_install');
  }

  override scanDevWorkspaceBase(baseDir: string): Promise<DevWorkspaceBinding[]> {
    return callBackend<DevWorkspaceBinding[]>('dev_workspace_scan_base', { baseDir });
  }

  override listDevWorkspaces(): Promise<DevWorkspaceInfo[]> {
    return callBackend<DevWorkspaceInfo[]>('dev_workspace_list');
  }

  override launchLocalDevBuild(toolId: string): Promise<LaunchResult> {
    return callBackend<LaunchResult>('dev_workspace_launch_local', { toolId });
  }

  override getSchedulerStatus(): Promise<SchedulerStatus> {
    return callBackend<SchedulerStatus>('scheduler_status');
  }

  override triggerSchedulerNow(): Promise<RefreshSummary> {
    return callBackend<RefreshSummary>('scheduler_trigger_now');
  }

  override queryActivity(filter: {
    level?: string;
    toolId?: string;
    query?: string;
    limit?: number;
    offset?: number;
  }): Promise<ActivityEvent[]> {
    return callBackend<ActivityEvent[]>('activity_query', {
      level: filter.level ?? null,
      toolId: filter.toolId ?? null,
      query: filter.query ?? null,
      limit: filter.limit ?? 200,
      offset: filter.offset ?? 0,
    });
  }

  override clearActivityOlderThan(days: number): Promise<number> {
    return callBackend<number>('activity_clear_older_than', { days });
  }

  override exportActivityJson(): Promise<string | null> {
    return callBackend<string | null>('activity_export_json');
  }

  override sendTestNotification(): Promise<void> {
    return callBackend<void>('notification_send_test');
  }

  override updateToolPreference(pref: ToolPreference): Promise<ToolOverview> {
    return callBackend<ToolOverview>('tool_preference_update', { pref });
  }

  override openToolAppDataDir(toolId: string): Promise<void> {
    return callBackend<void>('tool_open_app_data_dir', { toolId });
  }

  override analyzeStorage(): Promise<StorageBreakdown> {
    return callBackend<StorageBreakdown>('storage_analyze');
  }

  override clearDownloadCache(): Promise<CleanupResult> {
    return callBackend<CleanupResult>('storage_clear_cache');
  }

  override pruneInactiveVersions(toolId?: string): Promise<CleanupResult> {
    return callBackend<CleanupResult>('storage_prune_inactive', { toolId: toolId ?? null });
  }

  override addCustomTool(input: AddCustomToolInput): Promise<CatalogTool> {
    return callBackend<CatalogTool>('custom_tool_add', {
      owner: input.owner,
      repo: input.repo,
      name: input.name,
      tagline: input.tagline,
      category: input.category,
      assetPrefix: input.assetPrefix,
      macAppName: input.macAppName,
    });
  }

  override deleteCustomTool(toolId: string): Promise<void> {
    return callBackend<void>('custom_tool_delete', { toolId });
  }

  override probeCustomToolGithub(owner: string, repo: string): Promise<CustomToolProposal> {
    return callBackend<CustomToolProposal>('custom_tool_probe_github', { owner, repo });
  }

  override exportCustomCatalogJson(): Promise<string> {
    return callBackend<string>('catalog_export_custom_json');
  }

  override importCustomCatalogJson(rawJson: string): Promise<number> {
    return callBackend<number>('catalog_import_custom_json', { rawJson });
  }

  override checkSelfUpdate(): Promise<SelfUpdateInfo> {
    return callBackend<SelfUpdateInfo>('self_update_check');
  }

  override downloadSelfUpdate(): Promise<DownloadJob> {
    return callBackend<DownloadJob>('self_update_download');
  }

  override collectDiagnostics(): Promise<SystemDiagnostics> {
    return callBackend<SystemDiagnostics>('diagnostics_collect');
  }

  override formatDiagnosticsMarkdown(anonymizeHome: boolean): Promise<string> {
    return callBackend<string>('diagnostics_format_markdown', { anonymizeHome });
  }

  override openLogsDir(): Promise<void> {
    return callBackend<void>('diagnostics_open_logs_dir');
  }

  override exportConfigDialog(): Promise<string | null> {
    return callBackend<string | null>('config_export_dialog');
  }

  override previewConfigImportDialog(): Promise<ConfigImportDialogSelection | null> {
    return callBackend<ConfigImportDialogSelection | null>('config_import_preview_dialog');
  }

  override applyConfigImport(path: string, mode: ConfigImportMode): Promise<ConfigImportResult> {
    return callBackend<ConfigImportResult>('config_import_apply', { path, mode });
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

  override onReleasesUpdated(handler: (summary: RefreshSummary) => void): Promise<UnlistenFn> {
    return listenBackend<RefreshSummary>('releases://updated', handler);
  }

  override onDownloadProgress(handler: (job: DownloadJob) => void): Promise<UnlistenFn> {
    return listenBackend<DownloadJob>('downloads://progress', handler);
  }

  override onInstallProgress(handler: (event: InstallProgressEvent) => void): Promise<UnlistenFn> {
    return listenBackend<InstallProgressEvent>('install://progress', handler);
  }

  override onCatalogChanged(handler: () => void): Promise<UnlistenFn> {
    return listenBackend<void>('catalog://changed', () => handler());
  }
}

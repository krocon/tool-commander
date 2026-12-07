import { ActivityEvent } from './app.models';
import { MarkdownBlock, RateLimitInfo } from './release.models';

export interface SelfUpdateInfo {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseNotesAst: MarkdownBlock[];
  assetName: string | null;
  assetDownloadUrl: string | null;
  assetSize: number;
  checksumUrl: string | null;
  hasChecksum: boolean;
  releaseUrl: string | null;
}

export interface ManagedPathHealth {
  label: string;
  path: string;
  exists: boolean;
  writable: boolean;
}

export interface SystemDiagnostics {
  appVersion: string;
  os: string;
  arch: string;
  sqliteSchemaVersion: number;
  dbSizeBytes: number;
  githubRateLimit: RateLimitInfo | null;
  githubTokenConfigured: boolean;
  managedPaths: ManagedPathHealth[];
  shellDirInPath: boolean;
  recentErrors: ActivityEvent[];
}

export type ConfigImportMode = 'merge' | 'replace';

export interface ConfigImportPreview {
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  toolPreferenceCount: number;
  customToolCount: number;
  projectRootCount: number;
}

export interface ConfigImportDialogSelection {
  path: string;
  preview: ConfigImportPreview;
}

export interface ConfigImportResult {
  importedPreferences: number;
  importedCustomTools: number;
  importedProjectRoots: number;
}

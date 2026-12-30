import { ToolRelease, UpdateStatus } from './release.models';

export type ToolCategory =
  'ide' | 'diagnostics' | 'database' | 'design' | 'network' | 'files' | 'media';
export type ReleaseChannel = 'stable' | 'prerelease';
export type InstallSource = 'managed' | 'external';

export interface CatalogTool {
  id: string;
  name: string;
  tagline: string;
  taglineI18n?: Partial<Record<string, string>>;
  description: string;
  descriptionI18n?: Partial<Record<string, string>>;
  category: ToolCategory;
  githubOwner: string;
  githubRepo: string;
  bundleIdentifier: string;
  macAppName: string;
  windowsExeNames: string[];
  linuxBinaryNames: string[];
  assetPrefixes: string[];
  iconKey: string;
  appDataDirNames: string[];
  defaultCliAlias: string;
  defaultLocalRepoPath: string | null;
  parentToolId: string | null;
  supportsCliOpenPath: boolean;
  isCustom?: boolean;
}

export interface ToolPreference {
  toolId: string;
  pinned: boolean;
  hidden: boolean;
  channel: ReleaseChannel;
  autoUpdate: boolean;
  customArgs: string[];
  localRepoPath: string | null;
  customEnv?: [string, string][];
  keepVersionsOverride?: number | null;
  cliAlias?: string | null;
}

export interface InstalledVersion {
  toolId: string;
  version: string;
  installPath: string;
  executablePath: string;
  source: InstallSource;
  isActive: boolean;
  installedAt: string;
  sizeBytes: number;
  sha256: string | null;
  codeSigned?: boolean | null;
}

export interface ToolOverview {
  tool: CatalogTool;
  preference: ToolPreference;
  installations: InstalledVersion[];
  activeInstallation: InstalledVersion | null;
  isRunning: boolean;
  runningPids: number[];
  latestRelease: ToolRelease | null;
  updateStatus: UpdateStatus;
  availableReleaseCount: number;
  hasChecksum: boolean;
}

export interface LaunchResult {
  toolId: string;
  launchedPath: string;
  pid: number | null;
}

export function localizedToolTagline(tool: CatalogTool, locale: string): string {
  const translated = tool.taglineI18n?.[locale]?.trim() || tool.taglineI18n?.['en']?.trim();
  return translated || tool.tagline;
}

export function localizedToolDescription(tool: CatalogTool, locale: string): string {
  const translated = tool.descriptionI18n?.[locale]?.trim() || tool.descriptionI18n?.['en']?.trim();
  return translated || tool.description;
}

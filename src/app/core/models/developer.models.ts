export interface ShellScriptConflict {
  alias: string;
  existingPath: string;
}

export interface ShellSyncReport {
  written: string[];
  removed: string[];
  conflicts: ShellScriptConflict[];
}

export interface ShellScriptsStatus {
  enabled: boolean;
  dir: string;
  exists: boolean;
  writable: boolean;
  inPath: boolean;
  shellHint: string;
  managedScripts: string[];
  dcCliInstalled: boolean;
}

export interface CliInstallResult {
  binaryPath: string;
  version: string;
}

export interface DevWorkspaceInfo {
  toolId: string;
  repoPath: string;
  branch: string | null;
  localVersion: string | null;
  localBundlePath: string | null;
  localAheadOfRelease: boolean;
}

export interface DevWorkspaceBinding {
  toolId: string;
  repoPath: string;
}

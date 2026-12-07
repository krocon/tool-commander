export type InstallPhase =
  'downloading' | 'verifying' | 'extracting' | 'installing' | 'activating' | 'completed' | 'failed';

export interface InstallProgressEvent {
  toolId: string;
  version: string;
  phase: InstallPhase;
  message: string;
}

export interface InstallJobResult {
  toolId: string;
  version: string;
  installPath: string;
  executablePath: string;
  sha256: string | null;
  activated: boolean;
}

export interface BatchUpdateItem {
  toolId: string;
  toolName: string;
  version: string | null;
  reason: string | null;
}

export interface BatchUpdateResult {
  updated: BatchUpdateItem[];
  skippedRunning: BatchUpdateItem[];
  failed: BatchUpdateItem[];
}

export interface ToolStorageUsage {
  toolId: string;
  toolName: string;
  activeBytes: number;
  inactiveBytes: number;
  inactiveVersionCount: number;
  appDataBytes: number;
}

export interface StorageBreakdown {
  downloadCacheBytes: number;
  downloadCacheFileCount: number;
  activeAppsBytes: number;
  inactiveVersionsBytes: number;
  totalManagedBytes: number;
  perTool: ToolStorageUsage[];
}

export interface CleanupResult {
  removedItems: number;
  freedBytes: number;
}

export interface CustomToolProposal {
  owner: string;
  repo: string;
  name: string;
  tagline: string;
  assetPrefix: string;
  macAppName: string;
  detectedAssetCount: number;
}

export interface AddCustomToolInput {
  owner: string;
  repo: string;
  name: string;
  tagline: string;
  category: 'ide' | 'diagnostics' | 'database' | 'design' | 'network' | 'files' | 'media';
  assetPrefix: string;
  macAppName: string;
}

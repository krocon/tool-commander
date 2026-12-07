import { StorageBreakdown } from '../../core/models/storage.models';

export interface StorageShare {
  activePercent: number;
  inactivePercent: number;
  cachePercent: number;
}

const BLOCKED_ENV_KEYS = new Set([
  'LD_PRELOAD',
  'LD_LIBRARY_PATH',
  'DYLD_INSERT_LIBRARIES',
  'DYLD_LIBRARY_PATH',
  'DYLD_FRAMEWORK_PATH',
  'DYLD_FALLBACK_LIBRARY_PATH',
]);

export function computeStorageShares(breakdown: StorageBreakdown): StorageShare {
  const total = breakdown.totalManagedBytes;
  if (total <= 0) {
    return { activePercent: 0, inactivePercent: 0, cachePercent: 0 };
  }
  return {
    activePercent: Math.round((breakdown.activeAppsBytes / total) * 100),
    inactivePercent: Math.round((breakdown.inactiveVersionsBytes / total) * 100),
    cachePercent: Math.round((breakdown.downloadCacheBytes / total) * 100),
  };
}

export function validateEnvEntry(key: string, value: string): string | null {
  const trimmedKey = key.trim();
  if (!trimmedKey) {
    return 'Variablenname darf nicht leer sein.';
  }
  if (BLOCKED_ENV_KEYS.has(trimmedKey.toUpperCase())) {
    return `„${trimmedKey}“ ist aus Sicherheitsgründen blockiert.`;
  }
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(trimmedKey)) {
    return `Ungültiger Variablenname: „${trimmedKey}“.`;
  }
  if (value.includes('\0') || value.length > 1024) {
    return 'Ungültiger Variablenwert.';
  }
  return null;
}

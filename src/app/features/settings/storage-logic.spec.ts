import { describe, expect, it } from 'vitest';

import { StorageBreakdown } from '../../core/models/storage.models';
import { computeStorageShares, validateEnvEntry } from './storage-logic';

describe('storage-logic', () => {
  it('computes storage percentage shares cleanly', () => {
    const breakdown: StorageBreakdown = {
      downloadCacheBytes: 25,
      downloadCacheFileCount: 1,
      activeAppsBytes: 50,
      inactiveVersionsBytes: 25,
      totalManagedBytes: 100,
      perTool: [],
    };
    expect(computeStorageShares(breakdown)).toEqual({
      activePercent: 50,
      inactivePercent: 25,
      cachePercent: 25,
    });
    expect(
      computeStorageShares({
        ...breakdown,
        totalManagedBytes: 0,
      }),
    ).toEqual({ activePercent: 0, inactivePercent: 0, cachePercent: 0 });
  });

  it('rejects blocked loader env vars and accepts safe ones', () => {
    expect(validateEnvEntry('DYLD_INSERT_LIBRARIES', '/tmp/x.dylib')).toContain('blockiert');
    expect(validateEnvEntry('LD_PRELOAD', '/tmp/x.so')).toContain('blockiert');
    expect(validateEnvEntry('123INVALID', '1')).toContain('Ungültiger');
    expect(validateEnvEntry('RUST_LOG', 'debug')).toBeNull();
  });
});

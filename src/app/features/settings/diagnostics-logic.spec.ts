import { describe, expect, it } from 'vitest';

import { SelfUpdateInfo, SystemDiagnostics } from '../../core/models/diagnostics.models';
import { buildDiagnosticRows, shouldShowSelfUpdateBanner } from './diagnostics-logic';

describe('diagnostics-logic', () => {
  it('shows self-update banner only when newer and not dismissed', () => {
    const info: SelfUpdateInfo = {
      currentVersion: '0.1.0',
      latestVersion: '0.2.0',
      updateAvailable: true,
      releaseNotesAst: [],
      assetName: null,
      assetDownloadUrl: null,
      assetSize: 0,
      checksumUrl: null,
      hasChecksum: true,
      releaseUrl: null,
    };
    expect(shouldShowSelfUpdateBanner(info, null)).toBe(true);
    expect(shouldShowSelfUpdateBanner(info, '0.2.0')).toBe(false);
    expect(shouldShowSelfUpdateBanner({ ...info, updateAvailable: false }, null)).toBe(false);
  });

  it('computes diagnostic traffic-light severities accurately', () => {
    const diag: SystemDiagnostics = {
      appVersion: '0.1.0',
      os: 'macos',
      arch: 'aarch64',
      sqliteSchemaVersion: 6,
      dbSizeBytes: 32_768,
      githubRateLimit: {
        limitTotal: 60,
        remaining: 3,
        resetAt: '2026-12-07T15:00:00Z',
        authenticated: false,
      },
      githubTokenConfigured: false,
      managedPaths: [{ label: 'App', path: '/tmp', exists: true, writable: false }],
      shellDirInPath: false,
      recentErrors: [],
    };
    const rows = buildDiagnosticRows(diag);
    expect(rows.find((r) => r.label.includes('Schreibrechte'))?.severity).toBe('error');
    expect(rows.find((r) => r.label.includes('Rate-Limit'))?.severity).toBe('error');
    expect(rows.find((r) => r.label.includes('PATH'))?.severity).toBe('warn');
  });
});

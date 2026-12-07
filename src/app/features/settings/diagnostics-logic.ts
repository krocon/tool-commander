import { SelfUpdateInfo, SystemDiagnostics } from '../../core/models/diagnostics.models';

export type HealthSeverity = 'ok' | 'warn' | 'error';

export interface DiagnosticCheckRow {
  label: string;
  value: string;
  severity: HealthSeverity;
}

export function shouldShowSelfUpdateBanner(
  info: SelfUpdateInfo | null,
  dismissedVersion: string | null,
): boolean {
  if (!info || !info.updateAvailable || !info.latestVersion) {
    return false;
  }
  return info.latestVersion !== dismissedVersion;
}

export function buildDiagnosticRows(diag: SystemDiagnostics): DiagnosticCheckRow[] {
  const allWritable = diag.managedPaths.every((p) => p.writable);
  const rl = diag.githubRateLimit;
  const rlSeverity: HealthSeverity = !rl
    ? 'ok'
    : rl.remaining <= 5
      ? 'error'
      : rl.remaining <= 15
        ? 'warn'
        : 'ok';

  return [
    {
      label: 'SQLite-Datenbank',
      value: `Schema v${diag.sqliteSchemaVersion} (${Math.round(diag.dbSizeBytes / 1024)} KB)`,
      severity: 'ok',
    },
    {
      label: 'Schreibrechte verwaltete Ordner',
      value: allWritable ? 'Alle schreibbar' : 'Eingeschränkt',
      severity: allWritable ? 'ok' : 'error',
    },
    {
      label: 'GitHub-Schlüsselbund',
      value: diag.githubTokenConfigured ? 'PAT hinterlegt' : 'Anonym (60 req/h)',
      severity: 'ok',
    },
    {
      label: 'GitHub-API-Rate-Limit',
      value: rl ? `${rl.remaining} / ${rl.limitTotal}` : 'Noch nicht abgefragt',
      severity: rlSeverity,
    },
    {
      label: 'Shell-Scripts im PATH',
      value: diag.shellDirInPath ? 'Konfiguriert' : 'Nicht im PATH',
      severity: diag.shellDirInPath ? 'ok' : 'warn',
    },
  ];
}

import { DownloadJob } from '../../core/models/download.models';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return idx === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${units[idx]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) {
    return '–';
  }
  return `${formatBytes(bytesPerSec)}/s`;
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return '–';
  }
  if (seconds < 60) {
    return `${Math.round(seconds)} s`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}m ${secs}s`;
}

export function calcProgressPercent(
  job: Pick<DownloadJob, 'downloadedBytes' | 'expectedSize'>,
): number | null {
  if (job.expectedSize <= 0) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round((job.downloadedBytes / job.expectedSize) * 100)));
}

export function isActiveDownload(job: DownloadJob): boolean {
  return job.status === 'queued' || job.status === 'downloading' || job.status === 'verifying';
}

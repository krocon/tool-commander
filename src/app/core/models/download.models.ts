export type DownloadStatus =
  'queued' | 'downloading' | 'verifying' | 'completed' | 'failed' | 'cancelled';

export type VerificationStatus =
  | { state: 'pending' }
  | { state: 'verified'; sha256: string }
  | { state: 'unverified'; sha256: string }
  | { state: 'mismatch'; expected: string; actual: string };

export interface DownloadJob {
  id: string;
  toolId: string;
  version: string;
  assetName: string;
  url: string;
  checksumUrl: string | null;
  expectedSize: number;
  downloadedBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  status: DownloadStatus;
  verification: VerificationStatus;
  cachedPath: string | null;
  error: string | null;
}

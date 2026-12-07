export type AssetKind =
  | 'macAppTarGz'
  | 'macAppZip'
  | 'macDmg'
  | 'winNsis'
  | 'winMsi'
  | 'linuxAppImage'
  | 'linuxDeb'
  | 'linuxRpm'
  | 'checksum'
  | 'cliArchive'
  | 'other';

export type CompatibilityStatus = 'compatible' | 'unsupportedPlatform' | 'noAssets';

export interface ReleaseAsset {
  name: string;
  size: number;
  downloadUrl: string;
  kind: AssetKind;
}

export interface MatchedReleaseAssets {
  primaryAsset: ReleaseAsset | null;
  alternativeAssets: ReleaseAsset[];
  checksumAsset: ReleaseAsset | null;
  cliAsset: ReleaseAsset | null;
  compatibilityStatus: CompatibilityStatus;
}

export type MarkdownInline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'emphasis'; text: string }
  | { kind: 'code'; code: string }
  | { kind: 'link'; text: string; href: string };

export type MarkdownBlock =
  | { kind: 'heading'; level: number; inlines: MarkdownInline[] }
  | { kind: 'paragraph'; inlines: MarkdownInline[] }
  | { kind: 'list'; ordered: boolean; items: MarkdownInline[][] }
  | { kind: 'codeBlock'; language: string | null; code: string }
  | { kind: 'quote'; inlines: MarkdownInline[] };

export interface ToolRelease {
  tagName: string;
  version: string;
  title: string;
  publishedAt: string | null;
  htmlUrl: string;
  isPrerelease: boolean;
  assets: MatchedReleaseAssets;
  releaseNotesAst: MarkdownBlock[];
}

export type UpdateStatus =
  | { status: 'upToDate' }
  | { status: 'updateAvailable'; current: string; latest: string }
  | { status: 'notInstalled'; latest: string }
  | { status: 'noReleasePublished' }
  | { status: 'unknown' };

export interface RateLimitInfo {
  limitTotal: number;
  remaining: number;
  resetAt: string;
  authenticated: boolean;
}

export interface TokenStatus {
  configured: boolean;
  rateLimit: RateLimitInfo | null;
}

export interface RefreshSummary {
  checkedRepos: number;
  updatedRepos: number;
  cachedRepos: number;
  updatesAvailable: number;
  errors: string[];
  checkedAt: string;
}

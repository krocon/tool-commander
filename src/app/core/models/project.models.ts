export type ProjectKind = 'workspace' | 'gitRepo' | 'file' | 'iconBundle' | 'folder';

export interface ProjectRoot {
  id: number;
  path: string;
  maxDepth: number;
  enabled: boolean;
  createdAt: string;
}

export interface ProjectEntry {
  path: string;
  name: string;
  kind: ProjectKind;
  gitBranch: string | null;
  sourceToolIds: string[];
  defaultToolId: string;
  pinned: boolean;
  lastAccessedAt: string | null;
}

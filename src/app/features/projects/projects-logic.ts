import { ProjectEntry } from '../../core/models/project.models';

export type ProjectFilterMode = 'all' | 'pinned' | 'git';

export function shortenHomePath(path: string): string {
  const macMatch = path.match(/^\/Users\/[^/]+(\/.*)?$/);
  if (macMatch) {
    return `~${macMatch[1] ?? ''}`;
  }
  const linuxMatch = path.match(/^\/home\/[^/]+(\/.*)?$/);
  if (linuxMatch) {
    return `~${linuxMatch[1] ?? ''}`;
  }
  return path;
}

export function filterProjects(
  entries: readonly ProjectEntry[],
  query: string,
  mode: ProjectFilterMode,
): ProjectEntry[] {
  const needle = query.trim().toLowerCase();
  return entries
    .filter((item) => {
      if (mode === 'pinned' && !item.pinned) {
        return false;
      }
      if (mode === 'git' && item.kind !== 'gitRepo') {
        return false;
      }
      if (!needle) {
        return true;
      }
      const haystack = [item.name, item.path, item.gitBranch ?? '', item.defaultToolId]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      return a.name.localeCompare(b.name, 'de');
    });
}

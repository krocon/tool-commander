import {
  InstalledVersion,
  ToolCategory,
  ToolOverview,
  localizedToolDescription,
  localizedToolTagline,
} from '../../core/models/tool.models';

export type CategoryFilter = 'all' | ToolCategory;

export interface CategoryOption {
  id: CategoryFilter;
  label: string;
}

export const CATEGORY_OPTIONS: readonly CategoryOption[] = [
  { id: 'all', label: 'Alle' },
  { id: 'ide', label: 'IDE & Code' },
  { id: 'files', label: 'Dateien & Editor' },
  { id: 'database', label: 'Datenbanken' },
  { id: 'diagnostics', label: 'Logs' },
  { id: 'design', label: 'Design' },
  { id: 'network', label: 'Netzwerk' },
  { id: 'media', label: 'Medien' },
];

export function categoryLabel(category: ToolCategory): string {
  return CATEGORY_OPTIONS.find((c) => c.id === category)?.label ?? category;
}

export interface GroupedTools {
  installed: ToolOverview[];
  available: ToolOverview[];
  flat: ToolOverview[];
}

export const CANONICAL_TOOL_ORDER: readonly string[] = [
  'dev-commander',
  'dev-commander-super-editor',
  'dev-commander-file-compare',
  'dev-commander-git-browser',
  'dev-commander-shell',
  'log-commander',
  'schema-commander',
  'color-commander',
  'screenshot-commander',
  'app-iconic',
  'network-commander',
  'files-and-folders',
  'editlicious',
  'task-commander',
  'comic-commander',
  'flac-commander',
  'photo-commander',
];

function toolOrderRank(toolId: string): number {
  const idx = CANONICAL_TOOL_ORDER.indexOf(toolId);
  return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
}

export function filterAndGroupTools(
  tools: readonly ToolOverview[],
  options: {
    query: string;
    category: CategoryFilter;
    showCompanions: boolean;
    locale?: string;
    categoryLabelFn?: (category: ToolCategory) => string;
  },
): GroupedTools {
  const needle = options.query.trim().toLowerCase();
  const locale = options.locale ?? 'de';
  const resolveCategoryLabel = options.categoryLabelFn ?? categoryLabel;

  const visible = tools.filter((entry) => {
    if (entry.preference.hidden) {
      return false;
    }
    if (!options.showCompanions && entry.tool.parentToolId !== null) {
      return false;
    }
    if (options.category !== 'all' && entry.tool.category !== options.category) {
      return false;
    }
    if (!needle) {
      return true;
    }
    const haystack = [
      entry.tool.name,
      entry.tool.tagline,
      localizedToolTagline(entry.tool, locale),
      entry.tool.description,
      localizedToolDescription(entry.tool, locale),
      entry.tool.githubRepo,
      entry.tool.defaultCliAlias,
      resolveCategoryLabel(entry.tool.category),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });

  const sortTools = (a: ToolOverview, b: ToolOverview): number => {
    if (a.preference.pinned !== b.preference.pinned) {
      return a.preference.pinned ? -1 : 1;
    }
    const rankDiff = toolOrderRank(a.tool.id) - toolOrderRank(b.tool.id);
    if (rankDiff !== 0) {
      return rankDiff;
    }
    return a.tool.name.localeCompare(b.tool.name, locale);
  };

  const installed = visible.filter((t) => t.activeInstallation !== null).sort(sortTools);
  const available = visible.filter((t) => t.activeInstallation === null).sort(sortTools);

  return {
    installed,
    available,
    flat: [...installed, ...available],
  };
}

/**
 * Returns true when an external installation (e.g. an older or unsigned `.app` in `/Applications`)
 * conflicts with the active managed installation. On macOS, a stale external copy with the same
 * bundle identifier hijacks LaunchServices and System Settings ("Quit & Reopen" / Full Disk Access).
 */
export function isExternalConflicting(
  ext: InstalledVersion,
  active: InstalledVersion | null,
): boolean {
  if (ext.source !== 'external' || !active || active.source !== 'managed') {
    return false;
  }
  if (ext.version !== active.version) {
    return true;
  }
  return active.codeSigned === true && ext.codeSigned === false;
}

export function findConflictingExternalInstallations(overview: ToolOverview): InstalledVersion[] {
  return overview.installations.filter((inst) =>
    isExternalConflicting(inst, overview.activeInstallation),
  );
}

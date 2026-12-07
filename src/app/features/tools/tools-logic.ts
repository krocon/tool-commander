import { ToolCategory, ToolOverview } from '../../core/models/tool.models';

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
];

export function categoryLabel(category: ToolCategory): string {
  return CATEGORY_OPTIONS.find((c) => c.id === category)?.label ?? category;
}

export interface GroupedTools {
  installed: ToolOverview[];
  available: ToolOverview[];
  flat: ToolOverview[];
}

export function filterAndGroupTools(
  tools: readonly ToolOverview[],
  options: {
    query: string;
    category: CategoryFilter;
    showCompanions: boolean;
  },
): GroupedTools {
  const needle = options.query.trim().toLowerCase();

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
      entry.tool.description,
      entry.tool.githubRepo,
      entry.tool.defaultCliAlias,
      categoryLabel(entry.tool.category),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });

  const sortTools = (a: ToolOverview, b: ToolOverview): number => {
    if (a.preference.pinned !== b.preference.pinned) {
      return a.preference.pinned ? -1 : 1;
    }
    return a.tool.name.localeCompare(b.tool.name, 'de');
  };

  const installed = visible.filter((t) => t.activeInstallation !== null).sort(sortTools);
  const available = visible.filter((t) => t.activeInstallation === null).sort(sortTools);

  return {
    installed,
    available,
    flat: [...installed, ...available],
  };
}

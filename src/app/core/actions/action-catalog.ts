export type ActionId =
  | 'NAV_TOOLS'
  | 'NAV_PROJECTS'
  | 'NAV_ACTIVITY'
  | 'NAV_SETTINGS'
  | 'FOCUS_SEARCH'
  | 'TOGGLE_THEME'
  | 'OPEN_THEME_PICKER'
  | 'TOGGLE_WINDOW_MODE'
  | 'HIDE_POPOVER'
  | 'REFRESH_ALL';

export interface ActionDefinition {
  id: ActionId;
  label: string;
  shortcutLabel?: string;
}

export const ACTION_CATALOG: readonly ActionDefinition[] = [
  { id: 'NAV_TOOLS', label: 'Zu Tools wechseln', shortcutLabel: '⌘1 / Ctrl+1' },
  { id: 'NAV_PROJECTS', label: 'Zu Projekten wechseln', shortcutLabel: '⌘2 / Ctrl+2' },
  { id: 'NAV_ACTIVITY', label: 'Zu Aktivitäten wechseln', shortcutLabel: '⌘3 / Ctrl+3' },
  { id: 'NAV_SETTINGS', label: 'Einstellungen öffnen', shortcutLabel: '⌘, / Ctrl+,' },
  { id: 'FOCUS_SEARCH', label: 'Suche fokussieren', shortcutLabel: '⌘K / Ctrl+K' },
  { id: 'TOGGLE_THEME', label: 'Farbschema wechseln' },
  {
    id: 'OPEN_THEME_PICKER',
    label: 'Farbschema-Auswahl öffnen',
    shortcutLabel: '⌘⇧T / Ctrl+Shift+T',
  },
  { id: 'TOGGLE_WINDOW_MODE', label: 'Popover / Vollfenster wechseln' },
  { id: 'HIDE_POPOVER', label: 'Popover ausblenden', shortcutLabel: 'Esc' },
  { id: 'REFRESH_ALL', label: 'Neu laden / prüfen', shortcutLabel: '⌘R / Ctrl+R' },
];

import { ActionId } from './action-catalog';

export interface KeyBinding {
  action: ActionId;
  key: string;
  mod: boolean;
  shift?: boolean;
}

export const DEFAULT_KEYMAP: readonly KeyBinding[] = [
  { action: 'NAV_TOOLS', key: '1', mod: true },
  { action: 'NAV_PROJECTS', key: '2', mod: true },
  { action: 'NAV_ACTIVITY', key: '3', mod: true },
  { action: 'NAV_SETTINGS', key: ',', mod: true },
  { action: 'FOCUS_SEARCH', key: 'k', mod: true },
  { action: 'REFRESH_ALL', key: 'r', mod: true },
  { action: 'OPEN_THEME_PICKER', key: 't', mod: true, shift: true },
  { action: 'HIDE_POPOVER', key: 'escape', mod: false },
];

export function matchKeyBinding(event: KeyboardEvent): ActionId | null {
  const modPressed = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();

  for (const binding of DEFAULT_KEYMAP) {
    if (
      binding.key === key &&
      binding.mod === modPressed &&
      Boolean(binding.shift) === event.shiftKey &&
      !event.altKey
    ) {
      return binding.action;
    }
  }
  return null;
}

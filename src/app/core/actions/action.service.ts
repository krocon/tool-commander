import { DestroyRef, Injectable, inject } from '@angular/core';

import { ActionId } from './action-catalog';
import { matchKeyBinding } from './keymap';

export type ActionHandler = () => void | Promise<void>;

@Injectable({ providedIn: 'root' })
export class ActionService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly handlers = new Map<ActionId, ActionHandler>();

  constructor() {
    if (typeof window !== 'undefined') {
      const listener = (event: KeyboardEvent) => {
        const action = matchKeyBinding(event);
        if (!action) {
          return;
        }
        const handler = this.handlers.get(action);
        if (!handler) {
          return;
        }
        event.preventDefault();
        void handler();
      };
      window.addEventListener('keydown', listener);
      this.destroyRef.onDestroy(() => window.removeEventListener('keydown', listener));
    }
  }

  register(action: ActionId, handler: ActionHandler): () => void {
    this.handlers.set(action, handler);
    return () => {
      if (this.handlers.get(action) === handler) {
        this.handlers.delete(action);
      }
    };
  }

  trigger(action: ActionId): boolean {
    const handler = this.handlers.get(action);
    if (!handler) {
      return false;
    }
    void handler();
    return true;
  }
}

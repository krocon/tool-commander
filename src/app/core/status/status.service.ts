import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import {
  StatusKind,
  StatusLifetime,
  StatusMessage,
  autoDismissMs,
  isAssertive,
} from './status-logic';

export interface StatusOptions {
  /** Only for `info`: `short` (default), `long` or `sticky`. */
  lifetime?: StatusLifetime;
  /** Tag for `clearSource`, e.g. the name of a background reload. */
  source?: string;
}

/**
 * The one message of the status line at the bottom of the window. Every page reports here instead of
 * inserting a banner above its content, so nothing moves when a message comes or goes.
 */
@Injectable({ providedIn: 'root' })
export class StatusService {
  private readonly current = signal<StatusMessage | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 1;

  readonly message = this.current.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  /** A confirmation. Hides itself after 12 s (`short`) or 20 s (`long`) unless `sticky`. */
  info(text: string, options: StatusOptions = {}): void {
    this.show('info', text, options.lifetime ?? 'short', options.source);
  }

  /** Something the user should look at. Stays until replaced or closed. */
  warn(text: string, options: Pick<StatusOptions, 'source'> = {}): void {
    this.show('warning', text, 'sticky', options.source);
  }

  /** A failure. Stays until replaced or closed. */
  error(text: string, options: Pick<StatusOptions, 'source'> = {}): void {
    this.show('error', text, 'sticky', options.source);
  }

  /** Empties the status line, e.g. when the user starts the next action or closes the message. */
  clear(): void {
    this.stopTimer();
    this.current.set(null);
  }

  /** Empties the status line only if the message came from `source` (background reloads). */
  clearSource(source: string): void {
    if (this.current()?.source === source) {
      this.clear();
    }
  }

  private show(
    kind: StatusKind,
    text: string,
    lifetime: StatusLifetime,
    source: string | undefined,
  ): void {
    this.stopTimer();
    const message: StatusMessage = {
      id: this.nextId++,
      kind,
      text,
      lifetime: isAssertive(kind) ? 'sticky' : lifetime,
      source: source ?? null,
    };
    this.current.set(message);

    const delay = autoDismissMs(kind, lifetime);
    if (delay !== null) {
      this.timer = setTimeout(() => {
        this.timer = null;
        if (this.current()?.id === message.id) {
          this.current.set(null);
        }
      }, delay);
    }
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

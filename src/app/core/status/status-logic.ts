/**
 * Status line (fixed footer): which message stays and which one fades away on its own.
 *
 * - `info` messages are plain confirmations. They disappear after `short` or `long`, unless the
 *   caller marks them `sticky`.
 * - `warning` and `error` need the user's attention and never disappear on their own, whatever
 *   lifetime was asked for. They leave when they are replaced or closed.
 */
export type StatusKind = 'info' | 'warning' | 'error';

/** How long an `info` message stays: a brief confirmation, a result worth reading, or until closed. */
export type StatusLifetime = 'short' | 'long' | 'sticky';

export interface StatusMessage {
  /** Grows with every message, so the same text shown twice is still a new message. */
  id: number;
  kind: StatusKind;
  text: string;
  lifetime: StatusLifetime;
  /** Who reported it. Lets a background reload clear its own error without touching others. */
  source: string | null;
}

export const STATUS_SHORT_MS = 12_000;
export const STATUS_LONG_MS = 20_000;

/** Milliseconds after which a message hides itself, or `null` if it stays until replaced or closed. */
export function autoDismissMs(kind: StatusKind, lifetime: StatusLifetime): number | null {
  if (kind !== 'info' || lifetime === 'sticky') {
    return null;
  }
  return lifetime === 'long' ? STATUS_LONG_MS : STATUS_SHORT_MS;
}

/** Screen readers: errors and warnings interrupt (`alert`), confirmations wait their turn (`status`). */
export function isAssertive(kind: StatusKind): boolean {
  return kind !== 'info';
}

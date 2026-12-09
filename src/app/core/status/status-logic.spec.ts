import { describe, expect, it } from 'vitest';

import { STATUS_LONG_MS, STATUS_SHORT_MS, autoDismissMs, isAssertive } from './status-logic';

describe('status-logic', () => {
  it('hides confirmations after 12 s (short) or 20 s (long)', () => {
    expect(STATUS_SHORT_MS).toBe(12_000);
    expect(STATUS_LONG_MS).toBe(20_000);
    expect(autoDismissMs('info', 'short')).toBe(STATUS_SHORT_MS);
    expect(autoDismissMs('info', 'long')).toBe(STATUS_LONG_MS);
  });

  it('keeps sticky confirmations, warnings and errors until replaced or closed', () => {
    expect(autoDismissMs('info', 'sticky')).toBeNull();
    for (const lifetime of ['short', 'long', 'sticky'] as const) {
      expect(autoDismissMs('warning', lifetime)).toBeNull();
      expect(autoDismissMs('error', lifetime)).toBeNull();
    }
  });

  it('announces warnings and errors assertively, confirmations politely', () => {
    expect(isAssertive('info')).toBe(false);
    expect(isAssertive('warning')).toBe(true);
    expect(isAssertive('error')).toBe(true);
  });
});

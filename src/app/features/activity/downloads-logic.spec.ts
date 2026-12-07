import { calcProgressPercent, formatBytes, formatEta, formatSpeed } from './downloads-logic';

describe('downloads-logic', () => {
  it('formats byte sizes, speeds, ETAs, and progress percentages cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10.0 MB');
    expect(formatSpeed(2 * 1024 * 1024)).toBe('2.0 MB/s');
    expect(formatEta(null)).toBe('–');
    expect(formatEta(45)).toBe('45 s');
    expect(formatEta(125)).toBe('2m 5s');
    expect(calcProgressPercent({ downloadedBytes: 50, expectedSize: 200 })).toBe(25);
    expect(calcProgressPercent({ downloadedBytes: 50, expectedSize: 0 })).toBeNull();
  });
});

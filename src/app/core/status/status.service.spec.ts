import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STATUS_LONG_MS, STATUS_SHORT_MS } from './status-logic';
import { StatusService } from './status.service';

describe('StatusService', () => {
  let status: StatusService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    status = TestBed.inject(StatusService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts empty', () => {
    expect(status.message()).toBeNull();
  });

  it('hides a confirmation after 12 s, not earlier', () => {
    status.info('Files and Folders wurde gestartet.');
    expect(status.message()).toMatchObject({
      kind: 'info',
      lifetime: 'short',
      text: 'Files and Folders wurde gestartet.',
    });

    vi.advanceTimersByTime(STATUS_SHORT_MS - 1);
    expect(status.message()?.text).toBe('Files and Folders wurde gestartet.');

    vi.advanceTimersByTime(1);
    expect(status.message()).toBeNull();
  });

  it('keeps a long confirmation for 20 s', () => {
    status.info('v1.3.0 wurde erfolgreich installiert.', { lifetime: 'long' });

    vi.advanceTimersByTime(STATUS_SHORT_MS);
    expect(status.message()).not.toBeNull();

    vi.advanceTimersByTime(STATUS_LONG_MS - STATUS_SHORT_MS);
    expect(status.message()).toBeNull();
  });

  it('restarts the timer with every new message', () => {
    status.info('first');
    vi.advanceTimersByTime(STATUS_SHORT_MS - 1000);

    status.info('second');
    // The first message would have run out here – the second one must still be there.
    vi.advanceTimersByTime(1000);
    expect(status.message()?.text).toBe('second');

    vi.advanceTimersByTime(STATUS_SHORT_MS - 1001);
    expect(status.message()?.text).toBe('second');

    vi.advanceTimersByTime(1);
    expect(status.message()).toBeNull();
  });

  it('gives the same text shown twice a fresh message and a fresh timer', () => {
    status.info('same');
    const firstId = status.message()?.id;
    vi.advanceTimersByTime(STATUS_SHORT_MS - 1);

    status.info('same');
    expect(status.message()?.id).not.toBe(firstId);
    vi.advanceTimersByTime(STATUS_SHORT_MS - 1);
    expect(status.message()?.text).toBe('same');
  });

  it('keeps errors and warnings until they are replaced or closed', () => {
    status.error('Tool dev-commander ist nicht installiert.');
    vi.advanceTimersByTime(10 * 60_000);
    expect(status.message()).toMatchObject({ kind: 'error', lifetime: 'sticky' });

    status.warn('Batch-Update abgeschlossen: 1 aktualisiert, 1 fehlgeschlagen.');
    vi.advanceTimersByTime(10 * 60_000);
    expect(status.message()).toMatchObject({ kind: 'warning', lifetime: 'sticky' });

    status.clear();
    expect(status.message()).toBeNull();
  });

  it('keeps a sticky confirmation', () => {
    status.info('needs an answer', { lifetime: 'sticky' });
    vi.advanceTimersByTime(10 * 60_000);
    expect(status.message()?.text).toBe('needs an answer');
  });

  it('does not let the timer of a confirmation remove the error that replaced it', () => {
    status.info('started');
    vi.advanceTimersByTime(5000);
    status.error('failed');

    vi.advanceTimersByTime(STATUS_LONG_MS);
    expect(status.message()?.text).toBe('failed');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears only the message of the given source', () => {
    status.error('launch failed');
    status.clearSource('tools.load');
    expect(status.message()?.text).toBe('launch failed');

    status.error('scan failed', { source: 'tools.load' });
    status.clearSource('projects.load');
    expect(status.message()?.text).toBe('scan failed');
    status.clearSource('tools.load');
    expect(status.message()).toBeNull();
  });

  it('stops the timer when the message is closed and when the service is destroyed', () => {
    status.info('one');
    expect(vi.getTimerCount()).toBe(1);
    status.clear();
    expect(vi.getTimerCount()).toBe(0);

    status.info('two');
    expect(vi.getTimerCount()).toBe(1);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });
});

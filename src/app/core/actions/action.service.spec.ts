import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ActionService } from './action.service';

describe('ActionService', () => {
  it('registers, triggers, and cleans up action handlers', () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    const service = TestBed.inject(ActionService);

    let called = 0;
    const unregister = service.register('FOCUS_SEARCH', () => {
      called += 1;
    });

    expect(service.trigger('FOCUS_SEARCH')).toBe(true);
    expect(called).toBe(1);

    unregister();
    expect(service.trigger('FOCUS_SEARCH')).toBe(false);
    expect(called).toBe(1);
  });
});

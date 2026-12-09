import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../testing/fake-backend-api';
import { BackendApi } from '../core/api/backend-api';
import { StatusService } from '../core/status/status.service';
import { StatusBarComponent } from './status-bar.component';

describe('StatusBarComponent', () => {
  let fixture: ComponentFixture<StatusBarComponent>;
  let status: StatusService;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusBarComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: BackendApi, useValue: new FakeBackendApi() },
      ],
    }).compileComponents();
    status = TestBed.inject(StatusService);
    fixture = TestBed.createComponent(StatusBarComponent);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const polite = (): HTMLElement => host.querySelector('[role="status"]') as HTMLElement;
  const assertive = (): HTMLElement => host.querySelector('[role="alert"]') as HTMLElement;
  const bar = (): HTMLElement => host.querySelector('footer.status-bar') as HTMLElement;

  it('is always there: an empty footer with both live regions and no close button', () => {
    expect(bar()).not.toBeNull();
    expect(bar().getAttribute('data-kind')).toBe('idle');
    expect(polite().textContent).toBe('');
    expect(polite().getAttribute('aria-live')).toBe('polite');
    expect(assertive().textContent).toBe('');
    expect(host.querySelector('button')).toBeNull();
  });

  it('shows a confirmation in the polite region', async () => {
    status.info('Files and Folders wurde gestartet.');
    await fixture.whenStable();

    expect(bar().getAttribute('data-kind')).toBe('info');
    expect(polite().textContent).toBe('Files and Folders wurde gestartet.');
    expect(assertive().textContent).toBe('');
  });

  it('shows errors and warnings in the alert region', async () => {
    status.error('Tool ist nicht installiert.');
    await fixture.whenStable();
    expect(bar().getAttribute('data-kind')).toBe('error');
    expect(assertive().textContent).toBe('Tool ist nicht installiert.');
    expect(polite().textContent).toBe('');

    status.warn('1 fehlgeschlagen');
    await fixture.whenStable();
    expect(bar().getAttribute('data-kind')).toBe('warning');
    expect(assertive().textContent).toBe('1 fehlgeschlagen');
  });

  it('closes the message with the close button and keeps the footer', async () => {
    status.error('bleibt stehen');
    await fixture.whenStable();

    const close = host.querySelector('button') as HTMLButtonElement;
    expect(close.getAttribute('aria-label')).toBe('Meldung schließen');
    close.click();
    await fixture.whenStable();

    expect(status.message()).toBeNull();
    expect(bar().getAttribute('data-kind')).toBe('idle');
    expect(assertive().textContent).toBe('');
    expect(host.querySelector('button')).toBeNull();
  });
});

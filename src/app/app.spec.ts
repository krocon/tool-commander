import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FakeBackendApi } from '../testing/fake-backend-api';
import { App } from './app';
import { routes } from './app.routes';
import { BackendApi } from './core/api/backend-api';

describe('App shell', () => {
  it('renders navigation tabs and loads initial settings', async () => {
    const fakeApi = new FakeBackendApi();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(routes),
        { provide: BackendApi, useValue: fakeApi },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Tool Commander');
    expect(text).toContain('Tools');
    expect(text).toContain('Projekte');
    expect(text).toContain('Aktivität');
  });
});

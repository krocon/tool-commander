import { provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { App } from './app/app';
import { routes } from './app/app.routes';
import { BackendApi } from './app/core/api/backend-api';
import { E2eMockBackendApi } from './app/core/api/e2e-mock-backend-api';
import { TauriBackendApi } from './app/core/api/tauri-backend-api';

const win = window as unknown as {
  __TAURI_INTERNALS__?: unknown;
  __TC_E2E_MODE__?: boolean;
};

const useE2eMock = !win.__TAURI_INTERNALS__ && win.__TC_E2E_MODE__ === true;

bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes),
    { provide: BackendApi, useClass: useE2eMock ? E2eMockBackendApi : TauriBackendApi },
  ],
}).catch((err: unknown) => {
  console.error('Failed to bootstrap Tool Commander:', err);
});

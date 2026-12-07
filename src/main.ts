import { provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { App } from './app/app';
import { routes } from './app/app.routes';
import { BackendApi } from './app/core/api/backend-api';
import { TauriBackendApi } from './app/core/api/tauri-backend-api';

bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes),
    { provide: BackendApi, useClass: TauriBackendApi },
  ],
}).catch((err: unknown) => {
  console.error('Failed to bootstrap Tool Commander:', err);
});

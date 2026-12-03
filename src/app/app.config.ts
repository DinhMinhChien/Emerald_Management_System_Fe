import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideAppInitializer,
  provideZonelessChangeDetection,
  inject,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { USE_MOCK_API } from './core/api-mode';
import { authInterceptor } from './core/auth.interceptor';
import { apiContractInterceptor } from './core/api-contract.interceptor';
import { mockApiInterceptor } from './core/mock-api.interceptor';
import { IncidentRealtimeService } from './core/incident-realtime.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideAppInitializer(() => {
      inject(IncidentRealtimeService);
    }),
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled' })),
    provideHttpClient(
      withInterceptors([
        authInterceptor,
        apiContractInterceptor,
        ...(USE_MOCK_API ? [mockApiInterceptor] : []),
      ]),
    ),
  ],
};

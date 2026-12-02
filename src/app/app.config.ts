import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { USE_MOCK_API } from './core/api-mode';
import { authInterceptor } from './core/auth.interceptor';
import { apiContractInterceptor } from './core/api-contract.interceptor';
import { mockApiInterceptor } from './core/mock-api.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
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

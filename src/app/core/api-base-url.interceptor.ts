import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ApiConfigService } from './api-config.service';

export const apiBaseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);

  const apiConfig = inject(ApiConfigService);
  return next(req.clone({ url: apiConfig.apiUrl(req.url) }));
};

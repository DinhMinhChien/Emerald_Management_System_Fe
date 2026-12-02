import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

/** Gắn access token vào mọi request API đã đăng nhập, trừ request đăng nhập. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).accessToken;
  const path = req.url.split('?')[0];
  const needsToken = path.startsWith('/api/') && !path.endsWith('/auth/login');
  return token && needsToken && !req.headers.has('Authorization')
    ? next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
    : next(req);
};

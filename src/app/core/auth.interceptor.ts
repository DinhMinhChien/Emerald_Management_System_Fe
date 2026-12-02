import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Gắn access token và thử refresh một lần khi API từ chối token đã hết hạn. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.accessToken;
  const path = req.url.split('?')[0];
  const isAuthRequest =
    path.endsWith('/auth/login') || path.endsWith('/auth/refresh') || path.endsWith('/auth/logout');
  const needsToken = path.startsWith('/api/') && !isAuthRequest;
  const request = token && needsToken && !req.headers.has('Authorization')
    ? next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
    : next(req);

  return request.pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        !needsToken ||
        !auth.isAuthenticated()
      ) {
        return throwError(() => error);
      }

      return auth.refreshAccessToken().pipe(
        switchMap((accessToken) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })),
        ),
      );
    }),
  );
};

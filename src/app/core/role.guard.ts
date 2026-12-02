import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, Role } from './auth.service';

/** Chỉ cho vào khi đã đăng nhập đúng vai trò. Sai vai trò thì về trang chủ của vai trò đó. */
export const roleGuard =
  (role: Role): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
    return auth.role() === role ? true : router.createUrlTree([auth.homeUrl()]);
  };

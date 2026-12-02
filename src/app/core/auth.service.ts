import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';

export type Role = 'MANAGER' | 'RESIDENT';

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  role: Role;
  fullName: string;
  /** Chỉ có với tài khoản cư dân */
  apartmentCode?: string;
  /** true khi tài khoản mới cấp, bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên */
  mustChangePassword: boolean;
}

interface KeycloakTokenResponse {
  access_token: string;
  refresh_token: string;
}

interface CurrentUserResponse {
  role: Role;
  fullName: string;
  mustChangePassword: boolean;
  apartmentCode?: string | null;
}

const API = '/api/v1';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  // Phiên chỉ lưu trong bộ nhớ: tải lại trang thì phải đăng nhập lại.
  private readonly session = signal<LoginResponse | null>(null);

  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly role = computed(() => this.session()?.role ?? null);
  readonly fullName = computed(() => this.session()?.fullName ?? '');
  readonly apartmentCode = computed(() => this.session()?.apartmentCode ?? '');

  get accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<KeycloakTokenResponse>(`${API}/auth/login`, { username, password })
      .pipe(
        switchMap((tokens) =>
          this.http
            .get<CurrentUserResponse>(`${API}/me`, {
              headers: { Authorization: `Bearer ${tokens.access_token}` },
            })
            .pipe(
              map((user) => ({
                accessToken: tokens.access_token,
                refreshToken: tokens.refresh_token,
                role: user.role,
                fullName: user.fullName,
                apartmentCode: user.apartmentCode ?? undefined,
                mustChangePassword: user.mustChangePassword,
              })),
            ),
        ),
      )
      .pipe(tap((res) => this.session.set(res)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http
      .post<void>(`${API}/me/change-password`, { currentPassword, newPassword })
      .pipe(
        tap(() => this.session.update((s) => (s ? { ...s, mustChangePassword: false } : s))),
      );
  }

  /** Trang chủ theo vai trò của người đang đăng nhập. */
  homeUrl(): string {
    return this.session()?.role === 'MANAGER' ? '/manager' : '/resident';
  }

  logout(): Observable<void> {
    const refreshToken = this.session()?.refreshToken;
    if (!refreshToken) {
      this.session.set(null);
      return of(void 0);
    }

    return this.http
      .post(`${API}/auth/logout`, { refreshToken }, { responseType: 'text' })
      .pipe(
        map(() => void 0),
        tap(() => this.session.set(null)),
        catchError((error: unknown) => {
          this.session.set(null);
          return throwError(() => error);
        }),
      );
  }
}

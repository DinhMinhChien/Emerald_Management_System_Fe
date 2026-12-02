import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';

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
const ACTIVE_WINDOW_MS = 5 * 60 * 1000;
const SESSION_STORAGE_KEY = 'emerald.auth.session';
const ACTIVITY_STORAGE_KEY = 'emerald.auth.lastActivity';

function isLoginResponse(value: unknown): value is LoginResponse {
  if (typeof value !== 'object' || value === null) return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session['accessToken'] === 'string' &&
    typeof session['refreshToken'] === 'string' &&
    (session['role'] === 'MANAGER' || session['role'] === 'RESIDENT') &&
    typeof session['fullName'] === 'string' &&
    (session['apartmentCode'] === undefined || typeof session['apartmentCode'] === 'string') &&
    typeof session['mustChangePassword'] === 'boolean'
  );
}

function accessTokenExpiresAt(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload || typeof atob !== 'function') return null;

  let claims: unknown;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
  } catch (error) {
    if (error instanceof DOMException || error instanceof SyntaxError) return null;
    throw error;
  }

  if (typeof claims !== 'object' || claims === null || !('exp' in claims)) return null;
  const exp = claims.exp;
  return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  // Persist the tab session so route guards can restore it before initial navigation.
  private readonly session = signal<LoginResponse | null>(null);
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastActivityAt = 0;
  private lastPersistedActivityAt = 0;
  private refreshInFlight: Observable<LoginResponse> | null = null;

  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly role = computed(() => this.session()?.role ?? null);
  readonly fullName = computed(() => this.session()?.fullName ?? '');
  readonly apartmentCode = computed(() => this.session()?.apartmentCode ?? '');

  get accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  constructor() {
    const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'] as const;
    const onActivity = () => this.noteActivity();
    const onPageHide = () => this.persistActivity(true);
    for (const event of activityEvents) {
      this.document.addEventListener(event, onActivity, { capture: true, passive: true });
    }
    this.document.defaultView?.addEventListener('pagehide', onPageHide);
    this.restoreSession();
    this.destroyRef.onDestroy(() => {
      for (const event of activityEvents) {
        this.document.removeEventListener(event, onActivity, { capture: true });
      }
      this.document.defaultView?.removeEventListener('pagehide', onPageHide);
      this.clearExpiryTimer();
    });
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
      .pipe(tap((res) => this.saveSession(res, true)));
  }

  refreshAccessToken(): Observable<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight.pipe(map((session) => session.accessToken));
    }

    const current = this.session();
    if (!current) return throwError(() => new Error('No active session to refresh.'));
    if (!this.hasRecentActivity()) {
      this.endSessionAndRedirect();
      return throwError(() => new Error('The session expired after inactivity.'));
    }

    const refreshToken = current.refreshToken;
    const refresh$ = this.http
      .post<KeycloakTokenResponse>(`${API}/auth/refresh`, { refreshToken })
      .pipe(
        map((tokens) => {
          const activeSession = this.session();
          if (!activeSession || activeSession.refreshToken !== refreshToken) {
            throw new Error('The session ended before token refresh completed.');
          }
          if (!tokens.access_token || !tokens.refresh_token) {
            throw new Error('The token refresh response was incomplete.');
          }
          return {
            ...activeSession,
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
          };
        }),
        tap((session) => this.saveSession(session, false)),
        catchError((error: unknown) => {
          this.endSessionAndRedirect();
          return throwError(() => error);
        }),
        finalize(() => {
          this.refreshInFlight = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    this.refreshInFlight = refresh$;
    return refresh$.pipe(map((session) => session.accessToken));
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
      this.clearSession();
      return of(void 0);
    }

    return this.http
      .post(`${API}/auth/logout`, { refreshToken }, { responseType: 'text' })
      .pipe(
        map(() => void 0),
        tap(() => this.clearSession()),
        catchError((error: unknown) => {
          this.clearSession();
          return throwError(() => error);
        }),
      );
  }

  private saveSession(session: LoginResponse, resetActivity: boolean): void {
    this.clearExpiryTimer();
    this.session.set(session);
    if (resetActivity) {
      this.lastActivityAt = 0;
      this.lastPersistedActivityAt = 0;
    }
    this.document.defaultView?.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    this.persistActivity(true);

    const expiresAt = accessTokenExpiresAt(session.accessToken);
    if (expiresAt === null) return;
    const delay = Math.min(Math.max(0, expiresAt - Date.now()), 2_147_000_000);
    this.expiryTimer = setTimeout(() => this.onTokenExpiry(session.accessToken, expiresAt), delay);
  }

  private noteActivity(): void {
    if (!this.session()) return;
    this.lastActivityAt = Date.now();
    this.persistActivity();
    const token = this.accessToken;
    const expiresAt = token ? accessTokenExpiresAt(token) : null;
    if (token && expiresAt !== null && expiresAt <= Date.now()) {
      this.refreshAccessToken().subscribe({
        error: (error: unknown) => console.error('Unable to refresh the active session.', error),
      });
    }
  }

  private onTokenExpiry(token: string, expiresAt: number): void {
    this.expiryTimer = null;
    if (this.accessToken !== token) return;
    if (Date.now() < expiresAt) {
      const session = this.session();
      if (session) this.saveSession(session, false);
      return;
    }
    if (this.hasRecentActivity()) {
      this.refreshAccessToken().subscribe({
        error: (error: unknown) => console.error('Unable to refresh the active session.', error),
      });
      return;
    }
    this.endSessionAndRedirect();
  }

  private hasRecentActivity(): boolean {
    return this.lastActivityAt > 0 && Date.now() - this.lastActivityAt < ACTIVE_WINDOW_MS;
  }

  private restoreSession(): void {
    const storage = this.document.defaultView?.sessionStorage;
    const serialized = storage?.getItem(SESSION_STORAGE_KEY);
    if (!storage || !serialized) return;

    let restored: unknown;
    try {
      restored = JSON.parse(serialized);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      this.clearStoredSession(storage);
      return;
    }

    if (!isLoginResponse(restored)) {
      this.clearStoredSession(storage);
      return;
    }

    const lastActivityAt = Number(storage.getItem(ACTIVITY_STORAGE_KEY));
    this.lastActivityAt = Number.isFinite(lastActivityAt) ? lastActivityAt : 0;
    this.lastPersistedActivityAt = this.lastActivityAt;

    const expiresAt = accessTokenExpiresAt(restored.accessToken);
    if (expiresAt !== null && expiresAt <= Date.now() && !this.hasRecentActivity()) {
      this.clearStoredSession(storage);
      return;
    }
    this.saveSession(restored, false);
  }

  private persistActivity(force = false): void {
    if (!this.session()) return;
    const now = Date.now();
    if (!force && now - this.lastPersistedActivityAt < 1000) return;

    this.document.defaultView?.sessionStorage.setItem(ACTIVITY_STORAGE_KEY, String(this.lastActivityAt));
    this.lastPersistedActivityAt = now;
  }

  private clearStoredSession(storage: Storage): void {
    storage.removeItem(SESSION_STORAGE_KEY);
    storage.removeItem(ACTIVITY_STORAGE_KEY);
    this.lastActivityAt = 0;
    this.lastPersistedActivityAt = 0;
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) clearTimeout(this.expiryTimer);
    this.expiryTimer = null;
  }

  private clearSession(): void {
    this.clearExpiryTimer();
    this.session.set(null);
    const storage = this.document.defaultView?.sessionStorage;
    if (storage) this.clearStoredSession(storage);
  }

  private endSessionAndRedirect(): void {
    const refreshToken = this.session()?.refreshToken;
    this.clearSession();
    void this.injector.get(Router).navigateByUrl('/login');
    if (!refreshToken) return;

    this.http.post(`${API}/auth/logout`, { refreshToken }, { responseType: 'text' }).subscribe({
      error: (error: unknown) => console.error('Unable to revoke the expired session.', error),
    });
  }
}

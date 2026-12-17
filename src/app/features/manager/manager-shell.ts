import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth.service';

const SIDEBAR_STORAGE_KEY = 'emerald.manager.sidebarCollapsed';

/** Khung chung phía Ban quản lý: thanh bên và vùng nội dung. */
@Component({
  selector: 'app-manager-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <nav
        class="sidebar"
        [class.sidebar--collapsed]="collapsed()"
        aria-label="Điều hướng chính"
      >
        <div class="sidebar__head">
          <p class="brand">Emerald</p>
          <button
            class="toggle"
            type="button"
            (click)="toggleSidebar()"
            [attr.aria-expanded]="!collapsed()"
            [attr.aria-label]="collapsed() ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'"
            [attr.title]="collapsed() ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'"
          >
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <line x1="9" y1="4" x2="9" y2="20" />
              @if (collapsed()) {
                <path d="M14 10l2 2-2 2" />
              } @else {
                <path d="M16 10l-2 2 2 2" />
              }
            </svg>
          </button>
        </div>

        @for (item of nav; track item.path) {
          <a
            class="item"
            [routerLink]="item.path"
            routerLinkActive="item--active"
            ariaCurrentWhenActive="page"
            [attr.title]="collapsed() ? item.label : null"
            [attr.aria-label]="collapsed() ? item.label : null"
          >
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              @switch (item.path) {
                @case ('dashboard') {
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                }
                @case ('apartments') {
                  <path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16" />
                  <path d="M2 21h20" />
                  <path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1" />
                  <path d="M10 21v-3h4v3" />
                }
                @case ('residents') {
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="3.5" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.63a3.5 3.5 0 0 1 0 6.74" />
                }
                @case ('invoices') {
                  <path d="M6 3h12a1 1 0 0 1 1 1v17l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V4a1 1 0 0 1 1-1z" />
                  <path d="M9 8h6M9 12h6M9 16h4" />
                }
                @case ('incidents') {
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                }
              }
            </svg>
            <span class="item__label">{{ item.label }}</span>
          </a>
        }

        <div class="foot">
          <p class="foot__info">Ban quản lý · {{ auth.fullName() }}</p>
          <button class="link" type="button" (click)="logout()">Đăng xuất</button>
          <button
            class="toggle foot__logout-icon"
            type="button"
            (click)="logout()"
            aria-label="Đăng xuất"
            [attr.title]="'Đăng xuất · Ban quản lý · ' + auth.fullName()"
          >
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </nav>
      <main #content class="content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .shell {
      display: flex;
      height: 100vh;
      height: 100dvh;
      overflow: hidden;
    }

    .sidebar {
      display: flex;
      flex: 0 0 300px;
      width: 300px;
      flex-direction: column;
      gap: 6px;
      padding: 20px 18px;
      overflow-x: hidden;
      overflow-y: auto;
      background: var(--surface);
      border-right: 1px solid var(--line-soft);
      transition:
        flex-basis 0.2s ease,
        width 0.2s ease,
        padding 0.2s ease;
    }

    .sidebar--collapsed {
      flex-basis: 72px;
      width: 72px;
      padding: 20px 12px;
    }

    .sidebar__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 0 4px 14px 10px;
    }

    .sidebar--collapsed .sidebar__head {
      justify-content: center;
      padding: 0 0 14px;
    }

    .brand {
      font-size: 24px;
      font-weight: 600;
      color: var(--brand);
      white-space: nowrap;
    }

    .sidebar--collapsed .brand {
      display: none;
    }

    .toggle {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      padding: 0;
      color: var(--muted);
      background: transparent;
      border: 1px solid transparent;
      border-radius: var(--radius);
      cursor: pointer;
    }

    .toggle:hover {
      color: var(--text);
      background: var(--bg);
      border-color: var(--line-soft);
    }

    .icon {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
    }

    .item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px;
      font-size: 16px;
      color: #4d5852;
      text-decoration: none;
      white-space: nowrap;
      border-radius: var(--radius);
    }

    .sidebar--collapsed .item {
      justify-content: center;
      padding: 10px 0;
    }

    .sidebar--collapsed .item__label {
      display: none;
    }

    .item:hover {
      background: var(--bg);
    }

    .item--active {
      font-weight: 600;
      color: var(--brand);
      background: #e4f3ed;
    }

    .foot {
      margin-top: auto;
      padding: 0 10px;
      font-size: 14px;
      color: var(--muted);
    }

    .sidebar--collapsed .foot {
      display: flex;
      justify-content: center;
      padding: 0;
    }

    .sidebar--collapsed .foot__info,
    .sidebar--collapsed .link {
      display: none;
    }

    .foot__logout-icon {
      display: none;
    }

    .sidebar--collapsed .foot__logout-icon {
      display: inline-flex;
    }

    .link {
      padding: 0;
      font: inherit;
      color: var(--brand);
      text-decoration: underline;
      background: none;
      border: 0;
      cursor: pointer;
    }

    .content {
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow-y: auto;
      padding: 24px 28px;
    }

    @media (max-width: 760px) {
      .shell {
        flex-direction: column;
      }

      .sidebar,
      .sidebar--collapsed {
        flex: none;
        width: auto;
        flex-flow: row wrap;
        align-items: center;
        padding: 14px 16px;
        overflow-y: visible;
        border-right: 0;
        border-bottom: 1px solid var(--line-soft);
      }

      .sidebar__head,
      .sidebar--collapsed .sidebar__head {
        padding: 0 10px 0 0;
      }

      .sidebar--collapsed .brand,
      .sidebar--collapsed .item__label,
      .sidebar--collapsed .foot__info,
      .sidebar--collapsed .link {
        display: initial;
      }

      .toggle,
      .sidebar--collapsed .foot__logout-icon {
        display: none;
      }

      .sidebar--collapsed .item {
        justify-content: flex-start;
        padding: 10px;
      }

      .foot,
      .sidebar--collapsed .foot {
        display: block;
        margin: 0 0 0 auto;
        padding: 0 10px;
      }

      .content {
        padding: 20px 16px;
      }
    }
  `,
})
export class ManagerShell {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');

  protected readonly collapsed = signal(this.readCollapsedState());

  protected readonly nav = [
    { path: 'dashboard', label: 'Tổng quan' },
    { path: 'apartments', label: 'Căn hộ' },
    { path: 'residents', label: 'Cư dân' },
    { path: 'invoices', label: 'Hóa đơn' },
    { path: 'incidents', label: 'Sự cố' },
  ];

  constructor() {
    let lastPath = this.router.url.split(/[?#]/)[0];
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        const nextPath = event.urlAfterRedirects.split(/[?#]/)[0];
        if (nextPath !== lastPath) {
          lastPath = nextPath;
          if (!event.urlAfterRedirects.includes('#')) {
            this.content()?.nativeElement.scrollTo({ top: 0 });
          }
        }
      });
  }

  protected toggleSidebar(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try {
      this.document.defaultView?.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage access errors in restricted browser modes.
    }
  }

  private readCollapsedState(): boolean {
    try {
      return this.document.defaultView?.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  protected logout(): void {
    this.auth.logout().subscribe({
      next: () => this.router.navigateByUrl('/login'),
      error: (error: unknown) => {
        console.error('Unable to revoke the login session.', error);
        this.router.navigateByUrl('/login');
      },
    });
  }
}

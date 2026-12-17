import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth.service';

/** Khung chung phía Ban quản lý: thanh bên và vùng nội dung. */
@Component({
  selector: 'app-manager-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <nav class="sidebar" aria-label="Điều hướng chính">
        <p class="brand">Emerald</p>
        @for (item of nav; track item.path) {
          <a
            class="item"
            [routerLink]="item.path"
            routerLinkActive="item--active"
            ariaCurrentWhenActive="page"
            >{{ item.label }}</a
          >
        }
        <div class="foot">
          <p>Ban quản lý · {{ auth.fullName() }}</p>
          <button class="link" type="button" (click)="logout()">Đăng xuất</button>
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
      flex-direction: column;
      gap: 6px;
      padding: 20px 18px;
      overflow-y: auto;
      background: var(--surface);
      border-right: 1px solid var(--line-soft);
    }

    .brand {
      padding: 0 10px 14px;
      font-size: 24px;
      font-weight: 600;
      color: var(--brand);
    }

    .item {
      padding: 10px;
      font-size: 16px;
      color: #4d5852;
      text-decoration: none;
      border-radius: var(--radius);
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

      .sidebar {
        flex: none;
        flex-flow: row wrap;
        align-items: center;
        overflow-y: visible;
        border-right: 0;
        border-bottom: 1px solid var(--line-soft);
      }

      .brand {
        padding: 0 10px 0 0;
      }

      .foot {
        margin: 0 0 0 auto;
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
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');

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

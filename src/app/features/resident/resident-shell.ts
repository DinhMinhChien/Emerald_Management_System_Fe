import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';

/** Khung chung phía cư dân: thanh điều hướng ngang và vùng nội dung. */
@Component({
  selector: 'app-resident-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="bar">
      <nav class="bar__nav" aria-label="Điều hướng chính">
        <span class="brand">Emerald</span>
        @for (item of nav; track item.path) {
          <a
            class="item"
            [routerLink]="item.path"
            routerLinkActive="item--active"
            ariaCurrentWhenActive="page"
            >{{ item.label }}</a
          >
        }
      </nav>
      <span class="who">{{ auth.fullName() }} · {{ auth.apartmentCode() }}</span>
    </header>
    <main class="content">
      <router-outlet />
    </main>
  `,
  styles: `
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      padding: 14px 28px;
      background: var(--surface);
      border-bottom: 1px solid var(--line-soft);
    }

    .bar__nav {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
      align-items: center;
    }

    .brand {
      font-size: 26px;
      font-weight: 600;
      color: var(--brand);
    }

    .item {
      font-size: 16px;
      color: #4d5852;
      text-decoration: none;
    }

    .item:hover {
      color: var(--text);
    }

    .item--active {
      font-weight: 600;
      color: var(--brand);
    }

    .who {
      font-size: 14px;
    }

    .content {
      width: 100%;
      max-width: 1440px;
      padding: 24px 28px;
      margin: 0 auto;
    }

    @media (max-width: 760px) {
      .bar {
        padding: 12px 20px;
      }

      .bar__nav {
        gap: 16px;
      }

      .content {
        padding: 20px;
      }
    }

    @media (max-width: 600px) {
      .bar,
      .content {
        padding-right: 16px;
        padding-left: 16px;
      }

      .bar__nav {
        gap: 12px;
      }

      .item {
        font-size: 15px;
      }
    }
  `,
})
export class ResidentShell {
  protected readonly auth = inject(AuthService);

  protected readonly nav = [
    { path: 'home', label: 'Trang chủ' },
    { path: 'invoices', label: 'Hóa đơn' },
    { path: 'incidents', label: 'Yêu cầu sự cố' },
    { path: 'profile', label: 'Hồ sơ của tôi' },
  ];
}

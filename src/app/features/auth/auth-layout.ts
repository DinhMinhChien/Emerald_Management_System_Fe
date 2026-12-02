import { Component } from '@angular/core';

/** Khung dùng chung cho màn Đăng nhập và Đặt mật khẩu mới. */
@Component({
  selector: 'app-auth-layout',
  template: `
    <main class="shell">
      <section class="panel">
        <aside class="brand">
          <p class="brand__name">Emerald</p>
          <p class="brand__text">
            Hệ thống quản lý chung cư. Xem hóa đơn, gửi yêu cầu sự cố và theo dõi thông tin căn hộ.
          </p>
        </aside>
        <div class="panel__body">
          <div class="panel__content">
            <ng-content />
          </div>
        </div>
      </section>
    </main>
  `,
  styles: `
    .shell {
      display: grid;
      place-items: center;
      min-height: 100vh;
      padding: 24px;
      background: var(--bg);
    }

    .panel {
      display: grid;
      grid-template-columns: 40% minmax(0, 1fr);
      width: min(100%, 1100px);
      min-height: 640px;
      background: var(--surface);
      border: 1px solid var(--line-soft);
      border-radius: 12px;
      box-shadow: 0 16px 40px rgb(28 42 36 / 12%);
    }

    .brand {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 12px;
      padding: 40px;
      color: #fff;
      background: var(--brand);
    }

    .brand__name {
      font-size: 28px;
      font-weight: 600;
    }

    .brand__text {
      max-width: 32ch;
    }

    .panel__body {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px;
    }

    .panel__content {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      max-width: 340px;
    }

    @media (max-width: 600px) {
      .shell {
        padding: 20px 16px;
      }

      .panel {
        grid-template-columns: 1fr;
        min-height: 0;
      }

      .brand {
        padding: 24px;
      }

      .brand__name {
        font-size: 24px;
      }

      .panel__body {
        padding: 28px 24px;
      }
    }
  `,
})
export class AuthLayout {}

import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';

import { StatusTag } from '../../../shared/status-tag';
import { ApartmentDetailStore } from './apartment-detail.store';

/** Khung chi tiết căn hộ: tiêu đề, thanh tab và nội dung của tab đang chọn. */
@Component({
  selector: 'app-apartment-detail-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, StatusTag],
  providers: [ApartmentDetailStore],
  template: `
    <div class="page">
      <a class="link" routerLink="/manager/apartments">← Danh sách căn hộ</a>

      @if (store.apartment(); as a) {
        <div class="title">
          <h1>Căn hộ {{ a.code }}</h1>
          <app-status-tag [status]="a.status" />
        </div>
      }

      <nav class="tabs" aria-label="Thông tin căn hộ">
        @for (tab of tabs; track tab.path) {
          <a
            class="tab"
            [routerLink]="tab.path"
            routerLinkActive="tab--active"
            ariaCurrentWhenActive="page"
            >{{ tab.label }}</a
          >
        }
      </nav>

      @if (store.error(); as message) {
        <p class="alert" role="alert">{{ message }}</p>
      } @else if (store.apartment()) {
        <router-outlet />
      } @else {
        <p class="muted" role="status">Đang tải…</p>
      }
    </div>
  `,
  styles: `
    .title {
      display: flex;
      gap: 12px;
      align-items: center;
    }

    .title h1 {
      font-size: 28px;
      line-height: 1.2;
    }

    .tabs {
      display: flex;
      overflow-x: auto;
      border-bottom: 1px solid var(--line-soft);
    }

    .tab {
      padding: 10px 18px;
      font-size: 16px;
      color: #4d5852;
      text-decoration: none;
      white-space: nowrap;
      border-bottom: 2px solid transparent;
    }

    .tab:hover {
      color: var(--text);
    }

    .tab--active {
      font-weight: 600;
      color: var(--brand);
      border-bottom-color: var(--brand);
    }
  `,
})
export class ApartmentDetailShell {
  protected readonly store = inject(ApartmentDetailStore);

  protected readonly tabs = [
    { path: 'overview', label: 'Tổng quan' },
    { path: 'residents', label: 'Cư trú' },
    { path: 'vehicles', label: 'Phương tiện' },
    { path: 'invoices', label: 'Hóa đơn' },
    { path: 'incidents', label: 'Sự cố' },
  ];

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('id') ?? ''),
        takeUntilDestroyed(),
      )
      .subscribe((id) => this.store.load(id));
  }
}

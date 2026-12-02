import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { ApartmentDetail } from './apartment.models';
import { ApartmentService } from './apartment.service';

/** Giữ căn hộ đang xem để các tab (Tổng quan, Cư trú...) dùng chung, khỏi gọi lại API. */
@Injectable()
export class ApartmentDetailStore {
  private readonly service = inject(ApartmentService);
  private subscription?: Subscription;

  readonly apartment = signal<ApartmentDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  /** Tải lại ngầm (giữ nguyên màn hình), dùng sau khi sửa dữ liệu của căn. */
  refresh(): void {
    const id = this.apartment()?.id;
    if (!id) return;
    this.service.get(id).subscribe({ next: (apartment) => this.apartment.set(apartment) });
  }

  load(id: string): void {
    this.subscription?.unsubscribe();
    // Đặt về null để các tab con được tạo lại với dữ liệu của căn mới.
    this.apartment.set(null);
    this.loading.set(true);
    this.error.set(null);

    this.subscription = this.service.get(id).subscribe({
      next: (apartment) => {
        this.apartment.set(apartment);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          err.status === 404 ? 'Không tìm thấy căn hộ này.' : 'Chưa tải được thông tin căn hộ.',
        );
        this.loading.set(false);
      },
    });
  }
}

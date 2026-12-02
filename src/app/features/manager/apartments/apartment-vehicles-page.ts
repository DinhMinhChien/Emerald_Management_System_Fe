import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { formatDate, formatVnd } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { ApartmentVehicles, VEHICLE_TYPE_LABEL, Vehicle } from '../vehicles/vehicle.models';
import { VehicleService } from '../vehicles/vehicle.service';
import { AddVehicleDialog } from './add-vehicle-dialog';
import { ApartmentDetailStore } from './apartment-detail.store';

@Component({
  selector: 'app-apartment-vehicles-page',
  imports: [StatusTag, AddVehicleDialog],
  templateUrl: './apartment-vehicles-page.html',
  styleUrl: './apartment-vehicles-page.css',
})
export class ApartmentVehiclesPage {
  protected readonly store = inject(ApartmentDetailStore);
  private readonly service = inject(VehicleService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly data = signal<ApartmentVehicles | null>(null);
  protected readonly failed = signal(false);
  protected readonly adding = signal(false);

  // Thu hồi thẻ cần bấm xác nhận ngay trên dòng, tránh thu hồi nhầm.
  protected readonly confirmingId = signal<string | null>(null);
  protected readonly revoking = signal(false);
  protected readonly revokeError = signal<string | null>(null);

  protected readonly formatDate = formatDate;
  protected readonly formatVnd = formatVnd;
  protected readonly typeLabel = (v: Vehicle): string => VEHICLE_TYPE_LABEL[v.type];

  constructor() {
    this.load();
  }

  protected onCreated(): void {
    this.adding.set(false);
    this.load();
    this.store.refresh();
  }

  protected askRevoke(vehicle: Vehicle): void {
    this.revokeError.set(null);
    this.confirmingId.set(vehicle.id);
  }

  protected cancelRevoke(): void {
    this.confirmingId.set(null);
  }

  protected confirmRevoke(vehicle: Vehicle): void {
    this.revoking.set(true);
    this.revokeError.set(null);
    this.service
      .revoke(vehicle.id)
      .pipe(finalize(() => this.revoking.set(false)))
      .subscribe({
        next: () => {
          this.confirmingId.set(null);
          this.load();
        },
        error: (err: HttpErrorResponse) =>
          this.revokeError.set(
            err.status === 409 || err.status === 404
              ? 'Thẻ này đã được thu hồi trước đó. Tải lại danh sách.'
              : 'Chưa thu hồi được thẻ. Thử lại sau ít phút.',
          ),
      });
  }

  private load(): void {
    const apartment = this.store.apartment();
    if (!apartment) return;
    this.failed.set(false);
    this.service
      .forApartment(apartment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.data.set(data),
        error: () => this.failed.set(true),
      });
  }
}

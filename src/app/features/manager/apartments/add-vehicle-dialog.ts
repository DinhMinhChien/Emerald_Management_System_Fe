import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { todayIso } from '../../../core/format';
import { Dialog } from '../../../shared/dialog';
import { VEHICLE_TYPE_LABEL, VehicleType } from '../vehicles/vehicle.models';
import { VehicleService } from '../vehicles/vehicle.service';
import { RELATION_LABEL, Residency, VehicleQuota } from './apartment.models';
import { ApartmentService } from './apartment.service';

@Component({
  selector: 'app-add-vehicle-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './add-vehicle-dialog.html',
})
export class AddVehicleDialog implements OnInit {
  readonly apartmentId = input.required<string>();
  readonly apartmentCode = input.required<string>();
  readonly quotas = input.required<{ motorbike: VehicleQuota; car: VehicleQuota }>();
  readonly created = output<void>();
  readonly closed = output<void>();

  private readonly apartments = inject(ApartmentService);
  private readonly vehicles = inject(VehicleService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    type: ['MOTORBIKE' as VehicleType, Validators.required],
    plateNumber: ['', [Validators.required, Validators.maxLength(20)]],
    cardNumber: ['', [Validators.required, Validators.maxLength(30)]],
    issuedAt: [todayIso(), Validators.required],
    userResidentId: ['', Validators.required],
  });
  protected readonly residents = signal<Residency[]>([]);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly type = toSignal(this.form.controls.type.valueChanges, {
    initialValue: 'MOTORBIKE' as VehicleType,
  });
  protected readonly selectedQuota = computed(() =>
    this.type() === 'CAR' ? this.quotas().car : this.quotas().motorbike,
  );
  protected readonly quotaFull = computed(() => this.selectedQuota().used >= this.selectedQuota().max);
  protected readonly typeName = computed(() => VEHICLE_TYPE_LABEL[this.type()].toLowerCase());
  protected readonly subtitle = computed(() => {
    const { motorbike, car } = this.quotas();
    return `Căn hộ ${this.apartmentCode()} · Xe máy ${motorbike.used} / ${motorbike.max} · Ô tô ${car.used} / ${car.max}`;
  });

  protected readonly typeOptions = (Object.keys(VEHICLE_TYPE_LABEL) as VehicleType[]).map((value) => ({
    value,
    label: VEHICLE_TYPE_LABEL[value],
  }));
  protected readonly residentLabel = (r: Residency): string =>
    `${r.fullName} · ${r.role === 'HEAD' ? 'Chủ hộ' : r.relation ? RELATION_LABEL[r.relation] : ''}`;

  ngOnInit(): void {
    this.apartments.residencies(this.apartmentId(), true).subscribe({
      next: (rows) => {
        this.residents.set(rows);
        const head = rows.find((r) => r.role === 'HEAD');
        if (head) this.form.controls.userResidentId.setValue(head.residentId);
      },
      error: () => this.error.set('Chưa tải được danh sách người sử dụng.'),
    });
  }

  protected shown(name: 'plateNumber' | 'cardNumber' | 'issuedAt' | 'userResidentId'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.quotaFull()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.vehicles
      .add(this.apartmentId(), {
        type: v.type,
        plateNumber: v.plateNumber.trim(),
        cardNumber: v.cardNumber.trim(),
        userResidentId: v.userResidentId,
        issuedAt: v.issuedAt,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.created.emit(),
        error: (err: HttpErrorResponse) =>
          this.error.set(
            err.status === 409
              ? 'Biển số hoặc số thẻ này đang được dùng cho một xe khác.'
              : err.status === 422
                ? 'Căn hộ đã đủ hạn mức cho loại xe này.'
                : 'Chưa thêm được phương tiện. Thử lại sau ít phút.',
          ),
      });
  }
}

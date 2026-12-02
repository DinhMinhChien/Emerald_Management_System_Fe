import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';

import { todayIso } from '../../../core/format';
import { Dialog } from '../../../shared/dialog';
import { END_REASONS, EndReason, MoveOutRequest, VehicleAction } from '../residents/residency.models';
import { ResidencyService } from '../residents/residency.service';
import { VEHICLE_TYPE_LABEL, Vehicle } from '../vehicles/vehicle.models';
import { VehicleService } from '../vehicles/vehicle.service';
import { ApartmentDetail, RELATION_LABEL, Residency } from './apartment.models';

/**
 * Ghi nhận chuyển đi. Một hộp thoại cho cả hai trường hợp trong mockup:
 * thành viên (xử lý thẻ xe) và chủ hộ (chọn chủ hộ mới, tạo tài khoản nếu cần).
 */
@Component({
  selector: 'app-move-out-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './move-out-dialog.html',
  styles: `
    h3 {
      margin: 0;
      font-size: 15px;
    }
  `,
})
export class MoveOutDialog implements OnInit {
  readonly residency = input.required<Residency>();
  readonly apartment = input.required<ApartmentDetail>();
  /** Những người đang cư trú trong căn, gồm cả người rời đi. */
  readonly residents = input.required<Residency[]>();
  readonly done = output<void>();
  readonly closed = output<void>();

  private readonly vehicleService = inject(VehicleService);
  private readonly residencyService = inject(ResidencyService);

  protected readonly reasons = END_REASONS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    endDate: [todayIso(), Validators.required],
    endReason: ['MOVED_OUT' as EndReason, Validators.required],
    newHeadResidentId: [''],
    username: [''],
    temporaryPassword: [''],
  });
  protected readonly vehicleForm = new FormGroup<Record<string, FormControl<string>>>({});
  protected readonly vehicles = signal<Vehicle[] | null>(null);
  protected readonly vehiclesFailed = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly staying = computed(() =>
    this.residents().filter((r) => r.id !== this.residency().id),
  );
  protected readonly isHead = computed(() => this.residency().role === 'HEAD');
  protected readonly needsNewHead = computed(() => this.isHead() && this.staying().length > 0);
  protected readonly isLastPerson = computed(() => this.staying().length === 0);

  private readonly newHeadId = toSignal(this.form.controls.newHeadResidentId.valueChanges, {
    initialValue: '',
  });
  protected readonly newHead = computed(
    () => this.staying().find((r) => r.residentId === this.newHeadId()) ?? null,
  );
  protected readonly needsAccount = computed(() => {
    const head = this.newHead();
    return this.needsNewHead() && head !== null && head.accountStatus === null;
  });

  protected readonly subtitle = computed(() => {
    const r = this.residency();
    const role = r.role === 'HEAD' ? 'Chủ hộ' : r.relation ? RELATION_LABEL[r.relation] : '';
    return `${r.fullName} · ${role} · ${this.apartment().code}`;
  });

  protected readonly relationText = (r: Residency): string =>
    r.relation ? RELATION_LABEL[r.relation] : 'Chủ hộ';
  protected readonly typeLabel = (v: Vehicle): string => VEHICLE_TYPE_LABEL[v.type];

  constructor() {
    // Chỉ bắt buộc tên đăng nhập và mật khẩu khi chủ hộ mới chưa có tài khoản.
    effect(() => {
      const need = this.needsAccount();
      const { username, temporaryPassword } = this.form.controls;
      username.setValidators(need ? [Validators.required] : []);
      temporaryPassword.setValidators(need ? [Validators.required, Validators.minLength(8)] : []);
      username.updateValueAndValidity({ emitEvent: false });
      temporaryPassword.updateValueAndValidity({ emitEvent: false });
      const phone = this.newHead()?.phone;
      if (need && phone && !username.value) username.setValue(phone.replace(/\D/g, ''));
    });
  }

  ngOnInit(): void {
    if (this.needsNewHead()) {
      const control = this.form.controls.newHeadResidentId;
      control.setValidators(Validators.required);
      control.setValue(this.staying()[0].residentId);
    }

    this.vehicleService.forApartment(this.apartment().id).subscribe({
      next: (data) => {
        const mine = data.vehicles.filter(
          (v) => v.status === 'ACTIVE' && v.userResidentId === this.residency().residentId,
        );
        for (const v of mine) {
          this.vehicleForm.addControl(v.id, new FormControl('REVOKE', { nonNullable: true }));
        }
        this.vehicles.set(mine);
      },
      error: () => {
        this.vehiclesFailed.set(true);
        this.vehicles.set([]);
      },
    });
  }

  protected shown(name: 'username' | 'temporaryPassword'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected generatePassword(): void {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(10));
    this.form.controls.temporaryPassword.setValue(
      Array.from(bytes, (b) => chars[b % chars.length]).join(''),
    );
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: MoveOutRequest = {
      endDate: v.endDate,
      endReason: v.endReason,
      newHead: this.needsNewHead()
        ? {
            residentId: v.newHeadResidentId,
            account: this.needsAccount()
              ? { username: v.username.trim(), temporaryPassword: v.temporaryPassword }
              : undefined,
          }
        : undefined,
      vehicleActions: (this.vehicles() ?? []).map((vehicle): VehicleAction => {
        const choice = this.vehicleForm.controls[vehicle.id].value;
        return choice === 'REVOKE'
          ? { vehicleId: vehicle.id, action: 'REVOKE' }
          : { vehicleId: vehicle.id, action: 'TRANSFER', transferToResidentId: choice };
      }),
    };

    this.submitting.set(true);
    this.error.set(null);
    this.residencyService
      .moveOut(this.residency().id, body)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.done.emit(),
        error: (err: HttpErrorResponse) =>
          this.error.set(
            err.status === 409
              ? 'Tên đăng nhập này đã tồn tại. Chọn tên khác.'
              : err.status === 422
                ? 'Thông tin chưa hợp lệ. Kiểm tra chủ hộ mới và thẻ xe.'
                : 'Chưa ghi nhận được. Thử lại sau ít phút.',
          ),
      });
  }
}

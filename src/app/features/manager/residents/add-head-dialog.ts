import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { todayIso } from '../../../core/format';
import { Dialog } from '../../../shared/dialog';
import { ApartmentListItem } from '../apartments/apartment.models';
import { ApartmentService } from '../apartments/apartment.service';
import { Gender } from './resident.models';
import { ResidentService } from './resident.service';

@Component({
  selector: 'app-add-head-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './add-head-dialog.html',
  styles: `
    .form {
      gap: 14px;
      font-size: 15px;
    }

    .field__label {
      font-size: 13px;
    }

    .field__input {
      min-height: 44px;
      padding: 9px 12px;
      font-size: 15px;
    }

    .field__error {
      font-size: 12px;
    }

    .muted {
      font-size: 13px;
      line-height: 1.5;
    }

    .card {
      padding: 14px;
    }

    h3 {
      margin: 0;
      font-size: 16px;
    }

    .btn {
      padding: 9px 14px;
      font-size: 14px;
    }

    .dialog-actions {
      gap: 9px;
    }
  `,
})
export class AddHeadDialog implements OnInit {
  /** Phát ra id cư dân vừa tạo. */
  readonly created = output<string>();
  readonly closed = output<void>();

  private readonly apartments = inject(ApartmentService);
  private readonly residents = inject(ResidentService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', Validators.required],
    birthDate: [''],
    gender: ['' as '' | Gender],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9 +]{9,15}$/)]],
    email: ['', Validators.email],
    nationalId: ['', Validators.pattern(/^(\d{9}|\d{12})?$/)],
    apartmentId: ['', Validators.required],
    startDate: [todayIso(), Validators.required],
    username: ['', Validators.required],
    temporaryPassword: ['', [Validators.required, Validators.minLength(8)]],
  });
  protected readonly options = signal<ApartmentListItem[] | null>(null);
  protected readonly optionsFailed = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Tên đăng nhập mặc định là số điện thoại, cho tới khi BQL tự sửa.
    this.form.controls.phone.valueChanges.pipe(takeUntilDestroyed()).subscribe((phone) => {
      const username = this.form.controls.username;
      if (!username.dirty) username.setValue(phone.replace(/\D/g, ''));
    });
  }

  ngOnInit(): void {
    this.apartments.withoutHead().subscribe({
      next: (items) => this.options.set(items),
      error: () => this.optionsFailed.set(true),
    });
  }

  protected shown(name: 'fullName' | 'phone' | 'email' | 'nationalId' | 'apartmentId' | 'username' | 'temporaryPassword'): boolean {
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
    this.submitting.set(true);
    this.error.set(null);

    this.residents
      .createHead({
        fullName: v.fullName.trim(),
        birthDate: v.birthDate || null,
        gender: v.gender || null,
        phone: v.phone.trim(),
        email: v.email.trim() || null,
        nationalId: v.nationalId.trim() || null,
        apartmentId: v.apartmentId,
        startDate: v.startDate,
        username: v.username.trim(),
        temporaryPassword: v.temporaryPassword,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (created) => this.created.emit(created.id),
        error: (err: HttpErrorResponse) => {
          if (err.status === 409) {
            this.form.controls.username.setErrors({ taken: true });
            this.form.controls.username.markAsTouched();
          } else if (err.status === 422) {
            this.error.set('Căn hộ này đã có chủ hộ. Đóng hộp thoại và mở lại để cập nhật danh sách căn hộ.');
          } else {
            this.error.set('Chưa tạo được chủ hộ. Thử lại sau ít phút.');
          }
        },
      });
  }
}

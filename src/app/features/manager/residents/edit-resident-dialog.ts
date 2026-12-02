import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { Dialog } from '../../../shared/dialog';
import { Gender, ResidentDetail } from './resident.models';
import { ResidentService } from './resident.service';

@Component({
  selector: 'app-edit-resident-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './edit-resident-dialog.html',
})
export class EditResidentDialog implements OnInit {
  readonly resident = input.required<ResidentDetail>();
  readonly saved = output<ResidentDetail>();
  readonly closed = output<void>();

  private readonly service = inject(ResidentService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', Validators.required],
    birthDate: [''],
    gender: ['' as '' | Gender],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9 +]{9,15}$/)]],
    email: ['', Validators.email],
    nationalId: ['', Validators.pattern(/^(\d{9}|\d{12})?$/)],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly subtitle = computed(() => {
    const code = this.resident().current?.apartmentCode;
    return code ? `${this.resident().fullName} · ${code}` : this.resident().fullName;
  });

  ngOnInit(): void {
    const r = this.resident();
    this.form.patchValue({
      fullName: r.fullName,
      birthDate: r.birthDate ?? '',
      gender: r.gender ?? '',
      phone: r.phone ?? '',
      email: r.email ?? '',
    });
  }

  protected shown(name: 'fullName' | 'phone' | 'email' | 'nationalId'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.service
      .update(this.resident().id, {
        fullName: v.fullName.trim(),
        birthDate: v.birthDate || null,
        gender: v.gender || null,
        phone: v.phone.trim(),
        email: v.email.trim() || null,
        nationalId: v.nationalId.trim() || undefined,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (updated) => this.saved.emit(updated),
        error: (err: HttpErrorResponse) =>
          this.error.set(
            err.status === 404
              ? 'Không tìm thấy cư dân này. Tải lại trang.'
              : 'Chưa lưu được thay đổi. Thử lại sau ít phút.',
          ),
      });
  }
}

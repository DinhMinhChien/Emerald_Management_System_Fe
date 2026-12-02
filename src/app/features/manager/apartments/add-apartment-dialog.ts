import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, finalize, of } from 'rxjs';

import { Dialog } from '../../../shared/dialog';
import { Tower } from './apartment.models';
import { ApartmentService } from './apartment.service';

@Component({
  selector: 'app-add-apartment-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './add-apartment-dialog.html',
  styles: `
    .form {
      gap: 18px;
      font-size: 16px;
    }

    .field__label {
      font-size: 15px;
    }

    .field__input {
      min-height: 50px;
      padding: 11px 14px;
      font-size: 16px;
    }

    .field__error {
      font-size: 14px;
    }

    .dialog-actions {
      gap: 12px;
    }

    .dialog-actions .btn {
      padding: 11px 16px;
      font-size: 16px;
    }
  `,
})
export class AddApartmentDialog {
  /** Phát ra id căn vừa tạo. */
  readonly created = output<string>();
  readonly closed = output<void>();

  private readonly service = inject(ApartmentService);

  protected readonly towers = toSignal(
    this.service.towers().pipe(catchError(() => of<Tower[]>([]))),
    { initialValue: [] as Tower[] },
  );

  protected readonly form = inject(FormBuilder).group({
    towerId: ['', Validators.required],
    floor: [null as number | null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
    code: ['', [Validators.required, Validators.maxLength(20)]],
    areaM2: [null as number | null, [Validators.required, Validators.min(1)]],
    bedrooms: [2 as number | null, [Validators.required, Validators.min(0)]],
    bathrooms: [2 as number | null, [Validators.required, Validators.min(0)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected shown(name: 'towerId' | 'floor' | 'code' | 'areaM2'): boolean {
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
      .create({
        towerId: v.towerId!,
        floor: v.floor ?? 0,
        code: v.code!.trim(),
        areaM2: v.areaM2 ?? 0,
        bedrooms: v.bedrooms ?? 0,
        bathrooms: v.bathrooms ?? 0,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (apartment) => this.created.emit(apartment.id),
        error: (err: HttpErrorResponse) => {
          if (err.status === 409) {
            this.form.controls.code.setErrors({ taken: true });
            this.form.controls.code.markAsTouched();
          } else {
            this.error.set('Chưa thêm được căn hộ. Thử lại sau ít phút.');
          }
        },
      });
  }
}

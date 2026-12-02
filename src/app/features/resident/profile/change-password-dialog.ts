import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, output, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/auth.service';
import { Dialog } from '../../../shared/dialog';

/** Mật khẩu mới phải khác mật khẩu hiện tại và hai lần nhập phải khớp nhau. */
const passwordRules: ValidatorFn = (group): ValidationErrors | null => {
  const current = group.get('currentPassword')?.value;
  const next = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  const errors: ValidationErrors = {};
  if (next && current && next === current) errors['sameAsCurrent'] = true;
  if (next && confirm && next !== confirm) errors['mismatch'] = true;
  return Object.keys(errors).length ? errors : null;
};

@Component({
  selector: 'app-change-password-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './change-password-dialog.html',
})
export class ChangePasswordDialog {
  readonly changed = output<void>();
  readonly closed = output<void>();

  private readonly auth = inject(AuthService);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordRules },
  );
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected newPasswordError(): string | null {
    const control = this.form.controls.newPassword;
    if (!(control.touched || control.dirty)) return null;
    if (control.hasError('required')) return 'Nhập mật khẩu mới.';
    if (control.hasError('minlength')) return 'Mật khẩu cần ít nhất 8 ký tự.';
    if (this.form.hasError('sameAsCurrent')) return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
    return null;
  }

  protected confirmError(): string | null {
    const control = this.form.controls.confirmPassword;
    if (!(control.touched || control.dirty)) return null;
    if (control.hasError('required')) return 'Nhập lại mật khẩu mới.';
    if (this.form.hasError('mismatch')) return 'Hai mật khẩu chưa khớp.';
    return null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.auth
      .changePassword(currentPassword, newPassword)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.changed.emit(),
        error: (err: HttpErrorResponse) =>
          this.error.set(
            err.status === 400 || err.status === 401
              ? 'Mật khẩu hiện tại không đúng.'
              : err.status === 422
                ? 'Mật khẩu mới chưa đạt yêu cầu. Chọn mật khẩu khác.'
                : 'Chưa đổi được mật khẩu. Thử lại sau ít phút.',
          ),
      });
  }
}

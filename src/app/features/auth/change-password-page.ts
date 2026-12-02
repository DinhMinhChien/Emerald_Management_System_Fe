import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../core/auth.service';
import { AuthLayout } from './auth-layout';

/** Mật khẩu mới phải khác mật khẩu được cấp và hai lần nhập phải khớp nhau. */
const passwordRules: ValidatorFn = (group): ValidationErrors | null => {
  const current = group.get('currentPassword')?.value;
  const next = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  const errors: ValidationErrors = {};
  if (next && current && next === current) errors['sameAsCurrent'] = true;
  if (next && confirm && next !== confirm) errors['mismatch'] = true;
  return Object.keys(errors).length ? errors : null;
};

type FieldName = 'currentPassword' | 'newPassword' | 'confirmPassword';

@Component({
  selector: 'app-change-password-page',
  imports: [ReactiveFormsModule, AuthLayout],
  templateUrl: './change-password-page.html',
})
export class ChangePasswordPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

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

  protected touched(name: FieldName): boolean {
    const control = this.form.controls[name];
    return control.touched || control.dirty;
  }

  protected showError(name: FieldName): boolean {
    return this.touched(name) && this.errorText(name) !== null;
  }

  protected errorText(name: FieldName): string | null {
    const control = this.form.controls[name];
    switch (name) {
      case 'currentPassword':
        return control.hasError('required') ? 'Nhập mật khẩu được cấp.' : null;
      case 'newPassword':
        if (control.hasError('required')) return 'Nhập mật khẩu mới.';
        if (control.hasError('minlength')) return 'Mật khẩu cần ít nhất 8 ký tự.';
        if (this.form.hasError('sameAsCurrent')) return 'Mật khẩu mới phải khác mật khẩu được cấp.';
        return null;
      case 'confirmPassword':
        if (control.hasError('required')) return 'Nhập lại mật khẩu mới.';
        if (this.form.hasError('mismatch')) return 'Hai mật khẩu chưa khớp.';
        return null;
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    const { currentPassword, newPassword } = this.form.getRawValue();

    this.auth
      .changePassword(currentPassword, newPassword)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl(this.auth.homeUrl()),
        error: (err: HttpErrorResponse) => this.error.set(this.messageFor(err)),
      });
  }

  private messageFor(err: HttpErrorResponse): string {
    switch (err.status) {
      case 0:
        return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
      case 400:
      case 401:
        return 'Mật khẩu được cấp không đúng.';
      case 422:
        return 'Mật khẩu mới chưa đạt yêu cầu. Chọn mật khẩu khác.';
      default:
        return 'Chưa đổi được mật khẩu. Thử lại sau ít phút.';
    }
  }
}

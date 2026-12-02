import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { Dialog } from '../../../shared/dialog';
import { ResidentService } from './resident.service';

/** Xác nhận Đặt lại mật khẩu hoặc Khóa tài khoản. Đặt lại xong thì hiện mật khẩu tạm thời cho BQL chuyển cho cư dân. */
@Component({
  selector: 'app-account-action-dialog',
  imports: [Dialog],
  templateUrl: './account-action-dialog.html',
})
export class AccountActionDialog {
  readonly action = input.required<'reset' | 'lock'>();
  readonly residentId = input.required<string>();
  readonly residentName = input.required<string>();
  /** Phát ra sau khi khóa xong, để cha tải lại hồ sơ. */
  readonly done = output<void>();
  readonly closed = output<void>();

  private readonly service = inject(ResidentService);

  protected readonly heading = computed(() =>
    this.action() === 'reset' ? 'Đặt lại mật khẩu' : 'Khóa tài khoản',
  );
  protected readonly password = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected confirm(): void {
    this.submitting.set(true);
    this.error.set(null);

    if (this.action() === 'reset') {
      this.service
        .resetPassword(this.residentId())
        .pipe(finalize(() => this.submitting.set(false)))
        .subscribe({
          next: (res) => this.password.set(res.temporaryPassword),
          error: (err) => this.fail(err),
        });
    } else {
      this.service
        .lock(this.residentId())
        .pipe(finalize(() => this.submitting.set(false)))
        .subscribe({
          next: () => this.done.emit(),
          error: (err) => this.fail(err),
        });
    }
  }

  protected async copy(): Promise<void> {
    const value = this.password();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }

  private fail(err: HttpErrorResponse): void {
    this.error.set(
      err.status === 409 || err.status === 404
        ? 'Cư dân này không có tài khoản để thao tác.'
        : 'Chưa thực hiện được. Thử lại sau ít phút.',
    );
  }
}

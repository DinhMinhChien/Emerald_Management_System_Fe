import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { Dialog } from '../../../shared/dialog';
import { InvoiceDetail, VOID_REASONS, VoidReason } from './invoice.models';
import { InvoiceService } from './invoice.service';

@Component({
  selector: 'app-void-invoice-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './void-invoice-dialog.html',
})
export class VoidInvoiceDialog {
  readonly invoice = input.required<InvoiceDetail>();
  /** Phát ra hóa đơn sau khi hủy. */
  readonly voided = output<InvoiceDetail>();
  readonly closed = output<void>();

  private readonly service = inject(InvoiceService);

  protected readonly reasons = VOID_REASONS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    reason: ['WRONG_DATA' as VoidReason, Validators.required],
    note: [''],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly subtitle = computed(
    () => `Hóa đơn tháng ${this.invoice().month} · ${this.invoice().apartmentCode}`,
  );

  protected submit(): void {
    const { reason, note } = this.form.getRawValue();
    if (reason === 'OTHER' && !note.trim()) {
      this.form.controls.note.setErrors({ required: true });
      this.form.controls.note.markAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    this.service
      .voidInvoice(this.invoice().id, { reason, note: note.trim() || null })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (updated) => this.voided.emit(updated),
        error: (err: HttpErrorResponse) =>
          this.error.set(
            err.status === 409
              ? 'Hóa đơn này đã được thanh toán hoặc đã hủy. Tải lại trang để xem trạng thái mới.'
              : 'Chưa hủy được hóa đơn. Thử lại sau ít phút.',
          ),
      });
  }
}

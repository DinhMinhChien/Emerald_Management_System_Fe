import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, finalize, map } from 'rxjs';

import { formatDate, formatDateTime, formatVnd, todayIso } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { InvoiceDetail, VOID_REASONS } from './invoice.models';
import { InvoiceService } from './invoice.service';
import { VoidInvoiceDialog } from './void-invoice-dialog';

@Component({
  selector: 'app-invoice-detail-page',
  imports: [RouterLink, ReactiveFormsModule, StatusTag, VoidInvoiceDialog],
  templateUrl: './invoice-detail-page.html',
  styleUrl: './invoice-detail-page.css',
})
export class InvoiceDetailPage {
  private readonly service = inject(InvoiceService);
  private subscription?: Subscription;

  protected readonly invoice = signal<InvoiceDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly voiding = signal(false);
  protected readonly submitting = signal(false);
  protected readonly payError = signal<string | null>(null);
  protected readonly printError = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    paidOn: [todayIso(), Validators.required],
    note: [''],
  });

  /** Chỉ hóa đơn chưa thanh toán mới ghi nhận được thanh toán hoặc hủy. */
  protected readonly canAct = computed(() => {
    const status = this.invoice()?.displayStatus;
    return status === 'PENDING' || status === 'OVERDUE';
  });

  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatVnd = formatVnd;
  protected readonly voidReasonLabel = (value: string): string =>
    VOID_REASONS.find((r) => r.value === value)?.label ?? value;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('id') ?? ''),
        takeUntilDestroyed(),
      )
      .subscribe((id) => this.load(id));
  }

  protected pay(): void {
    const invoice = this.invoice();
    if (!invoice) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { paidOn, note } = this.form.getRawValue();
    // Mở cửa sổ in trước khi gọi API để trình duyệt không chặn cửa sổ bật lên.
    const receiptWindow = window.open('', '_blank');
    this.submitting.set(true);
    this.payError.set(null);

    this.service
      .pay(invoice.id, { paidOn, note: note.trim() || null })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (updated) => {
          this.invoice.set(updated);
          this.openPrint(updated.id, 'receipt', receiptWindow);
        },
        error: (err: HttpErrorResponse) => {
          receiptWindow?.close();
          this.payError.set(
            err.status === 409
              ? 'Hóa đơn này không còn ở trạng thái chờ thanh toán. Tải lại trang.'
              : 'Chưa ghi nhận được thanh toán. Thử lại sau ít phút.',
          );
        },
      });
  }

  protected print(type: 'invoice' | 'receipt'): void {
    const invoice = this.invoice();
    if (invoice) this.openPrint(invoice.id, type, window.open('', '_blank'));
  }

  protected onVoided(updated: InvoiceDetail): void {
    this.invoice.set(updated);
    this.voiding.set(false);
  }

  private openPrint(id: string, type: 'invoice' | 'receipt', target: Window | null): void {
    this.printError.set(null);
    this.service.print(id, type).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (target) target.location.href = url;
        else window.open(url, '_blank');
      },
      error: () => {
        target?.close();
        this.printError.set('Chưa in được. Thử lại sau ít phút.');
      },
    });
  }

  private load(id: string): void {
    this.subscription?.unsubscribe();
    this.invoice.set(null);
    this.error.set(null);
    this.subscription = this.service.get(id).subscribe({
      next: (invoice) => this.invoice.set(invoice),
      error: (err: HttpErrorResponse) =>
        this.error.set(
          err.status === 404 ? 'Không tìm thấy hóa đơn này.' : 'Chưa tải được hóa đơn.',
        ),
    });
  }
}

import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { formatDate, formatVnd, todayIso } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { PortalInvoice } from '../portal.models';
import { PortalService } from '../portal.service';

@Component({
  selector: 'app-resident-invoices-page',
  imports: [StatusTag],
  templateUrl: './resident-invoices-page.html',
  styleUrl: './resident-invoices-page.css',
})
export class ResidentInvoicesPage {
  private readonly service = inject(PortalService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly invoices = signal<PortalInvoice[] | null>(null);
  protected readonly outstanding = signal<{
    invoiceCount: number;
    totalAmount: number;
    earliestDueDate: string;
    invoiceId: string;
  } | null>(null);
  protected readonly failed = signal(false);

  /** Tóm tắt khoản cần nộp. null khi không còn hóa đơn nào chưa đóng. */
  protected readonly due = computed(() => {
    const outstanding = this.outstanding();
    if (!outstanding) return null;
    const earliest = this.invoices()?.find((invoice) => invoice.id === outstanding.invoiceId);
    return {
      label:
        outstanding.invoiceCount === 1 && earliest
          ? `hóa đơn tháng ${earliest.month}/${earliest.year}`
          : `${outstanding.invoiceCount} hóa đơn`,
      total: outstanding.totalAmount,
      dueDate: outstanding.earliestDueDate,
      hasOverdue: outstanding.earliestDueDate < todayIso(),
    };
  });

  protected readonly formatDate = formatDate;
  protected readonly formatVnd = formatVnd;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.service
      .invoices()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.invoices.set(response.items);
          this.outstanding.set(response.outstanding);
        },
        error: () => this.failed.set(true),
      });
  }
}

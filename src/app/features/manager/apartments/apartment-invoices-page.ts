import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { formatDate, formatVnd } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { InvoiceListItem } from '../invoices/invoice.models';
import { InvoiceService } from '../invoices/invoice.service';
import { ApartmentDetailStore } from './apartment-detail.store';

@Component({
  selector: 'app-apartment-invoices-page',
  imports: [RouterLink, StatusTag],
  templateUrl: './apartment-invoices-page.html',
  styleUrl: './apartment-invoices-page.css',
})
export class ApartmentInvoicesPage {
  protected readonly store = inject(ApartmentDetailStore);
  private readonly service = inject(InvoiceService);

  protected readonly invoices = signal<InvoiceListItem[] | null>(null);
  protected readonly failed = signal(false);

  protected readonly overdueCount = computed(
    () => this.invoices()?.filter((i) => i.displayStatus === 'OVERDUE').length ?? 0,
  );
  protected readonly paidThisYear = computed(() => {
    const year = String(new Date().getFullYear());
    return (
      this.invoices()?.filter((i) => i.displayStatus === 'PAID' && i.paidOn?.startsWith(year))
        .length ?? 0
    );
  });

  protected readonly formatDate = formatDate;
  protected readonly formatVnd = formatVnd;

  constructor() {
    const apartment = this.store.apartment();
    if (!apartment) return;
    this.service
      .listByApartment(apartment.id)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (rows) => this.invoices.set(rows),
        error: () => this.failed.set(true),
      });
  }
}

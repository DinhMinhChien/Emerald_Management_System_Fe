import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, filter, finalize, of, switchMap, tap } from 'rxjs';

import { formatDate, formatVnd } from '../../../core/format';
import { Dialog } from '../../../shared/dialog';
import { AvailableMonths, BillingPreview, FeeTariffs, YearMonth } from './invoice.models';
import { InvoiceService } from './invoice.service';

const PREVIEW_SIZE = 10;
const pad = (n: number): string => String(n).padStart(2, '0');
const keyOf = (m: YearMonth): string => `${m.year}-${pad(m.month)}`;

@Component({
  selector: 'app-billing-create-page',
  imports: [RouterLink, ReactiveFormsModule, Dialog],
  templateUrl: './billing-create-page.html',
  styleUrl: './billing-create-page.css',
})
export class BillingCreatePage {
  private readonly service = inject(InvoiceService);
  private readonly router = inject(Router);

  protected readonly formatVnd = formatVnd;
  protected readonly formatDate = formatDate;

  protected readonly months = signal<AvailableMonths | null>(null);
  protected readonly monthsFailed = signal(false);
  protected readonly tariffs = signal<FeeTariffs | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    month: ['', Validators.required],
    dueDate: ['', Validators.required],
  });
  private readonly selectedMonth = toSignal(this.form.controls.month.valueChanges, { initialValue: '' });
  private readonly dueDate = toSignal(this.form.controls.dueDate.valueChanges, { initialValue: '' });

  protected readonly previewPage = signal(1);
  protected readonly preview = signal<BillingPreview | null>(null);
  protected readonly previewLoading = signal(false);
  protected readonly previewFailed = signal(false);

  protected readonly confirming = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly monthLabel = computed(() => {
    const [year, month] = this.selectedMonth().split('-');
    return month ? `${Number(month)}/${year}` : '';
  });
  protected readonly range = computed(() => {
    const rows = this.preview()?.rows;
    return rows && rows.total > 0
      ? { from: (rows.page - 1) * rows.size + 1, to: Math.min(rows.page * rows.size, rows.total) }
      : null;
  });
  protected readonly lastPage = computed(() => {
    const rows = this.preview()?.rows;
    return rows ? Math.max(1, Math.ceil(rows.total / rows.size)) : 1;
  });
  protected readonly pageNumbers = computed<(number | null)[]>(() => {
    const last = this.lastPage();
    const current = this.preview()?.rows.page ?? 1;
    if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, null, last];
    if (current >= last - 3) return [1, null, last - 4, last - 3, last - 2, last - 1, last];
    return [1, null, current - 1, current, current + 1, null, last];
  });
  protected readonly canPublish = computed(
    () => (this.preview()?.invoiceCount ?? 0) > 0 && this.dueDate() !== '' && this.selectedMonth() !== '',
  );

  constructor() {
    this.service
      .availableMonths()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (available) => {
          const now = new Date();
          const currentMonth = now.getFullYear() * 12 + now.getMonth();
          const months = available.months
            .filter((month) => month.year * 12 + month.month - 1 >= currentMonth)
            .sort((a, b) => a.year - b.year || a.month - b.month);
          const requestedDefault = available.defaultMonth ? keyOf(available.defaultMonth) : null;
          const defaultMonth =
            months.find((month) => keyOf(month) === requestedDefault) ?? months[0] ?? null;

          this.months.set({ months, defaultMonth });
          if (defaultMonth) this.selectMonth(keyOf(defaultMonth));
        },
        error: () => this.monthsFailed.set(true),
      });

    this.service
      .tariffs()
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(),
      )
      .subscribe((tariffs) => this.tariffs.set(tariffs));

    // Đổi tháng thì đặt lại hạn thanh toán về ngày 15, trừ khi BQL đã tự sửa hạn.
    this.form.controls.month.valueChanges.pipe(takeUntilDestroyed()).subscribe((month) => {
      this.previewPage.set(1);
      const due = this.form.controls.dueDate;
      if (month && !due.dirty) due.setValue(`${month}-15`);
    });

    toObservable(computed(() => ({ month: this.selectedMonth(), page: this.previewPage() })))
      .pipe(
        filter(({ month }) => month !== ''),
        tap(() => {
          this.previewLoading.set(true);
          this.previewFailed.set(false);
        }),
        switchMap(({ month, page }) => {
          const [year, m] = month.split('-').map(Number);
          return this.service.preview(year, m, page, PREVIEW_SIZE).pipe(
            catchError(() => {
              this.previewFailed.set(true);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((preview) => {
        if (preview) this.preview.set(preview);
        this.previewLoading.set(false);
      });
  }

  protected optionLabel(m: YearMonth): string {
    return `Tháng ${m.month}/${m.year}`;
  }

  protected optionKey(m: YearMonth): string {
    return keyOf(m);
  }

  protected goToPage(page: number): void {
    this.previewPage.set(page);
  }

  protected publish(): void {
    const [year, month] = this.selectedMonth().split('-').map(Number);
    this.submitting.set(true);
    this.error.set(null);

    this.service
      .createPeriod({ year, month, dueDate: this.form.controls.dueDate.value })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/manager/invoices'], { queryParams: { period: created.id } }),
        error: (err: HttpErrorResponse) =>
          this.error.set(
            err.status === 409
              ? 'Tháng này đã có kỳ thu phí. Đóng hộp thoại và chọn tháng khác.'
              : 'Chưa phát hành được. Thử lại sau ít phút.',
          ),
      });
  }

  private selectMonth(key: string): void {
    this.form.controls.month.setValue(key);
  }
}

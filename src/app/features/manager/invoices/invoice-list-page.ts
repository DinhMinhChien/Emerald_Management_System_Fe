import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, filter, of, switchMap, tap } from 'rxjs';

import { formatDate, formatVnd } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { Page, Tower } from '../apartments/apartment.models';
import { ApartmentService } from '../apartments/apartment.service';
import { BillingPeriod, InvoiceListItem, InvoiceSummary, MonthlyInvoiceStat } from './invoice.models';
import { InvoiceQuery, InvoiceService } from './invoice.service';

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Chờ thanh toán' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'OVERDUE', label: 'Quá hạn' },
  { value: 'VOID', label: 'Đã hủy' },
];

@Component({
  selector: 'app-invoice-list-page',
  imports: [DecimalPipe, RouterLink, StatusTag],
  templateUrl: './invoice-list-page.html',
  styleUrl: './invoice-list-page.css',
})
export class InvoiceListPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(InvoiceService);

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly formatDate = formatDate;
  protected readonly formatVnd = formatVnd;
  protected readonly activeTab = signal<'statistics' | 'list'>('statistics');

  protected readonly towers = toSignal(
    inject(ApartmentService).towers().pipe(catchError(() => of<Tower[]>([]))),
    { initialValue: [] as Tower[] },
  );

  /** null khi đang tải. Mảng rỗng nghĩa là chưa phát hành kỳ nào. */
  protected readonly periods = signal<BillingPeriod[] | null>(null);

  // Bộ lọc nằm trên URL (?period=&towerId=&status=&q=&page=). Không có period thì lấy kỳ mới nhất.
  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed<InvoiceQuery>(() => {
    const p = this.params();
    return {
      periodId: p.get('period') ?? this.periods()?.[0]?.id ?? '',
      towerId: p.get('towerId') ?? '',
      status: p.get('status') ?? '',
      q: p.get('q') ?? '',
      page: Number(p.get('page')) || 1,
    };
  });
  protected readonly currentPeriod = computed(
    () => this.periods()?.find((p) => p.id === this.query().periodId) ?? null,
  );
  private readonly statisticsYear = computed(
    () => this.currentPeriod()?.year ?? new Date().getFullYear(),
  );
  protected readonly collectionRate = computed(() => {
    const summary = this.summary();
    return summary && summary.total > 0 ? Math.round((summary.paid / summary.total) * 100) : 0;
  });

  protected readonly result = signal<Page<InvoiceListItem> | null>(null);
  protected readonly summary = signal<InvoiceSummary | null>(null);
  protected readonly summaryFailed = signal(false);
  protected readonly monthlyStats = signal<MonthlyInvoiceStat[] | null>(null);
  protected readonly monthlyStatsLoading = signal(true);
  protected readonly monthlyStatsFailed = signal(false);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly exporting = signal(false);
  protected readonly exportFailed = signal(false);

  protected readonly range = computed(() => {
    const r = this.result();
    return r && r.total > 0
      ? { from: (r.page - 1) * r.size + 1, to: Math.min(r.page * r.size, r.total) }
      : null;
  });
  protected readonly lastPage = computed(() => {
    const r = this.result();
    return r ? Math.max(1, Math.ceil(r.total / r.size)) : 1;
  });
  protected readonly pageNumbers = computed<(number | null)[]>(() => {
    const last = this.lastPage();
    const current = this.result()?.page ?? 1;
    if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, null, last];
    if (current >= last - 3) return [1, null, last - 4, last - 3, last - 2, last - 1, last];
    return [1, null, current - 1, current, current + 1, null, last];
  });

  private readonly reloadTick = signal(0);
  private readonly search$ = new Subject<string>();

  constructor() {
    this.service
      .periods()
      .pipe(
        catchError(() => {
          this.failed.set(true);
          return of<BillingPeriod[]>([]);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((periods) => this.periods.set(periods));

    toObservable(
      computed(() => ({
        year: this.statisticsYear(),
        tick: this.reloadTick(),
      })),
    )
      .pipe(
        distinctUntilChanged((previous, current) => previous.year === current.year && previous.tick === current.tick),
        tap(() => {
          this.monthlyStatsLoading.set(true);
          this.monthlyStatsFailed.set(false);
          this.monthlyStats.set(null);
        }),
        switchMap(({ year }) =>
          this.service.monthlySummary(year).pipe(
            catchError(() => {
              this.monthlyStatsFailed.set(true);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((response) => {
        if (response) this.monthlyStats.set(response.months);
        this.monthlyStatsLoading.set(false);
      });

    // Danh sách: chờ có kỳ rồi mới tải.
    toObservable(
      computed(() => {
        this.reloadTick();
        return { query: this.query(), ready: this.periods() !== null };
      }),
    )
      .pipe(
        filter(({ ready, query }) => ready && query.periodId !== ''),
        tap(() => {
          this.loading.set(true);
          this.failed.set(false);
        }),
        switchMap(({ query }) =>
          this.service.list(query).pipe(
            catchError(() => {
              this.failed.set(true);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (result) this.result.set(result);
        this.loading.set(false);
      });

    // Các ô đếm chỉ phụ thuộc kỳ.
    toObservable(computed(() => ({ id: this.query().periodId, tick: this.reloadTick() })))
      .pipe(
        filter(({ id }) => id !== ''),
        switchMap(({ id }) => {
          this.summaryFailed.set(false);
          return this.service.summary(id).pipe(
            catchError(() => {
              this.summaryFailed.set(true);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((summary) => this.summary.set(summary));

    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((q) => this.setParams({ q: q.trim() || null, page: null }));
  }

  protected onSearch(value: string): void {
    this.search$.next(value);
  }

  protected setPeriod(id: string): void {
    this.setParams({ period: id || null, page: null });
  }

  protected setTower(id: string): void {
    this.setParams({ towerId: id || null, page: null });
  }

  protected setStatus(status: string): void {
    this.setParams({ status: status || null, page: null });
  }

  protected goToPage(page: number): void {
    this.setParams({ page: page > 1 ? page : null });
  }

  protected onTabKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const current = event.currentTarget;
    if (!(current instanceof HTMLButtonElement)) return;
    const next = event.key === 'ArrowRight' ? current.nextElementSibling : current.previousElementSibling;
    if (!(next instanceof HTMLButtonElement)) return;
    event.preventDefault();
    next.focus();
    next.click();
  }

  protected reload(): void {
    this.reloadTick.update((n) => n + 1);
  }

  protected canPay(i: InvoiceListItem): boolean {
    return i.displayStatus === 'PENDING' || i.displayStatus === 'OVERDUE';
  }

  protected exportInvoices(): void {
    const { periodId, towerId, status, q } = this.query();
    const filters = { periodId, towerId, status, q };
    this.exporting.set(true);
    this.exportFailed.set(false);
    this.service.exportList(filters).subscribe({
      next: (blob) => {
        const period = this.currentPeriod();
        const name = period
          ? `hoa-don-${period.year}-${String(period.month).padStart(2, '0')}.xlsx`
          : 'hoa-don.xlsx';
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
        this.exporting.set(false);
      },
      error: () => {
        this.exporting.set(false);
        this.exportFailed.set(true);
      },
    });
  }

  private setParams(patch: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }
}

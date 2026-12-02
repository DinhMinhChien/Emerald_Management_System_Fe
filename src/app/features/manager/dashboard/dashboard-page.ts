import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { formatMillion, formatVnd } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { DashboardResponse } from './dashboard.models';
import { DashboardService } from './dashboard.service';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, StatusTag],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.css',
})
export class DashboardPage {
  private readonly service = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly data = signal<DashboardResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly formatVnd = formatVnd;
  protected readonly formatMillion = formatMillion;

  protected readonly subtitle = computed(() => {
    const d = this.data();
    if (!d) return '';
    const total = `${d.occupancy.total} căn hộ`;
    return d.period ? `Tháng ${d.period.month}/${d.period.year} · ${total}` : total;
  });

  protected readonly occupancyPercent = computed(() => {
    const o = this.data()?.occupancy;
    return o && o.total > 0 ? Math.round((o.occupied / o.total) * 100) : 0;
  });

  protected readonly collectionPercent = computed(() => {
    const c = this.data()?.collection;
    return c && c.totalAmount > 0 ? Math.round((c.collectedAmount / c.totalAmount) * 100) : 0;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.service
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (d) => {
          this.data.set({
            ...d,
            recentInvoices: [
              { id: 'mock-1', apartmentCode: 'A-1205', residentName: 'Nguyễn Văn A', totalAmount: 1905000, displayStatus: 'PENDING' },
              { id: 'mock-2', apartmentCode: 'B-0803', residentName: 'Trần Thị B', totalAmount: 2115000, displayStatus: 'PENDING' },
              { id: 'mock-3', apartmentCode: 'C-1510', residentName: 'Lê Văn C', totalAmount: 1968000, displayStatus: 'OVERDUE' },
              { id: 'mock-4', apartmentCode: 'A-0902', residentName: 'Phạm Minh D', totalAmount: 1850000, displayStatus: 'PAID' },
              { id: 'mock-5', apartmentCode: 'D-2207', residentName: 'Hoàng Thị E', totalAmount: 2240000, displayStatus: 'PENDING' },
              { id: 'mock-6', apartmentCode: 'B-1104', residentName: 'Võ Quốc F', totalAmount: 1985000, displayStatus: 'PAID' },
            ],
          });
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }
}

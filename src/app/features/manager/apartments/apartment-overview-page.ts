import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { formatDate, formatVnd } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { ApartmentDetailStore } from './apartment-detail.store';
import { RELATION_LABEL, Residency } from './apartment.models';
import { ApartmentService } from './apartment.service';

@Component({
  selector: 'app-apartment-overview-page',
  imports: [RouterLink],
  templateUrl: './apartment-overview-page.html',
  styleUrl: './apartment-overview-page.css',
})
export class ApartmentOverviewPage {
  protected readonly store = inject(ApartmentDetailStore);
  private readonly service = inject(ApartmentService);

  protected readonly history = signal<Residency[] | null>(null);
  protected readonly historyFailed = signal(false);

  protected readonly formatVnd = formatVnd;
  protected readonly formatDate = formatDate;
  protected readonly relationLabel = (r: Residency): string =>
    r.relation ? RELATION_LABEL[r.relation] : '';

  protected quotaPercent(used: number, max: number): number {
    return max > 0 ? Math.min((used / max) * 100, 100) : 0;
  }

  constructor() {
    const apartment = this.store.apartment();
    if (!apartment) return;
    this.service
      .residencies(apartment.id)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (rows) => this.history.set(rows),
        error: () => this.historyFailed.set(true),
      });
  }
}

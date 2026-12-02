import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { formatDate } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { ApartmentDetailStore } from './apartment-detail.store';
import { MoveOutDialog } from './move-out-dialog';
import { RELATION_LABEL, Residency } from './apartment.models';
import { ApartmentService } from './apartment.service';

@Component({
  selector: 'app-apartment-residents-page',
  imports: [RouterLink, StatusTag, MoveOutDialog],
  templateUrl: './apartment-residents-page.html',
  styleUrl: './apartment-residents-page.css',
})
export class ApartmentResidentsPage {
  protected readonly store = inject(ApartmentDetailStore);
  private readonly service = inject(ApartmentService);

  protected readonly residents = signal<Residency[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly count = computed(() => this.residents()?.length ?? 0);
  /** Người đang được ghi nhận chuyển đi (mở hộp thoại khi khác null). */
  protected readonly movingOut = signal<Residency | null>(null);

  protected readonly formatDate = formatDate;
  protected readonly relationLabel = (r: Residency): string =>
    r.relation ? RELATION_LABEL[r.relation] : '';

  constructor() {
    this.load();
  }

  protected onMovedOut(): void {
    this.movingOut.set(null);
    this.load();
    this.store.refresh();
  }

  private load(): void {
    const apartment = this.store.apartment();
    if (!apartment) return;
    this.failed.set(false);
    this.service
      .residencies(apartment.id, true)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (rows) => this.residents.set(rows),
        error: () => this.failed.set(true),
      });
  }
}

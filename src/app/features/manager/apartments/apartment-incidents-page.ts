import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { filter } from 'rxjs';

import { formatDate } from '../../../core/format';
import { IncidentRealtimeService } from '../../../core/incident-realtime.service';
import { StatusTag } from '../../../shared/status-tag';
import { IncidentListItem } from '../incidents/incident.models';
import { IncidentService } from '../incidents/incident.service';
import { ApartmentDetailStore } from './apartment-detail.store';

@Component({
  selector: 'app-apartment-incidents-page',
  imports: [RouterLink, StatusTag],
  templateUrl: './apartment-incidents-page.html',
  styleUrl: './apartment-incidents-page.css',
})
export class ApartmentIncidentsPage {
  protected readonly store = inject(ApartmentDetailStore);
  private readonly service = inject(IncidentService);
  private readonly realtime = inject(IncidentRealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly incidents = signal<IncidentListItem[] | null>(null);
  protected readonly failed = signal(false);

  protected readonly counts = computed(() => {
    const rows = this.incidents() ?? [];
    const count = (status: IncidentListItem['status']) =>
      rows.filter((i) => i.status === status).length;
    return [
      { label: 'Mới', value: count('NEW') },
      { label: 'Đã tiếp nhận', value: count('ACKNOWLEDGED') },
      { label: 'Đang xử lý', value: count('IN_PROGRESS') },
      { label: 'Đã đóng', value: count('CLOSED') },
    ];
  });

  protected readonly formatDate = formatDate;
  protected readonly assignee = (i: IncidentListItem): string =>
    i.assigneeName ?? (i.status === 'CANCELLED' ? '—' : 'Chưa phân công');

  constructor() {
    const apartment = this.store.apartment();
    if (!apartment) return;
    this.load(apartment.id);
    this.realtime.events$
      .pipe(
        filter((event) => event.apartmentId === apartment.id),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.load(apartment.id));
  }

  private load(apartmentId: string): void {
    this.service
      .listByApartment(apartmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.failed.set(false);
          this.incidents.set(rows);
        },
        error: () => this.failed.set(true),
      });
  }
}

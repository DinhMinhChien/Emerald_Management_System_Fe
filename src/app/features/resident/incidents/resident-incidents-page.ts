import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { formatDate } from '../../../core/format';
import { IncidentRealtimeService } from '../../../core/incident-realtime.service';
import { StatusTag } from '../../../shared/status-tag';
import { PortalIncidentItem } from '../portal.models';
import { PortalService } from '../portal.service';
import { SubmitIncidentDialog } from './submit-incident-dialog';

@Component({
  selector: 'app-resident-incidents-page',
  imports: [RouterLink, StatusTag, SubmitIncidentDialog],
  templateUrl: './resident-incidents-page.html',
  styleUrl: './resident-incidents-page.css',
})
export class ResidentIncidentsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(PortalService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(IncidentRealtimeService);

  protected readonly incidents = signal<PortalIncidentItem[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly creating = signal(false);

  /** Có giá trị khi vừa gửi xong (?sent=<id>): hiện thông báo thành công. */
  protected readonly sentId = toSignal(
    this.route.queryParamMap.pipe(map((p) => p.get('sent'))),
    { initialValue: null },
  );
  protected readonly sentExists = computed(
    () => !!this.sentId() && !!this.incidents()?.some((i) => i.id === this.sentId()),
  );

  protected readonly formatDate = formatDate;
  protected readonly assignee = (i: PortalIncidentItem): string =>
    i.assigneeName ?? (i.status === 'CANCELLED' ? '—' : 'Chưa phân công');

  constructor() {
    this.load();
    this.realtime.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load());
  }

  protected load(): void {
    this.failed.set(false);
    this.service
      .incidents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => this.incidents.set(rows),
        error: () => this.failed.set(true),
      });
  }

  protected dismissSent(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { sent: null }, queryParamsHandling: 'merge' });
  }

  protected onSent(id: string): void {
    this.creating.set(false);
    this.router.navigate([], { relativeTo: this.route, queryParams: { sent: id }, queryParamsHandling: 'merge' });
    this.load();
  }
}

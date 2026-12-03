import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, finalize, map } from 'rxjs';

import { IncidentRealtimeService } from '../../../core/incident-realtime.service';
import { buildTimeline } from '../../../shared/incident-timeline';
import { StatusTag } from '../../../shared/status-tag';
import { CANCEL_REASONS } from '../../manager/incidents/incident.models';
import { PortalIncidentDetail } from '../portal.models';
import { PortalService } from '../portal.service';
import { SubmitIncidentDialog } from './submit-incident-dialog';

/**
 * Chi tiết một yêu cầu của cư dân. Một màn cho mọi trạng thái:
 * Mới có nút Hủy, Đã đóng hiện kết quả xử lý, các trạng thái khác chỉ xem.
 */
@Component({
  selector: 'app-resident-incident-detail-page',
  imports: [RouterLink, StatusTag, SubmitIncidentDialog],
  templateUrl: './resident-incident-detail-page.html',
  styleUrl: './resident-incident-detail-page.css',
})
export class ResidentIncidentDetailPage {
  private readonly service = inject(PortalService);
  private readonly realtime = inject(IncidentRealtimeService);
  private readonly router = inject(Router);
  private subscription?: Subscription;

  protected readonly incident = signal<PortalIncidentDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly confirmingCancel = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly cancelError = signal<string | null>(null);
  protected readonly creating = signal(false);

  protected readonly timeline = computed(() => {
    const inc = this.incident();
    return inc ? buildTimeline(inc.status, inc.events) : [];
  });
  protected readonly resultNote = computed(() => {
    const events = [...(this.incident()?.events ?? [])].reverse();
    return events.find((e) => e.status === 'CLOSED')?.note ?? null;
  });
  protected readonly cancelText = computed(() => {
    const reason = this.incident()?.cancelReason;
    return reason
      ? `Ban quản lý đã hủy yêu cầu này. Lý do: ${CANCEL_REASONS.find((r) => r.value === reason)?.label ?? reason}.`
      : 'Bạn đã hủy yêu cầu này.';
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('id') ?? ''),
        takeUntilDestroyed(),
      )
      .subscribe((id) => this.load(id));

    this.realtime.events$.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event.incidentId === this.incident()?.id) this.load(event.incidentId);
    });
  }

  protected cancel(): void {
    const id = this.incident()?.id;
    if (!id) return;
    if (!this.confirmingCancel()) {
      this.confirmingCancel.set(true);
      return;
    }
    this.cancelling.set(true);
    this.cancelError.set(null);
    this.service
      .cancelIncident(id)
      .pipe(finalize(() => this.cancelling.set(false)))
      .subscribe({
        next: (updated) => {
          this.incident.set(updated);
          this.confirmingCancel.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.confirmingCancel.set(false);
          this.cancelError.set(
            err.status === 409
              ? 'Ban quản lý đã tiếp nhận yêu cầu này nên không hủy được. Tải lại trang để xem trạng thái mới.'
              : 'Chưa hủy được yêu cầu. Thử lại sau ít phút.',
          );
        },
      });
  }

  protected onSent(id: string): void {
    this.creating.set(false);
    this.router.navigate(['/resident/incidents'], { queryParams: { sent: id } });
  }

  private load(id: string): void {
    this.subscription?.unsubscribe();
    this.incident.set(null);
    this.error.set(null);
    this.confirmingCancel.set(false);
    this.subscription = this.service.incident(id).subscribe({
      next: (incident) => this.incident.set(incident),
      error: (err: HttpErrorResponse) =>
        this.error.set(
          err.status === 404 ? 'Không tìm thấy yêu cầu này.' : 'Chưa tải được yêu cầu.',
        ),
    });
  }
}

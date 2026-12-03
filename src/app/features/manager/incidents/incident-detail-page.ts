import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, Subscription, finalize, map } from 'rxjs';

import { formatDateTime } from '../../../core/format';
import { IncidentRealtimeService } from '../../../core/incident-realtime.service';
import type { IncidentStatus } from '../../../shared/status';
import { StatusTag } from '../../../shared/status-tag';
import { CANCEL_REASONS, CHANNEL_LABEL, CancelReason, IncidentDetail } from './incident.models';
import { IncidentService } from './incident.service';

const STEP_LABEL: Record<IncidentStatus, string> = {
  NEW: 'Đã gửi',
  ACKNOWLEDGED: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang xử lý',
  CLOSED: 'Đã đóng',
  CANCELLED: 'Đã hủy',
};

/** Các bước còn lại phải đi qua, hiện mờ trong tiến độ. */
const NEXT_STEPS: Record<IncidentStatus, IncidentStatus[]> = {
  NEW: ['ACKNOWLEDGED', 'IN_PROGRESS', 'CLOSED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'CLOSED'],
  IN_PROGRESS: ['CLOSED'],
  CLOSED: [],
  CANCELLED: [],
};

/**
 * Chi tiết một yêu cầu sự cố. Một màn cho cả 5 trạng thái: phần hành động ở cuối đổi theo trạng thái,
 * Đã đóng và Đã hủy chỉ xem.
 */
@Component({
  selector: 'app-incident-detail-page',
  imports: [RouterLink, ReactiveFormsModule, StatusTag],
  templateUrl: './incident-detail-page.html',
  styleUrl: './incident-detail-page.css',
})
export class IncidentDetailPage {
  private readonly service = inject(IncidentService);
  private readonly realtime = inject(IncidentRealtimeService);
  private subscription?: Subscription;

  protected readonly incident = signal<IncidentDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly actionError = signal<string | null>(null);

  // Hành động không thể hoàn tác (Hoàn thành, Hủy) cần bấm xác nhận lần hai.
  protected readonly pending = signal<'complete' | 'cancel' | null>(null);
  protected readonly assigneeMissing = signal(false);
  protected readonly cancelNoteMissing = signal(false);

  protected readonly assignee = new FormControl('', { nonNullable: true });
  protected readonly resultNote = new FormControl('', { nonNullable: true });
  protected readonly cancelReason = new FormControl<CancelReason>('MISTAKE', { nonNullable: true });
  protected readonly cancelNote = new FormControl('', { nonNullable: true });

  protected readonly cancelReasons = CANCEL_REASONS;
  protected readonly channelLabel = CHANNEL_LABEL;
  protected readonly formatDateTime = formatDateTime;

  protected readonly timeline = computed(() => {
    const inc = this.incident();
    if (!inc) return [];
    const done = inc.events.map((e) => {
      const parts = [STEP_LABEL[e.status], formatDateTime(e.createdAt)];
      if (e.status !== 'NEW') parts.push(e.createdBy);
      if (e.status === 'IN_PROGRESS' && e.assigneeName) parts.push(`phụ trách ${e.assigneeName}`);
      return { id: e.id, text: parts.join(' · '), done: true };
    });
    const next = NEXT_STEPS[inc.status].map((s) => ({ id: s, text: STEP_LABEL[s], done: false }));
    return [...done, ...next];
  });

  protected readonly resultText = computed(() => {
    const events = [...(this.incident()?.events ?? [])].reverse();
    return events.find((e) => e.status === 'CLOSED')?.note ?? null;
  });
  protected readonly cancelReasonText = computed(() => {
    const reason = this.incident()?.cancelReason;
    return CANCEL_REASONS.find((r) => r.value === reason)?.label ?? 'Cư dân tự hủy';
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

  protected acknowledge(): void {
    this.act((id) => this.service.acknowledge(id));
  }

  protected start(): void {
    const name = this.assignee.value.trim();
    if (!name) {
      this.assigneeMissing.set(true);
      return;
    }
    this.act((id) => this.service.start(id, name));
  }

  protected changeAssignee(): void {
    const name = this.assignee.value.trim();
    if (!name) {
      this.assigneeMissing.set(true);
      return;
    }
    this.act((id) => this.service.changeAssignee(id, name));
  }

  protected complete(): void {
    if (this.pending() !== 'complete') {
      this.pending.set('complete');
      return;
    }
    const note = this.resultNote.value.trim() || null;
    this.act((id) => this.service.complete(id, note));
  }

  protected revert(): void {
    this.act((id) => this.service.revert(id));
  }

  protected cancel(): void {
    const note = this.cancelNote.value.trim();
    if (this.cancelReason.value === 'OTHER' && !note) {
      this.cancelNoteMissing.set(true);
      return;
    }
    if (this.pending() !== 'cancel') {
      this.pending.set('cancel');
      return;
    }
    this.act((id) => this.service.cancel(id, this.cancelReason.value, note || null));
  }

  protected dismissPending(): void {
    this.pending.set(null);
  }

  private act(call: (id: string) => Observable<IncidentDetail>): void {
    const id = this.incident()?.id;
    if (!id) return;
    this.busy.set(true);
    this.actionError.set(null);
    call(id)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (updated) => this.apply(updated),
        error: (err: HttpErrorResponse) =>
          this.actionError.set(
            err.status === 409
              ? 'Trạng thái yêu cầu đã thay đổi. Tải lại trang để xem trạng thái mới.'
              : err.status === 422
                ? 'Thông tin chưa hợp lệ. Kiểm tra lại rồi thử lại.'
                : 'Chưa thực hiện được. Thử lại sau ít phút.',
          ),
      });
  }

  private apply(detail: IncidentDetail): void {
    this.incident.set(detail);
    this.assignee.setValue(detail.assigneeName ?? '');
    this.resultNote.setValue('');
    this.cancelNote.setValue('');
    this.cancelReason.setValue('MISTAKE');
    this.pending.set(null);
    this.assigneeMissing.set(false);
    this.cancelNoteMissing.set(false);
  }

  private load(id: string): void {
    this.subscription?.unsubscribe();
    this.incident.set(null);
    this.error.set(null);
    this.actionError.set(null);
    this.subscription = this.service.get(id).subscribe({
      next: (detail) => this.apply(detail),
      error: (err: HttpErrorResponse) =>
        this.error.set(
          err.status === 404 ? 'Không tìm thấy yêu cầu này.' : 'Chưa tải được yêu cầu.',
        ),
    });
  }
}

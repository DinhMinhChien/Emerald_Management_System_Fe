import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, map } from 'rxjs';

import { formatDate, formatDateTime } from '../../../core/format';
import { StatusTag } from '../../../shared/status-tag';
import { RELATION_LABEL } from '../apartments/apartment.models';
import { AccountActionDialog } from './account-action-dialog';
import { EditResidentDialog } from './edit-resident-dialog';
import {
  END_REASON_LABEL,
  GENDER_LABEL,
  ResidentDetail,
  ResidentHistoryItem,
} from './resident.models';
import { ResidentService } from './resident.service';

@Component({
  selector: 'app-resident-profile-page',
  imports: [RouterLink, StatusTag, EditResidentDialog, AccountActionDialog],
  templateUrl: './resident-profile-page.html',
  styleUrl: './resident-profile-page.css',
})
export class ResidentProfilePage {
  private readonly service = inject(ResidentService);
  private subscription?: Subscription;

  protected readonly resident = signal<ResidentDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly dialog = signal<'edit' | 'reset' | 'lock' | null>(null);

  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly genderLabel = (r: ResidentDetail): string => (r.gender ? GENDER_LABEL[r.gender] : '—');
  protected readonly relationText = (item: {
    role: 'HEAD' | 'MEMBER';
    relation: keyof typeof RELATION_LABEL | null;
  }): string => (item.role === 'HEAD' ? 'Chủ hộ' : item.relation ? RELATION_LABEL[item.relation] : '');
  protected readonly reasonText = (h: ResidentHistoryItem): string =>
    h.endReason ? END_REASON_LABEL[h.endReason] : '—';

  constructor() {
    const destroyRef = inject(DestroyRef);
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('id') ?? ''),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((id) => this.load(id));
  }

  protected onSaved(updated: ResidentDetail): void {
    this.resident.set(updated);
    this.dialog.set(null);
  }

  protected onLocked(): void {
    this.dialog.set(null);
    const id = this.resident()?.id;
    if (id) this.load(id);
  }

  private load(id: string): void {
    this.subscription?.unsubscribe();
    this.resident.set(null);
    this.error.set(null);
    this.subscription = this.service.get(id).subscribe({
      next: (resident) => this.resident.set(resident),
      error: (err: HttpErrorResponse) =>
        this.error.set(
          err.status === 404 ? 'Không tìm thấy cư dân này.' : 'Chưa tải được hồ sơ cư dân.',
        ),
    });
  }
}

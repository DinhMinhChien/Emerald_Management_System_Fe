import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth.service';
import { formatDate, formatVnd } from '../../../core/format';
import { IncidentRealtimeService } from '../../../core/incident-realtime.service';
import { StatusTag } from '../../../shared/status-tag';
import { SubmitIncidentDialog } from '../incidents/submit-incident-dialog';
import { PortalHome, PortalInvoice } from '../portal.models';
import { PortalService } from '../portal.service';

@Component({
  selector: 'app-resident-home-page',
  imports: [RouterLink, StatusTag, SubmitIncidentDialog],
  templateUrl: './resident-home-page.html',
  styleUrl: './resident-home-page.css',
})
export class ResidentHomePage {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(PortalService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(IncidentRealtimeService);

  protected readonly home = signal<PortalHome | null>(null);
  protected readonly failed = signal(false);
  protected readonly creating = signal(false);

  protected readonly formatDate = formatDate;
  protected readonly formatVnd = formatVnd;
  protected readonly isUnpaid = (i: PortalInvoice): boolean =>
    i.displayStatus === 'PENDING' || i.displayStatus === 'OVERDUE';

  constructor() {
    this.load();
    this.realtime.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load());
  }

  protected load(): void {
    this.failed.set(false);
    this.service
      .home()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (home) => this.home.set(home),
        error: () => this.failed.set(true),
      });
  }

  protected onSent(id: string): void {
    this.creating.set(false);
    this.router.navigate(['/resident/incidents'], { queryParams: { sent: id } });
  }
}

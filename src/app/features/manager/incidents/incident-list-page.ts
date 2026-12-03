import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';

import { formatDate } from '../../../core/format';
import { IncidentRealtimeService } from '../../../core/incident-realtime.service';
import { StatusTag } from '../../../shared/status-tag';
import { Page, Tower } from '../apartments/apartment.models';
import { ApartmentService } from '../apartments/apartment.service';
import { CreateIncidentDialog } from './create-incident-dialog';
import { IncidentListItem, IncidentSummary } from './incident.models';
import { IncidentQuery, IncidentService } from './incident.service';

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'Mới' },
  { value: 'ACKNOWLEDGED', label: 'Đã tiếp nhận' },
  { value: 'IN_PROGRESS', label: 'Đang xử lý' },
  { value: 'CLOSED', label: 'Đã đóng' },
  { value: 'CANCELLED', label: 'Đã hủy' },
] as const;

@Component({
  selector: 'app-incident-list-page',
  imports: [RouterLink, StatusTag, CreateIncidentDialog],
  templateUrl: './incident-list-page.html',
  styleUrl: './incident-list-page.css',
})
export class IncidentListPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(IncidentService);
  private readonly realtime = inject(IncidentRealtimeService);

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly formatDate = formatDate;

  protected readonly towers = toSignal(
    inject(ApartmentService).towers().pipe(catchError(() => of<Tower[]>([]))),
    { initialValue: [] as Tower[] },
  );

  // Bộ lọc nằm trên URL (?q=&towerId=&status=&page=).
  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed<IncidentQuery>(() => {
    const p = this.params();
    return {
      q: p.get('q') ?? '',
      towerId: p.get('towerId') ?? '',
      status: p.get('status') ?? '',
      page: Number(p.get('page')) || 1,
    };
  });

  protected readonly result = signal<Page<IncidentListItem> | null>(null);
  protected readonly summary = signal<IncidentSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly creating = signal(false);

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

  protected readonly assignee = (i: IncidentListItem): string =>
    i.assigneeName ?? (i.status === 'CANCELLED' ? '—' : 'Chưa phân công');

  private readonly reloadTick = signal(0);
  private readonly search$ = new Subject<string>();

  constructor() {
    this.realtime.events$.pipe(takeUntilDestroyed()).subscribe(() => this.reload());

    toObservable(
      computed(() => {
        return {
          query: this.query(),
          reloadTick: this.reloadTick(),
        };
      }),
    )
      .pipe(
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

    toObservable(this.reloadTick)
      .pipe(
        switchMap(() => this.service.summary().pipe(catchError(() => of(null)))),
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

  protected setTower(id: string): void {
    this.setParams({ towerId: id || null, page: null });
  }

  protected setStatus(status: string): void {
    this.setParams({ status: status || null, page: null });
  }

  protected goToPage(page: number): void {
    this.setParams({ page: page > 1 ? page : null });
  }

  protected reload(): void {
    this.reloadTick.update((n) => n + 1);
  }

  protected onCreated(id: string): void {
    this.creating.set(false);
    this.router.navigate(['/manager/incidents', id]);
  }

  private setParams(patch: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }
}

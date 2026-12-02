import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';

import { StatusTag } from '../../../shared/status-tag';
import { Page, RELATION_LABEL } from '../apartments/apartment.models';
import { AddHeadDialog } from './add-head-dialog';
import { ResidentListItem } from './resident.models';
import { ResidentService } from './resident.service';

@Component({
  selector: 'app-resident-list-page',
  imports: [RouterLink, StatusTag, AddHeadDialog],
  templateUrl: './resident-list-page.html',
  styleUrl: './resident-list-page.css',
})
export class ResidentListPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(ResidentService);

  // Từ khóa và trang nằm trên URL (?q=&page=) để chia sẻ và quay lại được.
  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed(() => {
    const p = this.params();
    return { q: p.get('q') ?? '', page: Number(p.get('page')) || 1 };
  });

  protected readonly result = signal<Page<ResidentListItem> | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly adding = signal(false);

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

  protected readonly relationLabel = (r: ResidentListItem): string =>
    r.relation ? RELATION_LABEL[r.relation] : '';

  private readonly reloadTick = signal(0);
  private readonly search$ = new Subject<string>();

  constructor() {
    toObservable(
      computed(() => {
        this.reloadTick();
        return this.query();
      }),
    )
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.failed.set(false);
        }),
        switchMap((query) =>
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

    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((q) => this.setParams({ q: q.trim() || null, page: null }));
  }

  protected onSearch(value: string): void {
    this.search$.next(value);
  }

  protected goToPage(page: number): void {
    this.setParams({ page: page > 1 ? page : null });
  }

  protected reload(): void {
    this.reloadTick.update((n) => n + 1);
  }

  protected onCreated(id: string): void {
    this.adding.set(false);
    this.router.navigate(['/manager/residents', id]);
  }

  private setParams(patch: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }
}

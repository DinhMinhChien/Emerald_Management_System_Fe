import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import type { IncidentStatus, InvoiceDisplayStatus } from '../../../shared/status';
import { DashboardResponse } from './dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  get(): Observable<DashboardResponse> {
    return this.http
      .get<{
        period: { year: number; month: number } | null;
        occupancy: { occupied: number; total: number };
        collection: { collectedAmount: number; totalAmount: number } | null;
        overdueApartments: number;
        incidents: { needHandling: number; newCount: number; inProgress: number };
        todo: { pendingInvoices: number; overdueInvoices: number; unacknowledgedIncidents: number };
        latestIncidents: { id: string; title: string; area: string; status: IncidentStatus }[];
        recentInvoices: {
          id: string;
          apartmentCode: string;
          recipientName: string;
          totalAmount: number;
          displayStatus: InvoiceDisplayStatus;
        }[];
      }>('/api/v1/manager/dashboard')
      .pipe(
        map((data) => ({
          period: data.period,
          occupancy: data.occupancy,
          collection: data.collection,
          overdue: { apartmentCount: data.overdueApartments, amount: null },
          incidents: {
            open: data.incidents.needHandling,
            newCount: data.incidents.newCount,
            inProgress: data.incidents.inProgress,
          },
          pending: {
            pendingInvoices: data.todo.pendingInvoices,
            overdueInvoices: data.todo.overdueInvoices,
            newIncidents: data.todo.unacknowledgedIncidents,
          },
          recentIncidents: data.latestIncidents,
          recentInvoices: data.recentInvoices.map((invoice) => ({
            ...invoice,
            residentName: invoice.recipientName,
          })),
        })),
      );
  }
}

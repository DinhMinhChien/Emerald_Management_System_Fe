import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Page } from '../apartments/apartment.models';
import {
  AvailableMonths,
  BillingPeriod,
  BillingPreview,
  CreatePeriodRequest,
  FeeTariffs,
  InvoiceDetail,
  InvoiceListItem,
  InvoiceSummary,
  MonthlyInvoiceSummary,
  VoidReason,
  YearMonth,
} from './invoice.models';

const API = '/api/v1/manager';

interface InvoiceListResponse {
  items: {
    id: string;
    period: { id: string; year: number; month: number };
    apartment: { id: string; code: string };
    recipientName: string;
    totalAmount: number;
    dueDate: string;
    displayStatus: InvoiceListItem['displayStatus'];
    paidOn: string | null;
  }[];
  total: number;
  page: number;
  size: number;
}

interface InvoiceDetailResponse {
  id: string;
  period: { year: number; month: number };
  apartment: { id: string; code: string; towerName: string };
  recipient: { fullName: string } | null;
  areaM2: number;
  serviceTierName: string | null;
  displayStatus: InvoiceDetail['displayStatus'];
  dueDate: string;
  issuedAt: string;
  items: { feeType: string; description: string; amount: number }[];
  totalAmount: number;
  payment: InvoiceDetail['payment'];
  void: InvoiceDetail['voided'];
}

function mapInvoiceList(page: InvoiceListResponse): Page<InvoiceListItem> {
  return {
    ...page,
    items: page.items.map((item) => ({
      id: item.id,
      year: item.period.year,
      month: item.period.month,
      apartmentId: item.apartment.id,
      apartmentCode: item.apartment.code,
      recipientName: item.recipientName,
      totalAmount: item.totalAmount,
      issuedOn: item.dueDate,
      dueDate: item.dueDate,
      displayStatus: item.displayStatus,
      paidOn: item.paidOn,
    })),
  };
}

function mapInvoiceDetail(invoice: InvoiceDetailResponse): InvoiceDetail {
  return {
    id: invoice.id,
    year: invoice.period.year,
    month: invoice.period.month,
    apartmentId: invoice.apartment.id,
    apartmentCode: invoice.apartment.code,
    towerName: invoice.apartment.towerName,
    recipientName: invoice.recipient?.fullName ?? '',
    areaM2: invoice.areaM2,
    serviceTierName: invoice.serviceTierName,
    totalAmount: invoice.totalAmount,
    issuedOn: invoice.issuedAt,
    dueDate: invoice.dueDate,
    displayStatus: invoice.displayStatus,
    items: invoice.items.map((item) => ({
      name: item.feeType,
      description: item.description,
      amount: item.amount,
    })),
    payment: invoice.payment,
    voided: invoice.void,
  };
}

export interface InvoiceQuery {
  periodId: string;
  towerId: string;
  /** PENDING, PAID, OVERDUE hoặc VOID. Rỗng là mọi trạng thái. */
  status: string;
  q: string;
  page: number;
}

function filterParams(query: Omit<InvoiceQuery, 'page'>): HttpParams {
  let params = new HttpParams();
  if (query.periodId) params = params.set('periodId', query.periodId);
  if (query.towerId) params = params.set('towerId', query.towerId);
  if (query.status) params = params.set('status', query.status);
  if (query.q) params = params.set('q', query.q);
  return params;
}

@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly http = inject(HttpClient);

  periods(): Observable<BillingPeriod[]> {
    const params = new HttpParams().set('page', 1).set('size', 100);
    return this.http.get<InvoiceListResponse>(`${API}/invoices`, { params }).pipe(
      map((page) => {
        const periods = new Map<string, BillingPeriod>();
        for (const invoice of page.items) {
          if (!periods.has(invoice.period.id)) {
            periods.set(invoice.period.id, {
              id: invoice.period.id,
              year: invoice.period.year,
              month: invoice.period.month,
              dueDate: invoice.dueDate,
              invoiceCount: 0,
            });
          }
        }
        return [...periods.values()];
      }),
    );
  }

  list(query: InvoiceQuery, size = 15): Observable<Page<InvoiceListItem>> {
    const params = filterParams(query).set('page', query.page).set('size', size);
    return this.http
      .get<InvoiceListResponse>(`${API}/invoices`, { params })
      .pipe(map(mapInvoiceList));
  }

  summary(periodId?: string): Observable<InvoiceSummary> {
    const params = periodId ? new HttpParams().set('periodId', periodId) : undefined;
    return this.http.get<InvoiceSummary>(`${API}/invoices/summary`, { params });
  }

  monthlySummary(year?: number): Observable<MonthlyInvoiceSummary> {
    const params = year === undefined ? undefined : new HttpParams().set('year', year);
    return this.http.get<MonthlyInvoiceSummary>(`${API}/invoices/monthly-summary`, { params });
  }

  /** Cùng bộ lọc với danh sách, trả file Excel định dạng XLSX. */
  exportList(query: Omit<InvoiceQuery, 'page'>): Observable<Blob> {
    const params = filterParams(query).set('format', 'xlsx');
    return this.http.get(`${API}/invoices/export`, {
      params,
      responseType: 'blob',
    });
  }

  get(id: string): Observable<InvoiceDetail> {
    return this.http
      .get<InvoiceDetailResponse>(`${API}/invoices/${id}`)
      .pipe(map(mapInvoiceDetail));
  }

  /** Thu đủ cả hóa đơn. Trả 409 khi hóa đơn không còn ở trạng thái chờ thanh toán. */
  pay(id: string, body: { paidOn: string; note: string | null }): Observable<InvoiceDetail> {
    return this.http
      .post<InvoiceDetailResponse>(`${API}/invoices/${id}/pay`, body)
      .pipe(map(mapInvoiceDetail));
  }

  /** Chỉ hủy được hóa đơn chưa thanh toán. Trả 409 nếu đã thanh toán hoặc đã hủy. */
  voidInvoice(id: string, body: { reason: VoidReason; note: string | null }): Observable<InvoiceDetail> {
    return this.http
      .post<InvoiceDetailResponse>(`${API}/invoices/${id}/void`, body)
      .pipe(map(mapInvoiceDetail));
  }

  /** In hóa đơn hoặc biên lai (PDF). Biên lai chỉ có khi đã thanh toán. */
  print(id: string, type: 'invoice' | 'receipt'): Observable<Blob> {
    return this.http.get(`${API}/invoices/${id}/print`, {
      params: new HttpParams().set('type', type),
      responseType: 'blob',
    });
  }

  availableMonths(): Observable<AvailableMonths> {
    return this.http
      .get<{ items: AvailableMonths['months']; defaultMonth: YearMonth | null }>(
        `${API}/billing-periods/available-months`,
      )
      .pipe(map(({ items, defaultMonth }) => ({ months: items, defaultMonth })));
  }

  preview(year: number, month: number, page: number, size = 10): Observable<BillingPreview> {
    const params = new HttpParams()
      .set('year', year)
      .set('month', month)
      .set('page', page)
      .set('size', size);
    return this.http
      .get<{
        invoiceCount: number;
        skippedVacantCount: number;
        apartments: {
          items: {
            apartmentId: string;
            code: string;
            areaM2: number;
            serviceTierName: string;
            items: { feeType: string; amount: number }[];
            totalAmount: number;
          }[];
          total: number;
          page: number;
          size: number;
        };
      }>(`${API}/billing-periods/preview`, { params })
      .pipe(
        map((response) => ({
          invoiceCount: response.invoiceCount,
          skippedCount: response.skippedVacantCount,
          rows: {
            ...response.apartments,
            items: response.apartments.items.map((apartment) => ({
              apartmentId: apartment.apartmentId,
              apartmentCode: apartment.code,
              areaM2: apartment.areaM2,
              serviceTierName: apartment.serviceTierName,
              managementFee: apartment.items.find((item) => item.feeType === 'MANAGEMENT')?.amount ?? 0,
              serviceFee: apartment.items.find((item) => item.feeType === 'SERVICE')?.amount ?? 0,
              parkingFee: apartment.items
                .filter((item) => item.feeType.startsWith('PARKING_'))
                .reduce((sum, item) => sum + item.amount, 0),
              total: apartment.totalAmount,
            })),
          },
        })),
      );
  }

  tariffs(): Observable<FeeTariffs> {
    return this.http
      .get<{
        management: { amount: number };
        serviceTiers: FeeTariffs['service'];
        parkingMotorbike: { amount: number };
        parkingCar: { amount: number };
      }>(`${API}/fee-tariffs/current`)
      .pipe(
        map((response) => ({
          management: response.management.amount,
          service: response.serviceTiers,
          parkingMotorbike: response.parkingMotorbike.amount,
          parkingCar: response.parkingCar.amount,
        })),
      );
  }

  /** Phát hành kỳ và toàn bộ hóa đơn. Trả 409 khi tháng này đã có kỳ. */
  createPeriod(body: CreatePeriodRequest): Observable<{ id: string; invoiceCount: number }> {
    return this.http
      .post<{ periodId: string; issuedInvoiceCount: number }>(`${API}/billing-periods`, body)
      .pipe(map((response) => ({ id: response.periodId, invoiceCount: response.issuedInvoiceCount })));
  }

  /** Tab Hóa đơn của căn hộ dùng lại danh sách chung với bộ lọc apartmentId. */
  listByApartment(apartmentId: string): Observable<InvoiceListItem[]> {
    const params = new HttpParams().set('apartmentId', apartmentId).set('size', 100);
    return this.http
      .get<InvoiceListResponse>(`${API}/invoices`, { params })
      .pipe(map((page) => mapInvoiceList(page).items));
  }
}

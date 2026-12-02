import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Page } from '../apartments/apartment.models';
import {
  CancelReason,
  CreateIncidentRequest,
  IncidentDetail,
  IncidentListItem,
  IncidentSummary,
} from './incident.models';

const API = '/api/v1/manager/incidents';

interface IncidentApiDetail {
  id: string;
  title: string;
  description: string | null;
  area: string;
  apartment: { id: string; code: string };
  reporterName: string;
  channel: IncidentDetail['channel'];
  status: IncidentDetail['status'];
  assigneeName: string | null;
  cancellation: { reason: CancelReason } | null;
  createdAt: string;
  attachments: IncidentDetail['attachments'];
  timeline: {
    status: IncidentDetail['status'];
    at: string;
    actorName: string | null;
    assigneeName: string | null;
    note: string | null;
  }[];
}

function mapIncidentDetail(incident: IncidentApiDetail): IncidentDetail {
  return {
    id: incident.id,
    title: incident.title,
    description: incident.description,
    area: incident.area,
    apartmentId: incident.apartment.id,
    apartmentCode: incident.apartment.code,
    reporterName: incident.reporterName,
    channel: incident.channel,
    status: incident.status,
    assigneeName: incident.assigneeName,
    cancelReason: incident.cancellation?.reason ?? null,
    createdAt: incident.createdAt,
    attachments: incident.attachments,
    events: incident.timeline.map((event, index) => ({
      id: `${incident.id}-${index}`,
      status: event.status,
      assigneeName: event.assigneeName,
      note: event.note,
      createdAt: event.at,
      createdBy: event.actorName ?? '',
    })),
  };
}

export interface IncidentQuery {
  q: string;
  towerId: string;
  status: string;
  page: number;
}

@Injectable({ providedIn: 'root' })
export class IncidentService {
  private readonly http = inject(HttpClient);

  private readonly mapListPage = (page: {
    items: {
      id: string;
      title: string;
      area: string;
      tower: { name: string };
      reporterName: string;
      reporterApartmentCode: string | null;
      channel: IncidentListItem['channel'];
      assigneeName: string | null;
      status: IncidentListItem['status'];
      createdAt: string;
    }[];
    total: number;
    page: number;
    size: number;
  }): Page<IncidentListItem> => ({
    ...page,
    items: page.items.map((item) => ({
      id: item.id,
      title: item.title,
      area: `${item.tower.name} · ${item.area}`,
      apartmentId: '',
      apartmentCode: item.reporterApartmentCode ?? '',
      reporterName: item.reporterName,
      channel: item.channel,
      createdAt: item.createdAt,
      assigneeName: item.assigneeName,
      status: item.status,
    })),
  });

  list(query: IncidentQuery, size = 20): Observable<Page<IncidentListItem>> {
    let params = new HttpParams().set('page', query.page).set('size', size);
    if (query.q) params = params.set('q', query.q);
    if (query.towerId) params = params.set('towerId', query.towerId);
    if (query.status) params = params.set('status', query.status);
    return this.http
      .get<Parameters<typeof this.mapListPage>[0]>(API, { params })
      .pipe(map(this.mapListPage));
  }

  summary(): Observable<IncidentSummary> {
    return this.http
      .get<{
        total: number;
        newCount: number;
        acknowledged: number;
        inProgress: number;
        closed: number;
        cancelled: number;
      }>(`${API}/summary`)
      .pipe(
        map((summary) => ({
          NEW: summary.newCount,
          ACKNOWLEDGED: summary.acknowledged,
          IN_PROGRESS: summary.inProgress,
          CLOSED: summary.closed,
          CANCELLED: summary.cancelled,
        })),
      );
  }

  get(id: string): Observable<IncidentDetail> {
    return this.http.get<IncidentApiDetail>(`${API}/${id}`).pipe(map(mapIncidentDetail));
  }

  /** BQL tạo thay cư dân. */
  create(body: CreateIncidentRequest): Observable<IncidentDetail> {
    if (!body.files) return this.http.post<IncidentDetail>(API, body);
    const form = new FormData();
    form.append('apartmentId', body.apartmentId);
    if (body.reportedBy) form.append('reportedBy', body.reportedBy);
    if (body.reporterName) form.append('reporterName', body.reporterName);
    form.append('channel', body.channel);
    form.append('area', body.area);
    form.append('title', body.title);
    if (body.description) form.append('description', body.description);
    body.files.forEach((file) => form.append('files', file));
    return this.http.post<IncidentApiDetail>(API, form).pipe(map(mapIncidentDetail));
  }

  /** NEW -> ACKNOWLEDGED */
  acknowledge(id: string): Observable<IncidentDetail> {
    return this.http
      .post<IncidentApiDetail>(`${API}/${id}/acknowledge`, {})
      .pipe(map(mapIncidentDetail));
  }

  /** ACKNOWLEDGED -> IN_PROGRESS, bắt buộc có người phụ trách. */
  start(id: string, assigneeName: string): Observable<IncidentDetail> {
    return this.http
      .post<IncidentApiDetail>(`${API}/${id}/start`, { assigneeName })
      .pipe(map(mapIncidentDetail));
  }

  /** Đổi người phụ trách khi đang xử lý. */
  changeAssignee(id: string, assigneeName: string): Observable<IncidentDetail> {
    return this.http
      .patch<IncidentApiDetail>(`${API}/${id}/assignee`, { assigneeName })
      .pipe(map(mapIncidentDetail));
  }

  /** IN_PROGRESS -> CLOSED, kèm ghi chú kết quả. */
  complete(id: string, note: string | null): Observable<IncidentDetail> {
    return this.http
      .post<IncidentApiDetail>(`${API}/${id}/complete`, { note })
      .pipe(map(mapIncidentDetail));
  }

  /** IN_PROGRESS -> ACKNOWLEDGED */
  revert(id: string): Observable<IncidentDetail> {
    return this.http
      .post<IncidentApiDetail>(`${API}/${id}/revert`, {})
      .pipe(map(mapIncidentDetail));
  }

  /** NEW, ACKNOWLEDGED hoặc IN_PROGRESS -> CANCELLED. Trả 409 khi đã đóng hoặc đã hủy. */
  cancel(id: string, cancelReason: CancelReason, note: string | null): Observable<IncidentDetail> {
    return this.http
      .post<IncidentApiDetail>(`${API}/${id}/cancel`, { cancelReason, note })
      .pipe(map(mapIncidentDetail));
  }

  /** Tab Sự cố của căn hộ dùng lại danh sách chung với bộ lọc apartmentId. */
  listByApartment(apartmentId: string): Observable<IncidentListItem[]> {
    const params = new HttpParams().set('apartmentId', apartmentId).set('size', 100);
    return this.http
      .get<Parameters<typeof this.mapListPage>[0]>(API, { params })
      .pipe(map((page) => this.mapListPage(page).items));
  }
}

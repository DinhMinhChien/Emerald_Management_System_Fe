import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Page } from '../manager/apartments/apartment.models';
import {
  AddMemberRequest,
  CreatePortalIncidentRequest,
  PortalHome,
  PortalIncidentDetail,
  PortalIncidentItem,
  PortalInvoice,
  PortalInvoiceList,
  PortalProfile,
} from './portal.models';

const API = '/api/v1/resident';

/** Mọi endpoint /resident tự giới hạn theo căn của người đăng nhập, không nhận apartmentId từ giao diện. */
@Injectable({ providedIn: 'root' })
export class PortalService {
  private readonly http = inject(HttpClient);

  home(): Observable<PortalHome> {
    return this.http.get<{
      resident: { fullName: string };
      apartment: { code: string };
      currentInvoice: (Omit<PortalInvoice, 'year' | 'month'> & { period: { year: number; month: number } }) | null;
      openIncidents: { id: string; title: string; status: PortalIncidentItem['status'] }[];
      recentInvoices: (Omit<PortalInvoice, 'year' | 'month'> & { period: { year: number; month: number } })[];
    }>(`${API}/home`).pipe(
      map((response) => ({
        apartmentCode: response.apartment.code,
        currentInvoice: response.currentInvoice
          ? {
              ...response.currentInvoice,
              year: response.currentInvoice.period.year,
              month: response.currentInvoice.period.month,
              paidOn: null,
            }
          : null,
        openIncidents: response.openIncidents.map((incident) => ({
          ...incident,
          area: '',
          createdAt: '',
          assigneeName: null,
        })),
        recentInvoices: response.recentInvoices.map((invoice) => ({
          ...invoice,
          year: invoice.period.year,
          month: invoice.period.month,
          paidOn: null,
        })),
      })),
    );
  }

  invoices(): Observable<PortalInvoiceList> {
    return this.http.get<{
      outstanding: PortalInvoiceList['outstanding'];
      items: {
        id: string;
        period: { year: number; month: number };
        totalAmount: number;
        dueDate: string;
        displayStatus: PortalInvoice['displayStatus'];
        paidOn: string | null;
      }[];
    }>(`${API}/invoices`).pipe(
      map(({ items, outstanding }) => ({
        outstanding,
        items: items.map((invoice) => ({
          ...invoice,
          year: invoice.period.year,
          month: invoice.period.month,
        })),
      })),
    );
  }

  profile(): Observable<PortalProfile> {
    return this.http.get<{
      personal: {
        fullName: string;
        birthDate: string | null;
        phone: string | null;
        email: string | null;
        nationalIdMasked: string | null;
      };
      account: { username: string } | null;
      apartment: {
        code: string;
        towerName: string;
        floor: number;
        areaM2: number;
        bedrooms: number;
        bathrooms: number;
        residingSince: string;
      };
      housemates: { residentId: string; fullName: string; relation: PortalProfile['housemates'][number]['relation']; phone: string | null }[];
      vehicles: PortalProfile['vehicles'];
    }>(`${API}/profile`).pipe(
      map((profile) => ({
        ...profile.personal,
        gender: null,
        username: profile.account?.username ?? null,
        isHead: true,
        apartment: {
          code: profile.apartment.code,
          towerName: profile.apartment.towerName,
          floor: profile.apartment.floor,
          areaM2: profile.apartment.areaM2,
          bedrooms: profile.apartment.bedrooms,
          bathrooms: profile.apartment.bathrooms,
          residentSince: profile.apartment.residingSince,
        },
        housemates: profile.housemates.map((person) => ({
          id: person.residentId,
          fullName: person.fullName,
          relation: person.relation,
          phone: person.phone,
        })),
        vehicles: profile.vehicles,
      })),
    );
  }

  addMember(body: AddMemberRequest): Observable<void> {
    return this.http.post<void>(`${API}/household-members`, body);
  }

  incidents(): Observable<PortalIncidentItem[]> {
    const params = new HttpParams().set('size', 50);
    return this.http.get<Page<{
      id: string;
      title: string;
      status: PortalIncidentItem['status'];
      assigneeName: string | null;
      createdAt: string;
    }>>(`${API}/incidents`, { params }).pipe(
      map((page) => page.items.map((incident) => ({
        ...incident,
        area: '',
      }))),
    );
  }

  incident(id: string): Observable<PortalIncidentDetail> {
    return this.http.get<{
      id: string;
      title: string;
      description: string | null;
      area: string;
      status: PortalIncidentDetail['status'];
      assigneeName: string | null;
      createdAt: string;
      attachments: PortalIncidentDetail['attachments'];
      timeline: { status: PortalIncidentDetail['status']; at: string; assigneeName: string | null; note?: string | null }[];
      resultNote: string | null;
      cancellation: { reason: PortalIncidentDetail['cancelReason']; cancelledBy: string } | null;
    }>(`${API}/incidents/${id}`).pipe(map(mapResidentIncident));
  }

  createIncident(body: CreatePortalIncidentRequest): Observable<PortalIncidentDetail> {
    if (!body.files) return this.http.post<PortalIncidentDetail>(`${API}/incidents`, body);
    const form = new FormData();
    form.append('area', body.area);
    form.append('title', body.title);
    form.append('description', body.description);
    body.files.forEach((file) => form.append('files', file));
    return this.http.post<Parameters<typeof mapResidentIncident>[0]>(`${API}/incidents`, form)
      .pipe(map(mapResidentIncident));
  }

  /** Chỉ hủy được yêu cầu còn NEW của căn mình. Trả 409 khi BQL đã tiếp nhận. */
  cancelIncident(id: string): Observable<PortalIncidentDetail> {
    return this.http
      .post<Parameters<typeof mapResidentIncident>[0]>(`${API}/incidents/${id}/cancel`, {})
      .pipe(map(mapResidentIncident));
  }
}

function mapResidentIncident(incident: {
  id: string;
  title: string;
  description: string | null;
  area: string;
  status: PortalIncidentDetail['status'];
  assigneeName: string | null;
  createdAt: string;
  attachments: PortalIncidentDetail['attachments'];
  timeline: { status: PortalIncidentDetail['status']; at: string; assigneeName: string | null; note?: string | null }[];
  resultNote: string | null;
  cancellation: { reason: PortalIncidentDetail['cancelReason']; cancelledBy: string } | null;
}): PortalIncidentDetail {
  return {
    id: incident.id,
    title: incident.title,
    description: incident.description,
    area: incident.area,
    status: incident.status,
    assigneeName: incident.assigneeName,
    createdAt: incident.createdAt,
    attachments: incident.attachments,
    events: incident.timeline.map((event, index) => ({
      id: `${incident.id}-${index}`,
      status: event.status,
      assigneeName: event.assigneeName,
      note: event.note ?? (event.status === 'CLOSED' ? incident.resultNote : null),
      createdAt: event.at,
      createdBy: '',
    })),
    cancelReason: incident.cancellation?.reason ?? null,
  };
}

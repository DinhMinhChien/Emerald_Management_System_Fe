import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Page } from '../apartments/apartment.models';
import {
  CreateHeadRequest,
  ResidentDetail,
  ResidentListItem,
  UpdateResidentRequest,
} from './resident.models';

const API = '/api/v1/manager/residents';

interface ResidentListResponse {
  items: {
    id: string;
    fullName: string;
    phone: string | null;
    apartment: { id: string; code: string; towerName: string };
    role: ResidentListItem['role'];
    relation: ResidentListItem['relation'];
    accountStatus: string | null;
  }[];
  total: number;
  page: number;
  size: number;
}

interface ResidentDetailResponse extends Omit<ResidentDetail, 'current' | 'history' | 'account'> {
  account: (Omit<NonNullable<ResidentDetail['account']>, 'createdOn'> & {
    createdAt: string;
  }) | null;
  currentResidency: {
    residencyId: string;
    apartment: { id: string; code: string; towerName: string; towerCode: string };
    role: ResidentListItem['role'];
    relation: ResidentListItem['relation'];
    startDate: string;
    housemates: { id: string; fullName: string }[];
  } | null;
  residencyHistory: {
    residencyId: string;
    apartment: { id: string; code: string; towerCode: string };
    role: ResidentListItem['role'];
    relation: ResidentListItem['relation'];
    startDate: string;
    endDate: string | null;
    endReason: ResidentDetail['history'][number]['endReason'];
  }[];
}

function mapResidentDetail(resident: ResidentDetailResponse): ResidentDetail {
  const current = resident.currentResidency;
  return {
    ...resident,
    account: resident.account
      ? {
          ...resident.account,
          createdOn: resident.account.createdAt,
        }
      : null,
    current: current
      ? {
          residencyId: current.residencyId,
          apartmentId: current.apartment.id,
          apartmentCode: current.apartment.code,
          towerName: current.apartment.towerName,
          floor: null,
          role: current.role,
          relation: current.relation,
          startDate: current.startDate,
          housemates: current.housemates.map((person) => person.fullName),
        }
      : null,
    history: resident.residencyHistory.map((item) => ({
      residencyId: item.residencyId,
      apartmentId: item.apartment.id,
      apartmentCode: item.apartment.code,
      role: item.role,
      relation: item.relation,
      startDate: item.startDate,
      endDate: item.endDate,
      endReason: item.endReason,
    })),
  };
}

@Injectable({ providedIn: 'root' })
export class ResidentService {
  private readonly http = inject(HttpClient);

  list(query: { q: string; page: number }, size = 15): Observable<Page<ResidentListItem>> {
    let params = new HttpParams().set('page', query.page).set('size', size);
    if (query.q) params = params.set('q', query.q);
    return this.http.get<ResidentListResponse>(API, { params }).pipe(
      map((page) => ({
        ...page,
        items: page.items.map((item) => ({
          id: item.id,
          fullName: item.fullName,
          apartmentId: item.apartment.id,
          apartmentCode: item.apartment.code,
          role: item.role,
          relation: item.relation,
          phone: item.phone,
          accountStatus:
            item.accountStatus === 'ACTIVE' || item.accountStatus === 'LOCKED'
              ? item.accountStatus
              : null,
        })),
      })),
    );
  }

  get(id: string): Observable<ResidentDetail> {
    return this.http.get<ResidentDetailResponse>(`${API}/${id}`).pipe(map(mapResidentDetail));
  }

  /** Tạo hồ sơ, lượt cư trú chủ hộ và tài khoản trong một giao dịch. */
  createHead(body: CreateHeadRequest): Observable<{ id: string }> {
    return this.http
      .post<{ residentId: string }>(`${API}/heads`, body)
      .pipe(map((response) => ({ id: response.residentId })));
  }

  update(id: string, body: UpdateResidentRequest): Observable<ResidentDetail> {
    return this.http
      .put<ResidentDetailResponse>(`${API}/${id}`, body)
      .pipe(map(mapResidentDetail));
  }

  /** Trả mật khẩu tạm thời để BQL chuyển cho cư dân. */
  resetPassword(id: string): Observable<{ temporaryPassword: string }> {
    return this.http.post<{ temporaryPassword: string }>(`${API}/${id}/account/reset-password`, {});
  }

  lock(id: string): Observable<void> {
    return this.http.post<void>(`${API}/${id}/account/lock`, {});
  }
}

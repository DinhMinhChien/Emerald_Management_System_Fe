import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';

import {
  ApartmentDetail,
  CreateApartmentRequest,
  ApartmentListItem,
  ApartmentQuery,
  Page,
  Residency,
  Tower,
} from './apartment.models';
import { ApartmentVehicles, Vehicle } from '../vehicles/vehicle.models';

const API = '/api/v1';
export const PAGE_SIZE = 15;

interface ApartmentListResponse {
  items: {
    id: string;
    code: string;
    tower: Tower;
    floor: number;
    areaM2: number;
    status: ApartmentListItem['status'];
    head: { residentId: string; fullName: string; phone: string } | null;
    debtAmount: number;
  }[];
  total: number;
  page: number;
  size: number;
}

interface ApartmentDetailResponse extends Omit<ApartmentDetail, 'outstandingAmount' | 'vehicles'> {
  debt: { totalAmount: number };
}

interface ResidencyResponse {
  items: {
    residencyId: string;
    resident: {
      id: string;
      fullName: string;
      phone: string | null;
      hasAccount: boolean;
    };
    role: Residency['role'];
    relation: Residency['relation'];
    startDate: string;
    endDate: string | null;
  }[];
}

interface ApartmentVehiclesResponse {
  quotas: { type: Vehicle['type']; max: number | null; used: number }[];
  parkingFee: { totalAmount: number | null };
  items: {
    id: string;
    type: Vehicle['type'];
    plateNumber: string;
    cardNumber: string;
    user: { id: string; fullName: string };
    issuedAt: string;
    revokedAt: string | null;
    status: Vehicle['status'];
  }[];
}

function mapVehicles(response: ApartmentVehiclesResponse): ApartmentVehicles {
  const quota = (type: Vehicle['type']) => response.quotas.find((item) => item.type === type);
  return {
    quotas: {
      motorbike: { used: quota('MOTORBIKE')?.used ?? 0, max: quota('MOTORBIKE')?.max ?? 0 },
      car: { used: quota('CAR')?.used ?? 0, max: quota('CAR')?.max ?? 0 },
    },
    monthlyParkingFee: response.parkingFee.totalAmount,
    vehicles: response.items.map((item) => ({
      id: item.id,
      type: item.type,
      plateNumber: item.plateNumber,
      cardNumber: item.cardNumber,
      userName: item.user.fullName,
      userResidentId: item.user.id,
      issuedAt: item.issuedAt,
      revokedAt: item.revokedAt,
      status: item.status,
    })),
  };
}

function mapApartmentItem(item: ApartmentListResponse['items'][number]): ApartmentListItem {
  return {
    id: item.id,
    code: item.code,
    towerName: item.tower.name,
    floor: item.floor,
    areaM2: item.areaM2,
    headName: item.head?.fullName ?? null,
    status: item.status,
    outstandingAmount: item.debtAmount,
  };
}

@Injectable({ providedIn: 'root' })
export class ApartmentService {
  private readonly http = inject(HttpClient);

  towers(): Observable<Tower[]> {
    return this.http.get<{ items: Tower[] }>(`${API}/towers`).pipe(map(({ items }) => items));
  }

  list(query: ApartmentQuery): Observable<Page<ApartmentListItem>> {
    let params = new HttpParams().set('page', query.page).set('size', PAGE_SIZE);
    if (query.q) params = params.set('q', query.q);
    if (query.towerId) params = params.set('towerId', query.towerId);
    if (query.status) params = params.set('status', query.status);
    return this.http.get<ApartmentListResponse>(`${API}/manager/apartments`, { params }).pipe(
      map((page) => ({
        ...page,
        items: page.items.map(mapApartmentItem),
      })),
    );
  }

  /** Mọi căn hộ, cho ô chọn căn trong các hộp thoại. */
  all(): Observable<ApartmentListItem[]> {
    return this.allPages(new HttpParams());
  }

  /** Căn chưa có chủ hộ, cho ô chọn căn khi thêm chủ hộ. */
  withoutHead(): Observable<ApartmentListItem[]> {
    return this.allPages(new HttpParams().set('hasHead', false));
  }

  /** Căn mới có trạng thái VACANT. Trả 409 khi mã căn hộ đã tồn tại. */
  create(body: CreateApartmentRequest): Observable<ApartmentDetail> {
    return this.http.post<ApartmentDetailResponse>(`${API}/manager/apartments`, body).pipe(
      map((apartment) => ({ ...apartment, outstandingAmount: apartment.debt.totalAmount, vehicles: { motorbike: { used: 0, max: 0 }, car: { used: 0, max: 0 } } })),
    );
  }

  get(id: string): Observable<ApartmentDetail> {
    return forkJoin({
      apartment: this.http.get<ApartmentDetailResponse>(`${API}/manager/apartments/${id}`),
      vehicles: this.http.get<ApartmentVehiclesResponse>(`${API}/manager/apartments/${id}/vehicles`),
    }).pipe(
      map(({ apartment, vehicles }) => ({
        ...apartment,
        outstandingAmount: apartment.debt.totalAmount,
        vehicles: mapVehicles(vehicles).quotas,
      })),
    );
  }

  /** current = true: chỉ những người đang cư trú. */
  residencies(id: string, current = false): Observable<Residency[]> {
    const params = current ? new HttpParams().set('current', true) : undefined;
    return this.http
      .get<ResidencyResponse>(`${API}/manager/apartments/${id}/residencies`, { params })
      .pipe(
        map(({ items }) =>
          items.map((item) => ({
            id: item.residencyId,
            residentId: item.resident.id,
            fullName: item.resident.fullName,
            role: item.role,
            relation: item.relation,
            phone: item.resident.phone,
            startDate: item.startDate,
            endDate: item.endDate,
            accountStatus: item.resident.hasAccount ? 'ACTIVE' : null,
          })),
        ),
      );
  }

  private allPages(filters: HttpParams): Observable<ApartmentListItem[]> {
    const size = 100;
    const requestPage = (page: number) =>
      this.http.get<ApartmentListResponse>(`${API}/manager/apartments`, {
        params: filters.set('page', page).set('size', size),
      });

    return requestPage(1).pipe(
      switchMap((first) => {
        const pageCount = Math.ceil(first.total / size);
        if (pageCount <= 1) return of(first.items.map(mapApartmentItem));
        const remaining = Array.from({ length: pageCount - 1 }, (_, index) =>
          requestPage(index + 2),
        );
        return forkJoin(remaining).pipe(
          map((pages) => [first, ...pages].flatMap((page) => page.items.map(mapApartmentItem))),
        );
      }),
    );
  }
}

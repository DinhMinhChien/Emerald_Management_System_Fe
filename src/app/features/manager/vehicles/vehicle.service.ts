import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApartmentVehicles, CreateVehicleRequest, Vehicle } from './vehicle.models';

const API = '/api/v1/manager';

@Injectable({ providedIn: 'root' })
export class VehicleService {
  private readonly http = inject(HttpClient);

  forApartment(apartmentId: string): Observable<ApartmentVehicles> {
    return this.http
      .get<{
        quotas: { type: Vehicle['type']; max: number | null; used: number }[];
        parkingFee: { totalAmount: number | null };
        items: (Vehicle & { user: { id: string; fullName: string } })[];
      }>(`${API}/apartments/${apartmentId}/vehicles`)
      .pipe(
        map((response) => {
          const quota = (type: Vehicle['type']) => response.quotas.find((item) => item.type === type);
          return {
            quotas: {
              motorbike: {
                used: quota('MOTORBIKE')?.used ?? 0,
                max: quota('MOTORBIKE')?.max ?? 0,
              },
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
        }),
      );
  }

  /** Trả 409 khi trùng biển số hoặc số thẻ đang gửi, 422 khi vượt hạn mức. */
  add(apartmentId: string, body: CreateVehicleRequest): Observable<Vehicle> {
    return this.http
      .post<Vehicle & { user: { id: string; fullName: string } }>(
        `${API}/apartments/${apartmentId}/vehicles`,
        body,
      )
      .pipe(
        map((vehicle) => ({
          id: vehicle.id,
          type: vehicle.type,
          plateNumber: vehicle.plateNumber,
          cardNumber: vehicle.cardNumber,
          userName: vehicle.user.fullName,
          userResidentId: vehicle.user.id,
          issuedAt: vehicle.issuedAt,
          revokedAt: vehicle.revokedAt,
          status: vehicle.status,
        })),
      );
  }

  /** Thu hồi thẻ: status = REVOKED, ghi ngày thu hồi. */
  revoke(vehicleId: string): Observable<void> {
    return this.http.post<void>(`${API}/vehicles/${vehicleId}/revoke`, {});
  }
}

import type { VehicleQuota } from '../apartments/apartment.models';

export type VehicleType = 'MOTORBIKE' | 'CAR';
export type VehicleStatus = 'ACTIVE' | 'REVOKED';

export interface Vehicle {
  id: string;
  type: VehicleType;
  plateNumber: string;
  cardNumber: string;
  userName: string;
  userResidentId: string;
  /** yyyy-MM-dd */
  issuedAt: string;
  /** null khi thẻ còn hiệu lực */
  revokedAt: string | null;
  status: VehicleStatus;
}

/** GET /api/v1/manager/apartments/{id}/vehicles */
export interface ApartmentVehicles {
  quotas: { motorbike: VehicleQuota; car: VehicleQuota };
  /** Phí gửi xe của kỳ hiện tại. null khi chưa tính. */
  monthlyParkingFee: number | null;
  vehicles: Vehicle[];
}

export interface CreateVehicleRequest {
  type: VehicleType;
  plateNumber: string;
  cardNumber: string;
  userResidentId: string;
  /** yyyy-MM-dd */
  issuedAt: string;
}

export const VEHICLE_TYPE_LABEL: Record<VehicleType, string> = {
  MOTORBIKE: 'Xe máy',
  CAR: 'Ô tô',
};

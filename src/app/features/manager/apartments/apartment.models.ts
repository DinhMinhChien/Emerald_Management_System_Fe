export type ApartmentStatus = 'OCCUPIED' | 'VACANT' | 'REPAIRING';
export type ResidencyRole = 'HEAD' | 'MEMBER';
export type Relation = 'SPOUSE' | 'CHILD' | 'PARENT' | 'SIBLING' | 'OTHER';

export interface Tower {
  id: string;
  code: string;
  name: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  /** Số trang bắt đầu từ 1. */
  page: number;
  size: number;
}

export interface ApartmentQuery {
  q: string;
  towerId: string;
  status: string;
  page: number;
}

/** Một dòng trong GET /api/v1/manager/apartments */
export interface ApartmentListItem {
  id: string;
  code: string;
  towerName: string;
  floor: number;
  areaM2: number;
  headName: string | null;
  status: ApartmentStatus;
  outstandingAmount: number;
}

export interface VehicleQuota {
  used: number;
  max: number;
}

/** GET /api/v1/manager/apartments/{id} */
export interface ApartmentDetail {
  id: string;
  code: string;
  tower: Tower;
  floor: number;
  areaM2: number;
  bedrooms: number;
  bathrooms: number;
  status: ApartmentStatus;
  head: { residentId: string; fullName: string } | null;
  outstandingAmount: number;
  vehicles: { motorbike: VehicleQuota; car: VehicleQuota };
}

/** Một lượt cư trú, từ GET /api/v1/manager/apartments/{id}/residencies */
export interface Residency {
  id: string;
  residentId: string;
  fullName: string;
  role: ResidencyRole;
  relation: Relation | null;
  phone: string | null;
  /** yyyy-MM-dd */
  startDate: string;
  /** null nghĩa là đang cư trú */
  endDate: string | null;
  /** null khi không có tài khoản */
  accountStatus: 'ACTIVE' | 'LOCKED' | null;
}

export interface CreateApartmentRequest {
  towerId: string;
  floor: number;
  code: string;
  areaM2: number;
  bedrooms: number;
  bathrooms: number;
}

export const RELATION_LABEL: Record<Relation, string> = {
  SPOUSE: 'Vợ / chồng',
  CHILD: 'Con',
  PARENT: 'Bố / mẹ',
  SIBLING: 'Anh / chị / em',
  OTHER: 'Khác',
};

export const STATUS_OPTIONS: { value: ApartmentStatus; label: string }[] = [
  { value: 'OCCUPIED', label: 'Đang ở' },
  { value: 'VACANT', label: 'Trống' },
  { value: 'REPAIRING', label: 'Đang sửa chữa' },
];

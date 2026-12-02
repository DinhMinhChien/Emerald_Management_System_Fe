import type { Relation, ResidencyRole } from '../apartments/apartment.models';
import type { EndReason } from './residency.models';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type AccountStatus = 'ACTIVE' | 'LOCKED';

export const GENDER_LABEL: Record<Gender, string> = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

export const END_REASON_LABEL: Record<EndReason, string> = {
  MOVED_OUT: 'Chuyển đi',
  MOVED_APARTMENT: 'Chuyển căn',
  OTHER: 'Khác',
};

/** Một dòng trong GET /api/v1/manager/residents (người đang cư trú). */
export interface ResidentListItem {
  id: string;
  fullName: string;
  apartmentId: string;
  apartmentCode: string;
  role: ResidencyRole;
  relation: Relation | null;
  phone: string | null;
  /** null khi không có tài khoản */
  accountStatus: AccountStatus | null;
}

export interface ResidentAccount {
  username: string;
  status: AccountStatus;
  /** yyyy-MM-dd */
  createdOn: string;
  /** ISO-8601, null khi chưa đăng nhập lần nào */
  lastLoginAt: string | null;
}

export interface ResidentCurrentResidency {
  residencyId: string;
  apartmentId: string;
  apartmentCode: string;
  towerName: string;
  floor: number | null;
  role: ResidencyRole;
  relation: Relation | null;
  startDate: string;
  /** Tên những người cùng ở */
  housemates: string[];
}

export interface ResidentHistoryItem {
  residencyId: string;
  apartmentId: string;
  apartmentCode: string;
  role: ResidencyRole;
  relation: Relation | null;
  startDate: string;
  /** null nghĩa là đang cư trú */
  endDate: string | null;
  endReason: EndReason | null;
}

/** GET /api/v1/manager/residents/{id} */
export interface ResidentDetail {
  id: string;
  fullName: string;
  birthDate: string | null;
  gender: Gender | null;
  phone: string | null;
  email: string | null;
  /** CCCD đã che, ví dụ 012*****789 */
  nationalIdMasked: string | null;
  account: ResidentAccount | null;
  /** null khi không còn cư trú ở căn nào */
  current: ResidentCurrentResidency | null;
  history: ResidentHistoryItem[];
}

export interface UpdateResidentRequest {
  fullName: string;
  birthDate: string | null;
  gender: Gender | null;
  phone: string;
  email: string | null;
  /** Bỏ trống (undefined) nghĩa là giữ nguyên CCCD hiện có. */
  nationalId?: string;
}

/** Body của POST /api/v1/manager/residents/heads */
export interface CreateHeadRequest {
  fullName: string;
  birthDate: string | null;
  gender: Gender | null;
  phone: string;
  email: string | null;
  nationalId: string | null;
  apartmentId: string;
  /** yyyy-MM-dd */
  startDate: string;
  username: string;
  temporaryPassword: string;
}

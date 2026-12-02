import type { Relation } from '../manager/apartments/apartment.models';
import type { IncidentDetail } from '../manager/incidents/incident.models';
import type { VehicleType } from '../manager/vehicles/vehicle.models';
import type { Gender } from '../manager/residents/resident.models';
import type { IncidentStatus, InvoiceDisplayStatus } from '../../shared/status';

/** Hóa đơn của căn, nhìn từ cư dân. */
export interface PortalInvoice {
  id: string;
  year: number;
  month: number;
  totalAmount: number;
  /** yyyy-MM-dd */
  dueDate: string;
  displayStatus: InvoiceDisplayStatus;
  paidOn: string | null;
}

export interface PortalInvoiceList {
  items: PortalInvoice[];
  outstanding: {
    invoiceCount: number;
    totalAmount: number;
    earliestDueDate: string;
    invoiceId: string;
  } | null;
}

export interface PortalIncidentItem {
  id: string;
  title: string;
  area: string;
  /** ISO-8601 */
  createdAt: string;
  assigneeName: string | null;
  status: IncidentStatus;
}

/** GET /api/v1/resident/home */
export interface PortalHome {
  apartmentCode: string;
  /** Hóa đơn chưa đóng cũ nhất, nếu không có thì hóa đơn mới nhất. null khi chưa có hóa đơn nào. */
  currentInvoice: PortalInvoice | null;
  /** Yêu cầu chưa đóng, tối đa 3 */
  openIncidents: PortalIncidentItem[];
  /** 3 kỳ gần nhất */
  recentInvoices: PortalInvoice[];
}

export interface PortalMember {
  id: string;
  fullName: string;
  relation: Relation | null;
  phone: string | null;
}

export interface PortalVehicle {
  id: string;
  type: VehicleType;
  plateNumber: string;
  cardNumber: string;
}

/** GET /api/v1/resident/profile. Chỉ đọc. */
export interface PortalProfile {
  fullName: string;
  birthDate: string | null;
  gender: Gender | null;
  phone: string | null;
  email: string | null;
  /** CCCD đã che */
  nationalIdMasked: string | null;
  username: string | null;
  /** Chỉ chủ hộ mới được thêm thành viên */
  isHead: boolean;
  apartment: {
    code: string;
    towerName: string;
    floor: number;
    areaM2: number;
    bedrooms: number;
    bathrooms: number;
    /** yyyy-MM-dd */
    residentSince: string;
  };
  housemates: PortalMember[];
  vehicles: PortalVehicle[];
}

/** Body của POST /api/v1/resident/household-members. Có hiệu lực ngay, không cần BQL duyệt. */
export interface AddMemberRequest {
  fullName: string;
  relation: Relation;
  gender: Gender | null;
  birthDate: string | null;
  phone: string | null;
  nationalId: string | null;
}

/** Body của POST /api/v1/resident/incidents. Khu vực chung hoặc dịch vụ vận hành, trạng thái NEW. */
export interface CreatePortalIncidentRequest {
  area: string;
  title: string;
  description: string;
  attachmentKeys: string[];
  files?: File[];
}

/** GET /api/v1/resident/incidents/{id} */
export type PortalIncidentDetail = Pick<
  IncidentDetail,
  | 'id'
  | 'title'
  | 'description'
  | 'area'
  | 'status'
  | 'assigneeName'
  | 'createdAt'
  | 'attachments'
  | 'events'
  | 'cancelReason'
>;

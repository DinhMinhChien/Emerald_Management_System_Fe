import type { IncidentStatus } from '../../../shared/status';

export type IncidentChannel = 'PORTAL' | 'PHONE' | 'IN_PERSON' | 'OTHER';

/** Một dòng trong GET /api/v1/manager/incidents */
export interface IncidentListItem {
  id: string;
  title: string;
  /** Khu vực hoặc hạng mục, ví dụ "Tòa A · Hành lang tầng 12" */
  area: string;
  apartmentId: string;
  apartmentCode: string;
  reporterName: string;
  channel: IncidentChannel;
  /** ISO-8601 */
  createdAt: string;
  assigneeName: string | null;
  status: IncidentStatus;
}

export type CancelReason = 'MISTAKE' | 'DUPLICATE' | 'OUT_OF_SCOPE' | 'OTHER';

export const CANCEL_REASONS: { value: CancelReason; label: string }[] = [
  { value: 'MISTAKE', label: 'Gửi nhầm' },
  { value: 'DUPLICATE', label: 'Trùng yêu cầu' },
  { value: 'OUT_OF_SCOPE', label: 'Ngoài phạm vi Ban quản lý' },
  { value: 'OTHER', label: 'Khác' },
];

export const CHANNEL_LABEL: Record<IncidentChannel, string> = {
  PORTAL: 'Cổng cư dân',
  PHONE: 'Điện thoại',
  IN_PERSON: 'Trực tiếp',
  OTHER: 'Khác',
};

/** Kênh BQL chọn khi nhập hộ (không có PORTAL). */
export const MANAGER_CHANNELS: IncidentChannel[] = ['PHONE', 'IN_PERSON', 'OTHER'];

/** GET /api/v1/manager/incidents/summary: số yêu cầu theo từng trạng thái. */
export type IncidentSummary = Record<IncidentStatus, number>;

/** Một bước trong tiến độ (bảng incident_events). */
export interface IncidentEvent {
  id: string;
  status: IncidentStatus;
  assigneeName: string | null;
  note: string | null;
  /** ISO-8601 */
  createdAt: string;
  /** Người thực hiện bước */
  createdBy: string;
}

export interface IncidentAttachment {
  id: string;
  /** Đường dẫn xem ảnh có thời hạn */
  url: string;
}

/** GET /api/v1/manager/incidents/{id}. Các thao tác chuyển trạng thái đều trả lại đối tượng này. */
export interface IncidentDetail {
  id: string;
  title: string;
  description: string | null;
  area: string;
  apartmentId: string;
  apartmentCode: string;
  reporterName: string;
  channel: IncidentChannel;
  status: IncidentStatus;
  assigneeName: string | null;
  /** Chỉ có khi đã hủy và người hủy là BQL */
  cancelReason: CancelReason | null;
  createdAt: string;
  attachments: IncidentAttachment[];
  events: IncidentEvent[];
}

/** Body của POST /api/v1/manager/incidents (BQL tạo thay cư dân). Yêu cầu vào thẳng ACKNOWLEDGED. */
export interface CreateIncidentRequest {
  apartmentId: string;
  /** Có khi người báo là một cư dân trong căn */
  reportedBy: string | null;
  /** Có khi BQL chọn người báo là "Khác" */
  reporterName: string | null;
  channel: Exclude<IncidentChannel, 'PORTAL'>;
  area: string;
  title: string;
  description: string | null;
  /** Dùng với mock API. */
  attachmentKeys: string[];
  /** Ảnh gửi trực tiếp dạng multipart/form-data tới backend. */
  files?: File[];
}

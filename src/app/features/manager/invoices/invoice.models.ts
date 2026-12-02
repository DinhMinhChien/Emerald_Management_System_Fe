import type { InvoiceDisplayStatus } from '../../../shared/status';
import type { Page } from '../apartments/apartment.models';

/** Một dòng trong GET /api/v1/manager/invoices */
export interface InvoiceListItem {
  id: string;
  year: number;
  month: number;
  apartmentId: string;
  apartmentCode: string;
  recipientName: string;
  totalAmount: number;
  /** Ngày phát hành kỳ (yyyy-MM-dd). */
  issuedOn: string;
  dueDate: string;
  /** PENDING quá hạn được backend trả là OVERDUE. */
  displayStatus: InvoiceDisplayStatus;
  /** null khi chưa thanh toán */
  paidOn: string | null;
}

export type VoidReason = 'WRONG_DATA' | 'WRONG_APARTMENT' | 'OTHER';

export const VOID_REASONS: { value: VoidReason; label: string }[] = [
  { value: 'WRONG_DATA', label: 'Sai số liệu' },
  { value: 'WRONG_APARTMENT', label: 'Phát hành nhầm căn' },
  { value: 'OTHER', label: 'Khác' },
];

export interface InvoiceItem {
  name: string;
  /** Cách tính, ví dụ "Mức 2 (căn 72 m²)" */
  description: string;
  amount: number;
}

export interface InvoicePayment {
  /** yyyy-MM-dd */
  paidOn: string;
  receivedBy: string;
  note: string | null;
}

export interface InvoiceVoid {
  /** ISO-8601 */
  voidedAt: string;
  reason: VoidReason;
  note: string | null;
}

/** GET /api/v1/manager/invoices/{id} */
export interface InvoiceDetail {
  id: string;
  year: number;
  month: number;
  apartmentId: string;
  apartmentCode: string;
  towerName: string;
  recipientName: string;
  areaM2: number;
  serviceTierName: string | null;
  totalAmount: number;
  issuedOn: string;
  dueDate: string;
  displayStatus: InvoiceDisplayStatus;
  items: InvoiceItem[];
  /** Có khi displayStatus là PAID */
  payment: InvoicePayment | null;
  /** Có khi displayStatus là VOID */
  voided: InvoiceVoid | null;
}

/** GET /api/v1/manager/invoices/summary?periodId= */
export interface InvoiceSummary {
  total: number;
  paid: number;
  pending: number;
  overdue: number;
}

/** GET /api/v1/manager/invoices/monthly-summary */
export interface MonthlyInvoiceStat {
  month: number;
  total: number;
  paid: number;
  pending: number;
  overdue: number;
  collectionRate: number;
}

export interface MonthlyInvoiceSummary {
  year: number;
  months: MonthlyInvoiceStat[];
}

/** GET /api/v1/manager/billing-periods */
export interface BillingPeriod {
  id: string;
  year: number;
  month: number;
  dueDate: string;
  invoiceCount: number;
}

export interface YearMonth {
  year: number;
  month: number;
}

/** GET /api/v1/manager/billing-periods/available-months */
export interface AvailableMonths {
  months: YearMonth[];
  /** Tháng kế sau kỳ gần nhất đã phát hành. null khi không còn tháng nào để tạo. */
  defaultMonth: YearMonth | null;
}

/** GET /api/v1/manager/fee-tariffs/current */
export interface FeeTariffs {
  management: number;
  service: { tierName: string; minAreaM2: number; maxAreaM2: number | null; amount: number }[];
  parkingMotorbike: number;
  parkingCar: number;
}

export interface BillingPreviewRow {
  apartmentId: string;
  apartmentCode: string;
  areaM2: number;
  serviceTierName: string;
  managementFee: number;
  serviceFee: number;
  parkingFee: number;
  total: number;
}

/** GET /api/v1/manager/billing-periods/preview?year=&month=&page=&size= */
export interface BillingPreview {
  /** Số hóa đơn sẽ phát hành (căn không Trống). */
  invoiceCount: number;
  /** Số căn Trống bị bỏ qua. */
  skippedCount: number;
  rows: Page<BillingPreviewRow>;
}

export interface CreatePeriodRequest {
  year: number;
  month: number;
  /** yyyy-MM-dd */
  dueDate: string;
}

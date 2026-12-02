import type { IncidentStatus, InvoiceDisplayStatus } from '../../../shared/status';

/** Dữ liệu cho màn Tổng quan, trả về từ GET /api/v1/manager/dashboard. */
export interface DashboardResponse {
  /** Kỳ thu phí gần nhất. null khi chưa phát hành kỳ nào. */
  period: { year: number; month: number } | null;
  occupancy: { occupied: number; total: number };
  /** null khi chưa có kỳ thu phí. */
  collection: { collectedAmount: number; totalAmount: number } | null;
  overdue: { apartmentCount: number; amount: number | null };
  incidents: { open: number; newCount: number; inProgress: number };
  pending: { pendingInvoices: number; overdueInvoices: number; newIncidents: number };
  recentIncidents: { id: string; title: string; area: string; status: IncidentStatus }[];
  recentInvoices: {
    id: string;
    apartmentCode: string;
    residentName: string;
    totalAmount: number;
    displayStatus: InvoiceDisplayStatus;
  }[];
}

export type IncidentStatus = 'NEW' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'CLOSED' | 'CANCELLED';

/** PENDING quá hạn được backend trả là OVERDUE (view v_invoices). */
export type InvoiceDisplayStatus = 'PENDING' | 'PAID' | 'OVERDUE' | 'VOID';

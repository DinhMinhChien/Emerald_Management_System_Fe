import { ApartmentDetail, Page } from '../features/manager/apartments/apartment.models';
import {
  AvailableMonths,
  BillingPeriod,
  BillingPreview,
  BillingPreviewRow,
  FeeTariffs,
  InvoiceDetail,
  InvoiceItem,
  InvoiceListItem,
  InvoiceSummary,
  InvoiceVoid,
  VOID_REASONS,
  VoidReason,
  YearMonth,
} from '../features/manager/invoices/invoice.models';
import { allSeeds } from './mock-apartments';

/** Dữ liệu mẫu cho hóa đơn: 4 kỳ gần nhất theo ngày hiện tại, mỗi căn không Trống có một hóa đơn mỗi kỳ. */

const MANAGEMENT_FEE = 300_000;
const MOTORBIKE_FEE = 120_000;
const CAR_FEE = 1_200_000;
const RECEIVER = 'Trần Văn Q';

export const MOCK_TARIFFS: FeeTariffs = {
  management: MANAGEMENT_FEE,
  service: [
    { tierName: 'Mức 1', minAreaM2: 0, maxAreaM2: 65, amount: 500_000 },
    { tierName: 'Mức 2', minAreaM2: 65, maxAreaM2: 80, amount: 700_000 },
    { tierName: 'Mức 3', minAreaM2: 80, maxAreaM2: null, amount: 900_000 },
  ],
  parkingMotorbike: MOTORBIKE_FEE,
  parkingCar: CAR_FEE,
};

const pad = (n: number): string => String(n).padStart(2, '0');
const keyOf = (m: YearMonth): string => `${m.year}-${pad(m.month)}`;
const todayIso = (): string => new Date().toLocaleDateString('en-CA');
const tierOf = (area: number) =>
  MOCK_TARIFFS.service.find((t) => area >= t.minAreaM2 && (t.maxAreaM2 === null || area < t.maxAreaM2)) ??
  MOCK_TARIFFS.service[0];

interface Row {
  detail: ApartmentDetail;
  item: InvoiceListItem;
  status: 'PENDING' | 'PAID' | 'VOID';
  paidNote: string | null;
  receivedBy: string | null;
  voided: InvoiceVoid | null;
}

let rows: Row[] | null = null;
const periods: Omit<BillingPeriod, 'invoiceCount'>[] = [];

const displayStatusOf = (r: Row): InvoiceListItem['displayStatus'] =>
  r.status === 'PENDING' && r.item.dueDate < todayIso() ? 'OVERDUE' : r.status;

const view = (r: Row): InvoiceListItem => ({ ...r.item, displayStatus: displayStatusOf(r) });

function ensure(): Row[] {
  if (rows) return rows;
  const built: Row[] = [];
  const now = new Date();
  const months: YearMonth[] = [0, 1, 2, 3].map((k) => {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });
  for (const m of months) periods.push({ id: `p-${keyOf(m)}`, year: m.year, month: m.month, dueDate: `${keyOf(m)}-15` });

  allSeeds().forEach((seed, i) => {
    const d = seed.detail;
    if (d.status === 'VACANT') return;
    const demo = d.code === 'A-1205';
    const base = 1_800_000 + (i % 5) * 65_000;
    const hasDebt = d.outstandingAmount > 0;
    const lateCase = hasDebt && !demo && i % 14 === 3; // chưa đóng kỳ trước

    months.forEach((m, k) => {
      const ym = keyOf(m);
      const unpaid = hasDebt && (lateCase ? k === 1 : k === 0);
      const paidDay = Math.min(5 + (i % 8), k === 0 ? now.getDate() : 28);
      built.push({
        detail: d,
        status: unpaid ? 'PENDING' : 'PAID',
        paidNote: !unpaid && i % 6 === 0 ? 'Nộp tại văn phòng Ban quản lý' : null,
        receivedBy: unpaid ? null : RECEIVER,
        voided: null,
        item: {
          id: `inv-${i}-${k}`,
          year: m.year,
          month: m.month,
          apartmentId: d.id,
          apartmentCode: d.code,
          recipientName: d.head?.fullName ?? '',
          totalAmount: unpaid ? d.outstandingAmount : demo && k === 1 ? 1_842_000 : base,
          issuedOn: `${ym}-01`,
          dueDate: `${ym}-15`,
          displayStatus: 'PENDING',
          paidOn: unpaid ? null : `${ym}-${pad(paidDay)}`,
        },
      });
    });
  });
  rows = built;
  return built;
}

function refreshOutstanding(detail: ApartmentDetail): void {
  detail.outstandingAmount = ensure()
    .filter((r) => r.detail === detail && r.status === 'PENDING')
    .reduce((sum, r) => sum + r.item.totalAmount, 0);
}

const parkingFeeOf = (d: ApartmentDetail): number =>
  d.vehicles.motorbike.used * MOTORBIKE_FEE + d.vehicles.car.used * CAR_FEE;

// ---------- Kỳ thu phí ----------

export function periodsList(): BillingPeriod[] {
  const all = ensure();
  return periods
    .map((p) => ({
      ...p,
      invoiceCount: all.filter((r) => r.item.year === p.year && r.item.month === p.month && r.status !== 'VOID').length,
    }))
    .sort((a, b) => b.year - a.year || b.month - a.month);
}

export function availableMonths(): AvailableMonths {
  ensure();
  const taken = new Set(periods.map((p) => `${p.year}-${p.month}`));
  const sorted = [...periods].sort((a, b) => b.year - a.year || b.month - a.month);
  const latest = sorted[0];
  const oldest = sorted[sorted.length - 1];
  const shift = (base: YearMonth, by: number): YearMonth => {
    const d = new Date(base.year, base.month - 1 + by, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  };
  const months = [shift(latest, 1), shift(latest, 2), shift(oldest, -1), shift(oldest, -2)].filter(
    (m) => !taken.has(`${m.year}-${m.month}`),
  );
  return { months, defaultMonth: months[0] ?? null };
}

export function previewPeriod(page: number, size: number): BillingPreview {
  const seeds = allSeeds();
  const billable = seeds.filter((s) => s.detail.status !== 'VACANT');
  const all: BillingPreviewRow[] = billable.map((s) => {
    const tier = tierOf(s.detail.areaM2);
    const parkingFee = parkingFeeOf(s.detail);
    return {
      apartmentId: s.detail.id,
      apartmentCode: s.detail.code,
      areaM2: s.detail.areaM2,
      serviceTierName: tier.tierName,
      managementFee: MANAGEMENT_FEE,
      serviceFee: tier.amount,
      parkingFee,
      total: MANAGEMENT_FEE + tier.amount + parkingFee,
    };
  });
  return {
    invoiceCount: all.length,
    skippedCount: seeds.length - all.length,
    rows: { items: all.slice((page - 1) * size, page * size), total: all.length, page, size },
  };
}

/** Trả 'conflict' khi tháng đã có kỳ. */
export function createPeriod(year: number, month: number, dueDate: string): { id: string; invoiceCount: number } | 'conflict' {
  const all = ensure();
  if (periods.some((p) => p.year === year && p.month === month)) return 'conflict';
  const ym = keyOf({ year, month });
  const period = { id: `p-${ym}`, year, month, dueDate };
  periods.push(period);

  let count = 0;
  allSeeds().forEach((seed, i) => {
    const d = seed.detail;
    if (d.status === 'VACANT') return;
    all.push({
      detail: d,
      status: 'PENDING',
      paidNote: null,
      receivedBy: null,
      voided: null,
      item: {
        id: `inv-${i}-n${ym}`,
        year,
        month,
        apartmentId: d.id,
        apartmentCode: d.code,
        recipientName: d.head?.fullName ?? '',
        totalAmount: MANAGEMENT_FEE + tierOf(d.areaM2).amount + parkingFeeOf(d),
        issuedOn: todayIso(),
        dueDate,
        displayStatus: 'PENDING',
        paidOn: null,
      },
    });
    refreshOutstanding(d);
    count++;
  });
  return { id: period.id, invoiceCount: count };
}

// ---------- Hóa đơn ----------

export interface MockInvoiceQuery {
  periodId?: string;
  apartmentId?: string;
  towerId?: string;
  status?: string;
  q?: string;
}

function filtered(p: MockInvoiceQuery): Row[] {
  const period = p.periodId ? periods.find((x) => x.id === p.periodId) : undefined;
  const q = (p.q ?? '').trim().toLowerCase();
  return ensure()
    .filter(
      (r) =>
        (!period || (r.item.year === period.year && r.item.month === period.month)) &&
        (!p.apartmentId || r.detail.id === p.apartmentId) &&
        (!p.towerId || r.detail.tower.id === p.towerId) &&
        (p.status ? displayStatusOf(r) === p.status : !period || r.status !== 'VOID') &&
        (!q || r.item.apartmentCode.toLowerCase().includes(q) || r.item.recipientName.toLowerCase().includes(q)),
    )
    .sort(
      (a, b) =>
        b.item.year - a.item.year || b.item.month - a.item.month || a.item.apartmentCode.localeCompare(b.item.apartmentCode),
    );
}

export function listInvoices(p: MockInvoiceQuery & { page: number; size: number }): Page<InvoiceListItem> {
  const rowsOut = filtered(p);
  return {
    items: rowsOut.slice((p.page - 1) * p.size, p.page * p.size).map(view),
    total: rowsOut.length,
    page: p.page,
    size: p.size,
  };
}

export function invoiceSummary(periodId: string): InvoiceSummary {
  const list = filtered({ periodId }).map(displayStatusOf);
  return {
    total: list.length,
    paid: list.filter((s) => s === 'PAID').length,
    pending: list.filter((s) => s === 'PENDING').length,
    overdue: list.filter((s) => s === 'OVERDUE').length,
  };
}

function itemsOf(r: Row): InvoiceItem[] {
  const d = r.detail;
  const { motorbike, car } = d.vehicles;
  const parking = parkingFeeOf(d);
  const parts = [motorbike.used ? `${motorbike.used} xe máy` : '', car.used ? `${car.used} ô tô` : '']
    .filter(Boolean)
    .join(', ');
  return [
    { name: 'Phí quản lý', description: 'Chung cho mọi căn hộ', amount: MANAGEMENT_FEE },
    {
      name: 'Phí dịch vụ',
      description: `${tierOf(d.areaM2).tierName} (căn ${d.areaM2} m²)`,
      amount: Math.max(r.item.totalAmount - MANAGEMENT_FEE - parking, 0),
    },
    { name: 'Phí gửi xe', description: parts || 'Không có xe', amount: parking },
  ];
}

const findRow = (id: string): Row | undefined => ensure().find((r) => r.item.id === id);

function toDetail(r: Row): InvoiceDetail {
  const status = displayStatusOf(r);
  return {
    id: r.item.id,
    year: r.item.year,
    month: r.item.month,
    apartmentId: r.detail.id,
    apartmentCode: r.detail.code,
    towerName: r.detail.tower.name,
    recipientName: r.item.recipientName,
    areaM2: r.detail.areaM2,
    serviceTierName: tierOf(r.detail.areaM2).tierName,
    totalAmount: r.item.totalAmount,
    issuedOn: r.item.issuedOn,
    dueDate: r.item.dueDate,
    displayStatus: status,
    items: itemsOf(r),
    payment:
      r.status === 'PAID' && r.item.paidOn
        ? { paidOn: r.item.paidOn, receivedBy: r.receivedBy ?? RECEIVER, note: r.paidNote }
        : null,
    voided: r.voided,
  };
}

export const invoiceDetail = (id: string): InvoiceDetail | undefined => {
  const r = findRow(id);
  return r ? toDetail(r) : undefined;
};

/** Trả 'conflict' khi hóa đơn không còn chờ thanh toán. */
export function payInvoice(id: string, body: { paidOn: string; note: string | null }): InvoiceDetail | 'not_found' | 'conflict' {
  const r = findRow(id);
  if (!r) return 'not_found';
  if (r.status !== 'PENDING') return 'conflict';
  r.status = 'PAID';
  r.item.paidOn = body.paidOn;
  r.receivedBy = RECEIVER;
  r.paidNote = body.note;
  refreshOutstanding(r.detail);
  return toDetail(r);
}

export function voidInvoice(id: string, body: { reason: VoidReason; note: string | null }): InvoiceDetail | 'not_found' | 'conflict' {
  const r = findRow(id);
  if (!r) return 'not_found';
  if (r.status !== 'PENDING') return 'conflict';
  r.status = 'VOID';
  r.voided = { voidedAt: new Date().toISOString().slice(0, 19), reason: body.reason, note: body.note };
  refreshOutstanding(r.detail);
  return toDetail(r);
}

// ---------- File xuất và bản in ----------

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  OVERDUE: 'Quá hạn',
  VOID: 'Đã hủy',
};

export function invoicesCsv(p: MockInvoiceQuery): string {
  const header = ['Căn hộ', 'Chủ hộ', 'Kỳ', 'Số tiền', 'Hạn thanh toán', 'Trạng thái', 'Ngày thanh toán'];
  const lines = filtered(p).map((r) => {
    const v = view(r);
    return [
      v.apartmentCode,
      v.recipientName,
      `${v.month}/${v.year}`,
      v.totalAmount,
      v.dueDate,
      STATUS_LABEL[v.displayStatus],
      v.paidOn ?? '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',');
  });
  return '\uFEFF' + [header.map((h) => `"${h}"`).join(','), ...lines].join('\r\n');
}

export function invoiceHtml(id: string, type: 'invoice' | 'receipt'): string | undefined {
  const d = invoiceDetail(id);
  if (!d || (type === 'receipt' && !d.payment)) return undefined;
  const money = (n: number): string => `${n.toLocaleString('vi-VN')} đ`;
  const rowsHtml = d.items
    .map((i) => `<tr><td>${i.name}</td><td>${i.description}</td><td style="text-align:right">${money(i.amount)}</td></tr>`)
    .join('');
  const title = type === 'receipt' ? 'BIÊN LAI THU TIỀN' : 'HÓA ĐƠN PHÍ QUẢN LÝ';
  const paid = d.payment
    ? `<p>Đã thu ngày ${d.payment.paidOn}, người ghi nhận: ${d.payment.receivedBy}.</p>`
    : '';
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${title}</title>
<body style="font:14px system-ui;max-width:640px;margin:32px auto">
<h2>${title}</h2>
<p>Căn hộ ${d.apartmentCode} (${d.towerName}) · ${d.recipientName}<br>Tháng ${d.month}/${d.year} · Hạn thanh toán ${d.dueDate}</p>
<table width="100%" border="1" cellspacing="0" cellpadding="8"><tr><th>Khoản</th><th>Cách tính</th><th>Thành tiền</th></tr>${rowsHtml}
<tr><td colspan="2"><b>Tổng cộng</b></td><td style="text-align:right"><b>${money(d.totalAmount)}</b></td></tr></table>
${paid}<p style="color:#666">Bản mẫu của dữ liệu giả lập.</p></body></html>`;
}

export const voidReasonLabel = (reason: VoidReason): string =>
  VOID_REASONS.find((r) => r.value === reason)?.label ?? reason;

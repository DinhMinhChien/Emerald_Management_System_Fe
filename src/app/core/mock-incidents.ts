import { Page } from '../features/manager/apartments/apartment.models';
import {
  CancelReason,
  CreateIncidentRequest,
  IncidentChannel,
  IncidentDetail,
  IncidentEvent,
  IncidentListItem,
  IncidentSummary,
} from '../features/manager/incidents/incident.models';
import type { IncidentStatus } from '../shared/status';
import { allSeeds, MockSeed } from './mock-apartments';

/** Dữ liệu mẫu sự cố: 15 yêu cầu (Mới 3, Đã tiếp nhận 2, Đang xử lý 4, Đã đóng 5, Đã hủy 1) khớp mockup. */

const MANAGER = 'Trần Văn Q';

interface Row {
  apartmentId: string;
  towerId: string;
  item: IncidentListItem;
  description: string | null;
  cancelReason: CancelReason | null;
  attachmentCount: number;
  events: IncidentEvent[];
}

const placeholder = (label: string): string =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="152"><rect width="100%" height="100%" fill="#ece8dc"/><text x="50%" y="52%" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#5f5a50">${label}</text></svg>`,
  );

let counter = 0;
const eventId = (): string => `ev-${++counter}`;
const addMinutes = (iso: string, minutes: number): string => {
  const d = new Date(`${iso}Z`);
  d.setUTCMinutes(d.getUTCMinutes() + minutes);
  return d.toISOString().slice(0, 19);
};
const nowIso = (): string => new Date().toISOString().slice(0, 19);

/** Chọn căn đang có người ở: đúng mã nếu được, không thì căn có người ở gần nhất phía sau. */
function pick(code: string): MockSeed {
  const seeds = allSeeds();
  const start = Math.max(seeds.findIndex((s) => s.detail.code === code), 0);
  for (let k = 0; k < seeds.length; k++) {
    const seed = seeds[(start + k) % seeds.length];
    if (seed.detail.head) return seed;
  }
  return seeds[0];
}

let rows: Row[] | null = null;

function ensure(): Row[] {
  if (rows) return rows;
  const built: Row[] = [];
  let n = 0;

  const add = (
    code: string,
    title: string,
    area: string,
    createdAt: string,
    status: IncidentStatus,
    opts: {
      reporter?: string;
      channel?: IncidentChannel;
      assignee?: string;
      note?: string;
      cancelReason?: CancelReason;
      description?: string;
      attachments?: number;
    } = {},
  ): void => {
    const seed = pick(code);
    const id = `inc-${++n}`;
    const channel = opts.channel ?? 'PORTAL';
    const reporter = opts.reporter ?? seed.detail.head?.fullName ?? '';
    const events: IncidentEvent[] = [
      { id: eventId(), status: 'NEW', assigneeName: null, note: null, createdAt, createdBy: channel === 'PORTAL' ? reporter : MANAGER },
    ];
    let t = createdAt;
    const push = (s: IncidentStatus, minutes: number, assignee: string | null, note: string | null): void => {
      t = addMinutes(t, minutes);
      events.push({ id: eventId(), status: s, assigneeName: assignee, note, createdAt: t, createdBy: MANAGER });
    };
    if (status !== 'NEW' && status !== 'CANCELLED') push('ACKNOWLEDGED', 45, null, null);
    if (status === 'IN_PROGRESS' || status === 'CLOSED') push('IN_PROGRESS', 90, opts.assignee ?? null, null);
    if (status === 'CLOSED') push('CLOSED', 1440, opts.assignee ?? null, opts.note ?? null);
    if (status === 'CANCELLED') push('CANCELLED', 600, null, null);

    built.push({
      apartmentId: seed.detail.id,
      towerId: seed.detail.tower.id,
      description: opts.description ?? null,
      cancelReason: opts.cancelReason ?? null,
      attachmentCount: opts.attachments ?? 0,
      events,
      item: {
        id,
        title,
        area,
        apartmentId: seed.detail.id,
        apartmentCode: seed.detail.code,
        reporterName: reporter,
        channel,
        createdAt,
        assigneeName: status === 'IN_PROGRESS' || status === 'CLOSED' ? (opts.assignee ?? null) : null,
        status,
      },
    });
  };

  // Căn A-1205 (khớp tab Sự cố của căn hộ trong mockup)
  add('A-1205', 'Đèn sảnh tòa A không sáng', 'Tòa A · Sảnh', '2026-11-27T09:15:00', 'NEW', { description: 'Đèn sảnh tầng trệt tòa A tắt từ tối qua.', attachments: 2 });
  add('A-1205', 'Đèn hành lang tầng 12 hỏng', 'Tòa A · Hành lang tầng 12', '2026-11-24T08:10:00', 'IN_PROGRESS', { reporter: 'Nguyễn Thị E', channel: 'PHONE', assignee: 'Lê Minh T', description: 'Đèn hành lang gần căn A-1201 không sáng từ vài ngày nay.', attachments: 2 });
  add('A-1205', 'Đèn cầu thang bộ tầng 8 hỏng', 'Tòa A · Cầu thang bộ tầng 8', '2026-11-22T10:00:00', 'CLOSED', { assignee: 'Lê Minh T', note: 'Đã thay bóng đèn mới.', description: 'Bóng đèn cầu thang bộ tầng 8 bị cháy.' });
  add('A-1205', 'Cửa thoát hiểm tầng 5 bị kẹt', 'Tòa A · Cửa thoát hiểm tầng 5', '2026-10-18T14:20:00', 'CLOSED', { assignee: 'Lê Minh T', note: 'Đã tra dầu bản lề và kiểm tra lại.', description: 'Cửa thoát hiểm khó đóng mở.' });
  add('A-1205', 'Thang máy số 1 dừng sai tầng', 'Tòa A · Thang máy số 1', '2026-09-30T07:45:00', 'CLOSED', { assignee: 'Phạm Quang H', note: 'Đã hiệu chỉnh cảm biến tầng.' });
  add('A-1205', 'Đèn sảnh tòa A không sáng (báo trùng)', 'Tòa A · Sảnh', '2026-11-20T18:30:00', 'CANCELLED', { cancelReason: 'DUPLICATE' });

  // Các căn khác
  add('B-0803', 'Đèn sảnh tòa B không sáng', 'Tòa B · Sảnh', '2026-11-25T08:10:00', 'NEW', { description: 'Đèn sảnh tầng trệt tòa B tắt từ tối qua.', attachments: 1 });
  add('C-0702', 'Máy bơm nước tòa C kêu to', 'Tòa C · Phòng bơm', '2026-11-26T19:40:00', 'NEW');
  add('A-0302', 'Cửa cổng hầm xe bị kẹt', 'Tòa A · Hầm xe B1', '2026-11-25T09:20:00', 'ACKNOWLEDGED', { description: 'Cửa cổng hầm xe đóng mở chậm, thỉnh thoảng bị kẹt.', attachments: 2 });
  add('B-1003', 'Rác chưa được thu ở tầng 10', 'Tòa B · Hành lang tầng 10', '2026-11-26T07:30:00', 'ACKNOWLEDGED', { channel: 'PHONE' });
  add('C-1511', 'Thang máy số 2 kêu to', 'Tòa C · Thang máy số 2', '2026-11-23T06:50:00', 'IN_PROGRESS', { assignee: 'Phạm Quang H', description: 'Thang máy số 2 phát tiếng kêu to khi chạy.' });
  add('A-0806', 'Vòi nước sân chơi bị rỉ', 'Tòa A · Sân chơi', '2026-11-21T16:00:00', 'IN_PROGRESS', { assignee: 'Lê Minh T' });
  add('B-0401', 'Cửa kính sảnh tòa B bị nứt', 'Tòa B · Sảnh', '2026-11-19T11:15:00', 'IN_PROGRESS', { assignee: 'Phạm Quang H', attachments: 1 });
  add('C-0205', 'Đèn bãi xe tầng B2 chập chờn', 'Tòa C · Hầm xe B2', '2026-10-20T20:05:00', 'CLOSED', { assignee: 'Lê Minh T', note: 'Đã thay bóng đèn mới.' });
  add('A-1001', 'Cổng từ tầng hầm không nhận thẻ', 'Tòa A · Hầm xe B1', '2026-10-05T08:40:00', 'CLOSED', { assignee: 'Phạm Quang H', note: 'Đã khởi động lại đầu đọc thẻ.' });

  rows = built;
  return built;
}

const findRow = (id: string): Row | undefined => ensure().find((r) => r.item.id === id);

// ---------- Truy vấn ----------

export interface MockIncidentQuery {
  q?: string;
  towerId?: string;
  status?: string;
  apartmentId?: string;
}

function filtered(p: MockIncidentQuery): Row[] {
  const q = (p.q ?? '').trim().toLowerCase();
  return ensure()
    .filter(
      (r) =>
        (!p.towerId || r.towerId === p.towerId) &&
        (!p.status || r.item.status === p.status) &&
        (!p.apartmentId || r.apartmentId === p.apartmentId) &&
        (!q || r.item.title.toLowerCase().includes(q) || r.item.apartmentCode.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.item.createdAt.localeCompare(a.item.createdAt));
}

export function listIncidents(p: MockIncidentQuery & { page: number; size: number }): Page<IncidentListItem> {
  const list = filtered(p);
  return {
    items: list.slice((p.page - 1) * p.size, p.page * p.size).map((r) => r.item),
    total: list.length,
    page: p.page,
    size: p.size,
  };
}

export function incidentSummary(): IncidentSummary {
  const all = ensure();
  const count = (s: IncidentStatus): number => all.filter((r) => r.item.status === s).length;
  return {
    NEW: count('NEW'),
    ACKNOWLEDGED: count('ACKNOWLEDGED'),
    IN_PROGRESS: count('IN_PROGRESS'),
    CLOSED: count('CLOSED'),
    CANCELLED: count('CANCELLED'),
  };
}

function toDetail(r: Row): IncidentDetail {
  return {
    id: r.item.id,
    title: r.item.title,
    description: r.description,
    area: r.item.area,
    apartmentId: r.apartmentId,
    apartmentCode: r.item.apartmentCode,
    reporterName: r.item.reporterName,
    channel: r.item.channel,
    status: r.item.status,
    assigneeName: r.item.assigneeName,
    cancelReason: r.cancelReason,
    createdAt: r.item.createdAt,
    attachments: Array.from({ length: r.attachmentCount }, (_, i) => ({
      id: `${r.item.id}-img${i + 1}`,
      url: placeholder(`Ảnh ${i + 1}`),
    })),
    events: r.events,
  };
}

export const incidentDetail = (id: string): IncidentDetail | undefined => {
  const r = findRow(id);
  return r ? toDetail(r) : undefined;
};

// ---------- Tạo và chuyển trạng thái ----------

type Failure = 'not_found' | 'conflict' | 'invalid';

function transition(
  id: string,
  from: IncidentStatus[],
  to: IncidentStatus,
  apply?: (r: Row) => void,
  eventNote: string | null = null,
): IncidentDetail | Failure {
  const r = findRow(id);
  if (!r) return 'not_found';
  if (!from.includes(r.item.status)) return 'conflict';
  apply?.(r);
  r.item.status = to;
  r.events.push({
    id: eventId(),
    status: to,
    assigneeName: r.item.assigneeName,
    note: eventNote,
    createdAt: nowIso(),
    createdBy: MANAGER,
  });
  return toDetail(r);
}

export const acknowledgeIncident = (id: string) => transition(id, ['NEW'], 'ACKNOWLEDGED');

export const startIncident = (id: string, assigneeName: string) =>
  assigneeName.trim()
    ? transition(id, ['ACKNOWLEDGED'], 'IN_PROGRESS', (r) => (r.item.assigneeName = assigneeName.trim()))
    : 'invalid';

export function changeIncidentAssignee(id: string, assigneeName: string): IncidentDetail | Failure {
  const r = findRow(id);
  if (!r) return 'not_found';
  if (r.item.status !== 'IN_PROGRESS') return 'conflict';
  if (!assigneeName.trim()) return 'invalid';
  r.item.assigneeName = assigneeName.trim();
  r.events.push({ id: eventId(), status: 'IN_PROGRESS', assigneeName: r.item.assigneeName, note: 'Đổi người phụ trách', createdAt: nowIso(), createdBy: MANAGER });
  return toDetail(r);
}

export const completeIncident = (id: string, note: string | null) =>
  transition(id, ['IN_PROGRESS'], 'CLOSED', undefined, note);

export const revertIncident = (id: string) => transition(id, ['IN_PROGRESS'], 'ACKNOWLEDGED');

export const cancelIncident = (id: string, reason: CancelReason, note: string | null) =>
  transition(id, ['NEW', 'ACKNOWLEDGED', 'IN_PROGRESS'], 'CANCELLED', (r) => (r.cancelReason = reason), note);

export function createIncident(body: CreateIncidentRequest): IncidentDetail | 'invalid' {
  const seed = allSeeds().find((s) => s.detail.id === body.apartmentId);
  if (!seed) return 'invalid';
  const reporter =
    body.reporterName?.trim() ||
    seed.residencies.find((r) => r.residentId === body.reportedBy)?.fullName ||
    '';
  if (!reporter) return 'invalid';

  const createdAt = nowIso();
  const id = `inc-new-${ensure().length + 1}`;
  const row: Row = {
    apartmentId: seed.detail.id,
    towerId: seed.detail.tower.id,
    description: body.description,
    cancelReason: null,
    attachmentCount: body.attachmentKeys.length,
    events: [
      { id: eventId(), status: 'NEW', assigneeName: null, note: null, createdAt, createdBy: MANAGER },
      { id: eventId(), status: 'ACKNOWLEDGED', assigneeName: null, note: null, createdAt, createdBy: MANAGER },
    ],
    item: {
      id,
      title: body.title,
      area: body.area,
      apartmentId: seed.detail.id,
      apartmentCode: seed.detail.code,
      reporterName: reporter,
      channel: body.channel,
      createdAt,
      assigneeName: null,
      status: 'ACKNOWLEDGED',
    },
  };
  ensure().push(row);
  return toDetail(row);
}

/** Cư dân gửi yêu cầu qua cổng: trạng thái NEW, kênh PORTAL. */
export function createPortalIncident(
  apartmentId: string,
  body: { area: string; title: string; description: string; attachmentKeys: string[] },
): IncidentDetail | 'invalid' {
  const seed = allSeeds().find((s) => s.detail.id === apartmentId);
  const reporter = seed?.detail.head?.fullName;
  if (!seed || !reporter) return 'invalid';

  const createdAt = nowIso();
  const row: Row = {
    apartmentId,
    towerId: seed.detail.tower.id,
    description: body.description,
    cancelReason: null,
    attachmentCount: body.attachmentKeys.length,
    events: [{ id: eventId(), status: 'NEW', assigneeName: null, note: null, createdAt, createdBy: reporter }],
    item: {
      id: `inc-new-${ensure().length + 1}`,
      title: body.title,
      area: body.area,
      apartmentId,
      apartmentCode: seed.detail.code,
      reporterName: reporter,
      channel: 'PORTAL',
      createdAt,
      assigneeName: null,
      status: 'NEW',
    },
  };
  ensure().push(row);
  return toDetail(row);
}

/** Cư dân tự hủy: chỉ khi còn NEW và thuộc căn của mình. */
export function cancelPortalIncident(id: string, apartmentId: string): IncidentDetail | 'not_found' | 'conflict' {
  const r = findRow(id);
  if (!r || r.apartmentId !== apartmentId) return 'not_found';
  if (r.item.status !== 'NEW') return 'conflict';
  r.item.status = 'CANCELLED';
  r.events.push({ id: eventId(), status: 'CANCELLED', assigneeName: null, note: null, createdAt: nowIso(), createdBy: r.item.reporterName });
  return toDetail(r);
}

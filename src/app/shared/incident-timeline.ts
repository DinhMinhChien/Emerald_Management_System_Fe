import { formatDateTime } from '../core/format';
import type { IncidentEvent } from '../features/manager/incidents/incident.models';
import type { IncidentStatus } from './status';

export interface TimelineStep {
  id: string;
  text: string;
  done: boolean;
}

const STEP_LABEL: Record<IncidentStatus, string> = {
  NEW: 'Đã gửi',
  ACKNOWLEDGED: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang xử lý',
  CLOSED: 'Đã đóng',
  CANCELLED: 'Đã hủy',
};

/** Các bước còn lại phải đi qua, hiện mờ trong tiến độ. */
const NEXT_STEPS: Record<IncidentStatus, IncidentStatus[]> = {
  NEW: ['ACKNOWLEDGED', 'IN_PROGRESS', 'CLOSED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'CLOSED'],
  IN_PROGRESS: ['CLOSED'],
  CLOSED: [],
  CANCELLED: [],
};

/** Các bước đã qua (từ incident_events) cộng các bước còn lại ở dạng mờ. */
export function buildTimeline(status: IncidentStatus, events: IncidentEvent[]): TimelineStep[] {
  const done = events.map((e) => {
    const parts = [STEP_LABEL[e.status], formatDateTime(e.createdAt)];
    if (e.status === 'IN_PROGRESS' && e.assigneeName) parts.push(e.assigneeName);
    return { id: e.id, text: parts.join(' · '), done: true };
  });
  const next = NEXT_STEPS[status].map((s) => ({ id: s, text: STEP_LABEL[s], done: false }));
  return [...done, ...next];
}

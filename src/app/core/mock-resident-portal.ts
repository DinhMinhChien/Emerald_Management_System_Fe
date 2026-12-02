import { PortalHome, PortalIncidentDetail, PortalIncidentItem, PortalInvoice, PortalProfile } from '../features/resident/portal.models';
import { allSeeds } from './mock-apartments';
import { vehiclesResponse } from './mock-apartment-activity';
import { incidentDetail, listIncidents } from './mock-incidents';
import { listInvoices } from './mock-invoices';
import { residentDetail } from './mock-residents';

/** Giả lập cổng cư dân: người đăng nhập luôn là chủ hộ căn A-1205 (tài khoản cudan). */

const DEMO_CODE = 'A-1205';
const seed = () => allSeeds().find((s) => s.detail.code === DEMO_CODE)!;
export const portalApartmentId = (): string => seed().detail.id;

export function portalInvoices(): PortalInvoice[] {
  return listInvoices({ apartmentId: portalApartmentId(), page: 1, size: 100 })
    .items.filter((i) => i.displayStatus !== 'VOID')
    .map((i) => ({
      id: i.id,
      year: i.year,
      month: i.month,
      totalAmount: i.totalAmount,
      dueDate: i.dueDate,
      displayStatus: i.displayStatus,
      paidOn: i.paidOn,
    }));
}

export function portalIncidents(): PortalIncidentItem[] {
  return listIncidents({ apartmentId: portalApartmentId(), page: 1, size: 100 }).items.map((i) => ({
    id: i.id,
    title: i.title,
    area: i.area,
    createdAt: i.createdAt,
    assigneeName: i.assigneeName,
    status: i.status,
  }));
}

export function portalHome(): PortalHome {
  const invoices = portalInvoices();
  const unpaid = [...invoices].reverse().find((i) => i.displayStatus === 'PENDING' || i.displayStatus === 'OVERDUE');
  return {
    apartmentCode: DEMO_CODE,
    currentInvoice: unpaid ?? invoices[0] ?? null,
    openIncidents: portalIncidents()
      .filter((i) => ['NEW', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(i.status))
      .slice(0, 3),
    recentInvoices: invoices.slice(0, 3),
  };
}

export function portalProfile(): PortalProfile {
  const s = seed();
  const head = s.residencies.find((r) => r.role === 'HEAD' && r.endDate === null)!;
  const person = residentDetail(head.residentId)!;
  return {
    fullName: person.fullName,
    birthDate: person.birthDate,
    gender: person.gender,
    phone: person.phone,
    email: person.email,
    nationalIdMasked: person.nationalIdMasked,
    username: person.account?.username ?? null,
    isHead: true,
    apartment: {
      code: s.detail.code,
      towerName: s.detail.tower.name,
      floor: s.detail.floor,
      areaM2: s.detail.areaM2,
      bedrooms: s.detail.bedrooms,
      bathrooms: s.detail.bathrooms,
      residentSince: head.startDate,
    },
    housemates: s.residencies
      .filter((r) => r.endDate === null && r.id !== head.id)
      .map((r) => ({ id: r.residentId, fullName: r.fullName, relation: r.relation, phone: r.phone })),
    vehicles: vehiclesResponse(s.detail)
      .vehicles.filter((v) => v.status === 'ACTIVE')
      .map((v) => ({ id: v.id, type: v.type, plateNumber: v.plateNumber, cardNumber: v.cardNumber })),
  };
}

/** Chỉ trả yêu cầu của căn mình, không thì coi như không tồn tại. */
export function portalIncidentDetail(id: string): PortalIncidentDetail | undefined {
  const d = incidentDetail(id);
  if (!d || d.apartmentId !== portalApartmentId()) return undefined;
  return {
    id: d.id,
    title: d.title,
    description: d.description,
    area: d.area,
    status: d.status,
    assigneeName: d.assigneeName,
    createdAt: d.createdAt,
    attachments: d.attachments,
    events: d.events,
    cancelReason: d.cancelReason,
  };
}

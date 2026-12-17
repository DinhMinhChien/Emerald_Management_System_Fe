import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable, of, switchMap, throwError, timer } from 'rxjs';

import { DashboardResponse } from '../features/manager/dashboard/dashboard.models';
import { LoginResponse } from './auth.service';
import { MOCK_TOWERS, createApartment, findApartment, findResidencies, listApartments } from './mock-apartments';
import { addVehicle, moveOut, revokeVehicle, vehiclesResponse } from './mock-apartment-activity';
import { portalApartmentId, portalHome, portalIncidentDetail, portalIncidents, portalInvoices, portalProfile } from './mock-resident-portal';
import { AddMemberRequest, CreatePortalIncidentRequest } from '../features/resident/portal.models';
import { acknowledgeIncident, cancelIncident, cancelPortalIncident, createPortalIncident, changeIncidentAssignee, completeIncident, createIncident, incidentDetail, incidentSummary, listIncidents, revertIncident, startIncident } from './mock-incidents';
import { CancelReason, CreateIncidentRequest } from '../features/manager/incidents/incident.models';
import { MOCK_TARIFFS, availableMonths, createPeriod, invoiceDetail, invoiceHtml, invoiceSummary, invoicesCsv, listInvoices, payInvoice, periodsList, previewPeriod, voidInvoice } from './mock-invoices';
import { VoidReason } from '../features/manager/invoices/invoice.models';
import { CreateApartmentRequest } from '../features/manager/apartments/apartment.models';
import { CreateHeadRequest, UpdateResidentRequest } from '../features/manager/residents/resident.models';
import { addMember, createHead, listResidents, lockAccount, residentDetail, resetPassword, updateResident } from './mock-residents';
import { MoveOutRequest } from '../features/manager/residents/residency.models';
import { CreateVehicleRequest } from '../features/manager/vehicles/vehicle.models';

const DELAY_MS = 350;

const ACCOUNTS: Record<string, LoginResponse> = {
  quanly: {
    accessToken: 'mock',
    refreshToken: 'mock',
    role: 'MANAGER',
    fullName: 'Trần Văn Q',
    mustChangePassword: false,
  },
  cudan: {
    accessToken: 'mock',
    refreshToken: 'mock',
    role: 'RESIDENT',
    fullName: 'Nguyễn Văn A',
    apartmentCode: 'A-1205',
    mustChangePassword: false,
  },
  taikhoanmoi: {
    accessToken: 'mock',
    refreshToken: 'mock',
    role: 'MANAGER',
    fullName: 'Lê Thị M',
    mustChangePassword: true,
  },
};

const DASHBOARD: DashboardResponse = {
  period: { year: 2026, month: 11 },
  occupancy: { occupied: 186, total: 200 },
  collection: { collectedAmount: 277_400_000, totalAmount: 361_000_000 },
  overdue: { apartmentCount: 14, amount: 27_300_000 },
  incidents: { open: 9, newCount: 3, inProgress: 4 },
  pending: { pendingInvoices: 30, overdueInvoices: 14, newIncidents: 3 },
  recentIncidents: [
    { id: '1', title: 'Đèn sảnh tòa B không sáng', area: 'Tòa B · Sảnh', status: 'NEW' },
    { id: '2', title: 'Cửa cổng hầm xe bị kẹt', area: 'Tòa A · Hầm xe B1', status: 'ACKNOWLEDGED' },
    {
      id: '3',
      title: 'Đèn hành lang tầng 12 hỏng',
      area: 'Tòa A · Hành lang tầng 12',
      status: 'IN_PROGRESS',
    },
  ],
  recentInvoices: [
    { id: '1', apartmentCode: 'A-1205', residentName: 'Nguyễn Văn A', totalAmount: 1_905_000, displayStatus: 'PENDING' },
    { id: '2', apartmentCode: 'B-0803', residentName: 'Trần Thị B', totalAmount: 2_115_000, displayStatus: 'PENDING' },
    { id: '3', apartmentCode: 'C-1510', residentName: 'Lê Văn C', totalAmount: 1_968_000, displayStatus: 'OVERDUE' },
  ],
};

const later = <T>(make: () => Observable<T>): Observable<T> =>
  timer(DELAY_MS).pipe(switchMap(make));

const ok = <T>(body: T): Observable<HttpEvent<unknown>> =>
  later(() => of(new HttpResponse({ status: 200, body })));

const fail = (status: number): Observable<HttpEvent<unknown>> =>
  later(() => throwError(() => new HttpErrorResponse({ status })));

/**
 * Giả lập backend để xem giao diện khi chưa có API.
 * Tài khoản thử (mật khẩu 123456): quanly, cudan, taikhoanmoi (bắt buộc đổi mật khẩu), khoa (bị khóa).
 */
const APARTMENT_URL = /^\/api\/v1\/manager\/apartments\/([^/]+)(\/residencies|\/vehicles)?$/;
const REVOKE_URL = /^\/api\/v1\/manager\/vehicles\/([^/]+)\/revoke$/;
const PORTAL_INCIDENT_URL = /^\/api\/v1\/resident\/incidents\/([^/]+)(\/cancel)?$/;
const INCIDENT_URL = /^\/api\/v1\/manager\/incidents\/([^/]+)$/;
const INCIDENT_ACTION_URL = /^\/api\/v1\/manager\/incidents\/([^/]+)\/(acknowledge|start|assignee|complete|revert|cancel)$/;
const INVOICE_URL = /^\/api\/v1\/manager\/invoices\/([^/]+)(\/print)?$/;
const INVOICE_ACTION_URL = /^\/api\/v1\/manager\/invoices\/([^/]+)\/(pay|void)$/;
const RESIDENT_URL = /^\/api\/v1\/manager\/residents\/([^/]+)$/;
const ACCOUNT_URL = /^\/api\/v1\/manager\/residents\/([^/]+)\/account\/(reset-password|lock)$/;
const ADD_VEHICLE_URL = /^\/api\/v1\/manager\/apartments\/([^/]+)\/vehicles$/;
const MOVE_OUT_URL = /^\/api\/v1\/manager\/residencies\/([^/]+)\/move-out$/;

const pageParam = (req: { params: { get(name: string): string | null } }, fallback = 1): number =>
  Number(req.params.get('page') ?? req.params.get('pageNumber')) || fallback;

const sizeParam = (req: { params: { get(name: string): string | null } }, fallback = 20): number =>
  Number(req.params.get('size') ?? req.params.get('pageSize')) || fallback;

export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET') {
    const match = APARTMENT_URL.exec(req.url);
    if (match) {
      const [, id, sub] = match;
      const apartment = findApartment(id);
      if (!apartment) return fail(404);
      if (sub === '/vehicles') return ok(vehiclesResponse(apartment));
      if (sub === '/residencies') return ok(findResidencies(id, req.params.get('current') === 'true'));
      return ok(apartment);
    }
  }

  if (req.method === 'PUT' && req.url.startsWith('/mock-upload/')) return ok('');

  const portalIncident = PORTAL_INCIDENT_URL.exec(req.url);
  if (portalIncident) {
    if (req.method === 'GET') {
      const detail = portalIncidentDetail(portalIncident[1]);
      return detail ? ok(detail) : fail(404);
    }
    if (req.method === 'POST' && portalIncident[2]) {
      const result = cancelPortalIncident(portalIncident[1], portalApartmentId());
      return typeof result === 'string' ? fail(result === 'conflict' ? 409 : 404) : ok(result);
    }
  }

  if (req.method === 'GET') {
    const incident = INCIDENT_URL.exec(req.url);
    if (incident && incident[1] !== 'summary') {
      const detail = incidentDetail(incident[1]);
      return detail ? ok(detail) : fail(404);
    }
  }

  if (req.method === 'POST' || req.method === 'PATCH') {
    const action = INCIDENT_ACTION_URL.exec(req.url);
    if (action) {
      const body = req.body as { assigneeName?: string; note?: string | null; cancelReason?: CancelReason };
      const id = action[1];
      const result =
        action[2] === 'acknowledge'
          ? acknowledgeIncident(id)
          : action[2] === 'start'
            ? startIncident(id, body.assigneeName ?? '')
            : action[2] === 'assignee'
              ? changeIncidentAssignee(id, body.assigneeName ?? '')
              : action[2] === 'complete'
                ? completeIncident(id, body.note ?? null)
                : action[2] === 'revert'
                  ? revertIncident(id)
                  : cancelIncident(id, body.cancelReason ?? 'OTHER', body.note ?? null);
      if (typeof result !== 'string') return ok(result);
      return fail({ not_found: 404, conflict: 409, invalid: 422 }[result]);
    }
  }

  if (req.method === 'GET') {
    const invoice = INVOICE_URL.exec(req.url);
    if (invoice && invoice[1] !== 'summary' && invoice[1] !== 'export') {
      if (invoice[2]) {
        const type = req.params.get('type') === 'receipt' ? 'receipt' : 'invoice';
        const html = invoiceHtml(invoice[1], type);
        return html ? ok(new Blob([html], { type: 'text/html;charset=utf-8' })) : fail(404);
      }
      const detail = invoiceDetail(invoice[1]);
      return detail ? ok(detail) : fail(404);
    }
  }

  if (req.method === 'GET' || req.method === 'PUT') {
    const resident = RESIDENT_URL.exec(req.url);
    if (resident) {
      const result =
        req.method === 'GET'
          ? residentDetail(resident[1])
          : updateResident(resident[1], req.body as UpdateResidentRequest);
      return result ? ok(result) : fail(404);
    }
  }

  if (req.method === 'POST') {
    const action = INVOICE_ACTION_URL.exec(req.url);
    if (action) {
      const body = req.body as { paidOn: string; reason: VoidReason; note: string | null };
      const result =
        action[2] === 'pay'
          ? payInvoice(action[1], { paidOn: body.paidOn, note: body.note })
          : voidInvoice(action[1], { reason: body.reason, note: body.note });
      return typeof result === 'string' ? fail(result === 'conflict' ? 409 : 404) : ok(result);
    }

    const account = ACCOUNT_URL.exec(req.url);
    if (account) {
      if (account[2] === 'lock') return lockAccount(account[1]) ? ok(null) : fail(409);
      const reset = resetPassword(account[1]);
      return reset ? ok(reset) : fail(409);
    }

    const revoke = REVOKE_URL.exec(req.url);
    if (revoke) return revokeVehicle(revoke[1]) ? ok(null) : fail(409);

    const addVehicleMatch = ADD_VEHICLE_URL.exec(req.url);
    if (addVehicleMatch) {
      const result = addVehicle(addVehicleMatch[1], req.body as CreateVehicleRequest);
      if (typeof result !== 'string') return ok(result);
      return fail(result === 'duplicate' ? 409 : result === 'quota' ? 422 : 400);
    }

    const moveOutMatch = MOVE_OUT_URL.exec(req.url);
    if (moveOutMatch) {
      const result = moveOut(moveOutMatch[1], req.body as MoveOutRequest);
      return result === 'ok' ? ok(null) : fail({ not_found: 404, conflict: 409, invalid: 422 }[result]);
    }
  }

  switch (`${req.method} ${req.url}`) {
    case 'POST /api/v1/auth/login': {
      const { username, password } = req.body as { username: string; password: string };
      if (username === 'khoa') return fail(403);
      const account = ACCOUNTS[username];
      return account && password === '123456'
        ? ok({ access_token: `mock:${username}`, refresh_token: `mock:${username}` })
        : fail(401);
    }
    case 'GET /api/v1/me': {
      const match = /^Bearer mock:(.+)$/.exec(req.headers.get('Authorization') ?? '');
      const account = match ? ACCOUNTS[match[1]] : undefined;
      return account
        ? ok({
            role: account.role,
            fullName: account.fullName,
            apartmentCode: account.apartmentCode ?? null,
            mustChangePassword: account.mustChangePassword,
          })
        : fail(401);
    }
    case 'POST /api/v1/auth/refresh': {
      const { refreshToken } = req.body as { refreshToken?: string };
      const match = /^mock:(.+)$/.exec(refreshToken ?? '');
      return match && ACCOUNTS[match[1]]
        ? ok({ access_token: refreshToken, refresh_token: refreshToken })
        : fail(401);
    }
    case 'POST /api/v1/auth/logout':
      return ok('');
    case 'POST /api/v1/me/change-password': {
      const { currentPassword } = req.body as { currentPassword: string };
      return currentPassword === '123456' ? ok(null) : fail(400);
    }
    case 'GET /api/v1/manager/dashboard':
      return ok(DASHBOARD);
    case 'GET /api/v1/manager/invoices':
      return ok(
        listInvoices({
          periodId: req.params.get('periodId') ?? '',
          apartmentId: req.params.get('apartmentId') ?? '',
          towerId: req.params.get('towerId') ?? '',
          status: req.params.get('status') ?? '',
          q: req.params.get('q') ?? '',
          page: pageParam(req, 1),
          size: sizeParam(req, 20),
        }),
      );
    case 'GET /api/v1/manager/invoices/summary':
      return ok(invoiceSummary(req.params.get('periodId') ?? ''));
    case 'GET /api/v1/manager/invoices/export':
      return ok(
        new Blob(
          [
            invoicesCsv({
              periodId: req.params.get('periodId') ?? '',
              towerId: req.params.get('towerId') ?? '',
              status: req.params.get('status') ?? '',
              q: req.params.get('q') ?? '',
            }),
          ],
          { type: 'text/csv;charset=utf-8' },
        ),
      );
    case 'GET /api/v1/manager/billing-periods':
      return ok(periodsList());
    case 'GET /api/v1/manager/billing-periods/available-months':
      return ok(availableMonths());
    case 'GET /api/v1/manager/billing-periods/preview':
      return ok(previewPeriod(pageParam(req, 1), sizeParam(req, 10)));
    case 'GET /api/v1/manager/fee-tariffs/current':
      return ok(MOCK_TARIFFS);
    case 'POST /api/v1/manager/billing-periods': {
      const { year, month, dueDate } = req.body as { year: number; month: number; dueDate: string };
      const result = createPeriod(year, month, dueDate);
      return result === 'conflict' ? fail(409) : ok(result);
    }
    case 'GET /api/v1/manager/incidents':
      return ok(
        listIncidents({
          q: req.params.get('q') ?? '',
          towerId: req.params.get('towerId') ?? '',
          status: req.params.get('status') ?? '',
          apartmentId: req.params.get('apartmentId') ?? '',
          page: pageParam(req, 1),
          size: sizeParam(req, 20),
        }),
      );
    case 'GET /api/v1/manager/incidents/summary':
      return ok(incidentSummary());
    case 'POST /api/v1/manager/incidents': {
      const result = createIncident(req.body as CreateIncidentRequest);
      return typeof result === 'string' ? fail(422) : ok(result);
    }
    case 'POST /api/v1/files/upload-urls': {
      const { files } = req.body as { files: { name: string }[] };
      return ok({
        uploads: files.map((f, i) => ({
          storageKey: `incidents/mock-${Date.now()}-${i}-${f.name}`,
          uploadUrl: `/mock-upload/${i}`,
        })),
      });
    }
    case 'GET /api/v1/manager/residents':
      return ok(
        listResidents({
          q: req.params.get('q') ?? '',
          page: pageParam(req, 1),
          size: sizeParam(req, 20),
        }),
      );
    case 'POST /api/v1/manager/residents/heads': {
      const result = createHead(req.body as CreateHeadRequest);
      return typeof result === 'string' ? fail(result === 'conflict' ? 409 : 422) : ok(result);
    }
    case 'POST /api/v1/manager/apartments': {
      const result = createApartment(req.body as CreateApartmentRequest);
      return typeof result === 'string' ? fail(result === 'duplicate' ? 409 : 400) : ok(result);
    }
    case 'GET /api/v1/resident/home':
      return ok(portalHome());
    case 'GET /api/v1/resident/invoices':
      return ok(portalInvoices());
    case 'GET /api/v1/resident/profile':
      return ok(portalProfile());
    case 'GET /api/v1/resident/incidents':
      return ok({ items: portalIncidents(), total: portalIncidents().length, page: 1, size: 50 });
    case 'POST /api/v1/resident/incidents': {
      const result = createPortalIncident(portalApartmentId(), req.body as CreatePortalIncidentRequest);
      return typeof result === 'string' ? fail(422) : ok(result);
    }
    case 'POST /api/v1/resident/household-members':
      return addMember(portalApartmentId(), req.body as AddMemberRequest) ? ok(null) : fail(422);
    case 'GET /api/v1/towers':
      return ok(MOCK_TOWERS);
    case 'GET /api/v1/manager/apartments':
      return ok(
        listApartments({
          q: req.params.get('q') ?? '',
          towerId: req.params.get('towerId') ?? '',
          status: req.params.get('status') ?? '',
          hasHead: req.params.get('hasHead') ?? '',
          page: pageParam(req, 1),
          size: sizeParam(req, 20),
        }),
      );
    default:
      return next(req);
  }
};

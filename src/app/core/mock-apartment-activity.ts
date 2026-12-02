import { ApartmentDetail, Page, Residency } from '../features/manager/apartments/apartment.models';
import { MoveOutRequest } from '../features/manager/residents/residency.models';
import { ApartmentVehicles, CreateVehicleRequest, Vehicle, VehicleType } from '../features/manager/vehicles/vehicle.models';
import { findApartment, findResidencies, seedOfResidency } from './mock-apartments';

/** Dữ liệu mẫu cho các tab Phương tiện, Hóa đơn, Sự cố của căn hộ. */

const pad = (n: number): string => String(n).padStart(2, '0');
const indexOf = (apartmentId: string): number => Number(apartmentId.split('-')[1]) - 1;
const MOTORBIKE_FEE = 120_000;
const CAR_FEE = 1_200_000;

// ---------- Phương tiện ----------

const vehicleCache = new Map<string, Vehicle[]>();

interface Person {
  id: string;
  name: string;
}

function vehiclesFor(d: ApartmentDetail): Vehicle[] {
  const cached = vehicleCache.get(d.id);
  if (cached) return cached;

  const i = indexOf(d.id);
  const everyone = findResidencies(d.id, false) ?? [];
  const person = (name: string): Person => ({
    id: everyone.find((r) => r.fullName === name)?.residentId ?? '',
    name,
  });
  let seq = 0;
  const make = (
    type: VehicleType,
    card: string,
    plate: string,
    user: Person,
    issuedAt: string,
    revokedAt: string | null = null,
  ): Vehicle => ({
    id: `veh-${i}-${seq++}`,
    type,
    plateNumber: plate,
    cardNumber: card,
    userName: user.name,
    userResidentId: user.id,
    issuedAt,
    revokedAt,
    status: revokedAt ? 'REVOKED' : 'ACTIVE',
  });

  let list: Vehicle[];
  if (d.code === 'A-1205') {
    list = [
      make('MOTORBIKE', 'T-0412', '29-B1 412.05', person('Nguyễn Văn A'), '2024-03-01'),
      make('MOTORBIKE', 'T-0413', '29-B1 413.06', person('Nguyễn Thị E'), '2024-03-01'),
      make('CAR', 'T-0780', '30A-780.12', person('Nguyễn Văn A'), '2024-04-15'),
      make('MOTORBIKE', 'T-0150', '29-B2 150.33', person('Hoàng Văn F'), '2022-06-15', '2024-02-28'),
    ];
  } else {
    const people: Person[] = everyone
      .filter((r) => r.endDate === null)
      .map((r) => ({ id: r.residentId, name: r.fullName }));
    const userAt = (k: number): Person => people[k % Math.max(people.length, 1)] ?? { id: '', name: '' };
    list = [];
    for (let k = 0; k < d.vehicles.motorbike.used; k++) {
      list.push(make('MOTORBIKE', `T-${1000 + i * 3 + k}`, `29-B${1 + (i % 9)} ${100 + ((i * 31 + k) % 900)}.${10 + ((i * 7) % 90)}`, userAt(k), '2023-05-10'));
    }
    for (let k = 0; k < d.vehicles.car.used; k++) {
      list.push(make('CAR', `T-${2000 + i}`, `30A-${100 + ((i * 17) % 900)}.${10 + (i % 90)}`, userAt(0), '2023-06-20'));
    }
    if (d.status !== 'VACANT' && i % 3 === 0) {
      list.push(make('MOTORBIKE', `T-${3000 + i}`, `29-B3 ${100 + ((i * 11) % 900)}.${10 + ((i * 5) % 90)}`, person('Hoàng Văn F'), '2020-02-01', '2021-12-31'));
    }
  }
  vehicleCache.set(d.id, list);
  return list;
}

export function vehiclesResponse(d: ApartmentDetail): ApartmentVehicles {
  const { motorbike, car } = d.vehicles;
  const active = vehiclesFor(d).sort((a, b) => Number(a.status === 'REVOKED') - Number(b.status === 'REVOKED'));
  return {
    quotas: d.vehicles,
    monthlyParkingFee: motorbike.used * MOTORBIKE_FEE + car.used * CAR_FEE,
    vehicles: active,
  };
}

/** Trả false khi không có thẻ hoặc thẻ đã thu hồi. */
export function revokeVehicle(vehicleId: string): boolean {
  for (const [apartmentId, list] of vehicleCache) {
    const vehicle = list.find((v) => v.id === vehicleId);
    if (!vehicle) continue;
    if (vehicle.status === 'REVOKED') return false;
    vehicle.status = 'REVOKED';
    vehicle.revokedAt = new Date().toISOString().slice(0, 10);
    const detail = findApartment(apartmentId);
    if (detail) {
      const quota = vehicle.type === 'CAR' ? detail.vehicles.car : detail.vehicles.motorbike;
      quota.used = Math.max(0, quota.used - 1);
    }
    return true;
  }
  return false;
}

/** Trả 'quota' khi hết hạn mức, 'duplicate' khi trùng biển số hoặc số thẻ đang gửi. */
export function addVehicle(
  apartmentId: string,
  body: CreateVehicleRequest,
): Vehicle | 'quota' | 'duplicate' | 'invalid' {
  const detail = findApartment(apartmentId);
  if (!detail) return 'invalid';
  const quota = body.type === 'CAR' ? detail.vehicles.car : detail.vehicles.motorbike;
  if (quota.used >= quota.max) return 'quota';

  const list = vehiclesFor(detail);
  const plate = body.plateNumber.trim().toLowerCase();
  const card = body.cardNumber.trim().toLowerCase();
  const taken = [...vehicleCache.values()]
    .flat()
    .some((v) => v.status === 'ACTIVE' && (v.plateNumber.toLowerCase() === plate || v.cardNumber.toLowerCase() === card));
  if (taken) return 'duplicate';

  const user = findResidencies(apartmentId, true)?.find((r) => r.residentId === body.userResidentId);
  if (!user) return 'invalid';

  const vehicle: Vehicle = {
    id: `veh-${indexOf(apartmentId)}-n${list.length}`,
    type: body.type,
    plateNumber: body.plateNumber.trim(),
    cardNumber: body.cardNumber.trim(),
    userName: user.fullName,
    userResidentId: user.residentId,
    issuedAt: body.issuedAt,
    revokedAt: null,
    status: 'ACTIVE',
  };
  list.push(vehicle);
  quota.used += 1;
  return vehicle;
}

const TAKEN_USERNAMES = ['quanly', 'cudan', 'taikhoanmoi', 'khoa'];

/** Trả 'conflict' khi tên đăng nhập đã tồn tại, 'invalid' khi thiếu chủ hộ mới hoặc còn thẻ xe chưa xử lý. */
export function moveOut(
  residencyId: string,
  body: MoveOutRequest,
): 'ok' | 'not_found' | 'conflict' | 'invalid' {
  const seed = seedOfResidency(residencyId);
  const target = seed?.residencies.find((r) => r.id === residencyId);
  if (!seed || !target) return 'not_found';
  if (target.endDate !== null) return 'conflict';

  const staying = seed.residencies.filter((r) => r.endDate === null && r.id !== residencyId);
  let newHead: Residency | undefined;
  if (target.role === 'HEAD' && staying.length > 0) {
    newHead = staying.find((r) => r.residentId === body.newHead?.residentId);
    if (!newHead) return 'invalid';
    const account = body.newHead?.account;
    if (newHead.accountStatus === null && !account) return 'invalid';
    if (account && TAKEN_USERNAMES.includes(account.username.toLowerCase())) return 'conflict';
  }

  const mine = vehiclesFor(seed.detail).filter(
    (v) => v.status === 'ACTIVE' && v.userResidentId === target.residentId,
  );
  const handled = new Set(body.vehicleActions.map((a) => a.vehicleId));
  if (mine.some((v) => !handled.has(v.id))) return 'invalid';

  target.endDate = body.endDate;
  for (const action of body.vehicleActions) {
    if (action.action === 'REVOKE') {
      revokeVehicle(action.vehicleId);
      continue;
    }
    const vehicle = mine.find((v) => v.id === action.vehicleId);
    const to = staying.find((r) => r.residentId === action.transferToResidentId);
    if (vehicle && to) {
      vehicle.userResidentId = to.residentId;
      vehicle.userName = to.fullName;
    }
  }
  if (newHead) {
    newHead.role = 'HEAD';
    newHead.relation = null;
    if (body.newHead?.account) newHead.accountStatus = 'ACTIVE';
    seed.detail.head = { residentId: newHead.residentId, fullName: newHead.fullName };
  }
  if (staying.length === 0) {
    seed.detail.status = 'VACANT';
    seed.detail.head = null;
  }
  return 'ok';
}

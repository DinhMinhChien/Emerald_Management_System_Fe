import { Page, Residency } from '../features/manager/apartments/apartment.models';
import { AddMemberRequest } from '../features/resident/portal.models';
import {
  CreateHeadRequest,
  Gender,
  ResidentDetail,
  ResidentHistoryItem,
  ResidentListItem,
  UpdateResidentRequest,
} from '../features/manager/residents/resident.models';
import { allSeeds, seedOfApartment, seedOfResident } from './mock-apartments';

/** Dữ liệu mẫu cho màn Cư dân, lấy từ các lượt cư trú trong mock-apartments. */

const TAKEN_USERNAMES = ['quanly', 'cudan', 'taikhoanmoi', 'khoa'];
const pad = (n: number): string => String(n).padStart(2, '0');
const todayIso = (): string => new Date().toLocaleDateString('en-CA');
const digits = (s: string): string => s.replace(/\D/g, '');
const hash = (s: string): number => [...s].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);

interface Profile {
  birthDate: string | null;
  gender: Gender | null;
  email: string | null;
  nationalId: string | null;
  account: { username: string; createdOn: string; lastLoginAt: string | null } | null;
}

const profiles = new Map<string, Profile>();

const maskId = (id: string | null): string | null =>
  id ? `${id.slice(0, 3)}${'*'.repeat(Math.max(id.length - 6, 0))}${id.slice(-3)}` : null;

function profileOf(r: Residency): Profile {
  const cached = profiles.get(r.residentId);
  if (cached) return cached;

  const n = hash(r.residentId);
  const demo = r.residentId === 'rd-59-h';
  const profile: Profile = demo
    ? {
        birthDate: '1985-04-12',
        gender: 'MALE',
        email: 'a@example.com',
        nationalId: '012345678789',
        account: { username: '0901234123', createdOn: '2024-03-01', lastLoginAt: '2026-11-28T08:15:00' },
      }
    : {
        birthDate: `${1960 + (n % 40)}-${pad(1 + (n % 12))}-${pad(10 + (n % 18))}`,
        gender: r.role === 'HEAD' ? (n % 2 ? 'MALE' : 'FEMALE') : n % 2 ? 'FEMALE' : 'MALE',
        email: n % 3 === 0 ? null : `cudan${n}@example.com`,
        nationalId: n % 5 === 0 ? null : String(100000000000 + ((n * 98765) % 899999999999)),
        account:
          r.accountStatus === null
            ? null
            : {
                username: digits(r.phone ?? '') || `cudan${n}`,
                createdOn: r.startDate,
                lastLoginAt: n % 4 === 0 ? null : `2026-11-${pad(10 + (n % 18))}T${pad(7 + (n % 12))}:${pad(n % 60)}:00`,
              },
      };
  profiles.set(r.residentId, profile);
  return profile;
}

export function listResidents(p: { q: string; page: number; size: number }): Page<ResidentListItem> {
  const q = p.q.trim().toLowerCase();
  const qDigits = digits(q);
  const rows: ResidentListItem[] = [];
  for (const seed of allSeeds()) {
    for (const r of seed.residencies) {
      if (r.endDate !== null) continue;
      const matches =
        !q || r.fullName.toLowerCase().includes(q) || (qDigits !== '' && digits(r.phone ?? '').includes(qDigits));
      if (!matches) continue;
      rows.push({
        id: r.residentId,
        fullName: r.fullName,
        apartmentId: seed.detail.id,
        apartmentCode: seed.detail.code,
        role: r.role,
        relation: r.relation,
        phone: r.phone,
        accountStatus: r.accountStatus,
      });
    }
  }
  return {
    items: rows.slice((p.page - 1) * p.size, p.page * p.size),
    total: rows.length,
    page: p.page,
    size: p.size,
  };
}

export function residentDetail(residentId: string): ResidentDetail | undefined {
  const found = seedOfResident(residentId);
  if (!found) return undefined;
  const { seed, residency } = found;
  const profile = profileOf(residency);
  const mine = seed.residencies.filter((r) => r.residentId === residentId);
  const current = mine.find((r) => r.endDate === null);
  const demo = residentId === 'rd-59-h';

  const history: ResidentHistoryItem[] = mine
    .map((r): ResidentHistoryItem => ({
      residencyId: r.id,
      apartmentId: seed.detail.id,
      apartmentCode: seed.detail.code,
      role: r.role,
      relation: r.relation,
      startDate: r.startDate,
      endDate: r.endDate,
      endReason: r.endDate ? 'MOVED_OUT' : null,
    }))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  if (demo) {
    history.push({
      residencyId: 'rs-demo-old',
      apartmentId: 'apt-0',
      apartmentCode: 'A-0902',
      role: 'HEAD',
      relation: null,
      startDate: '2022-01-01',
      endDate: '2024-02-28',
      endReason: 'MOVED_APARTMENT',
    });
  }

  return {
    id: residentId,
    fullName: residency.fullName,
    birthDate: profile.birthDate,
    gender: profile.gender,
    phone: residency.phone,
    email: profile.email,
    nationalIdMasked: maskId(profile.nationalId),
    account:
      residency.accountStatus && profile.account
        ? { ...profile.account, status: residency.accountStatus }
        : null,
    current: current
      ? {
          residencyId: current.id,
          apartmentId: seed.detail.id,
          apartmentCode: seed.detail.code,
          towerName: seed.detail.tower.name,
          floor: seed.detail.floor,
          role: current.role,
          relation: current.relation,
          startDate: current.startDate,
          housemates: seed.residencies
            .filter((r) => r.endDate === null && r.residentId !== residentId)
            .map((r) => r.fullName),
        }
      : null,
    history,
  };
}

export function updateResident(residentId: string, body: UpdateResidentRequest): ResidentDetail | undefined {
  const found = seedOfResident(residentId);
  if (!found) return undefined;
  const profile = profileOf(found.residency);
  profile.birthDate = body.birthDate;
  profile.gender = body.gender;
  profile.email = body.email;
  if (body.nationalId) profile.nationalId = body.nationalId;

  for (const seed of allSeeds()) {
    for (const r of seed.residencies) {
      if (r.residentId !== residentId) continue;
      r.fullName = body.fullName;
      r.phone = body.phone;
      if (r.role === 'HEAD' && r.endDate === null && seed.detail.head) seed.detail.head.fullName = body.fullName;
    }
  }
  return residentDetail(residentId);
}

/** Trả 'conflict' khi tên đăng nhập đã tồn tại, 'invalid' khi căn không tồn tại hoặc đã có chủ hộ. */
export function createHead(body: CreateHeadRequest): { id: string } | 'conflict' | 'invalid' {
  const seed = seedOfApartment(body.apartmentId);
  if (!seed || seed.detail.head) return 'invalid';
  const username = body.username.trim().toLowerCase();
  const taken = [...profiles.values()].some((p) => p.account?.username.toLowerCase() === username);
  if (TAKEN_USERNAMES.includes(username) || taken) return 'conflict';

  const n = allSeeds().reduce((sum, s) => sum + s.residencies.length, 0);
  const residentId = `rd-new-${n}`;
  seed.residencies.push({
    id: `rs-new-${n}`,
    residentId,
    fullName: body.fullName,
    role: 'HEAD',
    relation: null,
    phone: body.phone,
    startDate: body.startDate,
    endDate: null,
    accountStatus: 'ACTIVE',
  });
  seed.detail.head = { residentId, fullName: body.fullName };
  seed.detail.status = 'OCCUPIED';
  profiles.set(residentId, {
    birthDate: body.birthDate,
    gender: body.gender,
    email: body.email,
    nationalId: body.nationalId,
    account: { username: body.username.trim(), createdOn: body.startDate, lastLoginAt: null },
  });
  return { id: residentId };
}

const currentWithAccount = (residentId: string): Residency | undefined => {
  const found = seedOfResident(residentId);
  return found && found.residency.accountStatus !== null ? found.residency : undefined;
};

export function resetPassword(residentId: string): { temporaryPassword: string } | undefined {
  if (!currentWithAccount(residentId)) return undefined;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return { temporaryPassword: Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('') };
}

export function lockAccount(residentId: string): boolean {
  const residency = currentWithAccount(residentId);
  if (!residency) return false;
  residency.accountStatus = 'LOCKED';
  return true;
}

/** Cư dân thêm thành viên: có hiệu lực ngay, không có tài khoản. */
export function addMember(apartmentId: string, body: AddMemberRequest): boolean {
  const seed = seedOfApartment(apartmentId);
  if (!seed) return false;
  const n = allSeeds().reduce((sum, s) => sum + s.residencies.length, 0);
  const residentId = `rd-m-${n}`;
  seed.residencies.push({
    id: `rs-m-${n}`,
    residentId,
    fullName: body.fullName,
    role: 'MEMBER',
    relation: body.relation,
    phone: body.phone,
    startDate: todayIso(),
    endDate: null,
    accountStatus: null,
  });
  profiles.set(residentId, {
    birthDate: body.birthDate,
    gender: body.gender,
    email: null,
    nationalId: body.nationalId,
    account: null,
  });
  return true;
}

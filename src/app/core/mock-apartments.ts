import {
  ApartmentDetail,
  CreateApartmentRequest,
  ApartmentListItem,
  ApartmentStatus,
  Page,
  Residency,
  Tower,
} from '../features/manager/apartments/apartment.models';

/** Dữ liệu mẫu: 200 căn hộ ở 3 tòa, khớp số liệu trong mockup (186 đang ở, 10 trống, 4 đang sửa chữa). */

export const MOCK_TOWERS: Tower[] = [
  { id: 'tw-a', code: 'A', name: 'Tòa A' },
  { id: 'tw-b', code: 'B', name: 'Tòa B' },
  { id: 'tw-c', code: 'C', name: 'Tòa C' },
];

const LAYOUT = [
  { tower: MOCK_TOWERS[0], floors: 14 },
  { tower: MOCK_TOWERS[1], floors: 13 },
  { tower: MOCK_TOWERS[2], floors: 13 },
];
const UNITS_PER_FLOOR = 5;

const NAMES = [
  'Trần Thị B', 'Lê Văn C', 'Phạm Thị D', 'Ngô Thị M', 'Vũ Thị H', 'Bùi Văn K',
  'Đặng Văn L', 'Hoàng Văn N', 'Đỗ Thị P', 'Phan Văn R', 'Võ Thị S', 'Dương Văn T',
  'Lý Thị U', 'Mai Văn V', 'Trịnh Thị X', 'Đinh Văn Y',
];
const AREAS = [58, 65, 72, 80, 96];

const pad = (n: number): string => String(n).padStart(2, '0');
const phone = (n: number): string =>
  `09${pad(10 + ((n * 7) % 90))} ${100 + ((n * 13) % 900)} ${100 + ((n * 29) % 900)}`;

interface Seed {
  detail: ApartmentDetail;
  residencies: Residency[];
}

function build(): Seed[] {
  const seeds: Seed[] = [];
  let i = 0;

  for (const { tower, floors } of LAYOUT) {
    for (let floor = 1; floor <= floors; floor++) {
      for (let unit = 1; unit <= UNITS_PER_FLOOR; unit++, i++) {
        const code = `${tower.code}-${pad(floor)}${pad(unit)}`;
        const status: ApartmentStatus =
          i % 20 === 7 ? 'VACANT' : i % 50 === 13 ? 'REPAIRING' : 'OCCUPIED';
        const area = AREAS[(floor + unit) % AREAS.length];
        const bedrooms = area < 65 ? 1 : area < 90 ? 2 : 3;
        const isDemo = code === 'A-1205';
        const headName = status === 'VACANT' ? null : isDemo ? 'Nguyễn Văn A' : NAMES[i % NAMES.length];
        const startYear = 2022 + (i % 3);
        const startDate = isDemo ? '2024-03-01' : `${startYear}-0${1 + (i % 9)}-15`;

        const residencies: Residency[] = [];
        if (headName) {
          residencies.push({
            id: `rs-${i}-h`,
            residentId: `rd-${i}-h`,
            fullName: headName,
            role: 'HEAD',
            relation: null,
            phone: isDemo ? '0901 234 123' : phone(i),
            startDate,
            endDate: null,
            accountStatus: i % 41 === 0 ? 'LOCKED' : 'ACTIVE',
          });
          if (isDemo || i % 2 === 0) {
            residencies.push({
              id: `rs-${i}-m`,
              residentId: `rd-${i}-m`,
              fullName: isDemo ? 'Nguyễn Thị E' : NAMES[(i + 5) % NAMES.length],
              role: 'MEMBER',
              relation: isDemo || i % 4 === 0 ? 'SPOUSE' : 'CHILD',
              phone: isDemo ? '0912 000 456' : i % 4 === 0 ? phone(i + 1) : null,
              startDate,
              endDate: null,
              accountStatus: null,
            });
          }
        }
        if (isDemo) {
          residencies.push(
            { id: 'rs-demo-p1', residentId: 'rd-demo-p1', fullName: 'Hoàng Văn F', role: 'HEAD', relation: null, phone: null, startDate: '2022-06-15', endDate: '2024-02-28', accountStatus: null },
            { id: 'rs-demo-p2', residentId: 'rd-demo-p2', fullName: 'Đỗ Thị G', role: 'HEAD', relation: null, phone: null, startDate: '2021-01-01', endDate: '2022-05-30', accountStatus: null },
          );
        } else if (i % 3 === 0 && headName) {
          residencies.push({
            id: `rs-${i}-p`, residentId: `rd-${i}-p`, fullName: 'Hoàng Văn F', role: 'HEAD', relation: null,
            phone: null, startDate: '2020-01-10', endDate: '2021-12-31', accountStatus: null,
          });
        }

        const outstanding =
          isDemo ? 1_905_000 : status !== 'VACANT' && i % 7 === 3 ? 1_800_000 + (i % 5) * 65_000 : 0;

        seeds.push({
          residencies,
          detail: {
            id: `apt-${i + 1}`,
            code,
            tower,
            floor,
            areaM2: area,
            bedrooms,
            bathrooms: bedrooms === 1 ? 1 : 2,
            status,
            head: headName ? { residentId: `rd-${i}-h`, fullName: headName } : null,
            outstandingAmount: outstanding,
            vehicles: {
              motorbike: { used: isDemo ? 2 : status === 'VACANT' ? 0 : 1 + (i % 2), max: 2 },
              car: { used: isDemo ? 1 : status !== 'VACANT' && i % 3 === 0 ? 1 : 0, max: 1 },
            },
          },
        });
      }
    }
  }
  return seeds;
}

const SEEDS = build();

const toListItem = (d: ApartmentDetail): ApartmentListItem => ({
  id: d.id,
  code: d.code,
  towerName: d.tower.name,
  floor: d.floor,
  areaM2: d.areaM2,
  headName: d.head?.fullName ?? null,
  status: d.status,
  outstandingAmount: d.outstandingAmount,
});

export function listApartments(p: {
  q: string;
  towerId: string;
  status: string;
  hasHead?: string;
  page: number;
  size: number;
}): Page<ApartmentListItem> {
  const q = p.q.trim().toLowerCase();
  const rows = SEEDS.map((s) => s.detail).filter(
    (d) =>
      (!p.towerId || d.tower.id === p.towerId) &&
      (!p.status || d.status === p.status) &&
      (p.hasHead !== 'false' || d.head === null) &&
      (!q || d.code.toLowerCase().includes(q) || (d.head?.fullName ?? '').toLowerCase().includes(q)),
  );
  const items = rows.slice((p.page - 1) * p.size, p.page * p.size).map(toListItem);
  return { items, total: rows.length, page: p.page, size: p.size };
}

export const findApartment = (id: string): ApartmentDetail | undefined =>
  SEEDS.find((s) => s.detail.id === id)?.detail;

export function findResidencies(id: string, current: boolean): Residency[] | undefined {
  const seed = SEEDS.find((s) => s.detail.id === id);
  if (!seed) return undefined;
  return current ? seed.residencies.filter((r) => r.endDate === null) : seed.residencies;
}

export const seedOfResidency = (
  residencyId: string,
): { detail: ApartmentDetail; residencies: Residency[] } | undefined =>
  SEEDS.find((s) => s.residencies.some((r) => r.id === residencyId));

/** Trả 'duplicate' khi trùng mã căn hộ, 'invalid' khi không có tòa. */
export function createApartment(body: CreateApartmentRequest): ApartmentDetail | 'duplicate' | 'invalid' {
  const tower = MOCK_TOWERS.find((t) => t.id === body.towerId);
  if (!tower) return 'invalid';
  if (SEEDS.some((s) => s.detail.code.toLowerCase() === body.code.toLowerCase())) return 'duplicate';
  const detail: ApartmentDetail = {
    id: `apt-${SEEDS.length + 1}`,
    code: body.code,
    tower,
    floor: body.floor,
    areaM2: body.areaM2,
    bedrooms: body.bedrooms,
    bathrooms: body.bathrooms,
    status: 'VACANT',
    head: null,
    outstandingAmount: 0,
    vehicles: { motorbike: { used: 0, max: 2 }, car: { used: 0, max: 1 } },
  };
  SEEDS.push({ detail, residencies: [] });
  return detail;
}

export interface MockSeed {
  detail: ApartmentDetail;
  residencies: Residency[];
}

export const allSeeds = (): MockSeed[] => SEEDS;

export const seedOfApartment = (apartmentId: string): MockSeed | undefined =>
  SEEDS.find((s) => s.detail.id === apartmentId);

/** Trả lượt cư trú hiện tại của người đó nếu có, nếu không thì lượt đầu tiên tìm thấy. */
export function seedOfResident(residentId: string): { seed: MockSeed; residency: Residency } | undefined {
  for (const seed of SEEDS) {
    const mine = seed.residencies.filter((r) => r.residentId === residentId);
    if (mine.length) return { seed, residency: mine.find((r) => r.endDate === null) ?? mine[0] };
  }
  return undefined;
}

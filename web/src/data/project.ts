/**
 * Sun Saphia Residence — tòa Saphia.
 * Dữ liệu được đọc từ bộ mặt bằng "3. Tổng mặt bằng - Layout".
 *
 * Toạ độ mặt bằng (rect / polygon) tính theo pixel trên ảnh mặt bằng tầng
 * ở khung 2000 × 1415 (ảnh gốc 14042 × 9933 thu nhỏ). Phía trên ảnh = hướng biển.
 * Muốn chỉnh vị trí hotspot: sửa số trong TEMPLATES bên dưới.
 */

export type UnitType = 'STU' | '1BR' | '1BR+' | '2BR';
export type Facing = 'sea' | 'south' | 'city' | 'north';
export type Status = 'available' | 'reserved' | 'sold';

export const PLAN_W = 2000;
export const PLAN_H = 1415;
/** pixel mặt bằng trên 1 mét (ước lượng từ căn studio 30 m²) */
export const PX_PER_M = 21;
export const PLAN_CX = 1000;
export const PLAN_CY = 737.5;

export const TYPE_META: Record<UnitType, { name: string; color: string; beds: number }> = {
  STU: { name: 'Studio', color: '#F08A7B', beds: 0 },
  '1BR': { name: '1 phòng ngủ', color: '#5FC4B8', beds: 1 },
  '1BR+': { name: '1 phòng ngủ +', color: '#8CCFEB', beds: 1 },
  '2BR': { name: '2 phòng ngủ', color: '#F3D27A', beds: 2 },
};

export const FACING_META: Record<Facing, { label: string; view: string; dir: [number, number] }> = {
  sea: { label: 'Đông Bắc', view: 'Trực diện biển Mỹ Khê', dir: [0, -1] },
  south: { label: 'Đông Nam', view: 'Biển & công viên ven biển', dir: [1, 0] },
  city: { label: 'Tây Nam', view: 'Thành phố & khu dân cư', dir: [0, 1] },
  north: { label: 'Tây Bắc', view: 'Thành phố & bán đảo Sơn Trà', dir: [-1, 0] },
};

/** [mã căn, loại, thông thủy, tim tường, x0, y0, x1, y1, hướng, ảnh layout] */
type Row = [string, UnitType, number, number, number, number, number, number, Facing, string?];

const TYPICAL: Row[] = [
  ['01', 'STU', 30, 33.88, 665, 920, 845, 995, 'south', 'studio-a'],
  ['02', 'STU', 30, 33.88, 665, 995, 845, 1070, 'south', 'studio-a'],
  ['03', '2BR', 60.3, 68.32, 648, 1070, 845, 1215, 'city', '2br-c'],
  ['03A', '2BR', 61.14, 68.67, 450, 1070, 648, 1215, 'city', '2br-c'],
  ['05', 'STU', 30, 34.58, 450, 995, 632, 1070, 'north', 'studio-a'],
  ['06', 'STU', 30, 34.13, 450, 920, 632, 995, 'north', 'studio-a'],
  ['07', 'STU', 31, 35.03, 450, 845, 632, 920, 'north', 'studio-a'],
  ['08', 'STU', 30, 34.58, 450, 770, 632, 845, 'north', 'studio-a'],
  ['09', 'STU', 30, 34.58, 450, 690, 632, 770, 'north', 'studio-a'],
  ['10', '1BR+', 50.28, 56.42, 450, 570, 632, 690, 'north', '1br-plus'],
  ['11', '2BR', 70.21, 77.35, 450, 430, 665, 570, 'sea', '2br-a'],
  ['12', 'STU', 31, 34.58, 665, 430, 745, 610, 'sea', 'studio-a'],
  ['12A', 'STU', 30, 34.58, 745, 430, 820, 610, 'sea', 'studio-a'],
  ['12B', '1BR+', 51.11, 56.42, 820, 430, 945, 610, 'sea', '1br-plus'],
  ['15', 'STU', 30, 34.58, 945, 430, 1020, 610, 'sea', 'studio-a'],
  ['16', 'STU', 30, 34.58, 1020, 430, 1095, 610, 'sea', 'studio-a'],
  ['17', '1BR+', 50.18, 56.38, 1095, 430, 1220, 610, 'sea', '1br-plus'],
  ['18', '2BR', 67.68, 75.5, 1210, 260, 1380, 435, 'sea', '2br-b'],
  ['19', '2BR', 67.69, 76.36, 1380, 260, 1550, 435, 'sea', '2br-a'],
  ['20', 'STU', 40.03, 46.38, 1435, 605, 1550, 825, 'south', 'studio-a'],
  ['21', 'STU', 30, 33.88, 1365, 645, 1435, 825, 'city', 'studio-a'],
  ['22', 'STU', 30, 33.88, 1295, 645, 1365, 825, 'city', 'studio-a'],
  ['23', 'STU', 30, 33.88, 1225, 645, 1295, 825, 'city', 'studio-a'],
  ['24', 'STU', 30, 33.88, 1155, 645, 1225, 825, 'city', 'studio-a'],
  ['25', 'STU', 30, 33.88, 1085, 645, 1155, 825, 'city', 'studio-a'],
  ['26', 'STU', 30, 33.88, 1015, 645, 1085, 825, 'city', 'studio-a'],
  ['27', 'STU', 30, 33.88, 945, 645, 1015, 825, 'city', 'studio-a'],
  ['28', '1BR+', 48.98, 55.27, 820, 645, 945, 825, 'city', '1br-plus'],
];

const FLOOR2: Row[] = [
  ...TYPICAL.filter((r) => ['01', '02', '03', '03A', '05', '06', '07', '08', '09'].includes(r[0])),
  ['10', '1BR+', 50.42, 56.56, 450, 570, 632, 690, 'north', '1br-plus'],
  ['18', '2BR', 67.68, 75.5, 1210, 260, 1380, 435, 'sea', '2br-b'],
  ['19', '2BR', 71.41, 79.65, 1380, 260, 1550, 435, 'sea', '2br-a'],
];

const FLOOR29: Row[] = TYPICAL.filter((r) => r[0] !== '18' && r[0] !== '19');

const FLOOR30: Row[] = [
  ['01', '1BR', 63.02, 67.64, 665, 920, 845, 1070, 'south'],
  ['02', '1BR+', 63.34, 68.23, 648, 1070, 845, 1215, 'city'],
  ['03', '1BR+', 63.73, 68.71, 450, 1070, 648, 1215, 'city'],
  ['03A', '1BR', 64.08, 69.27, 450, 920, 632, 1070, 'north'],
  ['05', '1BR', 64.41, 69.27, 450, 770, 632, 920, 'north'],
  ['06', '2BR', 83.97, 91.15, 450, 570, 632, 770, 'north'],
  ['07', '1BR+', 71.29, 77.32, 450, 430, 665, 570, 'sea'],
  ['08', '1BR', 64.63, 69.16, 665, 430, 820, 610, 'sea'],
  ['09', '1BR+', 52.2, 56.42, 820, 430, 945, 610, 'sea', '1br-plus'],
  ['10', '1BR', 64.37, 69.16, 945, 430, 1095, 610, 'sea'],
  ['11', '1BR+', 51.18, 56.42, 1095, 430, 1220, 610, 'sea', '1br-plus'],
  ['12', '1BR', 73.71, 80.97, 1395, 605, 1550, 825, 'south'],
  ['12A', '1BR', 62.97, 67.64, 1245, 645, 1395, 825, 'city'],
  ['12B', '1BR', 63.02, 67.64, 1095, 645, 1245, 825, 'city'],
  ['15', '1BR', 63.02, 67.64, 945, 645, 1095, 825, 'city'],
  ['16', '1BR+', 49.99, 55.18, 820, 645, 945, 825, 'city'],
];

export interface Unit {
  id: string; // ví dụ SP0812B
  no: string;
  floorId: string;
  type: UnitType;
  netArea: number;
  grossArea: number;
  rect: [number, number, number, number];
  facing: Facing;
  layout?: string;
  status: Status;
}

export type Massing = 'podium' | 'amenity' | 'tower' | 'top';

export interface Floor {
  id: string; // nhãn tầng hiển thị: 1, 2, 3, 3A, …
  level: number; // thứ tự vật lý 1..30
  elevation: number; // cao độ sàn (m)
  height: number;
  plan?: string; // ảnh mặt bằng tầng
  site?: string; // ảnh tổng mặt bằng (nếu có)
  massing: Massing;
  title: string;
  note?: string;
  units: Unit[];
}

/** Tầng 4, 13, 14 được đặt tên 3A, 12A, 12B (theo quy ước đánh số căn hộ). */
const LABELS: Record<number, string> = { 4: '3A', 13: '12A', 14: '12B' };

/**
 * Trạng thái căn hộ đang là DỮ LIỆU MINH HOẠ. Khi có bảng hàng thật,
 * điền vào STATUS_OVERRIDES (mã căn → trạng thái) và đặt DEMO_STATUS = false.
 */
export const DEMO_STATUS = true;
const STATUS_OVERRIDES: Record<string, Status> = {};

function demoStatus(id: string): Status {
  let h = 0x811c9dc5;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; // FNV-1a
  h = (h ^ (h >>> 16)) >>> 0;
  h = Math.imul(h, 0x45d9f3b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  const r = h % 100;
  return r < 18 ? 'sold' : r < 28 ? 'reserved' : 'available';
}

function build(): Floor[] {
  const floors: Floor[] = [];
  let z = 0;
  for (let level = 1; level <= 30; level++) {
    const id = LABELS[level] ?? String(level);
    const height = level === 1 ? 5.4 : level === 2 ? 4.5 : 3.3;
    let rows: Row[] = [];
    let plan: string | undefined;
    let massing: Massing = 'tower';
    let title = 'Tầng căn hộ điển hình';
    let note: string | undefined;
    let site: string | undefined;
    if (level === 1) {
      massing = 'podium';
      title = 'Sảnh đón & thương mại';
      site = 'site/t1';
      note = 'Sảnh đón, sảnh thang, khu thương mại và lối vào bãi đỗ xe.';
    } else if (level === 2) {
      rows = FLOOR2;
      plan = 'floors/t2';
      site = 'site/t2';
      massing = 'amenity';
      title = 'Bể bơi, Gym & Yoga';
      note = 'Bể bơi ngoài trời hướng biển, phòng Gym + Yoga 478 m².';
    } else if (level === 3) {
      rows = TYPICAL;
      plan = 'floors/t3';
      site = 'site/t3';
      title = 'Tầng căn hộ có sân vườn';
      note = 'Các căn 0321–0327 có ban công mở ra vườn trên mái khối đế.';
    } else if (level === 29) {
      rows = FLOOR29;
      plan = 'floors/t29';
      massing = 'top';
      title = 'Tầng căn hộ & vườn trên mái';
      note = 'Vườn cảnh quan trên mái khối căn góc 2 phòng ngủ.';
    } else if (level === 30) {
      rows = FLOOR30;
      plan = 'floors/t30';
      site = 'site/t30';
      massing = 'top';
      title = 'Tầng áp mái — căn hộ cao cấp';
      note = 'Toàn bộ căn 1PN, 1PN+ và 2PN diện tích lớn.';
    } else {
      rows = TYPICAL;
      plan = 'floors/t3a-28';
    }
    const code = id.length === 1 ? '0' + id : id;
    const units: Unit[] = rows.map(([no, type, net, gross, x0, y0, x1, y1, facing, layout]) => {
      const uid = `SP${code}${no}`;
      return {
        id: uid,
        no,
        floorId: id,
        type,
        netArea: net,
        grossArea: gross,
        rect: [x0, y0, x1, y1],
        facing,
        layout,
        status: STATUS_OVERRIDES[uid] ?? (DEMO_STATUS ? demoStatus(uid) : 'available'),
      };
    });
    floors.push({ id, level, elevation: z, height, plan, site, massing, title, note, units });
    z += height;
  }
  return floors;
}

export const FLOORS = build();
export const TOWER_TOP = FLOORS[FLOORS.length - 1].elevation + FLOORS[FLOORS.length - 1].height;
export const ALL_UNITS = FLOORS.flatMap((f) => f.units);
export const findFloor = (id: string | null) => FLOORS.find((f) => f.id === id) ?? null;
export const findUnit = (id: string | null) => ALL_UNITS.find((u) => u.id === id) ?? null;

export const STATUS_META: Record<Status, { label: string; color: string }> = {
  available: { label: 'Đang mở bán', color: '#3FD18B' },
  reserved: { label: 'Đã giữ chỗ', color: '#F5B841' },
  sold: { label: 'Đã bán', color: '#8792A6' },
};

/** Plan pixel → mét (x sang phải, z hướng về phía người xem; biển ở -z). */
export const toWorld = (px: number, py: number): [number, number] => [
  (px - PLAN_CX) / PX_PER_M,
  (py - PLAN_CY) / PX_PER_M,
];

/** Đường bao khối tháp (pixel mặt bằng), kèm bán kính bo góc (m). */
export const FOOTPRINT_TOWER: [number, number, number][] = [
  [450, 430, 4], [1210, 430, 0], [1210, 260, 3], [1550, 260, 3], [1550, 435, 0],
  [1430, 435, 0], [1430, 605, 0], [1550, 605, 3], [1550, 825, 3], [845, 825, 0],
  [845, 1215, 4], [450, 1215, 4],
];
export const FOOTPRINT_TOP: [number, number, number][] = [
  [450, 430, 4], [1430, 430, 0], [1430, 605, 0], [1550, 605, 3], [1550, 825, 3],
  [845, 825, 0], [845, 1215, 4], [450, 1215, 4],
];
/** Khối gym tầng 2 + khối đế tầng 1 */
export const FOOTPRINT_GYM: [number, number, number][] = [
  [845, 825, 0], [1550, 825, 0], [1550, 1110, 6], [845, 1110, 0],
];
export const FOOTPRINT_PODIUM: [number, number, number][] = [
  [450, 260, 8], [1550, 260, 3], [1550, 1110, 6], [845, 1110, 0], [845, 1215, 4], [450, 1215, 4],
];
/** Bể bơi trên mái khối đế (tầng 2) */
export const POOL_RECT: [number, number, number, number] = [640, 300, 1160, 530];

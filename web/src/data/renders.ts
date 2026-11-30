import raw from './renders.json';
import type { UnitType } from './project';

export interface Render {
  id: string;
  cat: 'exterior' | 'view' | 'interior' | 'lobby' | 'amenity';
  group: string;
  title: string;
  w: number;
  h: number;
  blur: string;
  /** tầng của ảnh tầm nhìn (chỉ cho cat = 'view') */
  floor?: number;
}

/** Tên hiển thị cho ảnh có tên file khó đọc. Khoá = id trong renders.json. */
const TITLES: Record<string, string> = {};

const ACCENTS: [RegExp, string][] = [
  [/\bban cong\b/gi, 'ban công'],
  [/\bview bien\b/gi, 'view biển'],
  [/\bbinh minh\b/gi, 'bình minh'],
  [/\bphong khach\b/gi, 'phòng khách'],
  [/\bsan bay\b/gi, 'sân bay'],
  [/\bbien\b/gi, 'biển'],
  [/\bNgu Hanh Son\b/g, 'Ngũ Hành Sơn'],
  [/\bsong\b/gi, 'sông'],
  [/\bPN STU\b/g, 'căn Studio'],
  [/\bPN\b/g, 'phòng ngủ'],
  [/\bcoco\b/gi, 'Cổ Cò'],
  [/\bCity\b/g, 'thành phố'],
];

function prettify(r: Render): Render {
  if (TITLES[r.id]) return { ...r, title: TITLES[r.id] };
  let t = r.title;
  const m = /^Tang (\d+)_?(.*)$/i.exec(t);
  if (m) {
    let rest = m[2].replace(/_?op\d+$/i, '').replace(/[_ ]?\d{3}(?=_|$)/g, '').replace(/_/g, ', ');
    for (const [re, v] of ACCENTS) rest = rest.replace(re, v);
    rest = rest.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim().replace(/,$/, '');
    return { ...r, floor: Number(m[1]), title: `Tầng ${m[1]}: ${rest}` };
  }
  t = t
    .replace(/_CShading_LightMix copy/i, '')
    .replace(/ copy$/i, '')
    .replace(/^\d{3}_/, '')
    .replace(/_4K$/i, '')
    .replace(/_/g, ' ')
    .trim();
  return { ...r, title: t };
}

/** Tên file chỉ là số (001, 1 (8), TT_02…) → đánh số lại theo nhóm cho dễ đọc. */
function numberPlain(list: Render[]) {
  const count = new Map<string, number>();
  return list.map((r) => {
    if (/[a-zà-ỹ]{3,}/i.test(r.title.replace(/^TT\b/, ''))) return r;
    const n = (count.get(r.group) ?? 0) + 1;
    count.set(r.group, n);
    const label = r.cat === 'exterior' ? 'Phối cảnh tòa Saphia' : r.group;
    return { ...r, title: `${label}, ảnh ${n}` };
  });
}

const ORDER: Render['cat'][] = ['exterior', 'view', 'interior', 'lobby', 'amenity'];
export const RENDERS: Render[] = numberPlain((raw as Render[]).map(prettify)).sort(
  (a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat),
);

export const CATEGORIES: { id: Render['cat'] | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'exterior', label: 'Ngoại thất' },
  { id: 'view', label: 'Tầm nhìn từ căn hộ' },
  { id: 'interior', label: 'Nội thất căn hộ' },
  { id: 'lobby', label: 'Sảnh & hành lang' },
  { id: 'amenity', label: 'Tiện ích' },
];

export const renderSrc = (id: string, w: 640 | 1600 | 2560) => `/assets/renders/${id}-${w}.webp`;
export const renderSrcSet = (id: string) =>
  `${renderSrc(id, 640)} 640w, ${renderSrc(id, 1600)} 1600w, ${renderSrc(id, 2560)} 2560w`;

const GROUP_FOR_TYPE: Record<UnitType, string> = {
  STU: 'Căn Studio',
  '1BR': 'Căn 1 phòng ngủ',
  '1BR+': 'Căn 1 phòng ngủ',
  '2BR': 'Căn 2 phòng ngủ',
};
export const interiorsFor = (t: UnitType) => RENDERS.filter((r) => r.group === GROUP_FOR_TYPE[t]);

/** Ảnh tầm nhìn có thật gần độ cao nhất với tầng đang xem. */
export function closestViewRender(level: number) {
  const views = RENDERS.filter((r) => r.cat === 'view' && r.floor);
  if (!views.length) return null;
  return views.reduce((a, b) => (Math.abs(b.floor! - level) < Math.abs(a.floor! - level) ? b : a));
}

/**
 * Ảnh 360° (equirectangular). Thêm ảnh: chạy `node scripts/optimize-pano.mjs <file> <id>` trong web/
 * rồi khai báo ở đây. Toạ độ nhãn (u, v) là tỉ lệ 0..1 trên ảnh: u từ trái sang, v từ trên xuống.
 */
export interface PanoLabel {
  u: number;
  v: number;
  text: string;
  note?: string;
}

export interface Pano {
  id: string;
  title: string;
  caption: string;
  /** hướng nhìn ban đầu (u, v trên ảnh) */
  start: [number, number];
  labels: PanoLabel[];
}

export const PANOS: Pano[] = [
  {
    id: 'site-aerial',
    title: 'Toàn cảnh 360° tại vị trí dự án',
    caption: 'Ảnh flycam chụp thật trên khu đất Sun Saphia Residence. Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to.',
    start: [0.74, 0.53],
    labels: [
      { u: 0.76, v: 0.5, text: 'Biển Mỹ Khê', note: 'Hướng Đông Bắc' },
      { u: 0.58, v: 0.485, text: 'Bán đảo Sơn Trà' },
      { u: 0.44, v: 0.5, text: 'Trung tâm Đà Nẵng', note: 'Sông Hàn' },
      { u: 0.012, v: 0.505, text: 'Ngũ Hành Sơn' },
      { u: 0.55, v: 0.9, text: 'Khu đất dự án' },
    ],
  },
];

export const panoSrc = (id: string, w: 2048 | 4096 | 8192) => `/assets/pano/${id}-${w}.webp`;

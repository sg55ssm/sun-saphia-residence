import * as THREE from 'three';
import { footprintShape } from './geometry';
import { PX_PER_M } from '../data/project';

/**
 * Bảng vật liệu lấy từ phối cảnh ngoại thất tòa Saphia:
 * khung nhôm xám bạc, tấm ốp gỗ/đồng sau ban công, kính xanh xám, đường LED trắng,
 * mái bo tròn màu đồng, khối đế cột trắng + kính thương mại ánh vàng.
 */
export const PALETTE = {
  aluminium: '#c9cdd2',
  aluminiumDark: '#8d949c',
  copper: '#a65b34',
  copperLight: '#c9824f',
  glass: '#22323f',
  stone: '#eef0ef',
  led: '#fff5e6',
  warm: '#ffc27a',
};

type Pt = [number, number, number];

/** Offset an orthogonal plan polygon outward by `m` metres (miter), growing fillet radii. */
export function offsetPts(pts: Pt[], m: number): Pt[] {
  const d = m * PX_PER_M;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    area += x0 * y1 - x1 * y0;
  }
  const s = Math.sign(area);
  const normal = (a: Pt, b: Pt) => {
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const l = Math.hypot(ex, ey) || 1;
    return s > 0 ? [ey / l, -ex / l] : [-ey / l, ex / l];
  };
  return pts.map((p, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const n1 = normal(prev, p);
    const n2 = normal(p, next);
    // outward normals point "inside" for s<0 conventions; flip if needed via test below
    return [p[0] + (n1[0] + n2[0]) * d, p[1] + (n1[1] + n2[1]) * d, p[2] ? Math.max(0.5, p[2] + m) : 0] as Pt;
  });
}

/** Make sure offsetPts grows the polygon (sign conventions differ with plan winding). */
export function grow(pts: Pt[], m: number): Pt[] {
  const a = offsetPts(pts, m);
  const span = (q: Pt[]) => Math.max(...q.map((p) => p[0])) - Math.min(...q.map((p) => p[0]));
  return span(a) >= span(pts) === m >= 0 ? a : offsetPts(pts, -m).map((p, i) => [p[0], p[1], a[i][2]] as Pt);
}

/** Thin ring between two offsets (for railings, LED lines, cornices). */
export function ringShape(pts: Pt[], inner: number, outer: number) {
  const shape = footprintShape(grow(pts, outer));
  shape.holes.push(footprintShape(grow(pts, inner)));
  return shape;
}

/* ---------- procedural façade textures (one tile = 8 bays × 1 floor) ---------- */
export const BAY = 3.6;
export const BAYS = 16;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function rand(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Residential tower bays: copper slat panel + framed window wall. */
export function towerTextures() {
  const W = 128 * BAYS;
  const H = 128;
  const [c, g] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);
  const r = rand(11);
  // Bays come in pairs: a copper/timber recess wall next to a two-bay window wall,
  // so the copper reads as continuous vertical strips (as in the renders), not dots.
  for (let b = 0; b < BAYS; b++) {
    const x = b * 128;
    const copperBay = b % 4 === 0;
    if (copperBay) {
      g.fillStyle = '#8f5a3c';
      g.fillRect(x, 0, 128, H);
      for (let s = 0; s < 128; s += 8) {
        g.fillStyle = s % 16 ? '#a8694a' : '#7c4a30';
        g.fillRect(x + s, 0, 3, H);
      }
      // small window in the recess
      g.fillStyle = '#26394a';
      g.fillRect(x + 44, 10, 40, H - 20);
      if (r() < 0.5) {
        ge.fillStyle = 'rgba(255,190,120,0.8)';
        ge.fillRect(x + 44, 10, 40, H - 20);
      }
      continue;
    }
    // glass with soft sky reflection
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#7f97ab');
    grad.addColorStop(0.4, '#3b5164');
    grad.addColorStop(1, '#24333f');
    g.fillStyle = grad;
    g.fillRect(x, 6, 128, H - 12);
    // aluminium frame, mullion, transom
    g.fillStyle = '#a7adb3';
    g.fillRect(x, 0, 6, H);
    g.fillRect(x + 63, 6, 3, H - 12);
    g.fillRect(x, 32, 128, 3);
    g.fillStyle = '#d9dcdf';
    g.fillRect(x, 0, 128, 6);
    g.fillRect(x, H - 6, 128, 6);
    // night: warm interior light in ~60% of windows, varied
    if (r() < 0.62) {
      const k = 0.55 + r() * 0.45;
      ge.fillStyle = `rgba(255, ${170 + Math.floor(r() * 50)}, ${90 + Math.floor(r() * 50)}, ${k})`;
      ge.fillRect(x + 6, 6, 122, H - 12);
      ge.fillStyle = 'rgba(0,0,0,0.6)';
      ge.fillRect(x + 63, 6, 3, H - 12);
    }
  }
  return { map: tex(c), emissive: tex(e) };
}

/** Podium: white stone piers + warm retail glazing with copper frames. */
export function podiumTextures() {
  const W = 512;
  const H = 256;
  const [c, g] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);
  for (let b = 0; b < 4; b++) {
    const x = b * 128;
    g.fillStyle = PALETTE.stone;
    g.fillRect(x, 0, 18, H);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#7a5a3f');
    grad.addColorStop(1, '#e2b884');
    g.fillStyle = grad;
    g.fillRect(x + 18, 40, 110, H - 40);
    g.fillStyle = PALETTE.copper;
    g.fillRect(x + 18, 40, 110, 14); // signage band
    g.fillRect(x + 70, 54, 4, H - 54);
    g.fillStyle = PALETTE.stone;
    g.fillRect(x, 0, 128, 40);
    ge.fillStyle = 'rgba(255,196,128,0.9)';
    ge.fillRect(x + 18, 54, 110, H - 54);
  }
  return { map: tex(c), emissive: tex(e) };
}

/** Map a repeating tile onto ExtrudeGeometry side walls (u = metres along wall, v = depth). */
export function fitTile(t: THREE.Texture, tileWidth: number, height: number, offsetU = 0) {
  const c = t.clone();
  c.repeat.set(1 / tileWidth, -1 / height);
  c.offset.set(offsetU, 1 / height);
  c.needsUpdate = true;
  return c;
}

import * as THREE from 'three';
import type { TimeOfDay } from '../store';

export interface TimePreset {
  label: string;
  sun: [number, number, number];
  turbidity: number;
  rayleigh: number;
  mie: number;
  sunIntensity: number;
  sunColor: string;
  hemi: number;
  hemiSky: string;
  hemiGround: string;
  fog: string;
  exposure: number;
  windows: number;
  water: string;
  /** reflection strength (the reflection probe is a static daylight one) */
  env: number;
}

/**
 * Ảnh 360° flycam tại dự án dùng làm phông nền. PANO_YAW xoay ảnh để biển (u ≈ 0.76 trên ảnh)
 * nằm đúng hướng −Z của mô hình (phía trên mặt bằng = hướng biển).
 */
export const PANO_ID = 'site-aerial';
const SEA_U = 0.76;
const phiSea = (SEA_U - 0.5) * Math.PI * 2;
/**
 * Hiệu chỉnh thêm để đường Võ Nguyên Giáp trong ảnh song song với mặt đứng hướng biển của tòa
 * (đo trên ảnh chiếu từ trên xuống: lưới đường trong ảnh lệch ≈ 11°).
 */
export const PANO_ROAD_FIX = THREE.MathUtils.degToRad(-11);
export const PANO_YAW = Math.atan2(Math.cos(phiSea), -Math.sin(phiSea)) + PANO_ROAD_FIX;
/** Rotation for GroundedSkybox (its sphere UV maps u → (−cos 2πu, −sin 2πu)). */
export const PANO_SKY_YAW =
  Math.PI - Math.atan2(-Math.cos(SEA_U * Math.PI * 2), -Math.sin(SEA_U * Math.PI * 2)) + PANO_ROAD_FIX;

/** Image coords (u from left, v from top) → world direction, matching scene.backgroundRotation = PANO_YAW. */
export function panoToWorld(u: number, v: number) {
  const phi = (u - 0.5) * Math.PI * 2;
  const lat = (0.5 - v) * Math.PI;
  const s = new THREE.Vector3(Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat));
  return s.applyAxisAngle(new THREE.Vector3(0, 1, 0), PANO_YAW);
}

/** Mặt trời trong ảnh 360° ở khoảng u 0.8625, v 0.31. */
const PHOTO_SUN = panoToWorld(0.8625, 0.31).multiplyScalar(450);

export const TIMES: Record<TimeOfDay, TimePreset> = {
  photo: {
    label: 'Ảnh thật 360°',
    sun: [PHOTO_SUN.x, PHOTO_SUN.y, PHOTO_SUN.z],
    turbidity: 3, rayleigh: 0.8, mie: 0.004,
    sunIntensity: 3.6, sunColor: '#fff4e2',
    hemi: 0.6, hemiSky: '#cfe2ff', hemiGround: '#8a8a70',
    fog: '#c4d9ec', exposure: 0.95, windows: 0, water: '#1f8fb8', env: 0.9,
  },
  morning: {
    label: 'Bình minh',
    sun: [-120, 45, -400],
    turbidity: 7, rayleigh: 1.6, mie: 0.006,
    sunIntensity: 3.4, sunColor: '#ffd9b0',
    hemi: 1.0, hemiSky: '#d5e6ff', hemiGround: '#6d6352',
    fog: '#d9dfe3', exposure: 0.62, windows: 0.05, water: '#2f8fae', env: 0.85,
  },
  noon: {
    label: 'Ban trưa',
    sun: [120, 420, -120],
    turbidity: 2.5, rayleigh: 0.55, mie: 0.003,
    sunIntensity: 4.6, sunColor: '#fff6e8',
    hemi: 1.35, hemiSky: '#cfe4ff', hemiGround: '#7d7460',
    fog: '#cfe2ef', exposure: 0.5, windows: 0, water: '#1f8fb8', env: 1,
  },
  sunset: {
    label: 'Hoàng hôn',
    sun: [160, 22, 420],
    turbidity: 8, rayleigh: 3.6, mie: 0.02,
    sunIntensity: 2.4, sunColor: '#ffab6b',
    hemi: 0.55, hemiSky: '#ffd2b0', hemiGround: '#4c3d3a',
    fog: '#d9a68e', exposure: 0.95, windows: 0.2, water: '#3a6f93', env: 0.65,
  },
  night: {
    label: 'Ban đêm',
    sun: [160, -60, 420],
    turbidity: 2, rayleigh: 0.4, mie: 0.003,
    sunIntensity: 0.35, sunColor: '#9db4ff',
    hemi: 0.28, hemiSky: '#3a4f88', hemiGround: '#0c1020',
    fog: '#0d1a33', exposure: 1.1, windows: 1, water: '#0c2140', env: 0.12,
  },
};

export const sunDir = (t: TimePreset) => new THREE.Vector3(...t.sun).normalize();

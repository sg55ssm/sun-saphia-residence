import { create } from 'zustand';
import type { UnitType, Status } from './data/project';

export type Mode = 'building' | 'floor' | 'view';
/** 'photo' = phông nền ảnh 360° chụp thật tại dự án */
export type TimeOfDay = 'photo' | 'morning' | 'noon' | 'sunset' | 'night';

interface State {
  mode: Mode;
  floorId: string | null;
  hoverFloorId: string | null;
  unitId: string | null;
  hoverUnitId: string | null;
  time: TimeOfDay;
  typeFilter: UnitType | 'all';
  statusFilter: Status | 'all';
  sitePlanOpen: boolean;
  galleryOpen: boolean;
  panoId: string | null;
  openPano: (id: string) => void;
  closePano: () => void;
  ready: boolean;
  galleryIndex: number | null;
  galleryFilter: string;
  openGallery: (filter?: string, index?: number | null) => void;
  closeGallery: () => void;
  setGalleryIndex: (i: number | null) => void;
  setHoverFloor: (id: string | null) => void;
  setHoverUnit: (id: string | null) => void;
  selectFloor: (id: string | null) => void;
  selectUnit: (id: string | null) => void;
  enterView: () => void;
  exitView: () => void;
  setTime: (t: TimeOfDay) => void;
  setTypeFilter: (t: UnitType | 'all') => void;
  setStatusFilter: (s: Status | 'all') => void;
  setSitePlanOpen: (o: boolean) => void;
}

export const useStore = create<State>((set) => ({
  mode: 'building',
  floorId: null,
  hoverFloorId: null,
  unitId: null,
  hoverUnitId: null,
  time: 'photo',
  typeFilter: 'all',
  statusFilter: 'all',
  sitePlanOpen: false,
  galleryOpen: false,
  panoId: null,
  openPano: (panoId) => set({ panoId }),
  closePano: () => set({ panoId: null }),
  ready: false,
  galleryIndex: null,
  galleryFilter: 'all',
  openGallery: (galleryFilter = 'all', galleryIndex = null) => set({ galleryOpen: true, galleryFilter, galleryIndex }),
  closeGallery: () => set({ galleryOpen: false, galleryIndex: null }),
  setGalleryIndex: (galleryIndex) => set({ galleryIndex }),
  setHoverFloor: (hoverFloorId) => set({ hoverFloorId }),
  setHoverUnit: (hoverUnitId) => set({ hoverUnitId }),
  selectFloor: (floorId) =>
    set({ floorId, unitId: null, hoverUnitId: null, mode: floorId ? 'floor' : 'building' }),
  selectUnit: (unitId) => set((s) => ({ unitId, mode: s.mode === 'view' && !unitId ? 'floor' : s.mode })),
  enterView: () => set({ mode: 'view' }),
  exitView: () => set({ mode: 'floor' }),
  setTime: (time) => set({ time }),
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setSitePlanOpen: (sitePlanOpen) => set({ sitePlanOpen }),
}));

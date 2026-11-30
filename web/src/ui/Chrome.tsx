import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sunrise, Sun, Sunset, Moon, ArrowLeft, Map, Move, Images, Orbit, Camera } from 'lucide-react';
import { closestViewRender, RENDERS, renderSrc } from '../data/renders';
import { useStore, type TimeOfDay } from '../store';
import { findFloor, findUnit, FACING_META, ALL_UNITS } from '../data/project';
import { TIMES } from '../three/time';
import { Lightbox } from './Lightbox';
import { preloadSimulatedGround } from '../three/World';

const ICONS: Record<TimeOfDay, typeof Sun> = { photo: Camera, morning: Sunrise, noon: Sun, sunset: Sunset, night: Moon };

export function TimeControl() {
  const time = useStore((s) => s.time);
  const setTime = useStore((s) => s.setTime);
  return (
    <div className="time" role="radiogroup" aria-label="Thời điểm trong ngày" onPointerEnter={preloadSimulatedGround} onFocus={preloadSimulatedGround}>
      {(Object.keys(TIMES) as TimeOfDay[]).map((t) => {
        const Icon = ICONS[t];
        return (
          <button key={t} role="radio" aria-checked={time === t} data-on={time === t} onClick={() => setTime(t)}>
            <Icon size={16} />
            <span>{TIMES[t].label}</span>
          </button>
        );
      })}
    </div>
  );
}

const SITE_TABS = [
  { id: 'site/typical-25d', label: 'Tổng thể' },
  { id: 'site/t1', label: 'Tầng 1' },
  { id: 'site/t2', label: 'Tầng 2' },
  { id: 'site/t3', label: 'Tầng 3' },
  { id: 'site/t30', label: 'Tầng 30' },
];

export function TopBar() {
  const mode = useStore((s) => s.mode);
  const selectFloor = useStore((s) => s.selectFloor);
  const openGallery = useStore((s) => s.openGallery);
  const [site, setSite] = useState<string | null>(null);
  const free = ALL_UNITS.filter((u) => u.status === 'available').length;
  return (
    <>
      <header className="topbar" data-hidden={mode === 'view'}>
        <button className="brand" onClick={() => selectFloor(null)} aria-label="Sun Saphia Residence, về toàn cảnh">
          <span className="brand-gem" aria-hidden />
          <span className="brand-text">
            <span className="brand-sun">Sun</span>
            <span className="brand-name">Saphia Residence</span>
          </span>
        </button>
        <p className="topbar-meta">
          Biển Mỹ Khê, Đà Nẵng
          <span>30 tầng, {ALL_UNITS.length} căn hộ, {free} căn đang mở bán</span>
        </p>
        <button className="ghost" onClick={() => useStore.getState().openPano('site-aerial')}>
          <Orbit size={16} /> <span className="ghost-label">360°</span>
        </button>
        <button className="ghost" onClick={() => openGallery('all')}>
          <Images size={16} /> <span className="ghost-label">Phối cảnh</span>
        </button>
        <button className="ghost" onClick={() => setSite('site/typical-25d')}>
          <Map size={16} /> <span className="ghost-label">Tổng mặt bằng</span>
        </button>
      </header>
      {site && (
        <Lightbox
          src={`/assets/${site}.webp`}
          title="Tổng mặt bằng"
          onClose={() => setSite(null)}
          tabs={
            <div className="chips">
              {SITE_TABS.map((t) => (
                <button key={t.id} data-on={site === t.id} onClick={() => setSite(t.id)}>{t.label}</button>
              ))}
            </div>
          }
        />
      )}
    </>
  );
}

export function Intro() {
  const mode = useStore((s) => s.mode);
  const floorId = useStore((s) => s.floorId);
  return (
    <AnimatePresence>
      {mode === 'building' && !floorId && (
        <motion.section
          className="intro"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.9, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <h1>
            Ba mươi tầng
            <br />
            nhìn ra biển Mỹ Khê
          </h1>
          <p>Di chuột lên tòa nhà để xem từng tầng. Chọn một tầng để mở mặt bằng, chọn căn để xem layout và tầm nhìn thật từ cửa sổ.</p>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

export function ViewOverlay() {
  const mode = useStore((s) => s.mode);
  const unit = useStore((s) => findUnit(s.unitId));
  const floor = useStore((s) => findFloor(s.floorId));
  const exit = useStore((s) => s.exitView);
  const openGallery = useStore((s) => s.openGallery);
  return (
    <AnimatePresence>
      {mode === 'view' && unit && floor && (
        <motion.div className="view-ui" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button className="ghost view-back" onClick={exit}>
            <ArrowLeft size={16} /> Quay lại căn {unit.id}
          </button>
          <div className="view-caption">
            <p className="view-title">Tầm nhìn từ căn {unit.id}</p>
            <p>
              Tầng {floor.id}, cao khoảng {Math.round(floor.elevation + 1.6)} m, hướng {FACING_META[unit.facing].label}.{' '}
              {FACING_META[unit.facing].view}.
            </p>
          </div>
          <p className="view-hint"><Move size={14} /> Kéo để nhìn xung quanh</p>
          {(() => {
            const real = closestViewRender(floor.level);
            if (!real) return null;
            const views = RENDERS.filter((r) => r.cat === 'view');
            return (
              <div className="real-views">
              <button className="real-view" onClick={() => useStore.getState().openPano('site-aerial')}>
                <span className="real-360" aria-hidden><Orbit size={26} /></span>
                <span>
                  <b>Ảnh 360° chụp thật tại dự án</b>
                  Flycam trên khu đất, kéo để xoay
                </span>
              </button>
              <button className="real-view" onClick={() => openGallery('view', views.findIndex((v) => v.id === real.id))}>
                <img src={renderSrc(real.id, 640)} alt="" style={{ backgroundImage: `url(${real.blur})` }} />
                <span>
                  <b>Ảnh phối cảnh tầm nhìn thật</b>
                  {real.title}
                </span>
              </button>
              </div>
            );
          })()}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

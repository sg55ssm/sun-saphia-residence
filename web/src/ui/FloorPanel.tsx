import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Expand, ArrowLeft, Eye } from 'lucide-react';
import {
  findFloor,
  findUnit,
  FACING_META,
  STATUS_META,
  TYPE_META,
  DEMO_STATUS,
  type Status,
  type Unit,
  type UnitType,
} from '../data/project';
import { useStore } from '../store';
import { Lightbox } from './Lightbox';
import { interiorsFor, renderSrc } from '../data/renders';

const asset = (p: string) => `/assets/${p}.webp`;
const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

function PlanMap({ units, plan }: { units: Unit[]; plan: string }) {
  const hover = useStore((s) => s.hoverUnitId);
  const selected = useStore((s) => s.unitId);
  const typeFilter = useStore((s) => s.typeFilter);
  const statusFilter = useStore((s) => s.statusFilter);
  const setHover = useStore((s) => s.setHoverUnit);
  const select = useStore((s) => s.selectUnit);
  return (
    <svg className="plan" viewBox="280 110 1460 1270" role="img" aria-label="Mặt bằng tầng, chọn căn hộ">
      <image href={asset(plan)} x={0} y={0} width={2000} height={1415} />
      {units.map((u) => {
        const [x0, y0, x1, y1] = u.rect;
        const dim =
          (typeFilter !== 'all' && typeFilter !== u.type) || (statusFilter !== 'all' && statusFilter !== u.status);
        return (
          <rect
            key={u.id}
            x={x0 + 2}
            y={y0 + 2}
            width={x1 - x0 - 4}
            height={y1 - y0 - 4}
            rx={4}
            className="plan-hit"
            data-state={selected === u.id ? 'selected' : hover === u.id ? 'hover' : dim ? 'dim' : u.status}
            tabIndex={0}
            role="button"
            aria-label={`${u.id}, ${TYPE_META[u.type].name}, ${fmt(u.netArea)} m², ${STATUS_META[u.status].label}`}
            onMouseEnter={() => setHover(u.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(u.id)}
            onClick={() => select(u.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && select(u.id)}
          />
        );
      })}
    </svg>
  );
}

function Filters({ units }: { units: Unit[] }) {
  const typeFilter = useStore((s) => s.typeFilter);
  const statusFilter = useStore((s) => s.statusFilter);
  const setType = useStore((s) => s.setTypeFilter);
  const setStatus = useStore((s) => s.setStatusFilter);
  const types = (Object.keys(TYPE_META) as UnitType[]).filter((t) => units.some((u) => u.type === t));
  return (
    <div className="filters">
      <div className="chips" role="group" aria-label="Lọc theo loại căn">
        <button data-on={typeFilter === 'all'} onClick={() => setType('all')}>Tất cả <b>{units.length}</b></button>
        {types.map((t) => (
          <button key={t} data-on={typeFilter === t} onClick={() => setType(typeFilter === t ? 'all' : t)}>
            <i style={{ background: TYPE_META[t].color }} />
            {TYPE_META[t].name} <b>{units.filter((u) => u.type === t).length}</b>
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Lọc theo trạng thái">
        {(Object.keys(STATUS_META) as Status[]).map((s) => (
          <button key={s} data-on={statusFilter === s} onClick={() => setStatus(statusFilter === s ? 'all' : s)}>
            <i style={{ background: STATUS_META[s].color, borderRadius: 99 }} />
            {STATUS_META[s].label} <b>{units.filter((u) => u.status === s).length}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

function UnitDetail({ unit, plan }: { unit: Unit; plan?: string }) {
  const select = useStore((s) => s.selectUnit);
  const enterView = useStore((s) => s.enterView);
  const openGallery = useStore((s) => s.openGallery);
  const interiors = interiorsFor(unit.type);
  const [zoom, setZoom] = useState(false);
  const facing = FACING_META[unit.facing];
  const [x0, y0, x1, y1] = unit.rect;
  const pad = 40;
  return (
    <motion.div key={unit.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.25 }}>
      <button className="back" onClick={() => select(null)}>
        <ArrowLeft size={16} /> Mặt bằng tầng {unit.floorId}
      </button>
      <h2 className="unit-code">{unit.id}</h2>
      <p className="unit-type">
        <i style={{ background: TYPE_META[unit.type].color }} />
        {TYPE_META[unit.type].name}
        <span className="status" style={{ color: STATUS_META[unit.status].color }}>{STATUS_META[unit.status].label}</span>
      </p>
      <dl className="specs">
        <div><dt>Thông thủy</dt><dd>{fmt(unit.netArea)} m²</dd></div>
        <div><dt>Tim tường</dt><dd>{fmt(unit.grossArea)} m²</dd></div>
        <div><dt>Hướng</dt><dd>{facing.label}</dd></div>
        <div><dt>Tầm nhìn</dt><dd>{facing.view}</dd></div>
      </dl>
      <button className="cta" onClick={enterView}>
        <Eye size={18} /> Xem tầm nhìn từ căn này
      </button>
      <figure className="layout">
        {unit.layout ? (
          <img src={asset(`units/${unit.layout}`)} alt={`Layout ${TYPE_META[unit.type].name}`} />
        ) : plan ? (
          <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`} className="layout-crop">
            <image href={asset(plan)} width={2000} height={1415} />
            <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} className="crop-outline" />
          </svg>
        ) : null}
        <figcaption>
          {unit.layout ? 'Layout nội thất tham khảo cho loại căn này.' : 'Trích từ mặt bằng tầng.'}
          <button onClick={() => setZoom(true)}><Expand size={14} /> Phóng to</button>
        </figcaption>
      </figure>
      {interiors.length > 0 && (
        <section className="interiors">
          <h3>Nội thất mẫu {interiors[0].group.replace('Căn ', '').toLowerCase()}</h3>
          <div className="interiors-row">
            {interiors.slice(0, 6).map((r, i) => (
              <button key={r.id} onClick={() => openGallery(r.group, i)} aria-label={`Xem ảnh ${r.title}`}>
                <img src={renderSrc(r.id, 640)} alt="" loading="lazy" decoding="async" style={{ backgroundImage: `url(${r.blur})` }} />
              </button>
            ))}
          </div>
          {interiors.length > 6 && (
            <button className="more" onClick={() => openGallery(interiors[0].group)}>Xem cả {interiors.length} ảnh</button>
          )}
        </section>
      )}
      {zoom && (
        <Lightbox
          src={unit.layout ? asset(`units/${unit.layout}`) : asset(plan!)}
          title={`${unit.id}, ${TYPE_META[unit.type].name}`}
          onClose={() => setZoom(false)}
        />
      )}
    </motion.div>
  );
}

export function FloorPanel() {
  const floorId = useStore((s) => s.floorId);
  const unitId = useStore((s) => s.unitId);
  const mode = useStore((s) => s.mode);
  const selectFloor = useStore((s) => s.selectFloor);
  const [zoom, setZoom] = useState(false);
  const floor = findFloor(floorId);
  const unit = findUnit(unitId);
  const open = !!floor && mode !== 'view';

  return (
    <AnimatePresence>
      {open && floor && (
        <motion.aside
          className="panel"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 40 }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          aria-label={`Tầng ${floor.id}`}
        >
          <button className="panel-close" onClick={() => selectFloor(null)} aria-label="Đóng, quay về toàn cảnh">
            <X size={20} />
          </button>
          <AnimatePresence mode="wait">
            {unit ? (
              <UnitDetail unit={unit} plan={floor.plan} />
            ) : (
              <motion.div key={floor.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <p className="floor-kicker">Tầng</p>
                <h2 className="floor-num">{floor.id}</h2>
                <p className="floor-title">{floor.title}</p>
                {floor.note && <p className="floor-note">{floor.note}</p>}
                {floor.units.length > 0 && floor.plan ? (
                  <>
                    <Filters units={floor.units} />
                    <div className="plan-wrap">
                      <PlanMap units={floor.units} plan={floor.plan} />
                      <button className="plan-zoom" onClick={() => setZoom(true)} aria-label="Phóng to mặt bằng tầng">
                        <Expand size={16} />
                      </button>
                    </div>
                    <p className="hint">Chọn một căn trên mặt bằng hoặc trên mô hình 3D.</p>
                    {DEMO_STATUS && <p className="demo">Trạng thái căn đang là dữ liệu minh hoạ, chưa phải bảng hàng.</p>}
                  </>
                ) : floor.site ? (
                  <button className="site-thumb" onClick={() => setZoom(true)}>
                    <img src={asset(floor.site)} alt={`Mặt bằng ${floor.title}`} />
                  </button>
                ) : null}
                {zoom && (
                  <Lightbox
                    src={asset(floor.plan ?? floor.site!)}
                    title={`Mặt bằng tầng ${floor.id}`}
                    onClose={() => setZoom(false)}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

import { FLOORS } from '../data/project';
import { useStore } from '../store';

/** Elevator-style floor gauge. Floors with sellable units are selectable. */
export function FloorRail() {
  const floorId = useStore((s) => s.floorId);
  const hover = useStore((s) => s.hoverFloorId);
  const mode = useStore((s) => s.mode);
  const selectFloor = useStore((s) => s.selectFloor);
  const setHover = useStore((s) => s.setHoverFloor);
  const active = hover ?? floorId;
  const activeFloor = FLOORS.find((f) => f.id === active);
  const list = [...FLOORS].reverse();

  return (
    <nav className="rail" aria-label="Chọn tầng" data-hidden={mode === 'view'}>
      <div className="rail-readout" aria-live="polite">
        <span className="rail-num">{activeFloor ? activeFloor.id : '—'}</span>
        <span className="rail-caption">{activeFloor ? activeFloor.title : 'Chọn một tầng'}</span>
      </div>
      <ol className="rail-list">
        {list.map((f) => {
          const free = f.units.filter((u) => u.status === 'available').length;
          return (
            <li key={f.id}>
              <button
                className="rail-btn"
                data-active={f.id === floorId}
                data-hover={f.id === hover}
                onMouseEnter={() => mode === 'building' && setHover(f.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => mode === 'building' && setHover(f.id)}
                onBlur={() => setHover(null)}
                onClick={() => selectFloor(f.id === floorId ? null : f.id)}
                aria-label={`Tầng ${f.id}, ${f.units.length ? `${free} căn đang mở bán` : f.title}`}
              >
                <span className="rail-tick" style={{ width: f.units.length ? 6 + f.units.length * 0.6 : 6 }} />
                <span className="rail-label">{f.id}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

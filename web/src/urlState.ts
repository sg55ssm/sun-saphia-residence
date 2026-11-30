import { findFloor, findUnit } from './data/project';
import { useStore } from './store';

/**
 * Shareable links: #tang=12A opens a floor, #tang=12A&can=SP12A19 opens a unit.
 * Sales staff can send a link that lands directly on an apartment.
 */
export function syncUrl() {
  const read = () => {
    const p = new URLSearchParams(location.hash.slice(1));
    const unit = findUnit(p.get('can'));
    const floor = findFloor(unit?.floorId ?? p.get('tang'));
    const s = useStore.getState();
    if ((floor?.id ?? null) !== s.floorId) s.selectFloor(floor?.id ?? null);
    if (floor && (unit?.id ?? null) !== useStore.getState().unitId) useStore.getState().selectUnit(unit?.id ?? null);
  };
  read();
  window.addEventListener('hashchange', read);
  useStore.subscribe((s, prev) => {
    if (s.floorId === prev.floorId && s.unitId === prev.unitId) return;
    const p = new URLSearchParams();
    if (s.floorId) p.set('tang', s.floorId);
    if (s.unitId) p.set('can', s.unitId);
    const hash = p.toString();
    if (hash !== location.hash.slice(1)) history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
  });
}

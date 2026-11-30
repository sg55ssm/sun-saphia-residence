import { Scene } from './three/Scene';
import { FloorRail } from './ui/FloorRail';
import { FloorPanel } from './ui/FloorPanel';
import { Intro, TimeControl, TopBar, ViewOverlay } from './ui/Chrome';
import { Gallery } from './ui/Gallery';
import { PanoViewer } from './ui/PanoViewer';
import { useStore } from './store';

function Loader() {
  const ready = useStore((s) => s.ready);
  return (
    <div className="loader" data-done={ready} aria-hidden={ready}>
      <span className="brand-gem" />
      <p>Đang dựng mô hình tòa Saphia</p>
      <div className="loader-bar"><i /></div>
    </div>
  );
}

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

/** Devices without WebGL still get the renders, plans and 360° photo. */
function NoWebGL() {
  const openGallery = useStore((s) => s.openGallery);
  return (
    <main className="app nowebgl">
      <img src="/assets/renders/ngoai-that-tt-01-1600.webp" alt="Phối cảnh tòa Saphia bên biển Mỹ Khê" />
      <section>
        <h1>Sun Saphia Residence</h1>
        <p>Thiết bị này không hỗ trợ đồ họa 3D (WebGL), nên mô hình tương tác không hiển thị được. Bạn vẫn xem được toàn bộ ảnh phối cảnh.</p>
        <button className="cta" onClick={() => openGallery('all')}>Xem phối cảnh</button>
      </section>
      <Gallery />
    </main>
  );
}

export default function App() {
  if (!hasWebGL) return <NoWebGL />;
  return (
    <main className="app">
      <div className="stage">
        <Scene />
      </div>
      <TopBar />
      <Intro />
      <FloorRail />
      <FloorPanel />
      <ViewOverlay />
      <div className="dock">
        <TimeControl />
      </div>
      <Gallery />
      <PanoViewer />
      <Loader />
    </main>
  );
}

import { Scene } from './three/Scene';
import { FloorRail } from './ui/FloorRail';
import { FloorPanel } from './ui/FloorPanel';
import { Intro, TimeControl, TopBar, ViewOverlay } from './ui/Chrome';
import { useProgress } from '@react-three/drei';
import { Gallery } from './ui/Gallery';
import { PanoViewer } from './ui/PanoViewer';
import { useStore } from './store';

function Loader() {
  const { progress } = useProgress();
  const ready = useStore((s) => s.ready);
  return (
    <div className="loader" data-done={ready} aria-hidden={ready}>
      <span className="brand-gem" />
      <p>Đang dựng mô hình tòa Saphia</p>
      <div className="loader-bar"><i style={{ width: `${progress}%` }} /></div>
    </div>
  );
}

export default function App() {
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

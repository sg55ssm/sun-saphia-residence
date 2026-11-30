import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Compass, Plus, Minus, Pause, Play, Smartphone } from 'lucide-react';
import { PANOS, panoSrc, type Pano } from '../data/panos';
import { loadTexture } from '../three/loadTexture';
import { useStore } from '../store';

const R = 500;
const FOV_MIN = 30;
const FOV_MAX = 90;

/** Point on the (x-flipped) sphere for image coords u, v. */
function uvToVec(u: number, v: number, r = R) {
  const phi = u * Math.PI * 2;
  const theta = v * Math.PI;
  return new THREE.Vector3(Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)).multiplyScalar(r);
}

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>;
const _dir = new THREE.Vector3();

const isMobile = () => matchMedia('(pointer: coarse)').matches;

/**
 * Progressive texture: 2K shows almost instantly, 4K replaces it,
 * 8K only on desktop GPUs once the viewer zooms in (keeps GPU memory low).
 */
function useProgressiveTexture(id: string, wantMax: boolean) {
  const { gl, invalidate } = useThree();
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const level = useRef(0);
  const load = (w: 2048 | 4096 | 8192) => loadTexture(panoSrc(id, w));
  const apply = (t: THREE.Texture, w: number) => {
    if (w <= level.current) return t.dispose();
    level.current = w;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    if (w === 8192) {
      t.generateMipmaps = false; // ~130 MB instead of ~180 MB on the GPU
      t.minFilter = THREE.LinearFilter;
    }
    gl.initTexture(t); // upload now so the swap doesn't stall a frame
    setTex((old) => {
      old?.dispose();
      return t;
    });
    invalidate();
  };
  useEffect(() => {
    level.current = 0;
    let alive = true;
    load(2048).then((t) => alive && apply(t, 2048));
    load(4096).then((t) => alive && apply(t, 4096));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    if (!wantMax || level.current >= 8192 || gl.capabilities.maxTextureSize < 8192 || isMobile()) return;
    let alive = true;
    load(8192).then((t) => alive && apply(t, 8192));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantMax, id]);
  return tex;
}

function Sphere({ pano, fov, onFov }: { pano: Pano; fov: number; onFov: (f: number) => void }) {
  const tex = useProgressiveTexture(pano.id, fov < 55);
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(R, 96, 48);
    g.scale(-1, 1, 1);
    return g;
  }, []);
  const { camera, invalidate, gl } = useThree();
  const fovRef = useRef(fov);
  fovRef.current = fov;
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = fov;
    cam.updateProjectionMatrix();
    invalidate();
  }, [fov, camera, invalidate]);
  // wheel + pinch zoom → field of view
  useEffect(() => {
    const el = gl.domElement;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      onFov(THREE.MathUtils.clamp(fovRef.current + e.deltaY * 0.04, FOV_MIN, FOV_MAX));
    };
    const pts = new Map<number, { x: number; y: number }>();
    let startDist = 0;
    let startFov = 0;
    const down = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        startDist = Math.hypot(a.x - b.x, a.y - b.y);
        startFov = fovRef.current;
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && startDist) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        onFov(THREE.MathUtils.clamp(startFov * (startDist / d), FOV_MIN, FOV_MAX));
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) startDist = 0;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [gl, onFov]);

  return (
    <>
      <mesh geometry={geo}>
        {/* one material instance: swapping elements made r3f reset `color` to black */}
        <meshBasicMaterial key={tex ? 'map' : 'flat'} map={tex} color={tex ? '#ffffff' : '#0c2442'} toneMapped={false} />
      </mesh>
      {pano.labels.map((l) => (
        <Html key={l.text} position={uvToVec(l.u, l.v, R * 0.9)} center zIndexRange={[10, 0]}>
          <div className="pano-label">
            <span className="pano-dot" />
            <span>
              {l.text}
              {l.note && <em>{l.note}</em>}
            </span>
          </div>
        </Html>
      ))}
    </>
  );
}

/** Auto-rotate until the first interaction; renders on demand otherwise. */
function Rig({ pano, spin, gyro, onHeading }: { pano: Pano; spin: boolean; gyro: boolean; onHeading: (deg: number) => void }) {
  const ref = useRef<OrbitControlsImpl>(null!);
  const { camera, invalidate } = useThree();
  const orient = useRef<{ a: number; b: number; g: number } | null>(null);

  useEffect(() => {
    // camera sits just off-centre, looking at the start direction
    const dir = uvToVec(pano.start[0], pano.start[1], 1);
    camera.position.copy(dir).multiplyScalar(-0.1);
    ref.current.target.set(0, 0, 0);
    ref.current.update();
    invalidate();
  }, [pano, camera, invalidate]);

  useEffect(() => {
    if (!gyro) return;
    const h = (e: DeviceOrientationEvent) => {
      if (e.alpha == null) return;
      orient.current = { a: e.alpha, b: e.beta ?? 90, g: e.gamma ?? 0 };
      invalidate();
    };
    window.addEventListener('deviceorientation', h);
    return () => window.removeEventListener('deviceorientation', h);
  }, [gyro, invalidate]);

  useFrame(() => {
    const c = ref.current;
    if (gyro && orient.current) {
      // simple yaw/pitch from device orientation (portrait)
      const yaw = THREE.MathUtils.degToRad(orient.current.a);
      const pitch = THREE.MathUtils.degToRad(orient.current.b - 90);
      const dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      camera.position.copy(dir).multiplyScalar(-0.1);
      c.update();
    } else if (spin) {
      c.autoRotate = true;
      c.autoRotateSpeed = -0.35;
      c.update();
      invalidate();
    } else {
      c.autoRotate = false;
    }
    camera.getWorldDirection(_dir);
    onHeading(THREE.MathUtils.radToDeg(Math.atan2(_dir.x, -_dir.z)));
  });

  return (
    <OrbitControls
      ref={ref}
      enableZoom={false}
      enablePan={false}
      enableDamping
      dampingFactor={0.12}
      rotateSpeed={-0.32}
      minPolarAngle={0.15}
      maxPolarAngle={Math.PI - 0.15}
      makeDefault
    />
  );
}

export function PanoViewer() {
  const panoId = useStore((s) => s.panoId);
  const close = useStore((s) => s.closePano);
  const pano = PANOS.find((p) => p.id === panoId);
  const [fov, setFov] = useState(75);
  const [spin, setSpin] = useState(true);
  const [gyro, setGyro] = useState(false);
  const compass = useRef<HTMLSpanElement>(null);
  const reduceMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  useEffect(() => {
    if (!pano) return;
    setFov(75);
    setSpin(!reduceMotion);
    setGyro(false);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [pano, close, reduceMotion]);

  const askGyro = async () => {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (gyro) return setGyro(false);
    if (D.requestPermission && (await D.requestPermission()) !== 'granted') return;
    setSpin(false);
    setGyro(true);
  };

  return (
    <AnimatePresence>
      {pano && (
        <motion.div
          className="pano"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-label={pano.title}
          onPointerDown={() => setSpin(false)}
          onWheel={() => setSpin(false)}
        >
          <Canvas
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: 'high-performance' }}
            camera={{ fov, near: 0.05, far: 2000, position: [0, 0, 0.1] }}
          >
            <Sphere pano={pano} fov={fov} onFov={setFov} />
            <Rig
              pano={pano}
              spin={spin}
              gyro={gyro}
              onHeading={(d) => {
                if (compass.current) compass.current.style.transform = `rotate(${-d}deg)`;
              }}
            />
          </Canvas>
          <header className="pano-head">
            <div>
              <h2>{pano.title}</h2>
              <p>{pano.caption}</p>
            </div>
            <button className="g-close" onClick={close} aria-label="Đóng ảnh 360°">
              <X size={22} />
            </button>
          </header>
          <div className="pano-tools">
            <span className="pano-compass" aria-hidden>
              <span ref={compass}><Compass size={20} /></span>
            </span>
            <button onClick={() => setFov((f) => Math.max(FOV_MIN, f - 10))} aria-label="Phóng to"><Plus size={18} /></button>
            <button onClick={() => setFov((f) => Math.min(FOV_MAX, f + 10))} aria-label="Thu nhỏ"><Minus size={18} /></button>
            <button onClick={() => setSpin((s) => !s)} aria-label={spin ? 'Dừng tự xoay' : 'Tự xoay'} aria-pressed={spin}>
              {spin ? <Pause size={18} /> : <Play size={18} />}
            </button>
            {'DeviceOrientationEvent' in window && isMobile() && (
              <button onClick={askGyro} aria-pressed={gyro} aria-label="Xoay theo điện thoại" data-on={gyro}>
                <Smartphone size={18} />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

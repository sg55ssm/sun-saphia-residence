import { Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { CameraControls, Environment, Lightformer, PerformanceMonitor, Preload } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { findFloor, findUnit, toWorld, FACING_META, TOWER_TOP, type Unit, type Floor } from '../data/project';
import { useStore } from '../store';
import { Building } from './Building';
import { Atmosphere, City, Landforms, Ocean, PhotoBackdrop, SiteGround, PANO_RADIUS } from './World';

/** Camera position + target for "standing at the window" of a unit. */
export function unitViewpoint(unit: Unit, floor: Floor) {
  const [x0, y0, x1, y1] = unit.rect;
  const [ax, az] = toWorld(x0, y0);
  const [bx, bz] = toWorld(x1, y1);
  const [dx, dz] = FACING_META[unit.facing].dir;
  const cx = (ax + bx) / 2;
  const cz = (az + bz) / 2;
  const ex = dx > 0 ? bx : dx < 0 ? ax : cx;
  const ez = dz > 0 ? bz : dz < 0 ? az : cz;
  const y = floor.elevation + 1.65;
  const pos = new THREE.Vector3(ex + dx * 1.2, y, ez + dz * 1.2);
  const target = pos.clone().add(new THREE.Vector3(dx, -0.04, dz).multiplyScalar(0.6));
  return { pos, target };
}

function CameraRig() {
  const ref = useRef<CameraControls>(null!);
  const { camera } = useThree();
  const mode = useStore((s) => s.mode);
  const floorId = useStore((s) => s.floorId);
  const unitId = useStore((s) => s.unitId);
  const photo = useStore((s) => s.time === 'photo');

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const cam = camera as THREE.PerspectiveCamera;
    const floor = findFloor(floorId);
    const unit = findUnit(unitId);
    if (mode === 'view' && unit && floor) {
      const { pos, target } = unitViewpoint(unit, floor);
      c.minDistance = 0.1;
      c.maxDistance = 1;
      c.dollySpeed = 0;
      c.truckSpeed = 0;
      c.minPolarAngle = Math.PI * 0.3;
      c.maxPolarAngle = Math.PI * 0.62;
      c.azimuthRotateSpeed = -0.35; // drag = look around (first-person feel)
      c.polarRotateSpeed = -0.35;
      cam.fov = 62;
      cam.updateProjectionMatrix();
      c.setLookAt(pos.x, pos.y, pos.z, target.x, target.y, target.z, true);
      return;
    }
    c.azimuthRotateSpeed = 1;
    c.polarRotateSpeed = 1;
    c.dollySpeed = 1;
    c.truckSpeed = 1;
    c.minPolarAngle = 0.1;
    c.maxPolarAngle = Math.PI * 0.47;
    cam.fov = 38;
    cam.updateProjectionMatrix();
    if (mode === 'floor' && floor) {
      c.minDistance = 30;
      c.maxDistance = 260;
      const y = floor.elevation;
      c.setLookAt(95, y + 88, 120, 24, y + 2, 2, true);
    } else if (photo) {
      // Photo backdrop is exact from the drone's position (≈132 m up, above the plot);
      // staying high and fairly close keeps neighbouring buildings in the photo from smearing.
      c.minDistance = 60;
      c.maxDistance = PANO_RADIUS * 0.7;
      c.setLookAt(120, 118, 215, -28, TOWER_TOP * 0.42, -18, true);
    } else {
      c.minDistance = 60;
      c.maxDistance = 900;
      c.setLookAt(150, 62, 245, -38, TOWER_TOP * 0.45, -20, true);
    }
  }, [mode, floorId, unitId, camera, photo]);

  useEffect(() => {
    // dev-only handle for automated visual checks
    if (import.meta.env.DEV) (window as unknown as { __controls?: CameraControls }).__controls = ref.current;
  }, []);

  return <CameraControls ref={ref} makeDefault smoothTime={0.55} draggingSmoothTime={0.12} />;
}

/** Flags the scene as ready only after shaders are compiled and a few frames have drawn,
 *  so the loader hides the initial compile hitch instead of the user seeing a freeze. */
function Ready() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    gl.compile(scene, camera);
    if (import.meta.env.DEV) (window as unknown as { __scene?: THREE.Scene }).__scene = scene;
    let n = 0;
    let id = 0;
    const tick = () => {
      if (++n > 3) useStore.setState({ ready: true });
      else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [gl, scene, camera]);
  return null;
}

/** Static reflection probe, rendered once (re-rendering per time change caused a hitch). */
function Reflections() {
  return (
    <Environment resolution={128} frames={1}>
      <color attach="background" args={['#9fb8cf']} />
      <Lightformer intensity={2} position={[0, 30, -60]} scale={[200, 40, 1]} />
      <Lightformer intensity={0.8} position={[0, -20, 80]} scale={[200, 20, 1]} color="#8aa0b5" />
      <Lightformer intensity={1.3} position={[90, 10, 0]} rotation-y={-Math.PI / 2} scale={[120, 30, 1]} color="#ffd9b8" />
    </Environment>
  );
}

export function Scene() {
  const paused = useStore((s) => s.galleryOpen || !!s.panoId);
  const photo = useStore((s) => s.time === 'photo');
  const [dpr, setDpr] = useState(1.5);
  const [hq, setHq] = useState(true);
  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : 'always'}
      dpr={dpr}
      gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'high-performance' }}
      camera={{ position: [420, 220, 520], fov: 38, near: 0.3, far: 12000 }}
      onPointerMissed={() => useStore.getState().setHoverFloor(null)}
    >
      <Suspense fallback={null}>
        <Atmosphere />
        {!photo && <Reflections />}
        <PhotoBackdrop />
        <SiteGround />
        <Ocean />
        <City />
        <Landforms />
        <Building />
        <CameraRig />
        <Preload all />
        <Ready />
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {hq ? <SMAA /> : <></>}
          {hq ? <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1.05} luminanceSmoothing={0.2} /> : <></>}
          <Vignette offset={0.25} darkness={0.55} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Suspense>
      {/* Drop resolution / effects on slow GPUs, restore when frame rate recovers */}
      <PerformanceMonitor
        bounds={() => [45, 58]}
        flipflops={3}
        onDecline={() => {
          setDpr((d) => Math.max(0.85, d - 0.25));
          setHq(false);
        }}
        onIncline={() => {
          setDpr((d) => Math.min(Math.min(window.devicePixelRatio, 1.5), d + 0.25));
          setHq(true);
        }}
        onFallback={() => {
          setDpr(1);
          setHq(false);
        }}
      />
    </Canvas>
  );
}

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  FLOORS,
  FOOTPRINT_GYM,
  FOOTPRINT_PODIUM,
  FOOTPRINT_TOP,
  FOOTPRINT_TOWER,
  POOL_RECT,
  TOWER_TOP,
  type Floor,
  type Massing,
} from '../data/project';
import { useStore } from '../store';
import { extrudeUp, footprintShape, perimeterSamples, rectShape } from './geometry';
import { windowGlow, markShadowsDirty } from './World';
import { FloorUnits } from './FloorUnits';
import { BAY, BAYS, PALETTE, fitTile, grow, podiumTextures, ringShape, towerTextures } from './facade';

type Pt = [number, number, number];

const SLAB = 0.32;
const BALCONY = 1.35; // balcony depth beyond the window wall (m)
const LIFT = 34;

const TOWER_WING: Pt[] = [
  [1210, 260, 3],
  [1550, 260, 3],
  [1550, 610, 0],
  [1210, 610, 0],
];

function outlinesFor(m: Massing): Pt[][] {
  switch (m) {
    case 'podium':
      return [FOOTPRINT_PODIUM];
    case 'amenity':
      return [
        [
          [450, 570, 0],
          [845, 570, 0],
          [845, 1215, 4],
          [450, 1215, 4],
        ],
        FOOTPRINT_GYM,
        TOWER_WING,
      ];
    case 'top':
      return [FOOTPRINT_TOP];
    default:
      return [FOOTPRINT_TOWER];
  }
}

/** LED lines run along every 4th slab, matching the white light lines in the renders. */
const hasLed = (level: number) => level >= 3 && level % 4 === 3;

interface FloorGeo {
  body: THREE.BufferGeometry;
  slab: THREE.BufferGeometry;
  rail?: THREE.BufferGeometry;
  led?: THREE.BufferGeometry;
  piers: { x: number; z: number; angle: number }[];
}
const geoCache = new Map<string, FloorGeo>();
function geometryFor(m: Massing, h: number, led: boolean): FloorGeo {
  const key = `${m}-${h}-${led}`;
  let g = geoCache.get(key);
  if (g) return g;
  const outlines = outlinesFor(m);
  const low = m === 'podium' || m === 'amenity';
  const body = extrudeUp(outlines.map((o) => footprintShape(o)), h - SLAB, 8);
  body.translate(0, SLAB, 0);
  const slabOut = low ? 0.5 : BALCONY;
  const slab = extrudeUp(outlines.map((o) => footprintShape(grow(o, slabOut))), SLAB, 8);
  g = { body, slab, piers: [] };
  if (!low) {
    // glass + aluminium balustrade at the balcony edge
    g.rail = extrudeUp(outlines.map((o) => ringShape(o, BALCONY - 0.06, BALCONY)), 1.05, 8);
    g.rail.translate(0, SLAB, 0);
    // vertical aluminium piers every ~2 bays along the balcony edge
    g.piers = outlines.flatMap((o) => perimeterSamples(footprintShape(grow(o, BALCONY - 0.2)), BAY * 2));
    if (led) {
      g.led = extrudeUp(outlines.map((o) => ringShape(o, BALCONY - 0.02, BALCONY + 0.08)), 0.1, 8);
      g.led.translate(0, SLAB * 0.4, 0);
    }
  }
  geoCache.set(key, g);
  return g;
}

let TEX: { tower: ReturnType<typeof towerTextures>; podium: ReturnType<typeof podiumTextures> } | null = null;
const textures = () => (TEX ??= { tower: towerTextures(), podium: podiumTextures() });

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const HOVER = new THREE.Color('#ff7a3d');
const BLACK = new THREE.Color('#000000');
const WARM = new THREE.Color(PALETTE.warm);

function FloorMass({ floor }: { floor: Floor }) {
  const group = useRef<THREE.Group>(null!);
  const bodyMesh = useRef<THREE.Mesh>(null!);
  const piers = useRef<THREE.InstancedMesh>(null!);
  const led = hasLed(floor.level);
  const geo = geometryFor(floor.massing, floor.height, led);
  const low = floor.massing === 'podium' || floor.massing === 'amenity';

  const mats = useMemo(() => {
    const t = textures();
    const bodyH = floor.height - SLAB;
    // shift the bay pattern per floor so lit windows don't line up in columns
    // (whole multiples of 4 bays, so the copper strips stay vertically aligned)
    const shift = (Math.floor(Math.abs(Math.sin(floor.level * 12.9898) * 43758.5453)) % 4) * 0.25;
    const map = low ? fitTile(t.podium.map, 28.8, bodyH) : fitTile(t.tower.map, BAY * BAYS, bodyH, shift);
    const em = low ? fitTile(t.podium.emissive, 28.8, bodyH) : fitTile(t.tower.emissive, BAY * BAYS, bodyH, shift);
    const body = new THREE.MeshStandardMaterial({
      map,
      emissiveMap: em,
      emissive: WARM.clone(),
      emissiveIntensity: low ? 0.12 : 0,
      metalness: 0.35,
      roughness: 0.32,
      envMapIntensity: 1.25,
      transparent: true,
    });
    const slab = new THREE.MeshStandardMaterial({
      color: low ? PALETTE.stone : PALETTE.aluminium,
      metalness: low ? 0 : 0.55,
      roughness: low ? 0.6 : 0.35,
      envMapIntensity: 1.1,
      transparent: true,
    });
    const rail = new THREE.MeshStandardMaterial({
      color: '#b9c6cf',
      metalness: 0.5,
      roughness: 0.15,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ledMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: PALETTE.led, emissiveIntensity: 0.6, transparent: true });
    const pier = new THREE.MeshStandardMaterial({ color: PALETTE.aluminium, metalness: 0.55, roughness: 0.35, transparent: true });
    return { body, slab, rail, led: ledMat, pier };
  }, [floor.massing, floor.height, floor.level, low]);

  useLayoutEffect(() => {
    if (!piers.current) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const h = floor.height - SLAB;
    geo.piers.forEach((f, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.angle);
      m.compose(new THREE.Vector3(f.x, SLAB + h / 2, f.z), q, new THREE.Vector3(0.45, h, 0.4));
      piers.current.setMatrixAt(i, m);
    });
    piers.current.instanceMatrix.needsUpdate = true;
  }, [geo, floor.height]);

  const state = useRef({ lift: 0, alpha: 1, bodyAlpha: 1, hover: 0 });
  const noRay = () => {};

  useFrame((_, dt) => {
    const s = useStore.getState();
    const sel = s.floorId ? FLOORS.find((f) => f.id === s.floorId)! : null;
    const k = 1 - Math.exp(-dt * 4);
    const above = !!sel && s.mode !== 'view' && floor.level > sel.level;
    const isSel = !!sel && sel.id === floor.id && s.mode !== 'view';
    const st = state.current;
    const liftTarget = above ? LIFT : 0;
    if (Math.abs(liftTarget - st.lift) > 0.02) markShadowsDirty();
    st.lift += (liftTarget - st.lift) * k;
    st.alpha += ((above ? 0.1 : 1) - st.alpha) * k;
    st.bodyAlpha += ((isSel ? 0 : above ? 0.06 : 1) - st.bodyAlpha) * k;
    const hovered = s.hoverFloorId === floor.id && !isSel && s.mode === 'building';
    st.hover += ((hovered ? 1 : 0) - st.hover) * Math.min(1, dt * 10);

    group.current.position.y = floor.elevation + st.lift;
    const solid = st.alpha > 0.97;
    for (const m of [mats.slab, mats.pier, mats.led]) {
      m.opacity = st.alpha;
      m.transparent = !solid;
      m.depthWrite = solid;
    }
    mats.rail.opacity = 0.55 * st.alpha;
    mats.body.opacity = st.bodyAlpha;
    mats.body.transparent = st.bodyAlpha < 0.97;
    mats.body.depthWrite = st.bodyAlpha > 0.9;
    // night: lit windows / shopfronts; hover: orange glow on slab edges
    mats.body.emissiveIntensity = low ? 0.1 + windowGlow.value * 1.5 : windowGlow.value * 1.7;
    mats.slab.emissive.copy(st.hover > 0.01 ? HOVER : BLACK);
    mats.slab.emissiveIntensity = st.hover * 1.2;
    mats.pier.emissive.copy(mats.slab.emissive);
    mats.pier.emissiveIntensity = st.hover * 1.2;
    mats.led.emissiveIntensity = 0.5 + windowGlow.value * 3;
    const ghost = above || isSel || s.mode === 'view';
    bodyMesh.current.raycast = ghost ? noRay : THREE.Mesh.prototype.raycast;
    bodyMesh.current.visible = st.bodyAlpha > 0.01;
    group.current.visible = st.alpha > 0.02 || isSel;
  });

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (useStore.getState().mode === 'building') useStore.getState().setHoverFloor(floor.id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    if (useStore.getState().hoverFloorId === floor.id) useStore.getState().setHoverFloor(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4) return; // was a drag
    if (floor.units.length || floor.level <= 2) useStore.getState().selectFloor(floor.id);
  };

  return (
    <group ref={group} position-y={floor.elevation}>
      <mesh geometry={geo.slab} material={mats.slab} castShadow receiveShadow />
      <mesh
        ref={bodyMesh}
        geometry={geo.body}
        material={mats.body}
        castShadow
        onPointerOver={onOver}
        onPointerOut={onOut}
        onClick={onClick}
      />
      {geo.rail && <mesh geometry={geo.rail} material={mats.rail} renderOrder={1} />}
      {geo.led && <mesh geometry={geo.led} material={mats.led} />}
      {geo.piers.length > 0 && <instancedMesh ref={piers} args={[boxGeo, mats.pier, geo.piers.length]} castShadow />}
    </group>
  );
}

/** Rounded copper cornice, like the curved roof caps in the renders. */
function cornice(outline: Pt[], out: number, depth: number) {
  const shape = footprintShape(grow(outline, out));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.7,
    bevelSize: 0.7,
    bevelSegments: 5,
    curveSegments: 10,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.7, 0);
  return g;
}

const copperMat = new THREE.MeshStandardMaterial({
  color: PALETTE.copper,
  metalness: 0.75,
  roughness: 0.32,
  envMapIntensity: 1.4,
});

function PoolDeck() {
  const elev = FLOORS[1].elevation;
  const pool = useMemo(() => {
    const [x0, y0, x1, y1] = POOL_RECT;
    return extrudeUp(rectShape(x0, y0, x1, y1, 5), 0.06);
  }, []);
  const podiumBand = useMemo(() => {
    const g = extrudeUp(ringShape(FOOTPRINT_PODIUM, 0, 0.6), 0.5);
    return g;
  }, []);
  return (
    <>
      <group position-y={elev + 0.01}>
        <mesh geometry={pool} receiveShadow>
          <meshStandardMaterial color="#3fd3e0" roughness={0.05} metalness={0.1} emissive="#1aa7c0" emissiveIntensity={0.3} />
        </mesh>
      </group>
      {/* copper fascia between shopfronts and the pool deck */}
      <mesh geometry={podiumBand} material={copperMat} position-y={elev - 0.6} />
    </>
  );
}

function Garden({ rect, elev }: { rect: [number, number, number, number]; elev: number }) {
  const { lawn, trees } = useMemo(() => {
    const [x0, y0, x1, y1] = rect;
    const lawn = extrudeUp(rectShape(x0, y0, x1, y1, 2), 0.5);
    const trees: [number, number][] = [];
    for (let px = x0 + 20; px < x1 - 10; px += 42)
      for (let py = y0 + 20; py < y1 - 10; py += 60) trees.push([(px - 1000) / 21, (py - 737.5) / 21]);
    return { lawn, trees };
  }, [rect]);
  return (
    <group position-y={elev}>
      <mesh geometry={lawn} receiveShadow>
        <meshStandardMaterial color="#6f9a52" roughness={1} />
      </mesh>
      {trees.map(([x, z], i) => (
        <mesh key={i} position={[x, 2, z]}>
          <sphereGeometry args={[1.3, 10, 8]} />
          <meshStandardMaterial color={i % 3 ? '#4d7d3c' : '#5f8f45'} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** Copper transfer band where the tower meets the podium. */
function TransferBand() {
  const g = useMemo(() => extrudeUp(ringShape(FOOTPRINT_TOWER, 0, BALCONY + 0.3), 0.9), []);
  return <mesh geometry={g} material={copperMat} position-y={FLOORS[2].elevation - 0.5} castShadow />;
}

/** Copper cap on the 2-bedroom wing (it stops at floor 28; floor 29 is a roof garden there). */
function WingCap() {
  const g = useMemo(() => cornice(TOWER_WING, BALCONY + 0.2, 0.6), []);
  return <mesh geometry={g} material={copperMat} position-y={FLOORS[28].elevation - 0.4} castShadow />;
}

function Crown() {
  const { cap, parapet, pavilion } = useMemo(() => {
    const cap = cornice(FOOTPRINT_TOP, BALCONY + 0.3, 1.1);
    const parapet = extrudeUp(ringShape(FOOTPRINT_TOP, -0.2, 0.25), 1.6);
    parapet.translate(0, 2.4, 0);
    const pavilion = extrudeUp(rectShape(560, 470, 820, 1100, 2), 4.2);
    pavilion.translate(0, 2.5, 0);
    return { cap, parapet, pavilion };
  }, []);
  const glow = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(() => {
    glow.current.emissiveIntensity = 0.15 + windowGlow.value * 1.6;
  });
  return (
    <group position-y={TOWER_TOP - 0.4}>
      <mesh geometry={cap} material={copperMat} castShadow />
      <mesh geometry={parapet} castShadow>
        <meshStandardMaterial color={PALETTE.aluminium} metalness={0.5} roughness={0.35} />
      </mesh>
      {/* glazed rooftop lounge */}
      <mesh geometry={pavilion} castShadow>
        <meshStandardMaterial ref={glow} color="#33495a" metalness={0.6} roughness={0.12} emissive={PALETTE.warm} />
      </mesh>
    </group>
  );
}

/** Lifts + hides decorative pieces that sit above the selected floor. */
function Liftable({ level, children }: { level: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  const lift = useRef(0);
  useFrame((_, dt) => {
    const s = useStore.getState();
    const sel = s.floorId ? FLOORS.find((f) => f.id === s.floorId)! : null;
    const above = !!sel && s.mode !== 'view' && level > sel.level;
    const target = above ? LIFT : 0;
    if (Math.abs(target - lift.current) > 0.02) markShadowsDirty();
    lift.current += (target - lift.current) * (1 - Math.exp(-dt * 4));
    ref.current.position.y = lift.current;
    ref.current.visible = lift.current < 2;
  });
  return <group ref={ref}>{children}</group>;
}

export function Building() {
  return (
    <group
      onPointerMissed={() => {
        useStore.getState().setHoverFloor(null);
      }}
    >
      {FLOORS.map((f) => (
        <FloorMass key={f.id} floor={f} />
      ))}
      <PoolDeck />
      <Liftable level={3}>
        <TransferBand />
        <Garden rect={[860, 840, 1535, 1095]} elev={FLOORS[2].elevation} />
      </Liftable>
      <Liftable level={29}>
        <WingCap />
        <Garden rect={[1225, 275, 1535, 425]} elev={FLOORS[28].elevation + 0.6} />
      </Liftable>
      <Liftable level={31}>
        <Crown />
      </Liftable>
      <FloorUnits />
    </group>
  );
}

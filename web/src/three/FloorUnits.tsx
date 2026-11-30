import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { findFloor, toWorld, TYPE_META, STATUS_META, type Unit } from '../data/project';
import { useStore } from '../store';
import { markShadowsDirty } from './World';

const WALL_H = 2.6;
const GAP = 0.18;

function UnitBlock({ unit, elevation }: { unit: Unit; elevation: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.MeshStandardMaterial>(null!);
  const [x0, y0, x1, y1] = unit.rect;
  const [ax, az] = toWorld(x0, y0);
  const [bx, bz] = toWorld(x1, y1);
  const w = bx - ax - GAP * 2;
  const d = bz - az - GAP * 2;
  const base = useMemo(() => new THREE.Color(TYPE_META[unit.type].color), [unit.type]);
  const grey = useMemo(() => new THREE.Color('#6b7486'), []);

  useFrame((_, dt) => {
    const s = useStore.getState();
    const hovered = s.hoverUnitId === unit.id;
    const selected = s.unitId === unit.id;
    const filteredOut =
      (s.typeFilter !== 'all' && s.typeFilter !== unit.type) ||
      (s.statusFilter !== 'all' && s.statusFilter !== unit.status);
    const sold = unit.status === 'sold';
    const targetH = selected ? 1.35 : hovered ? 1.2 : filteredOut ? 0.25 : 1;
    const k = 1 - Math.exp(-dt * 10);
    if (Math.abs(targetH - ref.current.scale.y) > 0.01) markShadowsDirty(1);
    ref.current.scale.y += (targetH - ref.current.scale.y) * k;
    ref.current.position.y = (WALL_H * ref.current.scale.y) / 2 + 0.45;
    mat.current.color.copy(sold || filteredOut ? grey : base);
    mat.current.opacity = filteredOut ? 0.35 : 0.92;
    mat.current.emissive.set(selected ? '#ff6a2b' : hovered ? '#ffffff' : '#000000');
    mat.current.emissiveIntensity = selected ? 0.7 : hovered ? 0.25 : 0;
  });

  return (
    <mesh
      ref={ref}
      position={[(ax + bx) / 2, WALL_H / 2, (az + bz) / 2]}
      castShadow
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        useStore.getState().setHoverUnit(unit.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (useStore.getState().hoverUnitId === unit.id) useStore.getState().setHoverUnit(null);
        document.body.style.cursor = '';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 4) return;
        useStore.getState().selectUnit(unit.id);
      }}
      userData={{ elevation }}
    >
      <boxGeometry args={[w, WALL_H, d]} />
      <meshStandardMaterial ref={mat} transparent roughness={0.6} />
    </mesh>
  );
}

function HoverLabel({ elevation }: { elevation: number }) {
  const id = useStore((s) => s.hoverUnitId ?? s.unitId);
  const floor = useStore((s) => findFloor(s.floorId));
  const unit = floor?.units.find((u) => u.id === id);
  if (!unit) return null;
  const [x0, y0, x1, y1] = unit.rect;
  const [ax, az] = toWorld(x0, y0);
  const [bx, bz] = toWorld(x1, y1);
  return (
    <Html position={[(ax + bx) / 2, elevation + 5, (az + bz) / 2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className="unit-tip">
        <strong>{unit.id}</strong>
        <span>
          {TYPE_META[unit.type].name}, {unit.netArea.toLocaleString('vi-VN')} m²
        </span>
        <em style={{ color: STATUS_META[unit.status].color }}>{STATUS_META[unit.status].label}</em>
      </div>
    </Html>
  );
}

export function FloorUnits() {
  const floorId = useStore((s) => s.floorId);
  const mode = useStore((s) => s.mode);
  const floor = findFloor(floorId);
  if (!floor || mode === 'view' || !floor.units.length) return null;
  return (
    <group position-y={floor.elevation} key={floor.id}>
      {floor.units.map((u) => (
        <UnitBlock key={u.id} unit={u} elevation={floor.elevation} />
      ))}
      <HoverLabel elevation={0} />
    </group>
  );
}

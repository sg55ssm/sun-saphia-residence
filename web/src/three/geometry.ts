import * as THREE from 'three';
import { toWorld } from '../data/project';

/**
 * Build a THREE.Shape (in world X / -Z, ready for extrusion + rotateX(-PI/2))
 * from plan-pixel vertices with per-vertex fillet radius in metres.
 */
export function footprintShape(pts: [number, number, number][], inset = 0): THREE.Shape {
  const w = pts.map(([px, py, r]) => {
    const [x, z] = toWorld(px, py);
    return { x, y: -z, r };
  });
  // optional uniform inset toward centroid (cheap, good enough for a few cm)
  if (inset) {
    const cx = w.reduce((s, p) => s + p.x, 0) / w.length;
    const cy = w.reduce((s, p) => s + p.y, 0) / w.length;
    for (const p of w) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      p.x -= (dx / d) * inset;
      p.y -= (dy / d) * inset;
    }
  }
  const shape = new THREE.Shape();
  const n = w.length;
  for (let i = 0; i < n; i++) {
    const p = w[i];
    const a = w[(i - 1 + n) % n];
    const b = w[(i + 1) % n];
    if (!p.r) {
      if (i === 0) shape.moveTo(p.x, p.y);
      else shape.lineTo(p.x, p.y);
      continue;
    }
    const da = new THREE.Vector2(a.x - p.x, a.y - p.y);
    const db = new THREE.Vector2(b.x - p.x, b.y - p.y);
    const r = Math.min(p.r, da.length() / 2, db.length() / 2);
    da.normalize().multiplyScalar(r);
    db.normalize().multiplyScalar(r);
    const s = { x: p.x + da.x, y: p.y + da.y };
    const e = { x: p.x + db.x, y: p.y + db.y };
    if (i === 0) shape.moveTo(s.x, s.y);
    else shape.lineTo(s.x, s.y);
    shape.quadraticCurveTo(p.x, p.y, e.x, e.y);
  }
  shape.closePath();
  return shape;
}

export function rectShape(px0: number, py0: number, px1: number, py1: number, r = 0) {
  return footprintShape([
    [px0, py0, r],
    [px1, py0, r],
    [px1, py1, r],
    [px0, py1, r],
  ]);
}

/** Extrude a shape upward (world +Y) by `height`. */
export function extrudeUp(shape: THREE.Shape | THREE.Shape[], height: number, curveSegments = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Points sampled along the outline every `step` metres, with outward-facing angle. */
export function perimeterSamples(shape: THREE.Shape, step: number) {
  const pts = shape.getPoints(10);
  const out: { x: number; z: number; angle: number }[] = [];
  let carry = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = a.distanceTo(b);
    if (len < 1e-4) continue;
    // rotation.y so that a box's local +X runs along the edge
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    let t = carry;
    while (t < len) {
      const k = t / len;
      out.push({ x: a.x + (b.x - a.x) * k, z: -(a.y + (b.y - a.y) * k), angle });
      t += step;
    }
    carry = t - len;
  }
  return out;
}

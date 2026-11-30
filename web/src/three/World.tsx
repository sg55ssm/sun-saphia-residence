import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture, Stars } from '@react-three/drei';
import { Sky as SkyImpl } from 'three/examples/jsm/objects/Sky.js';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { useStore } from '../store';
import { TIMES, PANO_ID, PANO_YAW, PANO_SKY_YAW } from './time';
import { panoSrc } from '../data/panos';
import { loadTexture } from './loadTexture';

const _target = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();

/* ---------- Sky + lights + fog, smoothly blended between time presets ---------- */
export function Atmosphere() {
  const time = useStore((s) => s.time);
  const { scene, gl } = useThree();
  const sky = useMemo(() => {
    const s = new SkyImpl();
    s.scale.setScalar(20000);
    return s;
  }, []);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const cur = useRef({
    sun: new THREE.Vector3(...TIMES[time].sun),
    fog: new THREE.Color(TIMES[time].fog),
    sunColor: new THREE.Color(TIMES[time].sunColor),
    sky: new THREE.Color(TIMES[time].hemiSky),
    ground: new THREE.Color(TIMES[time].hemiGround),
    v: { ...TIMES[time] },
  });

  useEffect(() => {
    scene.fog = new THREE.Fog(TIMES[time].fog, 500, 4200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, dt) => {
    const t = TIMES[useStore.getState().time];
    const k = 1 - Math.exp(-dt * 2.2);
    const c = cur.current;
    _target.set(...t.sun);
    if (c.sun.distanceToSquared(_target) > 0.5) markShadowsDirty();
    c.sun.lerp(_target, k);
    c.fog.lerp(_c.set(t.fog), k);
    c.sunColor.lerp(_c.set(t.sunColor), k);
    c.sky.lerp(_c.set(t.hemiSky), k);
    c.ground.lerp(_c.set(t.hemiGround), k);
    for (const key of ['turbidity', 'rayleigh', 'mie', 'sunIntensity', 'hemi', 'exposure', 'windows', 'env'] as const) {
      c.v[key] += (t[key] - c.v[key]) * k;
    }
    const u = sky.material.uniforms;
    u.sunPosition.value.copy(c.sun);
    u.turbidity.value = c.v.turbidity;
    u.rayleigh.value = c.v.rayleigh;
    u.mieCoefficient.value = c.v.mie;
    u.mieDirectionalG.value = 0.85;
    gl.toneMappingExposure = c.v.exposure;
    if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(c.fog);
    sun.current.position.copy(c.sun).normalize().multiplyScalar(400);
    sun.current.intensity = c.v.sunIntensity;
    sun.current.color.copy(c.sunColor);
    hemi.current.intensity = c.v.hemi;
    hemi.current.color.copy(c.sky);
    hemi.current.groundColor.copy(c.ground);
    windowGlow.value = c.v.windows;
    scene.environmentIntensity = c.v.env;
    gl.shadowMap.autoUpdate = false;
    if (shadows.dirty > 0) {
      gl.shadowMap.needsUpdate = true;
      shadows.dirty--;
    }
  });

  return (
    <>
      <primitive object={sky} visible={time !== 'photo'} />
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-140}
        shadow-camera-right={140}
        shadow-camera-top={140}
        shadow-camera-bottom={-140}
        shadow-camera-near={10}
        shadow-camera-far={900}
        shadow-bias={-0.0004}
      />
      {time === 'night' && <Stars radius={3000} depth={600} count={4000} factor={60} fade speed={0.4} />}
    </>
  );
}

/** Shared uniform: 0 = day, 1 = full night lighting of windows. */
export const windowGlow = { value: 0 };

/**
 * Shadow map is only re-rendered while something moves (sun blending, floors lifting).
 * Static frames reuse the last shadow map — the biggest single GPU saving.
 */
export const shadows = { dirty: 3 };
export const markShadowsDirty = (frames = 2) => {
  shadows.dirty = Math.max(shadows.dirty, frames);
};

/* ---------- Site plan ground (2.5D master plan image, mapped to world) ---------- */
// Site image (2000×1125 display px): building bbox centre ≈ (457.5, 560), 4.96 px / m.
// Sea is on the image's right = world −Z; image "down" = world +X.
const S = 4.96;
const SU = 457.5;
const SV = 560;
const IMG_W = 2000;
const IMG_H = 1125;
const SHORE_U = 1640;
export const SITE = {
  shore: (SU - SHORE_U) / S, // waterline in the image

  zNear: SU / S, // image left edge
  zFar: (SU - IMG_W) / S, // image right edge (sea)
  xMin: -SV / S,
  xMax: (IMG_H - SV) / S,
};

/** Call on intent (hovering the time control) so the 2 MB ground image isn't fetched by every visitor. */
export const preloadSimulatedGround = () => useTexture.preload('/assets/site/ground-4k.webp');

export function SiteGround() {
  const photo = useStore((s) => s.time === 'photo');
  if (photo) return null;
  // own Suspense: while the image loads only the ground is missing, not the whole scene
  return (
    <Suspense fallback={null}>
      <SiteGroundMesh />
    </Suspense>
  );
}

function SiteGroundMesh() {
  const tex = useTexture('/assets/site/ground-4k.webp');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const { zNear, xMin, xMax } = SITE;
    const zFar = SITE.shore;
    const pos = new Float32Array([
      xMin, 0, zNear, //  img (0,0)
      xMin, 0, zFar, //   img (U,0)
      xMax, 0, zNear, //  img (0,H)
      xMax, 0, zFar, //   img (U,H)
    ]);
    // stop the image at the waterline; the shader ocean takes over from there
    const uMax = SHORE_U / IMG_W;
    const uv = new Float32Array([0, 1, uMax, 1, 0, 0, uMax, 0]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex([0, 2, 1, 2, 3, 1]);
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <>
      <mesh geometry={geo} receiveShadow position={[0, 0.05, 0]}>
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
      <Surroundings />
    </>
  );
}

function Surroundings() {
  return (
    <>
      {/* surrounding land */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, 1500 + SITE.shore]} receiveShadow>
        <planeGeometry args={[8000, 3000]} />
        <meshStandardMaterial color="#8d9a83" roughness={1} />
      </mesh>
      {/* beach strip beyond the image */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, SITE.shore + 22]}>
        <planeGeometry args={[8000, 44]} />
        <meshStandardMaterial color="#eadfc6" roughness={1} />
      </mesh>
    </>
  );
}

/* ---------- Real 360° photo, projected onto the ground ---------- */
/**
 * Hiệu chỉnh ảnh 360° flycam (đo bằng cách chiếu ảnh xuống mặt đất nhìn từ trên xuống):
 * - PANO_HEIGHT: độ cao chụp. Ô tô ≈ 4,5 m và khoảng cách lô đất → đường khớp mặt bằng ở ≈ 132 m.
 * - PANO_OFFSET: điểm chụp so với tâm tòa (m, x / z). Tâm lô đất cát trong ảnh lệch ≈ 2 m về +x.
 * - PANO_RADIUS: bán kính vòm. Nhỏ hơn → nền phẳng chỉ trải tới ~700 m, nhà cao tầng ở xa
 *   nằm trên vòm (ít bị kéo méo khi xoay camera). Camera phải luôn ở trong vòm.
 */
export const PANO_HEIGHT = 132;
export const PANO_OFFSET: [number, number] = [-2, 0];
export const PANO_RADIUS = 1000;

export function PhotoBackdrop() {
  const photo = useStore((s) => s.time === 'photo');
  const { scene, gl, invalidate } = useThree();
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!photo) return;
    let alive = true;
    let current: THREE.Texture | null = null;
    let env: THREE.Texture | null = null;
    const prevFog = scene.fog;
    scene.fog = null; // the photo already has its own atmospheric haze
    scene.environmentRotation.set(0, PANO_YAW, 0);
    const prep = (t: THREE.Texture, big = false) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      if (big) {
        // magnified on screen anyway → no mipmaps (saves ~45 MB of GPU memory at 8K)
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
      }
      gl.initTexture(t); // upload now so the swap doesn't stall a frame
      return t;
    };
    const applySky = (t: THREE.Texture) => {
      if (!alive) return t.dispose();
      const old = current;
      current = t;
      setTex(t);
      requestAnimationFrame(() => old && old !== env && old.dispose());
      invalidate();
    };
    // 2K: shows immediately and also feeds reflections (PMREM blurs it anyway, built once).
    loadTexture(panoSrc(PANO_ID, 2048)).then((t) => {
      if (!alive) return t.dispose();
      t.mapping = THREE.EquirectangularReflectionMapping;
      env = prep(t);
      scene.environment = env;
      markShadowsDirty();
      applySky(env);
      // then sharper ground/sky at 4K (8K's GPU upload cost a ~300 ms hitch; the 360° viewer
      // still loads 8K on zoom)
      loadTexture(panoSrc(PANO_ID, 4096)).then((t4) => {
        applySky(prep(t4, true));
      });
    });
    return () => {
      alive = false;
      if (scene.environment === env) scene.environment = null;
      if (current !== env) current?.dispose();
      env?.dispose();
      setTex(null);
      scene.fog = prevFog;
    };
  }, [photo, scene, gl, invalidate]);

  const sky = useMemo(() => {
    const m = new GroundedSkybox(null as unknown as THREE.Texture, PANO_HEIGHT, PANO_RADIUS, 192);
    m.position.set(PANO_OFFSET[0], PANO_HEIGHT - 0.02, PANO_OFFSET[1]);
    m.rotation.y = PANO_SKY_YAW;
    m.renderOrder = -2;
    return m;
  }, []);
  useEffect(() => {
    const mat = sky.material as THREE.MeshBasicMaterial;
    mat.map = tex;
    mat.needsUpdate = true;
  }, [sky, tex]);

  if (!photo || !tex) return null;
  return (
    <>
      {/* `visible`: React may have hidden it during an earlier Suspense fallback */}
      <primitive object={sky} visible />
      {/* invisible ground that only receives the building's shadow */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} receiveShadow renderOrder={-1}>
        <planeGeometry args={[700, 700]} />
        <shadowMaterial opacity={0.32} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

/* ---------- Ocean ---------- */
const oceanVert = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying float vWave;
  void main() {
    vec3 p = position;
    vec4 w = modelMatrix * vec4(p, 1.0);
    float wave = sin(w.x * 0.05 + uTime * 0.8) * 0.35 + sin(w.z * 0.08 - uTime * 1.1) * 0.25
               + sin((w.x + w.z) * 0.21 + uTime * 1.7) * 0.08;
    w.y += wave;
    vWave = wave;
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const oceanFrag = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  uniform vec3 uFog;
  uniform float uShore;
  uniform float uTime;
  varying vec3 vWorld;
  varying float vWave;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    float n1 = noise(vWorld.xz * 0.12 + vec2(uTime * 0.25, uTime * 0.1));
    float n2 = noise(vWorld.xz * 0.5 - vec2(uTime * 0.4, -uTime * 0.2));
    vec3 N = normalize(vec3((n1 - 0.5) * 0.35 + (n2 - 0.5) * 0.18, 1.0, (n2 - 0.5) * 0.3));
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    float d = clamp((uShore - vWorld.z) / 260.0, 0.0, 1.0);
    vec3 base = mix(uShallow, uDeep, d);
    vec3 col = mix(base, uFog * 1.05, fres * 0.6);
    vec3 H = normalize(normalize(uSun) + V);
    float spec = pow(max(dot(N, H), 0.0), 220.0);
    col += uSunColor * spec * 2.5 * step(0.0, uSun.y);
    // surf line near the shore
    float foam = smoothstep(18.0, 0.0, uShore - vWorld.z) * (0.55 + 0.45 * sin(vWorld.x * 0.08 + uTime * 1.3));
    col = mix(col, vec3(0.95), foam * 0.6);
    float dist = length(cameraPosition - vWorld);
    float fogF = smoothstep(500.0, 4200.0, dist);
    gl_FragColor = vec4(mix(col, uFog, fogF), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function Ocean() {
  const photo = useStore((s) => s.time === 'photo');
  return photo ? null : <OceanMesh />;
}

function OceanMesh() {
  const shore = SITE.shore;
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: oceanVert,
        fragmentShader: oceanFrag,
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color('#0b4f7a') },
          uShallow: { value: new THREE.Color('#3fc2c9') },
          uSun: { value: new THREE.Vector3() },
          uSunColor: { value: new THREE.Color() },
          uFog: { value: new THREE.Color() },
          uShore: { value: shore },
        },
      }),
    [shore],
  );
  useFrame((state, dt) => {
    const t = TIMES[useStore.getState().time];
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 2.2);
    mat.uniforms.uSun.value.lerp(_v.set(...t.sun).normalize(), k);
    mat.uniforms.uSunColor.value.lerp(_c.set(t.sunColor), k);
    mat.uniforms.uDeep.value.lerp(_c.set(t.water), k);
    if (state.scene.fog instanceof THREE.Fog) mat.uniforms.uFog.value.copy(state.scene.fog.color);
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.4, shore - 3000]} material={mat}>
      <planeGeometry args={[9000, 6000, 120, 90]} />
    </mesh>
  );
}

/* ---------- City context (procedural, seeded) ---------- */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function windowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 128);
  const r = rng(7);
  for (let y = 4; y < 128; y += 8)
    for (let x = 4; x < 64; x += 8) {
      const on = r();
      g.fillStyle = on > 0.55 ? `rgba(255,${190 + Math.floor(r() * 50)},120,1)` : 'rgba(30,40,60,1)';
      g.fillRect(x, y, 4, 5);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

export function City() {
  const photo = useStore((s) => s.time === 'photo');
  return photo ? null : <CityMesh />;
}

function CityMesh() {
  const { mesh, mat } = useMemo(() => {
    const r = rng(42);
    const boxes: { x: number; z: number; w: number; d: number; h: number }[] = [];
    const inSite = (x: number, z: number) =>
      x > SITE.xMin - 10 && x < SITE.xMax + 10 && z < SITE.zNear + 10 && z > SITE.zFar - 10;
    for (let i = 0; i < 1400; i++) {
      const x = (r() - 0.5) * 2600;
      const z = SITE.zFar + 120 + r() * 1800;
      if (inSite(x, z)) continue;
      const dist = Math.hypot(x, z);
      if (dist < 360 || (Math.abs(x) < 300 && z < 520)) continue; // keep the foreground open
      const tall = r() > 0.93;
      boxes.push({
        x,
        z,
        w: 12 + r() * 22,
        d: 12 + r() * 22,
        h: tall ? 45 + r() * 70 : 6 + r() * 24 * (r() > 0.6 ? 1.8 : 1),
      });
    }
    // seafront hotel strip along Võ Nguyên Giáp
    for (let i = 0; i < 40; i++) {
      const x = -1300 + i * 65 + r() * 20;
      if (Math.abs(x) < 320) continue;
      boxes.push({ x, z: SITE.zFar + 140 + r() * 30, w: 22 + r() * 16, d: 18 + r() * 10, h: 30 + r() * 80 });
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const tex = windowTexture();
    const mat = new THREE.MeshStandardMaterial({
      color: '#d9d4cb',
      roughness: 0.8,
      emissive: '#ffcf8a',
      emissiveMap: tex,
      emissiveIntensity: 0,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, boxes.length);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    boxes.forEach((b, i) => {
      m.compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
      mesh.setMatrixAt(i, m);
      col.setHSL(0.08 + r() * 0.06, 0.08 + r() * 0.1, 0.72 + r() * 0.15);
      mesh.setColorAt(i, col);
    });
    mesh.castShadow = false; // far context, shadows not worth the cost
    mesh.receiveShadow = false;
    return { mesh, mat };
  }, []);
  useFrame(() => {
    mat.emissiveIntensity = windowGlow.value * windowGlow.value * 1.2;
  });
  return <primitive object={mesh} />;
}

/** Sơn Trà peninsula silhouette to the north-east and hills to the west. */
export function Landforms() {
  const photo = useStore((s) => s.time === 'photo');
  if (photo) return null;
  return (
    <group>
      <mesh position={[-2900, -20, -1900]} scale={[1500, 300, 650]}>
        <sphereGeometry args={[1, 48, 24]} />
        <meshStandardMaterial color="#4f6b5b" roughness={1} flatShading />
      </mesh>
      <mesh position={[-2000, -20, -1650]} scale={[700, 170, 360]}>
        <sphereGeometry args={[1, 32, 16]} />
        <meshStandardMaterial color="#58735f" roughness={1} flatShading />
      </mesh>
      <mesh position={[400, -60, 3600]} scale={[3600, 240, 500]}>
        <sphereGeometry args={[1, 48, 16]} />
        <meshStandardMaterial color="#6a7d6c" roughness={1} flatShading />
      </mesh>
    </group>
  );
}

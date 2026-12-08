import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Environment } from '../domain/schema';
import { useStudio } from '../state/store';

/** Small deterministic PRNG so the background is identical on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTE = ['#ffca42', '#ff3cba', '#17daff', '#ffbb36', '#b677ff', '#3affda'];

/** Distant festival lights: tiny instanced parols in the dark, with a gentle twinkle. */
function DistantLights({ count, groundY }: { count: number; groundY: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const rnd = mulberry32(42);
    return Array.from({ length: count }, () => {
      const a = (rnd() - 0.5) * Math.PI * 1.6 + Math.PI; // mostly behind the parol
      const d = 22 + rnd() * 26;
      return {
        p: new THREE.Vector3(Math.sin(a) * d, groundY + 1.5 + rnd() * 9, Math.cos(a) * d),
        c: new THREE.Color(PALETTE[Math.floor(rnd() * PALETTE.length)]),
        s: 0.06 + rnd() * 0.16,
        ph: rnd() * Math.PI * 2,
      };
    });
  }, [count, groundY]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const c = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const im = ref.current;
    if (!im) return;
    const still = useStudio.getState().reducedMotion;
    data.forEach((d, i) => {
      m.makeScale(d.s, d.s, d.s).setPosition(d.p);
      im.setMatrixAt(i, m);
      const tw = still ? 1 : 0.65 + 0.35 * Math.sin(clock.elapsedTime * 0.8 + d.ph);
      im.setColorAt(i, c.copy(d.c).multiplyScalar(1.6 * tw));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} raycast={() => null} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Stars() {
  const geo = useMemo(() => {
    const rnd = mulberry32(7);
    const pts: number[] = [];
    for (let i = 0; i < 500; i++) {
      const th = rnd() * Math.PI * 2;
      const ph = rnd() * Math.PI * 0.42;
      const r = 90;
      pts.push(Math.cos(th) * Math.sin(ph) * r, Math.cos(ph) * r * 0.8 + 5, Math.sin(th) * Math.sin(ph) * r);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);
  return (
    <points geometry={geo} raycast={() => null}>
      <pointsMaterial size={0.25} color="#cfd8ff" sizeAttenuation transparent opacity={0.8} />
    </points>
  );
}

export function FestivalEnvironment({ env, groundY }: { env: Environment; groundY: number }) {
  const { scene } = useThree();
  const day = env === 'day';
  const festival = env === 'festival';
  useEffect(() => {
    scene.background = new THREE.Color(day ? '#a9c9ea' : festival ? '#0d0627' : '#0a0a24');
    scene.fog = new THREE.Fog(day ? '#c8dcef' : '#0b0722', 30, day ? 120 : 85);
  }, [scene, day, festival]);

  return (
    <>
      <hemisphereLight args={[day ? '#ffffff' : '#6b5bd6', day ? '#8c7a5a' : '#140c2a', day ? 1.6 : 0.55]} />
      <directionalLight position={[6, 10, 12]} intensity={day ? 2.2 : 0.8} color={day ? '#fff6e0' : '#b9a8ff'} />
      <directionalLight position={[-6, 4, -10]} intensity={day ? 0.8 : 0.5} color={day ? '#ffffff' : '#6fd8ff'} />
      {!day && <ambientLight intensity={0.25} color="#8a7cff" />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY, 0]} receiveShadow raycast={() => null}>
        <circleGeometry args={[80, 48]} />
        <meshStandardMaterial color={day ? '#b9a98a' : '#191233'} roughness={0.95} />
      </mesh>
      {/* soft warm pool of light on the ground under the parol */}
      {!day && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY + 0.01, 0]} raycast={() => null}>
          <circleGeometry args={[7, 48]} />
          <meshBasicMaterial color={festival ? '#5a2a7a' : '#3a2160'} transparent opacity={0.55} />
        </mesh>
      )}
      {!day && <Stars />}
      {!day && <DistantLights count={festival ? 90 : 40} groundY={groundY} />}
    </>
  );
}

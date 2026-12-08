import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ParolModel } from './ParolModel';
import { FestivalEnvironment } from './FestivalEnvironment';
import { useStudio } from '../state/store';
import { canvasRef, frameStats } from './stats';

export function isLowPowerDevice() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  return coarse || window.innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) <= 4;
}

const PRESETS = {
  perspective: new THREE.Vector3(7.2, 1.4, 10.2),
  front: new THREE.Vector3(0, 0, 12.5),
  side: new THREE.Vector3(12.5, 0.2, 0.001),
  back: new THREE.Vector3(0, 0.2, -12.5),
};

function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const request = useStudio((s) => s.camera);
  const radius = useStudio((s) => s.project.geometry.radius);
  const festival = useStudio((s) => s.festival);
  const autoRotate = useStudio((s) => s.autoRotate);
  const reducedMotion = useStudio((s) => s.reducedMotion);
  const goal = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    const c = controls.current;
    const k = (radius / 4) * (size.width < size.height ? 1.45 : 1); // portrait screens need more distance
    const dir = camera.position.clone().sub(c?.target ?? new THREE.Vector3());
    let target: THREE.Vector3;
    switch (request.preset) {
      case 'zoomIn':
        target = dir.multiplyScalar(0.8);
        break;
      case 'zoomOut':
        target = dir.multiplyScalar(1.25);
        break;
      case 'fit':
        target = dir.setLength(PRESETS.perspective.length() * k);
        break;
      default:
        target = PRESETS[request.preset].clone().multiplyScalar(k);
    }
    if (request.preset !== 'zoomIn' && request.preset !== 'zoomOut') c?.target.set(0, 0, 0);
    target.add(c?.target ?? new THREE.Vector3());
    if (reducedMotion) {
      camera.position.copy(target);
      c?.update();
      goal.current = null;
    } else goal.current = target;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.nonce]);

  useFrame((_, dt) => {
    if (!goal.current) return;
    camera.position.lerp(goal.current, 1 - Math.pow(0.0015, dt));
    controls.current?.update();
    if (camera.position.distanceTo(goal.current) < 0.02) goal.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={3}
      maxDistance={40}
      maxPolarAngle={Math.PI * 0.62}
      autoRotate={(festival || autoRotate) && !reducedMotion}
      autoRotateSpeed={0.5}
      onStart={() => (goal.current = null)}
    />
  );
}

/** Handles PNG capture and (when no composer is mounted) normal rendering. */
function RenderAndCapture({ composer }: { composer: boolean }) {
  const pending = useRef<null | ((b: Blob) => void)>(null);
  const fps = useRef({ frames: 0, t: performance.now() });
  useEffect(() => {
    canvasRef.capture = () => new Promise<Blob>((resolve) => (pending.current = resolve));
    return () => {
      canvasRef.capture = null;
    };
  }, []);
  useFrame(({ gl, scene, camera }) => {
    if (!composer) gl.render(scene, camera);
    frameStats.calls = gl.info.render.calls;
    const f = fps.current;
    f.frames++;
    const now = performance.now();
    if (now - f.t > 1000) {
      frameStats.fps = Math.round((f.frames * 1000) / (now - f.t));
      f.frames = 0;
      f.t = now;
    }
    if (pending.current) {
      // Read synchronously right after rendering; no permanent preserveDrawingBuffer needed.
      const url = gl.domElement.toDataURL('image/png');
      const resolve = pending.current;
      pending.current = null;
      fetch(url)
        .then((r) => r.blob())
        .then(resolve);
    }
  }, 2);
  return null;
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function ParolCanvas() {
  const env = useStudio((s) => s.project.sceneSettings.environment);
  const quality = useStudio((s) => s.project.sceneSettings.quality);
  const radius = useStudio((s) => s.project.geometry.radius);
  const webglError = useStudio((s) => s.webglError);
  const [ok] = useState(webglAvailable);
  const low = quality === 'low' || (quality === 'auto' && isLowPowerDevice());
  const bloom = !low && env !== 'day';

  if (!ok || webglError) {
    return (
      <div className="webgl-fallback" role="alert">
        <h2>3D view unavailable</h2>
        <p>{webglError ?? 'Your browser or graphics driver has WebGL turned off, so the 3D parol cannot be drawn.'}</p>
        <p>Try a current version of Chrome, Edge, Firefox or Safari, turn on hardware acceleration, or use another device. Your saved projects are still here, and you can export them as JSON.</p>
      </div>
    );
  }

  return (
    <Canvas
      className="parol-canvas"
      dpr={low ? [1, 1.25] : [1, 2]}
      camera={{ position: PRESETS.perspective.toArray(), fov: 45, near: 0.1, far: 300 }}
      gl={{ antialias: !low, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        canvasRef.current = gl.domElement;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          useStudio.setState({ webglError: 'The graphics context was lost (the GPU may be busy). Reload the page to continue; your work autosaves.' });
        });
      }}
      aria-label="Interactive 3D parol viewer. Drag to orbit, scroll or pinch to zoom, right-drag or two fingers to pan."
    >
      <FestivalEnvironment env={env} groundY={-radius - 1.3} />
      <ParolModel />
      <CameraRig />
      {bloom && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.2} intensity={env === 'festival' ? 1.25 : 0.9} radius={0.7} />
        </EffectComposer>
      )}
      <RenderAndCapture composer={bloom} />
    </Canvas>
  );
}

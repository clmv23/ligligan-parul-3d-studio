import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { buildParol, type ParolBuild } from './builders';
import { evaluateShow } from '../domain/sequenceEvaluator';
import { configureTransport, tick } from '../state/transport';
import { useStudio } from '../state/store';
import { layerLabel } from '../domain/schema';
import { frameStats } from './stats';

const tmpColor = new THREE.Color();
const tmpMat = new THREE.Matrix4();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

/** The dimensional parol: rebuilt when geometry changes, lit every frame from the evaluator. */
export function ParolModel() {
  const geometry = useStudio((s) => s.project.geometry);
  const show = useStudio((s) => s.project.show);
  const env = useStudio((s) => s.project.sceneSettings.environment);
  const isolated = useStudio((s) => s.isolatedLayerId);
  const selectedId = useStudio((s) => s.selectedLayerId);
  const hoverId = useStudio((s) => s.hoverLayerId);
  const highlightId = useStudio((s) => s.highlightGroupId);
  const locked = useStudio((s) => s.lockedLayerIds);

  const build: ParolBuild = useMemo(() => buildParol(geometry), [geometry]);
  useEffect(() => () => build.dispose(), [build]);

  useEffect(() => {
    configureTransport({ durationMs: show.durationMs, loop: show.loop, beatOffsetMs: show.beatOffsetMs });
  }, [show.durationMs, show.loop, show.beatOffsetMs]);

  // Hide / isolate affect the real meshes and their bulbs.
  const visibleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const l of geometry.layers) {
      if (isolated ? l.id === isolated : l.visible !== false) ids.add(l.id);
    }
    return ids;
  }, [geometry.layers, isolated]);

  useEffect(() => {
    build.layers.forEach((lo, id) => (lo.group.visible = visibleIds.has(id)));
    const { bulbs, layout } = build;
    layout.bulbs.forEach((b, i) => {
      if (visibleIds.has(b.groupId)) {
        tmpMat.makeTranslation(b.position[0], b.position[1], b.position[2]);
        bulbs.setMatrixAt(i, tmpMat);
      } else bulbs.setMatrixAt(i, zero);
    });
    bulbs.instanceMatrix.needsUpdate = true;
    // isolate also hides structure so the layer can be inspected alone
    const rear = build.root.getObjectByName('RearFrame');
    const mounts = build.root.getObjectByName('Mounts');
    if (rear) rear.visible = !isolated;
    if (mounts) mounts.visible = !isolated;
  }, [build, visibleIds, isolated]);

  const stateRef = useRef({ show, layers: geometry.layers, env, selectedId, hoverId, highlightId });
  stateRef.current = { show, layers: geometry.layers, env, selectedId, hoverId, highlightId };

  useFrame((state) => {
    const t = tick();
    const { show, layers, env, selectedId, hoverId, highlightId } = stateRef.current;
    const st = useStudio.getState();
    const frame = evaluateShow(show, build.layout, layers, t, { reducedFlashing: st.project.sceneSettings.reducedFlashing, steady: st.steadyLights });
    const day = env === 'day';
    const bulbGain = day ? 1.1 : 2.4; // >1 feeds the bloom pass at night
    const { bulbs } = build;
    const arr = bulbs.instanceColor?.array as Float32Array | undefined;
    if (arr) {
      for (let i = 0; i < frame.brightness.length; i++) {
        const b = frame.brightness[i];
        const k = 0.06 + b * bulbGain;
        tmpColor.setRGB(frame.colors[i * 3], frame.colors[i * 3 + 1], frame.colors[i * 3 + 2], THREE.SRGBColorSpace);
        arr[i * 3] = tmpColor.r * k;
        arr[i * 3 + 1] = tmpColor.g * k;
        arr[i * 3 + 2] = tmpColor.b * k;
      }
      bulbs.instanceColor!.needsUpdate = true;
    }
    const pulse = st.reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(state.clock.elapsedTime * 4);
    build.layers.forEach((lo, id) => {
      const level = frame.groupLevel[id] ?? 0;
      lo.panelMaterial.emissiveIntensity = (day ? 0.1 : 0.38) + level * (day ? 0.5 : 1.6);
      const sel = id === selectedId || id === highlightId;
      const hov = id === hoverId;
      lo.frameMaterial.emissive.set(sel ? '#ffcf4d' : hov ? '#ffffff' : lo.frameMaterial.color);
      lo.frameMaterial.emissiveIntensity = sel ? 0.55 * pulse : hov ? 0.25 : day ? 0 : 0.12;
    });
    frameStats.bulbs = frame.brightness.length;
    frameStats.timeMs = t;
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // that was an orbit drag, not a click
    const id = e.object.userData.layerId as string | undefined;
    if (!id) return;
    e.stopPropagation();
    if (locked.includes(id)) {
      useStudio.getState().toast(`${layerLabel({ id })} is locked`, 'info');
      return;
    }
    useStudio.getState().selectLayer(id);
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    const id = e.object.userData.layerId as string | undefined;
    if (!id) return;
    e.stopPropagation();
    useStudio.setState({ hoverLayerId: id });
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    useStudio.setState({ hoverLayerId: null });
    document.body.style.cursor = '';
  };

  const sel = selectedId ? build.layers.get(selectedId) : undefined;

  return (
    <group>
      <primitive object={build.root} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut} />
      {sel && visibleIds.has(sel.layer.id) && (
        <mesh position={[0, 0, sel.markerZ]} raycast={() => null}>
          <torusGeometry args={[sel.markerRadius, 0.025, 6, 96]} />
          <meshBasicMaterial color="#ffd54a" toneMapped={false} transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}

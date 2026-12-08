/**
 * Plain three.js construction of the dimensional parol. Kept free of React so
 * unit tests can build the real meshes and measure their depth.
 *
 * Hierarchy (see docs/3D_PAROL_GEOMETRY.md):
 *   ParolRoot
 *     RearFrame   back panel, rear rim, inner rear rings, spokes, hub, depth struts
 *     Layer:<id>  extruded frame + translucent panels per motif (InstancedMesh), or torus for rings
 *     Bulbs       one InstancedMesh for every bulb (emissive, no per-bulb lights)
 *     Mounts      A-frame support legs to the ground
 */
import * as THREE from 'three';
import {
  generateBulbs,
  isCentred,
  isStar,
  layerZ,
  motifOutline,
  placeMotifs,
  sizeFactor,
  type BulbLayout,
  type Vec2,
} from '../domain/geometry';
import type { Layer, ParolGeometry } from '../domain/schema';

export interface LayerObjects {
  layer: Layer;
  group: THREE.Group;
  frameMaterial: THREE.MeshStandardMaterial;
  panelMaterial: THREE.MeshStandardMaterial;
  meshes: THREE.Mesh[];
  /** radius & z for the selection marker */
  markerRadius: number;
  markerZ: number;
}

export interface ParolBuild {
  root: THREE.Group;
  layers: Map<string, LayerObjects>;
  bulbs: THREE.InstancedMesh;
  layout: BulbLayout;
  groundY: number;
  dispose(): void;
}

export const BULB_RADIUS = 0.05;

/* ---------- 2D helpers ---------- */

function scalePoly(poly: Vec2[], s: number): Vec2[] {
  return poly.map(([x, y]) => [x * s, y * s]);
}

/** Sutherland–Hodgman clip of a polygon against the half-plane sign*(x - x0) >= 0. */
function clipX(poly: Vec2[], x0: number, sign: 1 | -1): Vec2[] {
  const out: Vec2[] = [];
  const inside = (p: Vec2) => sign * (p[0] - x0) >= 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ia = inside(a);
    const ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (x0 - a[0]) / (b[0] - a[0]);
      out.push([x0, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function toShape(poly: Vec2[]): THREE.Shape {
  return new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y)));
}
function toPath(poly: Vec2[]): THREE.Path {
  return new THREE.Path(poly.map(([x, y]) => new THREE.Vector2(x, y)));
}

/**
 * Unit motif as a metal frame with cells plus the translucent panels that fill
 * the cells. Non-star motifs get a central spine, splitting them into two cells.
 */
export function motifShapes(motif: Layer['motif']) {
  const outline = motifOutline(motif);
  const inset = scalePoly(outline, isStar(motif) ? 0.8 : 0.84);
  let cells: Vec2[][];
  if (isStar(motif)) {
    cells = [inset];
  } else {
    const spine = 0.035;
    cells = [clipX(inset, spine, 1), clipX(inset, -spine, -1)].filter((c) => c.length >= 3);
  }
  const frame = toShape(outline);
  for (const c of cells) frame.holes.push(toPath(c));
  return { frame, cells: cells.map(toShape) };
}

const unitCylinder = () => new THREE.CylinderGeometry(1, 1, 1, 8, 1, false);

/** Matrix for a unit cylinder (Y axis, height 1) stretched between two points. */
function strutMatrix(a: THREE.Vector3, b: THREE.Vector3, radius: number, m = new THREE.Matrix4()) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length() || 1e-4;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  return m.compose(mid, q, new THREE.Vector3(radius, len, radius));
}

/* ---------- main builder ---------- */

export function buildParol(g: ParolGeometry): ParolBuild {
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(d: T) => (disposables.push(d), d);
  const k = sizeFactor(g);
  const R = g.radius;
  const rearZ = -g.frameDepth;
  const frameColor = new THREE.Color(g.frameColor ?? '#c9a45a');

  const root = new THREE.Group();
  root.name = 'ParolRoot';

  /* Rear frame */
  const rear = new THREE.Group();
  rear.name = 'RearFrame';
  root.add(rear);
  const metal = track(new THREE.MeshStandardMaterial({ color: frameColor, metalness: 0.4, roughness: 0.45, emissive: frameColor, emissiveIntensity: 0.06 }));
  const darkMetal = track(new THREE.MeshStandardMaterial({ color: frameColor.clone().multiplyScalar(0.55), metalness: 0.35, roughness: 0.6 }));

  const backPanel = new THREE.Mesh(
    track(new THREE.CircleGeometry(R * 0.97, 72)),
    track(new THREE.MeshStandardMaterial({ color: '#1a1238', roughness: 0.9, metalness: 0.1, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })),
  );
  backPanel.name = 'BackPanel';
  backPanel.position.z = rearZ - 0.04;
  rear.add(backPanel);

  const rimTube = g.rimThickness * k;
  const rearRim = new THREE.Mesh(track(new THREE.TorusGeometry(R * 0.985, rimTube, 10, 96)), metal);
  rearRim.name = 'RearRim';
  rearRim.position.z = rearZ;
  rear.add(rearRim);
  for (const f of [0.36, 0.68]) {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(R * f, rimTube * 0.45, 6, 64)), darkMetal);
    ring.position.z = rearZ;
    rear.add(ring);
  }

  // Spokes, hub and depth struts share one instanced cylinder.
  const spokes = g.spokes ?? 16;
  const strutMats: THREE.Matrix4[] = [];
  const sr = rimTube * 0.35;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
    strutMats.push(strutMatrix(new THREE.Vector3(0, 0, rearZ), dir.clone().multiplyScalar(R * 0.98).setZ(rearZ), sr));
  }
  // struts from rear plane forward to each ring layer, every other spoke
  for (const layer of g.layers) {
    if (layer.visible === false) continue;
    const z = layerZ(g, layer);
    const r = (isCentred(layer) ? 0 : layer.radius) * k;
    if (r < 0.05) {
      strutMats.push(strutMatrix(new THREE.Vector3(0, 0, rearZ), new THREE.Vector3(0, 0, z), sr * 3));
      continue;
    }
    for (let i = 0; i < spokes; i += 2) {
      const a = (i / spokes) * Math.PI * 2;
      const p = new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r, 0);
      if (Math.abs(z - rearZ) > 0.02) strutMats.push(strutMatrix(p.clone().setZ(rearZ), p.clone().setZ(z), sr * 0.8));
    }
  }
  const struts = new THREE.InstancedMesh(track(unitCylinder()), metal, strutMats.length);
  struts.name = 'Struts';
  strutMats.forEach((m, i) => struts.setMatrixAt(i, m));
  struts.instanceMatrix.needsUpdate = true;
  struts.computeBoundingSphere();
  rear.add(struts);

  /* Mounts: two A-frame towers */
  const groundY = -R - 1.3;
  const mounts = new THREE.Group();
  mounts.name = 'Mounts';
  root.add(mounts);
  const legMats: THREE.Matrix4[] = [];
  const legR = rimTube * 0.55;
  for (const side of [-1, 1]) {
    const top = new THREE.Vector3(side * R * 0.62, -R * 0.62, rearZ - 0.1);
    const feet = [new THREE.Vector3(side * R * 0.95, groundY, rearZ - 1.4), new THREE.Vector3(side * R * 0.95, groundY, rearZ + 1.2), new THREE.Vector3(side * R * 0.35, groundY, rearZ - 0.2)];
    for (const f of feet) legMats.push(strutMatrix(top, f, legR));
    // cross bracing
    const mid = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
    legMats.push(strutMatrix(mid(top, feet[0], 0.5), mid(top, feet[1], 0.5), legR * 0.6));
    legMats.push(strutMatrix(mid(top, feet[0], 0.85), mid(top, feet[1], 0.85), legR * 0.6));
    legMats.push(strutMatrix(mid(top, feet[2], 0.7), mid(top, feet[1], 0.7), legR * 0.6));
  }
  const legs = new THREE.InstancedMesh(track(unitCylinder()), darkMetal, legMats.length);
  legMats.forEach((m, i) => legs.setMatrixAt(i, m));
  legs.instanceMatrix.needsUpdate = true;
  legs.computeBoundingSphere();
  mounts.add(legs);

  /* Ornament layers */
  const layers = new Map<string, LayerObjects>();
  const tmp = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (const layer of g.layers) {
    const group = new THREE.Group();
    group.name = `Layer:${layer.id}`;
    group.userData.layerId = layer.id;
    group.visible = layer.visible !== false;
    root.add(group);
    const panelColor = new THREE.Color(layer.panelColor);
    const frameMaterial = track(new THREE.MeshStandardMaterial({ color: frameColor, metalness: 0.45, roughness: 0.4, emissive: new THREE.Color('#000000') }));
    const panelMaterial = track(
      new THREE.MeshStandardMaterial({
        color: panelColor,
        emissive: panelColor,
        emissiveIntensity: 0.25,
        roughness: 0.55,
        metalness: 0.05,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    const meshes: THREE.Mesh[] = [];
    const placements = placeMotifs(g, layer);
    const z = layerZ(g, layer);
    let markerRadius = layer.radius * k;

    if (layer.motif === 'ring') {
      const r = layer.radius * k;
      const tube = Math.max(0.02, (layer.thickness * k) / 2);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(r, tube, 12, 128)), panelMaterial);
      ring.position.z = z;
      // metal bands either side of the glowing ring
      const inner = new THREE.Mesh(track(new THREE.TorusGeometry(r - tube * 1.15, tube * 0.35, 6, 128)), frameMaterial);
      const outer = new THREE.Mesh(track(new THREE.TorusGeometry(r + tube * 1.15, tube * 0.35, 6, 128)), frameMaterial);
      inner.position.z = outer.position.z = z;
      meshes.push(ring, inner, outer);
      markerRadius = r + tube * 2;
    } else {
      const { frame, cells } = motifShapes(layer.motif);
      const frameGeo = track(new THREE.ExtrudeGeometry(frame, { depth: 1, bevelEnabled: false, curveSegments: 4 }));
      const cellGeo = track(new THREE.ExtrudeGeometry(cells, { depth: 0.6, bevelEnabled: false, curveSegments: 4 }));
      const frameMesh = new THREE.InstancedMesh(frameGeo, frameMaterial, placements.length);
      const panelMesh = new THREE.InstancedMesh(cellGeo, panelMaterial, placements.length);
      placements.forEach((p, i) => {
        q.setFromAxisAngle(zAxis, p.rotation);
        tmp.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.sx, p.sy, p.thickness));
        frameMesh.setMatrixAt(i, tmp);
        // panel sits in the middle of the frame's depth so frame edges stand proud front and back
        tmp.compose(new THREE.Vector3(p.x, p.y, p.z + p.thickness * 0.2), q, new THREE.Vector3(p.sx, p.sy, p.thickness));
        panelMesh.setMatrixAt(i, tmp);
      });
      frameMesh.instanceMatrix.needsUpdate = panelMesh.instanceMatrix.needsUpdate = true;
      frameMesh.computeBoundingSphere();
      panelMesh.computeBoundingSphere();
      frameMesh.computeBoundingBox();
      panelMesh.computeBoundingBox();
      meshes.push(frameMesh, panelMesh);
      if (isCentred(layer)) markerRadius = placements[0].sx * 1.08;
      else markerRadius = layer.radius * k + placements[0].sy * 0.6;
    }
    for (const m of meshes) {
      m.userData.layerId = layer.id;
      group.add(m);
    }
    layers.set(layer.id, { layer, group, frameMaterial, panelMaterial, meshes, markerRadius, markerZ: z + layer.thickness + 0.12 });
  }

  /* Bulbs: a single InstancedMesh; colours written every frame from the evaluator */
  const layout = generateBulbs(g);
  const bulbGeo = track(new THREE.SphereGeometry(BULB_RADIUS * Math.max(0.7, k), 8, 6));
  const bulbMat = track(new THREE.MeshBasicMaterial({ toneMapped: false }));
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, Math.max(1, layout.bulbs.length));
  bulbs.name = 'Bulbs';
  bulbs.count = layout.bulbs.length;
  const white = new THREE.Color(1, 1, 1);
  layout.bulbs.forEach((b, i) => {
    tmp.makeTranslation(b.position[0], b.position[1], b.position[2]);
    bulbs.setMatrixAt(i, tmp);
    bulbs.setColorAt(i, white);
  });
  bulbs.instanceMatrix.needsUpdate = true;
  if (bulbs.instanceColor) bulbs.instanceColor.setUsage(THREE.DynamicDrawUsage);
  bulbs.computeBoundingSphere();
  bulbs.raycast = () => {}; // bulbs are not selectable; clicks go to panels
  root.add(bulbs);

  return {
    root,
    layers,
    bulbs,
    layout,
    groundY,
    dispose() {
      disposables.forEach((d) => d.dispose());
      bulbs.dispose();
      struts.dispose();
      legs.dispose();
      layers.forEach((lo) => lo.meshes.forEach((m) => m instanceof THREE.InstancedMesh && m.dispose()));
    },
  };
}

/** Bounding box of every visible mesh, in world space. */
export function measureBuild(b: ParolBuild) {
  b.root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  b.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.visible) {
      const mesh = o as THREE.Mesh;
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const im = mesh as THREE.InstancedMesh;
        const geoBox = (im.geometry.boundingBox ?? (im.geometry.computeBoundingBox(), im.geometry.boundingBox!)).clone();
        const m = new THREE.Matrix4();
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, m);
          box.union(geoBox.clone().applyMatrix4(m).applyMatrix4(im.matrixWorld));
        }
      } else {
        box.expandByObject(mesh);
      }
    }
  });
  return box;
}

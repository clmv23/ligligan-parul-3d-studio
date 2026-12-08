/**
 * Pure, deterministic parol geometry: motif outlines, radial placement and
 * bulb anchor generation. No three.js here, so it is fast to unit-test and the
 * same numbers drive both the 3D meshes and the light sequencer.
 *
 * World coordinates: parol centre at the origin, disc in the XY plane,
 * +Z points toward the Front camera.
 */
import type { Layer, MotifType, ParolGeometry } from './schema';

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

/** Reference design radius; layer radii/scales in presets are authored for R=4. */
export const DESIGN_RADIUS = 4;

/**
 * Unit outline of each motif, closed polygon, counter-clockwise.
 * Local +Y is the "outward" direction (away from the parol centre).
 * Stars are radius-1 around the origin; other motifs fit a 1x1 box centred at the origin.
 */
export function motifOutline(motif: MotifType): Vec2[] {
  switch (motif) {
    case 'star5':
      return starPoints(5, 1, 0.42);
    case 'star8':
      return starPoints(8, 1, 0.55);
    case 'diamond':
      return [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]];
    case 'kite':
      return [[0, -0.5], [0.5, -0.12], [0, 0.5], [-0.5, -0.12]];
    case 'sunray':
      return [[-0.16, -0.5], [0.16, -0.5], [0.5, 0.36], [0, 0.5], [-0.5, 0.36]];
    case 'petal': {
      // Teardrop/lens: pointed at both ends, fuller toward the outer end.
      const pts: Vec2[] = [];
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const s = i / n;
        pts.push([0.5 * Math.pow(Math.sin(Math.PI * s), 0.85) * (0.75 + 0.25 * s), -0.5 + s]);
      }
      for (let i = n - 1; i > 0; i--) {
        const [x, y] = pts[i];
        pts.push([-x, y]);
      }
      // Right side bottom->top, then left side top->bottom: counter-clockwise.
      return pts;
    }
    case 'ring':
    default: {
      const pts: Vec2[] = [];
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        pts.push([Math.cos(a) * 0.5, Math.sin(a) * 0.5]);
      }
      return pts;
    }
  }
}

function starPoints(points: number, outer: number, inner: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = Math.PI / 2 + (i * Math.PI) / points; // first point straight up
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

export function isStar(m: MotifType) {
  return m === 'star5' || m === 'star8';
}

/** Placement of one motif instance in parol space. */
export interface MotifPlacement {
  layerId: string;
  index: number;
  /** centre of the motif in world XY */
  x: number;
  y: number;
  /** z of the BACK face of the extruded motif */
  z: number;
  /** rotation about Z so local +Y points outward */
  rotation: number;
  /** world-space size applied to the unit outline (x = tangential width, y = radial length) */
  sx: number;
  sy: number;
  thickness: number;
}

export function sizeFactor(g: ParolGeometry) {
  return g.radius / DESIGN_RADIUS;
}

export function layerZ(g: ParolGeometry, layer: Layer) {
  return layer.depthZ * (g.depthScale ?? 1);
}

/** Is this layer drawn at the centre (single motif) instead of around a circle? */
export function isCentred(layer: Layer) {
  return layer.motif !== 'ring' && layer.count === 1 && layer.radius < 0.6;
}

/**
 * Deterministic radial placement of every motif of a layer.
 * Neighbouring motifs are bounded in width so they never overlap on the same ring.
 */
export function placeMotifs(g: ParolGeometry, layer: Layer): MotifPlacement[] {
  const k = sizeFactor(g);
  const z = layerZ(g, layer);
  const rot0 = ((layer.rotationDeg ?? 0) * Math.PI) / 180;
  if (layer.motif === 'ring') {
    return [{ layerId: layer.id, index: 0, x: 0, y: 0, z, rotation: rot0, sx: layer.radius * k * 2, sy: layer.radius * k * 2, thickness: layer.thickness * k }];
  }
  if (isCentred(layer)) {
    const s = 1.3 * layer.scale * k;
    return [{ layerId: layer.id, index: 0, x: 0, y: 0, z, rotation: rot0, sx: s, sy: s, thickness: layer.thickness }];
  }
  const r = layer.radius * k;
  const length = 1.45 * layer.scale * k;
  const arc = (2 * Math.PI * Math.max(r, 0.05)) / layer.count;
  const star = isStar(layer.motif);
  const width = Math.min(star ? length : length * 0.85, arc);
  const sx = star ? Math.min(length, arc) / 2 : width;
  const sy = star ? Math.min(length, arc) / 2 : length;
  const out: MotifPlacement[] = [];
  for (let i = 0; i < layer.count; i++) {
    // angle measured from +Y (top), going clockwise
    const theta = rot0 + (i / layer.count) * Math.PI * 2;
    out.push({
      layerId: layer.id,
      index: i,
      x: Math.sin(theta) * r,
      y: Math.cos(theta) * r,
      z,
      rotation: -theta,
      sx,
      sy,
      thickness: layer.thickness,
    });
  }
  return out;
}

/** Sample n points evenly by perimeter along a closed polygon. */
export function samplePerimeter(poly: Vec2[], n: number): Vec2[] {
  const segs: number[] = [];
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push(d);
    total += d;
  }
  const out: Vec2[] = [];
  for (let j = 0; j < n; j++) {
    let target = (j / n) * total;
    let i = 0;
    while (i < segs.length - 1 && target > segs[i]) {
      target -= segs[i];
      i++;
    }
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const t = segs[i] > 0 ? target / segs[i] : 0;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

export function transformPoint(p: Vec2, m: MotifPlacement): Vec2 {
  const x = p[0] * m.sx;
  const y = p[1] * m.sy;
  const c = Math.cos(m.rotation);
  const s = Math.sin(m.rotation);
  return [m.x + x * c - y * s, m.y + x * s + y * c];
}

export interface BulbInstance {
  /** stable id `${layerId}:${motifIndex}:${bulbIndex}` */
  id: string;
  layerId: string;
  groupId: string;
  motifIndex: number;
  bulbIndex: number;
  /** motif count in this layer (segments around the circle) */
  segmentCount: number;
  /** index within the group's bulb list */
  groupIndex: number;
  groupSize: number;
  /** angle around the parol, 0 at top, increasing clockwise, normalised to [0,1) */
  angleNorm: number;
  /** distance from the parol centre / parol radius (0 centre … ~1 rim) */
  radiusNorm: number;
  position: Vec3;
}

export interface BulbGroup {
  id: string;
  layerId: string;
  start: number; // index into the flat bulb array
  count: number;
  segmentCount: number;
}

export interface BulbLayout {
  bulbs: BulbInstance[];
  groups: BulbGroup[];
  groupById: Map<string, BulbGroup>;
}

/** Inset of bulb ring relative to motif outline so bulbs sit on the panel. */
const BULB_INSET = 0.86;
/** gap in front of the front face */
const BULB_LIFT = 0.035;

/** Generate every bulb anchor of a parol. Pure & deterministic: same geometry => same ids & positions. */
export function generateBulbs(g: ParolGeometry): BulbLayout {
  const bulbs: BulbInstance[] = [];
  const groups: BulbGroup[] = [];
  const R = g.radius;
  for (const layer of g.layers) {
    const start = bulbs.length;
    const placements = placeMotifs(g, layer);
    const frontZ = layerZ(g, layer) + (layer.motif === 'ring' ? layer.thickness * sizeFactor(g) * 0.5 : layer.thickness) + BULB_LIFT;
    const outline = motifOutline(layer.motif);
    for (const m of placements) {
      let pts: Vec2[];
      if (layer.motif === 'ring') {
        pts = [];
        const r = m.sx / 2;
        for (let i = 0; i < layer.bulbsPerMotif; i++) {
          const a = (layer.rotationDeg ?? 0) * (Math.PI / 180) + (i / layer.bulbsPerMotif) * Math.PI * 2;
          pts.push([Math.sin(a) * r, Math.cos(a) * r]);
        }
      } else {
        const local = samplePerimeter(outline, layer.bulbsPerMotif).map(([x, y]) => [x * BULB_INSET, y * BULB_INSET] as Vec2);
        pts = local.map((p) => transformPoint(p, m));
      }
      pts.forEach(([x, y], bi) => {
        const ang = Math.atan2(x, y); // 0 at +Y, clockwise positive
        bulbs.push({
          id: `${layer.id}:${m.index}:${bi}`,
          layerId: layer.id,
          groupId: layer.id,
          motifIndex: m.index,
          bulbIndex: bi,
          segmentCount: placements.length,
          groupIndex: 0,
          groupSize: 0,
          angleNorm: ((ang / (Math.PI * 2)) % 1 + 1) % 1,
          radiusNorm: Math.hypot(x, y) / R,
          position: [round(x), round(y), round(frontZ)],
        });
      });
    }
    const count = bulbs.length - start;
    for (let i = start; i < bulbs.length; i++) {
      bulbs[i].groupIndex = i - start;
      bulbs[i].groupSize = count;
    }
    groups.push({ id: layer.id, layerId: layer.id, start, count, segmentCount: placements.length });
  }
  return { bulbs, groups, groupById: new Map(groups.map((gr) => [gr.id, gr])) };
}

function round(v: number) {
  return Math.round(v * 1e5) / 1e5;
}

export function totalBulbCount(g: ParolGeometry) {
  return g.layers.reduce((s, l) => s + (l.motif === 'ring' ? l.bulbsPerMotif : l.count * l.bulbsPerMotif), 0);
}

/** Z range occupied by the parol (front ornaments to rear frame); used by tests and camera fit. */
export function depthExtent(g: ParolGeometry) {
  const k = sizeFactor(g);
  let minZ = -g.frameDepth - 0.1; // rear frame
  let maxZ = 0;
  for (const l of g.layers) {
    const z = layerZ(g, l);
    minZ = Math.min(minZ, z - (l.motif === 'ring' ? l.thickness * k * 0.5 : 0));
    maxZ = Math.max(maxZ, z + (l.motif === 'ring' ? l.thickness * k * 0.5 : l.thickness));
  }
  return { minZ, maxZ, depth: maxZ - minZ };
}

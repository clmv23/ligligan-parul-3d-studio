import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { generateBulbs, placeMotifs, depthExtent, totalBulbCount } from '../domain/geometry';
import { TEMPLATES, getTemplate } from '../domain/templates';
import { buildParol, measureBuild } from '../scene/builders';
import type { ParolGeometry } from '../domain/schema';

const classic = () => JSON.parse(JSON.stringify(getTemplate('classic-giant').geometry)) as ParolGeometry;

describe('3D parol geometry', () => {
  it('builds real meshes with meaningful depth along Z (not a flat plane)', () => {
    const build = buildParol(classic());
    const box = measureBuild(build);
    const size = box.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(7.5); // ~2 * radius
    expect(size.y).toBeGreaterThan(7.5);
    // front ornaments to rear frame: at least ~0.9 world units of real depth
    expect(size.z).toBeGreaterThan(0.9);
    build.dispose();
  });

  it('has a rear frame, back panel, struts, mounts and one group per layer', () => {
    const build = buildParol(classic());
    const names: string[] = [];
    build.root.traverse((o) => o.name && names.push(o.name));
    for (const n of ['RearFrame', 'BackPanel', 'RearRim', 'Struts', 'Mounts', 'Bulbs']) expect(names).toContain(n);
    for (const id of ['center-star', 'inner-petals', 'middle-ring', 'outer-petals', 'outer-ring']) expect(names).toContain(`Layer:${id}`);
    const back = build.root.getObjectByName('BackPanel') as THREE.Mesh;
    expect(back.position.z).toBeLessThan(-0.2); // behind the ornaments
    expect((back.material as THREE.Material).side).toBe(THREE.DoubleSide); // visible from the back
    build.dispose();
  });

  it('layers sit at separated Z depths and each motif is extruded with thickness', () => {
    const g = classic();
    const build = buildParol(g);
    const zs = g.layers.map((l) => {
      const lo = build.layers.get(l.id)!;
      const box = new THREE.Box3();
      for (const m of lo.meshes) {
        const im = m as THREE.InstancedMesh;
        if (im.isInstancedMesh) {
          const mat = new THREE.Matrix4();
          for (let i = 0; i < im.count; i++) {
            im.getMatrixAt(i, mat);
            box.union(im.geometry.boundingBox!.clone().applyMatrix4(mat));
          }
        } else {
          box.expandByObject(m);
        }
      }
      return box;
    });
    // every layer has real thickness
    zs.forEach((b) => expect(b.max.z - b.min.z).toBeGreaterThan(0.05));
    // centre star is in front of the outer ring by more than half a unit
    expect(zs[0].max.z - zs[4].max.z).toBeGreaterThan(0.5);
    build.dispose();
  });

  it('changing a layer depthZ from 0.1 to 0.6 moves its meshes and bulbs forward by 0.5', () => {
    const g = classic();
    g.layers[1].depthZ = 0.1;
    const a = buildParol(g);
    const g2 = classic();
    g2.layers[1].depthZ = 0.6;
    const b = buildParol(g2);
    const za = new THREE.Matrix4();
    const zb = new THREE.Matrix4();
    (a.layers.get('inner-petals')!.meshes[0] as THREE.InstancedMesh).getMatrixAt(0, za);
    (b.layers.get('inner-petals')!.meshes[0] as THREE.InstancedMesh).getMatrixAt(0, zb);
    const pa = new THREE.Vector3().setFromMatrixPosition(za);
    const pb = new THREE.Vector3().setFromMatrixPosition(zb);
    expect(pb.z - pa.z).toBeCloseTo(0.5, 5);
    const bulbA = a.layout.bulbs.find((x) => x.layerId === 'inner-petals')!;
    const bulbB = b.layout.bulbs.find((x) => x.layerId === 'inner-petals')!;
    expect(bulbB.position[2] - bulbA.position[2]).toBeCloseTo(0.5, 4);
    a.dispose();
    b.dispose();
  });

  it('depth scale multiplies the whole layer spacing', () => {
    const g = classic();
    const d1 = depthExtent(g).depth;
    g.depthScale = 2;
    expect(depthExtent(g).depth).toBeGreaterThan(d1 * 1.4);
  });

  it('motif count changes placements deterministically and evenly around the circle', () => {
    const g = classic();
    g.layers[1].count = 14;
    const p = placeMotifs(g, g.layers[1]);
    expect(p).toHaveLength(14);
    const r = p.map((m) => Math.hypot(m.x, m.y));
    r.forEach((v) => expect(v).toBeCloseTo(1.3, 5));
    expect(placeMotifs(g, g.layers[1])).toEqual(p);
  });

  it('generates stable bulb ids that are identical for identical geometry', () => {
    const a = generateBulbs(classic());
    const b = generateBulbs(classic());
    expect(a.bulbs.map((x) => x.id)).toEqual(b.bulbs.map((x) => x.id));
    expect(a.bulbs.map((x) => x.position)).toEqual(b.bulbs.map((x) => x.position));
    expect(new Set(a.bulbs.map((x) => x.id)).size).toBe(a.bulbs.length);
    expect(a.bulbs[0].id).toBe('center-star:0:0');
    expect(a.bulbs.length).toBe(totalBulbCount(classic()));
  });

  it('maps bulbs to the right groups with contiguous index ranges', () => {
    const g = classic();
    const layout = generateBulbs(g);
    for (const layer of g.layers) {
      const grp = layout.groupById.get(layer.id)!;
      const expected = layer.motif === 'ring' ? layer.bulbsPerMotif : layer.count * layer.bulbsPerMotif;
      expect(grp.count).toBe(expected);
      for (let i = grp.start; i < grp.start + grp.count; i++) expect(layout.bulbs[i].groupId).toBe(layer.id);
    }
    expect(layout.groupById.get('center-star')!.count).toBe(22);
    expect(layout.groupById.get('middle-ring')!.count).toBe(160);
    expect(layout.groupById.get('outer-ring')!.count).toBe(76);
  });

  it('templates are visually distinct (different motifs/counts/colours)', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(3);
    const sigs = TEMPLATES.map((t) => t.geometry.layers.map((l) => `${l.motif}${l.count}${l.panelColor}`).join('|'));
    expect(new Set(sigs).size).toBe(TEMPLATES.length);
  });

  it('hiding a layer hides its real 3D group only', () => {
    const g = classic();
    g.layers[2].visible = false;
    const b = buildParol(g);
    expect(b.layers.get('middle-ring')!.group.visible).toBe(false);
    expect(b.layers.get('inner-petals')!.group.visible).toBe(true);
    b.dispose();
  });
});

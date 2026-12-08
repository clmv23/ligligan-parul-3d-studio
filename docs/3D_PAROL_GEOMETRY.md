# Real 3D parol geometry specification

## Core principle
Do NOT fake 3D by rotating a single sprite/image plane. Geometric models have X/Y radial shape plus Z thickness: front ornamental surfaces, back surfaces, side thickness, ring/spoke structural supports, separated layers, and individually addressable bulb positions.

## World coordinates
- Parol center at (0, 0, 0), vertical disc in XY; positive Z points toward main Front camera.
- Normalized base radius 3-5 world units, model center raised above ground on support structure.
- Radius of layers and spacing should be editable; use actual mesh transforms.
- Front view looks at XY face; side view displays difference between front ornament depth and rear frame; back view shows support and back panels (not an invisible plane).

## Recommended hierarchy
```
ParolRoot
  RearFrame (thick tubes/struts, back supports)
  OuterRim (torus / low-poly ring + radial structural spokes)
  LayerOuter (motif meshes, colored panels, decorative bulbs)
  LayerMiddle (motifs and bulbs at another Z-depth)
  LayerInner (motifs and bulbs at another Z-depth)
  CenterStar (extruded five- or eight-point star + bulbs)
  Mounts (support feet and mounting beams, subtle but visible)
  FixtureMarkers (editor-only selection helpers)
```

## Procedural shape primitives
- `extrudePolygon(points, depth, bevel)` for stars/diamonds/kites; capped bevel and low polygon count.
- `radialMotif(count, startAngle, radius, motifFactory)` places repeated petals or diamonds around circle.
- `TubeGeometry` or low-poly cylinders for support spokes; custom ring geometry / TorusGeometry for rim.
- `ExtrudeGeometry` for tapered panels that retain visible sides in Side view; use double-sided or dedicated back face where appropriate.
- Keep geometry procedural and parametrically editable; reuse materials/meshes.
- Bulb anchors generated from pattern configuration (ring radius, segment index, local offset) and given stable deterministic IDs.

## Layer example
| ID | motif | count | radius | depthZ | intent |
| --- | --- | ---: | ---: | ---: | --- |
| center | star5 | 1 | 0.0 | 0.55 | dimensional main star |
| inner-petals | petal | 12 | 1.0 | 0.38 | colorful petals |
| middle-ring | diamond | 16 | 2.0 | 0.18 | ring of angular ornaments |
| outer-petals | kite | 18 | 3.0 | 0.03 | outer decorative edge |
| outer-ring | ring | 1 | 3.8 | -0.1 | outer rim bulbs |

(The values above are prototype normalized dimensions, not measurements of a traditional lantern.)

## User editing
- Raycast select single layer/group or a panel. Hover shows outline with visible textual name; no destructive click.
- Editing motifCount reconstructs group geometry and bulb anchor mapping deterministically; selected layer remains selected if possible.
- Changing depth changes actual Z positions of group meshes. Compare Side and Front. Hide, isolate and opacity must affect real objects, not just UI counters.
- Color and brightness updates change materials/instance colors on actual bulb geometry.
- Undo/redo captures editing actions (not every animation frame).

## Bulbs and lighting rendering
- Target hundreds to a few thousand bulbs with `THREE.InstancedMesh` / shared geometries and materials; update instance colors and scale/emission from deterministic evaluation.
- Avoid one PointLight per bulb. Use emissive shader/material and an optional limited post-process bloom effect on desktop.
- Bulb identities should remain stable across rebuilds: `${layerId}:${motifIndex}:${bulbIndex}`.
- If count changes, reconcile or remap sequences based on group+segment targeting; communicate lost specific indices.
- During preview, animation evaluation may update per-bulb brightness/color at each frame using memoized geometry and batched updates.
- Provide preview quality options, adapt devicePixelRatio, reduce instance count and disable costly bloom on low-powered/mobile devices.

## Performance guardrails
- No remote massive GLTF required for the MVP. Procedurally model all required materials/shapes.
- Manage GPU buffers/material disposal on rebuild and component unmount; ensure no render-loop React state updates for every bulb.
- Pause the render/animation loop when the tab is hidden, but resume at correct playhead/time.
- Scene uses no real physically accurate electrical calculations; frame is decorative representation, not build instructions.

## Verification
1. Front view has distinct star/petal/ring motifs and bulbs.
2. Side shows visible layer separation and extrusion. Back shows supports; no disappearance.
3. Isolating an inner layer leaves its actual 3D geometry visible, others hidden.
4. Changing selected layer offset from 0.1 to 0.6 visibly shifts it along the depth axis.
5. A single timeline group changes exactly the targeted bulb instances while other groups behave per their own tracks.

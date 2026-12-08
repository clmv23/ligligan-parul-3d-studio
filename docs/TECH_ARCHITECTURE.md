# Recommended technical architecture

## Stack
- Node.js LTS, Vite, React, TypeScript.
- three, @react-three/fiber, @react-three/drei; optional lightweight state library such as Zustand.
- UI CSS Modules/Tailwind or simple plain CSS; no large heavyweight UI framework necessary.
- vitest for pure geometry and timeline tests, optionally @testing-library/react and Playwright if available.
- Client-only static output (`npm run build` -> `dist/`). No backend, serverless functions, secret API keys, cloud database, logging SDK or paid package in runtime.

## Suggested tree (create these during implementation)
```
src/
  app/App.tsx
  components/TopBar.tsx
  components/SidePanel.tsx
  components/TimelineEditor.tsx
  components/ProjectGallery.tsx
  components/OnboardingTutorial.tsx
  scene/ParolCanvas.tsx
  scene/ParolGeometry.tsx
  scene/LightInstances.tsx
  scene/FestivalEnvironment.tsx
  domain/schema.ts
  domain/geometry.ts
  domain/effects.ts
  domain/sequenceEvaluator.ts
  domain/projectState.ts
  persistence/localProjects.ts
  persistence/importExport.ts
  audio/localAudio.ts
  tests/geometry.test.ts
  tests/sequenceEvaluator.test.ts
  tests/projectPersistence.test.ts
public/
  (only optimized, properly licensed assets as needed)
```

## Domain objects
- `ParolProject` with versioned document schema.
- `Layer` with `id`, `motif`, `count`, `radius`, `depthZ`, `thickness`, `colors`, `bulbCountPerMotif`.
- `BulbInstance` with stable ID, layer ID, group ID, radius, segmentIndex, angle, position, baseColor.
- `Show` with tracks/events and `evaluate(show,t)` pure deterministic function.
- `ProjectStore` separates dirty/app editing state from playhead/fast render state.

## Critical logic separation
- Geometry generation and bulb metadata deterministic, pure where possible.
- Animation output computed in domain logic, then applied to instanced meshes at render time. Do not re-render entire React tree for thousands of bulbs every frame.
- Model and timeline select by stable IDs, not raw three.js references serialized to JSON.
- Need to handle disposal and pointer hit testing; set pixel ratio cap for mobile.
- Keep preset data JSON open and editable by non-coders, and verify against schema before loading.

## Routing and Vercel
- A single-screen app with modal/settings and hash route or SPA fallback requires no server route.
- If BrowserRouter/deep routes are used, include a Vercel SPA rewrite (see examples/vercel.json) and test direct URL refresh.
- Vercel supports Vite static websites. Avoid server runtime mode and any SSR adapter requiring functions.

## Debugging
- Add `?debug=1` optionally to show active bulb count/draw calls/time/frame FPS locally; no analytics required.
- In dev mode, log validated schema errors and missing group mappings. In production, show graceful error UI.

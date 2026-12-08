# Phased implementation - working vertical slices, no fake features

## Phase 0: Create foundation
- Read full brief and inspect images.
- Initialize Vite React TypeScript; add Three.js/R3F dependency, CSS and tests.
- Build dark navy shell with responsive top bar/side panel/viewer placeholder **only as a temporary milestone**; replace placeholder with real 3D quickly.
- Confirm local development server and production build.

## Phase 1: A real 3D parol
- Implement parametric giant circle with a thick rim, spokes, back structure, layered star/petal panel geometry and real bulbs.
- Expose orbit/pan/zoom and Front/Side/Back camera presets. Test side depth and back visibility.
- Add Build slider for tier depth and motif count, and a group editor that actually updates geometry.
- Complete one working save-to-browser and reload loop.

## Phase 2: Design and presets
- Load 3 sample templates and their user-editable materials/color palettes.
- Add selectable layers/groups; hide/isolate, reorder, change motif and thickness; undo/redo.
- Tune instance performance, desktop/mobile layout and accessible controls.

## Phase 3: Genuine lighting engine and sequencer
- Implement pure `evaluateShow()` with tests.
- Group bulbs by inner/outer rings and segments with stable IDs.
- Implement timeline event add/edit/remove, scrub, play/stop/loop, intensity/color, 7 effects.
- Verify that different tracks control different real 3D bulbs and timeline scrubbing is deterministic.

## Phase 4: Personalization and festival show
- Day/Night/Festival preview, full-screen preview, low-motion mode.
- Local music selection and manual BPM sync; correct user gesture and audio file lifetime.
- Add default 12s sample show and manual beat grids. Verify local audio never uploads.
- PNG screenshot, JSON import/export and project gallery.

## Phase 5: Learning, polish and deployment
- Short guided First Parol tutorial and help, responsive mobile controls.
- Cross-browser smoke test, invalid JSON import test, FPS tuning and WebGL fallback.
- `npm run test`, `npm run build`, `npm run preview` and Vercel settings.
- Provide user a concise implementation report: completed, simulated, deferred and exact deployment steps.

## Minimum viable acceptance if constrained
Must have actual editable layered 3D giant parol, meaningful front/side/back, at least three editable presets, animated instanced bulbs with two fully editable independent tracks, functional play/pause/scrub, Day/Night, local save/reload and JSON export/import. Other advanced effects can be phased in after this first complete interactive slice. DO NOT claim advanced features complete if only their buttons exist.

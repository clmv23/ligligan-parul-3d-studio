# Acceptance checklist and test matrix

Mark [x] only after the actual implementation passes. Images are not implementation proof.

## Core 3D
- [ ] The generated viewer contains actual three-dimensional mesh depth (not a single image/plane).
- [ ] Front camera, Side camera, Back camera all show a consistent object; Side reveals tier separation and thickness; Back reveals structural support.
- [ ] Mouse drag + scroll and touch drag/pinch work for orbit/zoom; Reset returns to reproducible view.
- [ ] Edit selected layer's depth, radius, count, motif type and palette; 3D changes and persists after reload.
- [ ] Hide/isolate/lock per layer works. Undo/redo handles editing.
- [ ] No missing asset causes a white/black blank canvas; WebGL-off message is understandable.

## Lighting and animation
- [ ] 3 distinct presets produce different geometry and light patterns.
- [ ] At least 2 tracks address different target groups; their events illuminate correct bulb instances only.
- [ ] Timeline event add/drag/edit/delete reflected in 3D playback; numeric alternative works on mobile.
- [ ] Play/Pause/Stop/Scrub/Loop and 1x/2x speed behave as labeled.
- [ ] Chase moves group-by-group, Pulse visibly varies brightness, Ripple changes radial selection, Spiral uses ring+angle phase.
- [ ] At fixed time values output is identical independent of prior playback (pure evaluator).
- [ ] Reduced motion and gentle default show prevents intense involuntary flashes.
- [ ] Instanced rendering used for many repeated bulbs, not unbounded real light count.

## File handling
- [ ] Create -> Save locally -> Reload page -> Open same design -> 3D and timeline are unchanged.
- [ ] Export JSON and import into a new project preserves important geometry, colors and show data.
- [ ] Invalid version, invalid JSON and maliciously huge field produce safe error with no execution.
- [ ] PNG preview exports actual current scene with matching colors, no hidden UI artifacts.
- [ ] Local audio filename metadata is displayed, audio bytes never remotely uploaded; remove/reload revokes and requires reselect.

## Responsive and usability
- [ ] Desktop ~1440px: 3D model dominates; editors visible; timeline doesn't cover main model.
- [ ] Mobile ~390px: major actions and selected panel reachable; no clipped buttons or unusable precision dragging.
- [ ] Keyboard focus, text labels, reduced-motion choice, contrast and touch targets meet spec.

## Hosting / economics
- [ ] `npm install` succeeds in clean folder.
- [ ] `npm run test` passes (tests created by implementation).
- [ ] `npm run build` passes and creates `dist/`.
- [ ] `npm run preview` loads functional 3D viewer and tools.
- [ ] Production deploy to Vercel recognizes Vite and serves static files, no runtime paid APIs/server functions.
- [ ] Direct refresh on an app path works (if using BrowserRouter), assets/canvas load.
- [ ] Asset bundle size inspected and reduced where needed; transparent monthly Vercel Hobby limitations stated.

## Suggested unit tests
1. `evaluateShow(show, t)` same inputs same values, no mutation.
2. Group isolation and muted track only affect intended bulbs.
3. Loop at duration returns initial frame; nonloop stops.
4. Bulb generation stable IDs for same geometry seed.
5. Layer depth changes mesh positions; mirrored back panel exists.
6. Input schema validation rejects negative durations, extreme bulb counts, unknown effect IDs and untrusted file content.

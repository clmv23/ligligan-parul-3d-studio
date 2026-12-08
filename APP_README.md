# Ligligan Parul 3D Studio: the app

An independent, browser-only studio for designing a dimensional giant parol and animating its lights, inspired by the giant lantern artistry of San Fernando, Pampanga. Not an official festival product.

## Run locally (Windows / macOS / Linux, Node 20+)
```
npm install
npm run dev          # http://localhost:5173
npm run test         # unit tests (vitest)
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ at http://localhost:4173
npm run test:e2e     # browser tests against the preview build (uses installed Chrome; run `npm run build` first)
```
Add `?debug=1` to the URL for an FPS / draw-call / bulb-count overlay.

## Code map
- `src/domain/`: pure, tested logic. `schema.ts` (types + import validation), `geometry.ts` (motif placement, stable bulb IDs), `effects.ts` (7 effects), `sequenceEvaluator.ts` (deterministic `evaluateShow`, loop/scrub/audio-time math), `templates.ts` (seeds from `sample_data/`).
- `src/scene/`: three.js / R3F. `builders.ts` builds the layered meshes (rear frame, struts, extruded motifs, instanced bulbs). `ParolModel.tsx` applies the evaluator output every frame.
- `src/state/`: zustand editing store with undo/redo; `transport.ts` is the playhead clock (local clock or local audio time).
- `src/persistence/`: IndexedDB projects + JSON import/export.
- `src/components/`: UI panels, timeline editor, modals, tutorial.
- `src/tests/`: unit tests. `e2e/`: Playwright tests.

## Deploy to Vercel (free Hobby tier, personal/non-commercial use, within its limits)
1. Put this folder in a Git repo (the `.gitignore` excludes `node_modules`, `dist` and media files) and push it to GitHub/GitLab/Bitbucket.
2. In Vercel, go to Add New → Project and import the repo.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: **`dist`**. Install command: `npm install`.
4. Don't add environment variables; none are needed.
5. Deploy. Then open the URL in a fresh browser on desktop and phone, and refresh on a sub-path such as `/x/y` (`vercel.json` rewrites everything to `index.html`).

There's no server, database, account, API key or paid service. Check Vercel's current Hobby limits before sharing widely.

## Data & privacy
Projects are saved only in this browser's IndexedDB. Clearing site data or using private mode can erase them, so use **Export project (.json)** for backups. Local audio is played from an object URL and is never uploaded or saved.

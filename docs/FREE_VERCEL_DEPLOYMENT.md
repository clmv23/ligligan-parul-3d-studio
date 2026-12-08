# FREE-FIRST Vercel deployment - essential restrictions

## Requirements
Use Vite static frontend (React + TypeScript, Three.js/R3F) that builds to `dist/`, not a server app. No required login, cloud database, backend function, paid API, paid assets, dynamic image service, remote music processing or other usage-metered service. 3D rendering, animation, audio playback, exports and saves happen in the browser. This makes a zero-recurring-service-cost deployment possible for an eligible personal/noncommercial project **within current Vercel Hobby limits**.

## Important: "Free" has conditions
- Vercel Hobby is for personal/noncommercial usage; commercial projects can require a paid plan.
- Hobby has resource, usage, build and deployment limits and Vercel may change them. Heavy site traffic or very large assets can exceed allowances and affected services may be restricted.
- No automatic cross-device sync without a backend. Local browser data can be cleared; export backup JSON.
- Claude Code subscription/usage, custom purchased domain, optional external services and hardware electricity/internet are NOT included in the term "free website".
- Never promise unlimited bandwidth, unlimited hosting, free paid assets or no possible charges from optional choices.

## Deployment through GitHub / Git provider
1. Only after code exists and local tests pass, create a repository from app source, not just documentation.
2. Push the project; exclude `.env`, private music files, `node_modules`, test recordings, huge texture assets and personal material.
3. On Vercel Dashboard -> Add New Project -> Import your repo.
4. Framework preset: Vite (auto-detected); Build Command: `npm run build`; Output Directory: `dist`; Install Command: `npm install` unless lockfile justifies `npm ci`.
5. Do not add server environment variables because this app requires none.
6. Deploy and test in a new browser session on desktop and mobile, including direct refresh.
7. Only if needed for React Router deep links, put `examples/vercel.json` in project root as `vercel.json` (or choose hash routing). Confirm this doesn't interfere with static assets.

## Local verification commands after Claude writes the app
```
npm install
npm run dev
npm run test
npm run build
npm run preview
```
Then test `http://localhost:4173` or displayed preview port. Scripts do not exist until Claude scaffolds app.

## Asset/performance budget
- Generate meshes procedurally, avoid loading massive GLBs and huge photos. If using texture assets, compress and lazy-load them.
- Instanced bulbs and a few emissive materials rather than thousands of dynamic lights.
- Cap pixel ratio on mobile; optionally disable bloom. Watch WebGL draw calls and total initial JS download.
- The supplied concept pictures are design references and should NOT be used as giant runtime backgrounds unless deliberately optimized and justified.
- Keep site usable on slower connections and lower-powered phones.

## Current official guidance / references (checked Dec 8 2026)
- Vercel Hobby and eligibility: https://vercel.com/docs/plans/hobby
- Vercel pricing and noncommercial Hobby: https://vercel.com/pricing
- Vercel limits: https://vercel.com/docs/limits
- Official Vite static deployment, including Vercel: https://vite.dev/guide/static-deploy
- Vercel Vite framework guide: https://vercel.com/docs/frameworks/frontend/vite
- Three.js InstancedMesh performance: https://threejs.org/docs/pages/InstancedMesh.html
Please recheck current platform limits before deployment. Do not quote numeric caps from memory.

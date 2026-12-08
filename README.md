# Ligligan Parul 3D Studio - Claude VS Code Build Package

> **The app is now built.** See [APP_README.md](APP_README.md) for how to run, test and deploy it.

This ZIP is a complete handoff to Claude Code. It includes requirements, design references, 3D geometry plans, show/timeline technical specs, Vercel guidance and test fixtures. **The ZIP is not a built/deployed website.** Claude Code must create source code and verify the app.

## What the user will be able to do
Design a giant circular parol (inspired by San Fernando, Pampanga), inspect a truly dimensional 3D frame, edit radial patterns and bulbs, sequence animated lighting, optionally load local audio, save work to the browser, export a JSON backup or PNG preview, and play a night-festival show.

## Getting started (Windows, VS Code)
1. Download and extract the ZIP; do not edit or run it inside the compressed ZIP.
2. Open the extracted folder from VS Code > File > Open Folder.
3. Open Claude Code or your Claude coding agent for that folder.
4. Open `START_HERE_PASTE_TO_CLAUDE.txt`, copy the entire text and paste it into Claude Code.
5. Allow Claude to create the application files and install dependencies in this folder.
6. After development, run `npm install`, `npm run dev`, then `npm run test`, `npm run build`, `npm run preview`. Tests/scripts will be created by Claude during implementation.
7. Only deploy to Vercel after the production build and manual smoke tests work locally.

## Package map
- `START_HERE_PASTE_TO_CLAUDE.txt`: single starter prompt to copy.
- `CLAUDE.md`: persistent engineering constraints.
- `docs/PRODUCT_REQUIREMENTS.md`: capabilities and modules.
- `docs/3D_PAROL_GEOMETRY.md`: true 3D layered model specifications.
- `docs/LIGHTING_SEQUENCER_SPEC.md`: deterministic timeline, controls and animation math.
- `docs/UX_DESIGN_SPEC.md`: interface and responsive behavior.
- `docs/LOCAL_AUDIO_SAVE_EXPORT.md`: privacy-minded local music and storage.
- `docs/TECH_ARCHITECTURE.md`: recommended React/Three file architecture.
- `docs/IMPLEMENTATION_PHASES.md`: step-by-step build order.
- `docs/TEST_AND_ACCEPTANCE.md`: measurable acceptance cases.
- `docs/FREE_VERCEL_DEPLOYMENT.md`: zero-cost-first hosting restrictions and steps.
- `docs/CULTURE_ASSETS_AND_LICENSES.md`: cultural/asset/content guidance.
- `reference_images/`: desktop and mobile **illustrative concept pictures**, not usable meshes.
- `sample_data/`: example 3D presets, sequencer show, guided labs and tests.
- `examples/vercel.json`: optional SPA routing configuration for the finished app.

## What "free" means
The application can be designed to have no required hosting subscription for eligible personal/noncommercial Vercel Hobby use **within current limits**. Free is not unlimited or guaranteed. Running Claude Code, registering a custom domain, commercial use, external audio storage, and any optional paid services are separate considerations. No paid service is needed in the target app architecture.

## Scope honesty
Reference screenshots are AI-generated mockups and may depict nonfunctional/physically suggestive controls or details. The final interface should implement meaningful interactions rather than merely copy the images. This is an artistic simulator, not a structural engineering tool or official representation of the Giant Lantern Festival.

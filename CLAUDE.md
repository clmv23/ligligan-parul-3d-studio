# Claude Code project instructions: Ligligan Parul 3D Studio

This folder is a **build handoff**, not a finished application. The task is to create a functional, client-side, free-first Vercel-compatible website that lets users design and animate dimensional giant circular parols. Read START_HERE_PASTE_TO_CLAUDE.txt and all docs before building.

## Requirements to protect
- Real 3D (visible thickness, actual layered geometry, meaningful side/back views), interactive editing and deterministic light animation.
- Vite + React + TypeScript + React Three Fiber / Three.js; client-side static site. Never add paid APIs, DB or required account.
- Desktop and mobile, accessible controls, reduced motion, lightweight rendering with instanced bulbs.
- Offline/local save and explicit JSON backup. Local music stays on device.
- Cultural context: inspired by the artistry of San Fernando, Pampanga; not official and no claim to replicate a specific artist's festival entry.
- Don't declare a feature working until it can be demonstrated or verified by tests.

## Build quality
- Add scripts for `dev`, `build`, `preview`, `test`, and ideally `lint`.
- Use React components and typed scene/document models. Separate pure sequencer logic from 3D rendering/UI.
- Every feature visible in the design should be functional, or visibly labeled "Coming later" and excluded from pass criteria.
- Favor reversible, well-scoped edits. Preserve user work in local IndexedDB and never overwrite projects silently.
- Implement import validation, schema version checks, graceful WebGL unavailability and user-friendly errors.

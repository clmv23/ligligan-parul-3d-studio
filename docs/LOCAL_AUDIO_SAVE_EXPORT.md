# Local audio, persistence, export and privacy

## Data lives on device
The target version should run without accounts and cloud storage. Store project records in IndexedDB (or localStorage for modest docs) and use structured data with `schemaVersion:1`. Automatically save after a short debounce. Provide explicit Save, Duplicate, Rename, Delete with confirmation and a stable project ID.

Local save is *not* automatic cross-device sync: designs may disappear on browser storage clear/private mode or device loss. Surface a prominent `Export project (.json)` backup option.

## Example document fields
- `schemaVersion`, `id`, `title`, `createdAt`, `updatedAt`
- `geometry` + layer definitions, `palette`, `lightGroups`.
- `show` with track/event records.
- `sceneSettings` for day/night, camera preset and quality.
- Optional `localAudioMetadata` only {name,size,type,lastModified,bpm,offsetMs}; NEVER write audio bytes or file system paths into shareable JSON by default.

## JSON export/import
- Serialize typed document using a canonical schema; safe filename slugs.
- Validate every imported field (types, length, hex colors, bounded segment counts and timings), version, maximum file size; reject malformed/oversized content with message. Never evaluate arbitrary JS or execute imported fields.
- Import to a new project ID by default to avoid accidental overwrite.
- Support predictable filename e.g. `my-parol-2026-12-08.json`.

## PNG preview
- Use canvas capture to download PNG of present 3D scene after render is ready. Do not store to a server. Avoid enabling expensive `preserveDrawingBuffer` permanently if a temporary capture approach works.
- Screenshot output must show actual user-designed colors and actual show state, not concept image.

## Optional video/WebM
- Browser `canvas.captureStream` + MediaRecorder, **only if supported**; include a compatibility message and a stop button. Audio mux is optional; do not promise supported MP4 exports across browsers.
- Treat video export as post-MVP enhancement, not a hard blocker to finishing the required project.

## Local music sync
- User can select a local compatible audio file; object URL created on device and revoked on project close/change. No server upload, no user music bundled. If user refreshes the page, ask them to select file again.
- Use `<audio>` or Web Audio (subject to user gesture) and read media currentTime to drive show when sync enabled. Manual BPM and offset, tap tempo optional.
- Do not embed/download copyrighted music. Do not store user audio in web analytics or public repository.

## UX privacy notice
"Your designs are saved in this browser. Export a JSON backup to keep them or move to another device. Imported audio stays on your device and is not uploaded."

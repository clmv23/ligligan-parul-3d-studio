# Lighting sequencer: state, math, timeline, editing

## Deterministic model
The visual output must be derived from parol configuration + saved sequence + current playhead, not random timings or unrelated CSS animation. Given `(document, timeMs)`, compute exactly the same group/bulb color and brightness every time. Keep evaluation as a pure function to facilitate tests.

## Proposed show schema
- show: `durationMs` (e.g. 12000), `bpm` (e.g. 120), `beatOffsetMs`, `loop`, `tracks`.
- track: `id`, `groupId`, `label`, `enabled`, `events`.
- event: `id`, `startMs`, `durationMs`, `effect` (allOn/pulse/chase/ripple/spiral/wave/starburst), `color` hex, `intensity` 0..1, `easing`, `repeats?`, `direction?`.
- No audio binary data or external URLs in saved JSON. Track IDs must match generated bulb group IDs.

## Sampling
Implement `evaluateShow(show, groups, timeMs): Map<BulbId, {color,brightness}>` or an equivalent typed immutable result. Normalize scrub time to `[0,durationMs]`; on playback loop wrap with modulus if enabled, else stop at end. On each frame advance a single playhead clock, then evaluate tracks.
- At event start, compute local normalized time `u = (t-start)/duration` in [0,1].
- All-On sets brightness constant; Pulse may be a smooth sine/squared-sine envelope; Chase lights a moving segment window and dims others; Spiral uses angular+radius phase; Ripple uses ring distance from center; Wave uses angular phase; Starburst illuminates repeated radial spokes in outward succession. Make math transparent in code comments.
- Apply effect to actual generated bulb IDs using segment/ring metadata; no hardcoded one-size random delays.
- Multiple simultaneous events on SAME group need an explicit deterministic compositing rule (e.g. latest event on track wins or max intensity with color priority); document and test it.
- Group mute/solo and layer visibility are distinct concepts. Muted audio/track doesn't delete design.
- No interval-triggered state races: derive from `performance.now()` or `audio.currentTime` and replay current state. React UI update at a lower rate if necessary; WebGL updates in a render loop.

## Timeline editor UX
- Visually editable blocks: click block selects, drag moves, handles resize; give numeric start/duration inputs for precision, keyboard and touch accessibility.
- Add/Delete/Duplicate track event, Set Color, Select Effect, Change Intensity, Loop, Play/Pause/Stop, Scrub, Set BPM, Set Duration, Speed 0.5x/1x/1.5x/2x.
- Undo/redo for edits; playback is not an undoable edit. Event blocks snap to optional beat grid.
- Playhead can be scrubbed without playing. Mark time in seconds and label active tracks.
- Maintain one 12-second demo show, plus an editable simplified preset.

## Music sync scope
- Select file locally via `<input type=file accept=audio/*>`; derive timeline position from local `audio.currentTime` when sync enabled, set manual BPM and offset. The user must click Play due to autoplay policy.
- No automatic beat detection required for MVP. Do not falsely claim smart BPM extraction or upload audio.
- Show "Audio loaded locally" and separate sync toggle; if no audio, sequencer uses local clock and still works.
- If the audio cannot decode, show error without breaking core sequencer.

## Sample timelines expected
- 0-3s: center pulses warm gold, inner petals pink.
- 3-6s: middle ring cyan chase, outer petals gold wave.
- 6-9s: outer ring violet ripple, inner petals magenta pulse.
- 9-12s: all-on finale, gradually fade in last second (avoid aggressive flashing).

## Tests
- Sample same show at 2000ms twice -> same bulbs on/color.
- At 0ms and 11999ms validate expected active events/track states.
- At 12000ms loop on -> 0ms; loop off -> stopped final state.
- Mute only `outer-ring` -> others unchanged, group output off.
- Scrub to 5500ms -> visible correct middle-ring chase segment independent of prior playback history.
- Edit event to 2500ms start -> timeline & preview recalculate, export/import retains edit.
- On audio sync, scrubbing local audio by 2s reflects corresponding shifted visual frame.

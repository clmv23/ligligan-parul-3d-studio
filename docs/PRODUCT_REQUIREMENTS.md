# Product requirements and user experience

## Purpose and audience
A browser-based, creative, educational 3D giant-lantern/parol studio inspired by the craft of San Fernando, Pampanga. Audience: students, families, designers, and enthusiasts who wish to try creating layered parol patterns and choreographed light shows. Focus: joy of making, not monetization.

## The five core modes

### 1. BUILD - create a dimensional parol
- Start with 5-point star, circular giant, petal bloom, or sunburst starter structures; **circular giant** is the flagship.
- Choose radius (e.g. normalized 0.8-1.5), frame thickness, star/petal/ring segment counts, number of physical tiers, and depth spacing.
- Add/remove/reorder radial geometry layers, bounded to avoid self-intersections. Adjustable spokes, rim and back support.
- Select parts with raycasting; edit properties in clear panel; allow hide/isolate/lock per layer. Undo/redo.
- Camera orbit, pan, zoom, Front/Side/Back snapshots; realistic dimensional silhouette from all angles.

### 2. DESIGN - patterns and materials
- Start with 3+ editable presets, including Classic Circular, Bloom, and Spiral.
- Change colors of groups and panels, metal frame color, decorative surfaces and bulb colors.
- Expose motif types (star, kite/petal, diamond, fan/sunray), multiplicity, rotation, offset and scaling.
- Symmetry toggle and segment selection. Applying color updates related instances in the 3D viewport.

### 3. LIGHTS - illuminate parts
- Organize bulbs into logical track-target groups such as center, petals and rings. Each group has label, color palette, brightness, visibility and number of bulbs.
- Toggle lights on/off manually; editable group color, brightness and optional glow strength.
- Use emissive materials/instanced geometry for visual light; avoid actual PointLight per bulb.
- Support accessible design with text indicators independent of color.

### 4. ANIMATE - timeline and show editor
- Multiple parallel group-targeted tracks in a timeline; create/move/resize/delete editable events. Steps at 12-second defaults and customizable duration. Time ruler with playhead.
- Play, pause, stop, scrub, loop, speed, BPM, beat offset and adjustable easing.
- Built-in patterns: Chase, Pulse, Ripple, Spiral, Starburst, Wave and All-On.
- Group-by-group timeline must change physical visible bulbs, not just a dashboard status.
- Preset show from sample_data must run deterministically and remain editable.

### 5. PREVIEW - festival experience
- Toggle a bright daylight workshop and dramatic night/festival setting. Include a simple dark environment, ground, distant decorative lights/sky.
- Fullscreen viewer and reduced chrome/controls in preview.
- Live performance from timeline with optional local audio, camera orbit and a pause button.
- Screenshot PNG and editable project JSON exports. Optional WebM video only after reliable primary features.

## Secondary screens
- Home / Project Gallery: local saved designs, create new, duplicate, rename, delete with confirmation, import JSON.
- First Parol Tutorial: 5 interactive steps: choose giant circle, add inner petals, color two groups, create a chase, preview and save.
- Help and Shortcuts: camera controls, timeline controls, local storage caveat, privacy notice.

## Accessibility / responsive
- Minimum touch targets ~44px, readable scalable type, semantic buttons and visible focus styles.
- Non-drag controls for editing numeric properties; keyboard alternatives for time blocks and group switching; labels on sliders.
- Respect `prefers-reduced-motion`: default show paused, gentle transitions and no strobing.
- Cap effective brightness changes and avoid intense full-screen flashing; optional speed/intensity limits and a clearly visible Pause.
- Mobile: single large viewport, tabbed tool drawers; timeline can collapse into group lists and step editor without horizontal precision dragging. Orientation changes should not destroy state.

## Explicit NON-goals for first release
- Multiplayer, shared accounts, user-uploaded public gallery, monetization, paid subscriptions, cloud rendering, generative AI, official festival branding.
- Actual load-bearing structures, electrical wiring instructions or safety engineering: this is a creative visual simulator.
- Direct physical reproduction of a real festival entry without rights or attribution.

## Success definition
User can create or load one 3D parol, rotate it to a true side/back view showing physical layer depth, change its motif or color, author several real lighting events, preview the light show, save, refresh, reload it and export/import a portable design JSON; all core paths work on desktop and a phone.

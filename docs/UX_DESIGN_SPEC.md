# Design brief / interface specification

## Visual references
Inspect `reference_images/desktop_parol_studio.png` and `mobile_parol_studio.png` as the aesthetic starting point. They are AI-generated concept images and do not supply meshes, working controls, or reliable cultural/historical facts. Where screenshot UI is crowded or contradictory, prioritize clarity, responsiveness and functional controls.

## Brand and visual direction
Working title: **Ligligan Parul 3D Studio**; subtitle "Create, design and animate your giant lantern". Color style: deep midnight/navy/purple background, luminous jewel tones gold/pink/cyan/orange, restrained neon outlines, accessible text sizes and high-contrast controls. This is culturally inspired, not officially affiliated with organizers.

## Desktop layout
- App bar: logo/title, Build / Design / Lights / Animate / Preview, Help/Settings.
- Left ~22%: scrollable context editor for shape, layers, motif templates, colors, selection and group settings.
- Middle ~50%: **largest area** true 3D viewer; floating Front/Side/Back and Rotate/Zoom/Reset, day/night, selected part label. Visible show action.
- Right ~28%: light group inspector and timeline; when Animate tab active show timeline with controls and multi-track lanes.
- Bottom: project title, local save status, design template thumbnails, Save, Export JSON/PNG, Festival Preview. Avoid duplicating controls if no space.
- The background environment is dark and atmospheric but MUST NOT obscure geometry. Render unlit/low-lit shapes legibly.

## Mobile layout
- Top bar with short title, hamburger navigation, Save.
- Tabs Build / Design / Lights / Show to display one control section at a time.
- 3D viewer takes most of screen above fold with orbit/touch instructions, Reset and Fullscreen.
- Timeline condensed to vertically stacked tracks and simple per-event numeric controls; don't require tiny drag handles.
- Export and playback reachable with thumb-friendly controls; respect reduced-motion and accessibility settings.

## Screen microinteractions
- Selection highlights actual mesh and updates details; property slider changes visibly in scene immediately.
- A light group selected on timeline highlights bulbs on 3D model without overriding their running output.
- Hover tooltips/short help text teach what each effect does.
- Dirty-state indicator: "Unsaved changes" vs "Saved locally". Confirm before deleting projects.
- When no WebGL, explain browser/GPU limitation and provide static preview or helpful error, not blank screen.
- Loading design/failed audio/screenshot errors produce non-technical human-readable feedback.

## Accessibility and sensible defaults
- Always provide accessible names on icon-only buttons, keyboard navigation and visible focus.
- Use status icon + text not red/green alone. Toggle a high-contrast mode, reduced motion, and reduced flash intensity.
- Day/Night defaults Night, but preserve user preference. Never autoplay an intense flashing festival show on page load.
- Avoid mandatory account registration, external storage or distracting paywall UI.

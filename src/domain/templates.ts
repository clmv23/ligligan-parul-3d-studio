/**
 * Built-in templates and shows, seeded from /sample_data so non-coders can edit
 * them as plain JSON. Every fixture goes through the same validator as imports.
 */
import presetDesigns from '../../sample_data/preset_designs.json';
import sampleShow from '../../sample_data/sample_show_12s.json';
import demoProject from '../../sample_data/demo_project.json';
import {
  validateProject,
  validateShow,
  type ParolGeometry,
  type ParolProject,
  type SceneSettings,
  type Show,
  type Track,
  SCHEMA_VERSION,
} from './schema';

export interface Template {
  id: string;
  title: string;
  description: string;
  geometry: ParolGeometry;
  sceneSettings: SceneSettings;
}

interface RawPreset {
  id: string;
  title: string;
  description: string;
  geometry: unknown;
  sceneSettings: unknown;
}

export const SAMPLE_SHOW: Show = validateShow(sampleShow);

/** Validate a preset by wrapping it in a throw-away project document. */
function toTemplate(raw: RawPreset): Template {
  const p = validateProject({
    schemaVersion: SCHEMA_VERSION,
    id: raw.id,
    title: raw.title,
    createdAt: '2026-12-08T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    geometry: raw.geometry,
    sceneSettings: raw.sceneSettings,
    show: sampleShow,
    localAudioMetadata: null,
  });
  return { id: raw.id, title: raw.title, description: raw.description, geometry: p.geometry, sceneSettings: p.sceneSettings };
}

/** An extra original template showing star motifs on a ring. */
const STAR_FRAME: RawPreset = {
  id: 'star-frame',
  title: 'Star Frame',
  description: 'Eight-point centre star ringed by small five-point stars and a deep fan rim.',
  geometry: {
    radius: 4,
    frameDepth: 0.4,
    rimThickness: 0.14,
    depthScale: 1.2,
    frameColor: '#d9b25f',
    spokes: 8,
    layers: [
      { id: 'center-star', motif: 'star8', count: 1, radius: 0, scale: 1.25, depthZ: 0.8, thickness: 0.2, bulbsPerMotif: 32, panelColor: '#fff2b0', lightColor: '#ffe066' },
      { id: 'inner-petals', motif: 'star5', count: 8, radius: 1.75, scale: 0.75, depthZ: 0.55, thickness: 0.14, bulbsPerMotif: 15, panelColor: '#ff4f9a', lightColor: '#ff5fb0' },
      { id: 'middle-ring', motif: 'kite', count: 24, radius: 2.55, scale: 0.6, depthZ: 0.32, thickness: 0.11, bulbsPerMotif: 8, panelColor: '#2fd7ff', lightColor: '#59e8ff' },
      { id: 'outer-petals', motif: 'sunray', count: 32, radius: 3.3, scale: 0.6, depthZ: 0.12, thickness: 0.1, bulbsPerMotif: 7, panelColor: '#ffb233', lightColor: '#ffc94d' },
      { id: 'outer-ring', motif: 'ring', count: 1, radius: 3.95, scale: 1, depthZ: -0.08, thickness: 0.12, bulbsPerMotif: 96, panelColor: '#7a3cf0', lightColor: '#c38bff' },
    ],
  },
  sceneSettings: { environment: 'night', camera: 'front', quality: 'auto', reducedFlashing: true },
};

export const TEMPLATES: Template[] = [...(presetDesigns as RawPreset[]), STAR_FRAME].map(toTemplate);

export function getTemplate(id: string): Template {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

export function newId(prefix = 'p') {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 13) : Math.random().toString(36).slice(2, 15);
  return `${prefix}-${Date.now().toString(36)}-${rnd}`.replace(/[^A-Za-z0-9_-]/g, '');
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Show presets. Track ids/groupIds match template layer ids. */
export type ShowPresetId = 'festival' | 'gentle' | 'rotor' | 'empty';
export const SHOW_PRESETS: { id: ShowPresetId; title: string; description: string }[] = [
  { id: 'festival', title: 'Festival Lights (12 s sample)', description: 'The complete multitrack sample show from sample_data.' },
  { id: 'gentle', title: 'Gentle Glow', description: 'Slow waves and soft all-on. A simple show to edit.' },
  { id: 'rotor', title: 'Rotor-inspired Spin', description: 'Spirals and chases suggesting a rotating light drum (a simulation, not a historical method).' },
  { id: 'empty', title: 'Empty timeline', description: 'All tracks, no events. Start from scratch.' },
];

function tracksFor(geometry: ParolGeometry): Track[] {
  return geometry.layers.map((l) => ({ id: `track-${l.id}`, groupId: l.id, label: l.label || labelFor(l.id), enabled: true, events: [] }));
}

function labelFor(id: string) {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
}

export function buildShow(preset: ShowPresetId, geometry: ParolGeometry): Show {
  if (preset === 'festival') {
    const s = clone(SAMPLE_SHOW);
    // keep sample tracks whose group exists, then add empty tracks for any extra layers
    const ids = new Set(geometry.layers.map((l) => l.id));
    s.tracks = s.tracks.filter((t) => ids.has(t.groupId));
    for (const t of tracksFor(geometry)) if (!s.tracks.some((x) => x.groupId === t.groupId)) s.tracks.push(t);
    return s;
  }
  const tracks = tracksFor(geometry);
  const base: Show = { schemaVersion: SCHEMA_VERSION, id: `show-${preset}`, title: SHOW_PRESETS.find((p) => p.id === preset)!.title, durationMs: 12000, bpm: 120, beatOffsetMs: 0, loop: true, tracks };
  if (preset === 'gentle') {
    tracks.forEach((t, i) => {
      const layer = geometry.layers[i];
      t.events.push(
        { id: `${t.id}-w`, startMs: i * 600, durationMs: 6000, effect: 'wave', color: layer.lightColor, intensity: 0.7, easing: 'smooth' },
        { id: `${t.id}-a`, startMs: 7000, durationMs: 5000, effect: 'allOn', color: layer.lightColor, intensity: 0.65, easing: 'smooth' },
      );
    });
  } else if (preset === 'rotor') {
    tracks.forEach((t, i) => {
      const layer = geometry.layers[i];
      const dir = (i % 2 === 0 ? 1 : -1) as 1 | -1;
      t.events.push(
        { id: `${t.id}-s`, startMs: 0, durationMs: 6000, effect: i === 0 ? 'pulse' : 'spiral', color: layer.lightColor, intensity: 0.85, easing: 'smooth', direction: dir },
        { id: `${t.id}-c`, startMs: 6000, durationMs: 4000, effect: i === 0 ? 'starburst' : 'chase', color: layer.panelColor, intensity: 0.85, easing: 'smooth', direction: dir },
        { id: `${t.id}-f`, startMs: 10000, durationMs: 2000, effect: 'allOn', color: layer.lightColor, intensity: 0.75, easing: 'smooth' },
      );
    });
  }
  return base;
}

export function createProjectFromTemplate(templateId: string, title?: string, now = new Date()): ParolProject {
  const t = getTemplate(templateId);
  const geometry = clone(t.geometry);
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    title: title ?? `My ${t.title}`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    templateId: t.id,
    geometry,
    sceneSettings: { ...t.sceneSettings, camera: 'perspective' },
    show: buildShow('festival', geometry),
    localAudioMetadata: null,
  };
}

/** The demo project from sample_data, given a fresh id so it never overwrites anything. */
export function createDemoProject(now = new Date()): ParolProject {
  const p = validateProject(demoProject);
  return { ...p, id: newId(), templateId: 'classic-giant', createdAt: now.toISOString(), updatedAt: now.toISOString(), sceneSettings: { ...p.sceneSettings, camera: 'perspective' } };
}

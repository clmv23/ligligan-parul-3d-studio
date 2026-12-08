/**
 * Versioned, typed document model for a Ligligan Parul 3D Studio project,
 * plus strict validation for anything that comes from outside (JSON import,
 * IndexedDB records written by an older build, sample fixtures).
 *
 * Validation never evaluates code: it only reads plain JSON values, checks
 * types/ranges and copies known fields into a fresh object.
 */

export const SCHEMA_VERSION = 1;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MiB is far above any real project

export type MotifType = 'star5' | 'star8' | 'petal' | 'diamond' | 'kite' | 'sunray' | 'ring';
export const MOTIF_TYPES: MotifType[] = ['star5', 'star8', 'petal', 'diamond', 'kite', 'sunray', 'ring'];
export const MOTIF_LABELS: Record<MotifType, string> = {
  star5: '5-point star',
  star8: '8-point star',
  petal: 'Petal',
  diamond: 'Diamond',
  kite: 'Kite',
  sunray: 'Sun ray / fan',
  ring: 'Ring',
};

export type EffectId = 'allOn' | 'pulse' | 'chase' | 'ripple' | 'spiral' | 'wave' | 'starburst';
export const EFFECT_IDS: EffectId[] = ['allOn', 'pulse', 'chase', 'ripple', 'spiral', 'wave', 'starburst'];

export type Easing = 'smooth' | 'linear' | 'none';
export const EASINGS: Easing[] = ['smooth', 'linear', 'none'];

export type Environment = 'day' | 'night' | 'festival';
export type CameraPreset = 'perspective' | 'front' | 'side' | 'back';
export type Quality = 'auto' | 'high' | 'low';

export interface Layer {
  id: string;
  label?: string;
  motif: MotifType;
  count: number;
  radius: number;
  scale: number;
  depthZ: number;
  thickness: number;
  bulbsPerMotif: number;
  panelColor: string;
  lightColor: string;
  rotationDeg?: number;
  visible?: boolean;
  lightsOn?: boolean;
  brightness?: number;
}

export interface ParolGeometry {
  radius: number;
  frameDepth: number;
  rimThickness: number;
  depthScale?: number;
  frameColor?: string;
  spokes?: number;
  layers: Layer[];
}

export interface SceneSettings {
  environment: Environment;
  camera: CameraPreset | string;
  quality: Quality;
  reducedFlashing: boolean;
}

export interface ShowEvent {
  id: string;
  startMs: number;
  durationMs: number;
  effect: EffectId;
  color: string;
  intensity: number;
  easing: Easing;
  repeats?: number;
  direction?: 1 | -1;
}

export interface Track {
  id: string;
  groupId: string;
  label: string;
  enabled: boolean;
  events: ShowEvent[];
}

export interface Show {
  schemaVersion: number;
  id: string;
  title: string;
  durationMs: number;
  bpm: number;
  beatOffsetMs: number;
  loop: boolean;
  tracks: Track[];
}

export interface LocalAudioMetadata {
  name: string;
  size: number;
  type: string;
  lastModified: number;
  bpm?: number;
  offsetMs?: number;
}

export interface ParolProject {
  schemaVersion: number;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  templateId?: string;
  geometry: ParolGeometry;
  sceneSettings: SceneSettings;
  show: Show;
  localAudioMetadata: LocalAudioMetadata | null;
}

/** Bounds shared by the UI sliders and the validator. */
export const LIMITS = {
  radius: [2, 6],
  frameDepth: [0.05, 1.2],
  rimThickness: [0.04, 0.4],
  depthScale: [0.2, 3],
  spokes: [4, 32],
  layers: [1, 8],
  count: [1, 48],
  layerRadius: [0, 6],
  scale: [0.2, 2],
  depthZ: [-0.8, 1.6],
  thickness: [0.03, 0.5],
  bulbsPerMotif: [1, 120],
  totalBulbs: [0, 6000],
  rotationDeg: [-180, 180],
  brightness: [0, 1],
  durationMs: [1000, 300000],
  bpm: [30, 300],
  beatOffsetMs: [-60000, 60000],
  tracks: [0, 16],
  eventsPerTrack: [0, 256],
  intensity: [0, 1],
  repeats: [1, 64],
  stringLength: [0, 120],
} as const;

export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.slice(0, 6).join('\n') + (issues.length > 6 ? `\n…and ${issues.length - 6} more` : ''));
    this.name = 'ValidationError';
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

type Obj = Record<string, unknown>;

class Checker {
  issues: string[] = [];
  isObj(v: unknown, path: string): v is Obj {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      this.issues.push(`${path} must be an object`);
      return false;
    }
    return true;
  }
  num(o: Obj, key: string, path: string, [min, max]: readonly [number, number], fallback?: number): number {
    const v = o[key];
    if (v === undefined && fallback !== undefined) return fallback;
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      this.issues.push(`${path}.${key} must be a number`);
      return fallback ?? min;
    }
    if (v < min || v > max) {
      this.issues.push(`${path}.${key} must be between ${min} and ${max} (got ${v})`);
      return Math.min(max, Math.max(min, v));
    }
    return v;
  }
  int(o: Obj, key: string, path: string, range: readonly [number, number], fallback?: number): number {
    const v = this.num(o, key, path, range, fallback);
    if (!Number.isInteger(v)) this.issues.push(`${path}.${key} must be a whole number`);
    return Math.round(v);
  }
  str(o: Obj, key: string, path: string, fallback?: string, max: number = LIMITS.stringLength[1]): string {
    const v = o[key];
    if (v === undefined && fallback !== undefined) return fallback;
    if (typeof v !== 'string') {
      this.issues.push(`${path}.${key} must be text`);
      return fallback ?? '';
    }
    if (v.length > max) {
      this.issues.push(`${path}.${key} is too long (max ${max} characters)`);
      return v.slice(0, max);
    }
    return v;
  }
  id(o: Obj, key: string, path: string): string {
    const v = this.str(o, key, path);
    if (!ID.test(v)) this.issues.push(`${path}.${key} must be a simple id (letters, digits, - or _)`);
    return v;
  }
  hex(o: Obj, key: string, path: string, fallback?: string): string {
    const v = this.str(o, key, path, fallback);
    if (!HEX.test(v)) {
      this.issues.push(`${path}.${key} must be a #rrggbb colour`);
      return fallback ?? '#ffffff';
    }
    return v.toLowerCase();
  }
  bool(o: Obj, key: string, path: string, fallback?: boolean): boolean {
    const v = o[key];
    if (v === undefined && fallback !== undefined) return fallback;
    if (typeof v !== 'boolean') {
      this.issues.push(`${path}.${key} must be true or false`);
      return fallback ?? false;
    }
    return v;
  }
  oneOf<T extends string>(o: Obj, key: string, path: string, allowed: readonly T[], fallback?: T): T {
    const v = o[key];
    if (v === undefined && fallback !== undefined) return fallback;
    if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) {
      this.issues.push(`${path}.${key} must be one of: ${allowed.join(', ')}`);
      return fallback ?? allowed[0];
    }
    return v as T;
  }
  arr(o: Obj, key: string, path: string, [min, max]: readonly [number, number]): unknown[] {
    const v = o[key];
    if (!Array.isArray(v)) {
      this.issues.push(`${path}.${key} must be a list`);
      return [];
    }
    if (v.length < min || v.length > max) {
      this.issues.push(`${path}.${key} must have between ${min} and ${max} items`);
      return v.slice(0, max);
    }
    return v;
  }
}

function checkLayer(c: Checker, raw: unknown, path: string): Layer | null {
  if (!c.isObj(raw, path)) return null;
  const layer: Layer = {
    id: c.id(raw, 'id', path),
    motif: c.oneOf(raw, 'motif', path, MOTIF_TYPES),
    count: c.int(raw, 'count', path, LIMITS.count),
    radius: c.num(raw, 'radius', path, LIMITS.layerRadius),
    scale: c.num(raw, 'scale', path, LIMITS.scale),
    depthZ: c.num(raw, 'depthZ', path, LIMITS.depthZ),
    thickness: c.num(raw, 'thickness', path, LIMITS.thickness),
    bulbsPerMotif: c.int(raw, 'bulbsPerMotif', path, LIMITS.bulbsPerMotif),
    panelColor: c.hex(raw, 'panelColor', path),
    lightColor: c.hex(raw, 'lightColor', path),
    rotationDeg: c.num(raw, 'rotationDeg', path, LIMITS.rotationDeg, 0),
    visible: c.bool(raw, 'visible', path, true),
    lightsOn: c.bool(raw, 'lightsOn', path, true),
    brightness: c.num(raw, 'brightness', path, LIMITS.brightness, 1),
  };
  if (raw.label !== undefined) layer.label = c.str(raw, 'label', path, undefined, 40);
  return layer;
}

function checkGeometry(c: Checker, raw: unknown, path: string): ParolGeometry {
  const fallback: ParolGeometry = { radius: 4, frameDepth: 0.25, rimThickness: 0.12, layers: [] };
  if (!c.isObj(raw, path)) return fallback;
  const layersRaw = c.arr(raw, 'layers', path, LIMITS.layers);
  const layers = layersRaw.map((l, i) => checkLayer(c, l, `${path}.layers[${i}]`)).filter((l): l is Layer => !!l);
  const ids = new Set<string>();
  for (const l of layers) {
    if (ids.has(l.id)) c.issues.push(`${path}.layers has duplicate id "${l.id}"`);
    ids.add(l.id);
  }
  const total = layers.reduce((s, l) => s + (l.motif === 'ring' ? l.bulbsPerMotif : l.count * l.bulbsPerMotif), 0);
  if (total > LIMITS.totalBulbs[1]) c.issues.push(`${path} has ${total} bulbs; the maximum is ${LIMITS.totalBulbs[1]}`);
  return {
    radius: c.num(raw, 'radius', path, LIMITS.radius),
    frameDepth: c.num(raw, 'frameDepth', path, LIMITS.frameDepth),
    rimThickness: c.num(raw, 'rimThickness', path, LIMITS.rimThickness),
    depthScale: c.num(raw, 'depthScale', path, LIMITS.depthScale, 1),
    frameColor: c.hex(raw, 'frameColor', path, '#c9a45a'),
    spokes: c.int(raw, 'spokes', path, LIMITS.spokes, 16),
    layers,
  };
}

function checkEvent(c: Checker, raw: unknown, path: string, showDuration: number): ShowEvent | null {
  if (!c.isObj(raw, path)) return null;
  const ev: ShowEvent = {
    id: c.id(raw, 'id', path),
    startMs: c.num(raw, 'startMs', path, [0, showDuration]),
    durationMs: c.num(raw, 'durationMs', path, [50, showDuration]),
    effect: c.oneOf(raw, 'effect', path, EFFECT_IDS),
    color: c.hex(raw, 'color', path),
    intensity: c.num(raw, 'intensity', path, LIMITS.intensity),
    easing: c.oneOf(raw, 'easing', path, EASINGS, 'smooth'),
  };
  if (raw.repeats !== undefined) ev.repeats = c.int(raw, 'repeats', path, LIMITS.repeats);
  if (raw.direction !== undefined) {
    if (raw.direction !== 1 && raw.direction !== -1) c.issues.push(`${path}.direction must be 1 or -1`);
    else ev.direction = raw.direction;
  }
  return ev;
}

export function validateShow(raw: unknown, path = 'show'): Show {
  const c = new Checker();
  const show = checkShowInto(c, raw, path);
  if (c.issues.length) throw new ValidationError(c.issues);
  return show;
}

function checkShowInto(c: Checker, raw: unknown, path: string): Show {
  const empty: Show = { schemaVersion: 1, id: 'show', title: 'Show', durationMs: 12000, bpm: 120, beatOffsetMs: 0, loop: true, tracks: [] };
  if (!c.isObj(raw, path)) return empty;
  checkVersion(c, raw, path);
  const durationMs = c.num(raw, 'durationMs', path, LIMITS.durationMs);
  const tracksRaw = c.arr(raw, 'tracks', path, LIMITS.tracks);
  const tracks: Track[] = [];
  tracksRaw.forEach((t, i) => {
    const tp = `${path}.tracks[${i}]`;
    if (!c.isObj(t, tp)) return;
    const events = c
      .arr(t, 'events', tp, LIMITS.eventsPerTrack)
      .map((e, j) => checkEvent(c, e, `${tp}.events[${j}]`, durationMs))
      .filter((e): e is ShowEvent => !!e);
    tracks.push({
      id: c.id(t, 'id', tp),
      groupId: c.id(t, 'groupId', tp),
      label: c.str(t, 'label', tp, undefined, 40),
      enabled: c.bool(t, 'enabled', tp, true),
      events,
    });
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    id: c.id(raw, 'id', path),
    title: c.str(raw, 'title', path, 'Untitled show'),
    durationMs,
    bpm: c.num(raw, 'bpm', path, LIMITS.bpm, 120),
    beatOffsetMs: c.num(raw, 'beatOffsetMs', path, LIMITS.beatOffsetMs, 0),
    loop: c.bool(raw, 'loop', path, true),
    tracks,
  };
}

function checkVersion(c: Checker, raw: Obj, path: string) {
  const v = raw.schemaVersion;
  if (v === undefined) return; // nested show inside a project may omit it
  if (typeof v !== 'number' || !Number.isInteger(v)) c.issues.push(`${path}.schemaVersion must be a whole number`);
  else if (v > SCHEMA_VERSION) c.issues.push(`${path}.schemaVersion ${v} is newer than this app supports (${SCHEMA_VERSION}). Please update the app.`);
  else if (v < 1) c.issues.push(`${path}.schemaVersion ${v} is not supported`);
}

function checkSceneSettings(c: Checker, raw: unknown, path: string): SceneSettings {
  const d: SceneSettings = { environment: 'night', camera: 'perspective', quality: 'auto', reducedFlashing: true };
  if (raw === undefined) return d;
  if (!c.isObj(raw, path)) return d;
  return {
    environment: c.oneOf(raw, 'environment', path, ['day', 'night', 'festival'] as const, 'night'),
    camera: c.str(raw, 'camera', path, 'perspective', 20),
    quality: c.oneOf(raw, 'quality', path, ['auto', 'high', 'low'] as const, 'auto'),
    reducedFlashing: c.bool(raw, 'reducedFlashing', path, true),
  };
}

function checkAudioMeta(c: Checker, raw: unknown, path: string): LocalAudioMetadata | null {
  if (raw === null || raw === undefined) return null;
  if (!c.isObj(raw, path)) return null;
  // Only metadata: never bytes, never paths.
  const name = c.str(raw, 'name', path, '', 200).replace(/[\\/]/g, '_');
  return {
    name,
    size: c.num(raw, 'size', path, [0, 5e9], 0),
    type: c.str(raw, 'type', path, '', 60),
    lastModified: c.num(raw, 'lastModified', path, [0, 1e14], 0),
    bpm: c.num(raw, 'bpm', path, LIMITS.bpm, 120),
    offsetMs: c.num(raw, 'offsetMs', path, LIMITS.beatOffsetMs, 0),
  };
}

/** Validate a full project document. Throws ValidationError listing every problem. */
export function validateProject(raw: unknown): ParolProject {
  const c = new Checker();
  if (!c.isObj(raw, 'project')) throw new ValidationError(c.issues);
  if (raw.schemaVersion === undefined) c.issues.push('project.schemaVersion is missing');
  checkVersion(c, raw, 'project');
  const geometry = checkGeometry(c, raw.geometry, 'project.geometry');
  const show = checkShowInto(c, raw.show, 'project.show');
  const layerIds = new Set(geometry.layers.map((l) => l.id));
  show.tracks.forEach((t, i) => {
    if (!layerIds.has(t.groupId)) c.issues.push(`project.show.tracks[${i}].groupId "${t.groupId}" does not match any layer`);
  });
  const project: ParolProject = {
    schemaVersion: SCHEMA_VERSION,
    id: c.id(raw, 'id', 'project'),
    title: c.str(raw, 'title', 'project', 'Untitled parol', 80),
    createdAt: c.str(raw, 'createdAt', 'project', new Date(0).toISOString(), 40),
    updatedAt: c.str(raw, 'updatedAt', 'project', new Date(0).toISOString(), 40),
    geometry,
    sceneSettings: checkSceneSettings(c, raw.sceneSettings, 'project.sceneSettings'),
    show,
    localAudioMetadata: checkAudioMeta(c, raw.localAudioMetadata, 'project.localAudioMetadata'),
  };
  if (raw.templateId !== undefined) project.templateId = c.str(raw, 'templateId', 'project', undefined, 64);
  if (c.issues.length) throw new ValidationError(c.issues);
  return project;
}

/** Parse untrusted JSON text into a validated project. Never executes anything. */
export function parseProjectJson(text: string): ParolProject {
  if (text.length > MAX_IMPORT_BYTES) {
    throw new ValidationError([`File is too large (${Math.round(text.length / 1024)} KB). The limit is ${MAX_IMPORT_BYTES / 1024} KB.`]);
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ValidationError(['This file is not valid JSON. Please choose a project file exported from this studio.']);
  }
  return validateProject(data);
}

export const DEFAULT_LAYER_LABELS: Record<string, string> = {
  'center-star': 'Center Star',
  'inner-petals': 'Inner Petals',
  'middle-ring': 'Middle Ring',
  'outer-petals': 'Outer Petals',
  'outer-ring': 'Outer Ring',
};

export function layerLabel(layer: Pick<Layer, 'id' | 'label'>): string {
  return layer.label || DEFAULT_LAYER_LABELS[layer.id] || layer.id.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
}

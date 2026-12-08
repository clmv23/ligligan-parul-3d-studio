/**
 * Editing state. The project document is immutable: every edit produces a new
 * object and (for undoable edits) pushes the previous one on the undo stack.
 * Rapid slider drags with the same key coalesce into one undo step.
 */
import { create } from 'zustand';
import {
  LIMITS,
  layerLabel,
  type CameraPreset,
  type Environment,
  type Layer,
  type ParolProject,
  type ShowEvent,
  type Track,
} from '../domain/schema';
import { buildShow, createDemoProject, newId, type ShowPresetId } from '../domain/templates';
import { totalBulbCount } from '../domain/geometry';

export type Tab = 'build' | 'design' | 'lights' | 'animate' | 'preview';
export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error' | 'new';
export type Modal = null | 'gallery' | 'help' | 'tutorial' | 'export' | 'settings';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'error';
}

interface StudioState {
  project: ParolProject;
  past: ParolProject[];
  future: ParolProject[];
  lastKey: string | null;
  lastAt: number;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;

  tab: Tab;
  selectedLayerId: string | null;
  hoverLayerId: string | null;
  isolatedLayerId: string | null;
  lockedLayerIds: string[];
  selectedEvent: { trackId: string; eventId: string } | null;
  highlightGroupId: string | null;
  steadyLights: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  snap: boolean;
  festival: boolean;
  autoRotate: boolean;
  camera: { preset: CameraPreset | 'zoomIn' | 'zoomOut' | 'fit'; nonce: number };
  modal: Modal;
  toasts: Toast[];
  audioName: string | null;
  webglError: string | null;

  // document
  setProject(p: ParolProject, opts?: { status?: SaveStatus }): void;
  edit(key: string | null, fn: (p: ParolProject) => void): void;
  undo(): void;
  redo(): void;
  markSaved(at: string): void;
  setSaveStatus(s: SaveStatus): void;

  // layer helpers
  updateLayer(id: string, patch: Partial<Layer>, key?: string): void;
  addLayer(): void;
  removeLayer(id: string): void;
  moveLayer(id: string, dir: -1 | 1): void;

  // show helpers
  updateEvent(trackId: string, eventId: string, patch: Partial<ShowEvent>, key?: string): void;
  addEvent(trackId: string, ev?: Partial<ShowEvent>): string | null;
  deleteEvent(trackId: string, eventId: string): void;
  duplicateEvent(trackId: string, eventId: string): void;
  updateTrack(trackId: string, patch: Partial<Track>): void;
  applyShowPreset(id: ShowPresetId): void;

  // ui
  set<K extends keyof StudioState>(k: K, v: StudioState[K]): void;
  selectLayer(id: string | null): void;
  requestCamera(preset: StudioState['camera']['preset']): void;
  setEnvironment(e: Environment): void;
  toast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
}

const clone = <T,>(v: T): T => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
const HISTORY = 60;
let toastSeq = 1;

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const useStudio = create<StudioState>((set, get) => ({
  project: createDemoProject(),
  past: [],
  future: [],
  lastKey: null,
  lastAt: 0,
  saveStatus: 'new',
  lastSavedAt: null,

  tab: 'build',
  selectedLayerId: 'center-star',
  hoverLayerId: null,
  isolatedLayerId: null,
  lockedLayerIds: [],
  selectedEvent: null,
  highlightGroupId: null,
  steadyLights: false,
  reducedMotion: prefersReducedMotion(),
  highContrast: false,
  snap: true,
  festival: false,
  autoRotate: false,
  camera: { preset: 'perspective', nonce: 0 },
  modal: null,
  toasts: [],
  audioName: null,
  webglError: null,

  setProject: (p, opts) =>
    set({
      project: p,
      past: [],
      future: [],
      lastKey: null,
      saveStatus: opts?.status ?? 'saved',
      selectedLayerId: p.geometry.layers[0]?.id ?? null,
      isolatedLayerId: null,
      lockedLayerIds: [],
      selectedEvent: null,
    }),

  edit: (key, fn) => {
    const { project, past, lastKey, lastAt } = get();
    const next = clone(project);
    fn(next);
    next.updatedAt = new Date().toISOString();
    const now = Date.now();
    const coalesce = key !== null && key === lastKey && (key.startsWith('drag:') || now - lastAt < 900);
    set({
      project: next,
      past: coalesce ? past : [...past.slice(-HISTORY + 1), project],
      future: [],
      lastKey: key,
      lastAt: now,
      saveStatus: 'unsaved',
    });
  },

  undo: () => {
    const { past, project, future } = get();
    if (!past.length) return;
    set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future], lastKey: null, saveStatus: 'unsaved' });
  },
  redo: () => {
    const { past, project, future } = get();
    if (!future.length) return;
    set({ project: future[0], future: future.slice(1), past: [...past, project], lastKey: null, saveStatus: 'unsaved' });
  },
  markSaved: (at) => set({ saveStatus: 'saved', lastSavedAt: at }),
  setSaveStatus: (s) => set({ saveStatus: s }),

  updateLayer: (id, patch, key) => {
    if (get().lockedLayerIds.includes(id)) {
      get().toast(`${id} is locked. Unlock it to edit.`, 'info');
      return;
    }
    const layer = get().project.geometry.layers.find((l) => l.id === id);
    if (!layer) return;
    // Respect the total bulb budget.
    const trial = { ...get().project.geometry, layers: get().project.geometry.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
    if (totalBulbCount(trial) > LIMITS.totalBulbs[1]) {
      get().toast(`That would exceed ${LIMITS.totalBulbs[1]} bulbs. Reduce bulbs per motif first.`, 'error');
      return;
    }
    get().edit(key ?? `layer:${id}:${Object.keys(patch).join(',')}`, (p) => {
      const l = p.geometry.layers.find((x) => x.id === id)!;
      Object.assign(l, patch);
    });
  },

  addLayer: () => {
    const layers = get().project.geometry.layers;
    if (layers.length >= LIMITS.layers[1]) {
      get().toast(`A parol can have at most ${LIMITS.layers[1]} layers.`, 'info');
      return;
    }
    let n = layers.length + 1;
    while (layers.some((l) => l.id === `layer-${n}`)) n++;
    const id = `layer-${n}`;
    const maxR = Math.max(0, ...layers.filter((l) => l.motif !== 'ring').map((l) => l.radius));
    get().edit(null, (p) => {
      p.geometry.layers.push({
        id,
        label: `Layer ${n}`,
        motif: 'diamond',
        count: 12,
        radius: Math.min(3.6, Math.max(1.8, maxR * 0.75)),
        scale: 0.55,
        depthZ: 0.62,
        thickness: 0.1,
        bulbsPerMotif: 6,
        panelColor: '#7cf2c2',
        lightColor: '#a6ffe0',
        visible: true,
        lightsOn: true,
        brightness: 1,
      });
      p.show.tracks.push({ id: `track-${id}`, groupId: id, label: `Layer ${n}`, enabled: true, events: [] });
    });
    set({ selectedLayerId: id });
    get().toast(`Added Layer ${n} with its own timeline track.`, 'success');
  },

  removeLayer: (id) => {
    const layers = get().project.geometry.layers;
    if (layers.length <= 1) return;
    get().edit(null, (p) => {
      p.geometry.layers = p.geometry.layers.filter((l) => l.id !== id);
      p.show.tracks = p.show.tracks.filter((t) => t.groupId !== id);
    });
    const s = get();
    set({
      selectedLayerId: s.selectedLayerId === id ? s.project.geometry.layers[0]?.id ?? null : s.selectedLayerId,
      isolatedLayerId: s.isolatedLayerId === id ? null : s.isolatedLayerId,
    });
  },

  moveLayer: (id, dir) =>
    get().edit(null, (p) => {
      const i = p.geometry.layers.findIndex((l) => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= p.geometry.layers.length) return;
      const ls = p.geometry.layers;
      [ls[i], ls[j]] = [ls[j], ls[i]];
      // keep track order in step with layer order
      p.show.tracks.sort((a, b) => ls.findIndex((l) => l.id === a.groupId) - ls.findIndex((l) => l.id === b.groupId));
    }),

  updateEvent: (trackId, eventId, patch, key) =>
    get().edit(key ?? `ev:${eventId}:${Object.keys(patch).join(',')}`, (p) => {
      const ev = p.show.tracks.find((t) => t.id === trackId)?.events.find((e) => e.id === eventId);
      if (!ev) return;
      Object.assign(ev, patch);
      // keep events inside the show
      ev.durationMs = Math.max(100, Math.min(ev.durationMs, p.show.durationMs));
      ev.startMs = Math.max(0, Math.min(ev.startMs, p.show.durationMs - ev.durationMs));
      ev.intensity = Math.max(0, Math.min(1, ev.intensity));
    }),

  addEvent: (trackId, partial) => {
    const p = get().project;
    const track = p.show.tracks.find((t) => t.id === trackId);
    if (!track) return null;
    if (track.events.length >= LIMITS.eventsPerTrack[1]) return null;
    const layer = p.geometry.layers.find((l) => l.id === track.groupId);
    const id = newId('ev');
    const durationMs = Math.min(partial?.durationMs ?? 3000, p.show.durationMs);
    const startMs = Math.max(0, Math.min(partial?.startMs ?? 0, p.show.durationMs - durationMs));
    get().edit(null, (doc) => {
      doc.show.tracks
        .find((t) => t.id === trackId)!
        .events.push({ effect: 'pulse', color: layer?.lightColor ?? '#ffd34a', intensity: 0.8, easing: 'smooth', ...partial, id, startMs, durationMs });
    });
    set({ selectedEvent: { trackId, eventId: id } });
    return id;
  },

  deleteEvent: (trackId, eventId) => {
    get().edit(null, (p) => {
      const t = p.show.tracks.find((x) => x.id === trackId);
      if (t) t.events = t.events.filter((e) => e.id !== eventId);
    });
    if (get().selectedEvent?.eventId === eventId) set({ selectedEvent: null });
  },

  duplicateEvent: (trackId, eventId) => {
    const t = get().project.show.tracks.find((x) => x.id === trackId);
    const ev = t?.events.find((e) => e.id === eventId);
    if (!ev) return;
    const { id: _omit, ...rest } = ev;
    void _omit;
    get().addEvent(trackId, { ...rest, startMs: Math.min(ev.startMs + ev.durationMs, get().project.show.durationMs - ev.durationMs) });
  },

  updateTrack: (trackId, patch) =>
    get().edit(null, (p) => {
      const t = p.show.tracks.find((x) => x.id === trackId);
      if (t) Object.assign(t, patch);
    }),

  applyShowPreset: (id) => {
    get().edit(null, (p) => {
      p.show = buildShow(id, p.geometry);
      p.show.tracks.forEach((t) => {
        const l = p.geometry.layers.find((x) => x.id === t.groupId);
        if (l) t.label = layerLabel(l);
      });
    });
    set({ selectedEvent: null });
  },

  set: (k, v) => set({ [k]: v } as Partial<StudioState>),
  selectLayer: (id) => set({ selectedLayerId: id, highlightGroupId: id }),
  requestCamera: (preset) => set((s) => ({ camera: { preset, nonce: s.camera.nonce + 1 } })),
  setEnvironment: (e) =>
    get().edit('env', (p) => {
      p.sceneSettings.environment = e;
    }),
  toast: (text, kind = 'info') => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 3500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function selectedLayer(s: Pick<StudioState, 'project' | 'selectedLayerId'>) {
  return s.project.geometry.layers.find((l) => l.id === s.selectedLayerId) ?? null;
}

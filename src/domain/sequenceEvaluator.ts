/**
 * Pure, deterministic light-show evaluation.
 *
 *   evaluateShow(show, layout, layers, timeMs, options) -> ShowFrame
 *
 * Output depends ONLY on the inputs. Scrubbing to t gives exactly the same
 * frame no matter what was played before. Inputs are never mutated.
 *
 * Compositing rules (documented and tested):
 *  1. Within one track, if several events overlap at time t, the event with the
 *     latest startMs wins (ties: the one later in the events list).
 *  2. If several enabled tracks target the same group, each bulb takes the
 *     brightest result; its colour comes from that winning event.
 *  3. A disabled (muted) track contributes nothing. Its group falls back to its
 *     idle glow. Muting never edits the design.
 *  4. A layer with lightsOn=false outputs 0 for all its bulbs.
 *  5. Final brightness = max(idle, show) × layer.brightness.
 */
import type { Layer, Show, ShowEvent } from './schema';
import type { BulbLayout } from './geometry';
import { effectBrightness, envelope, type EffectBulb } from './effects';

export interface EvaluateOptions {
  reducedFlashing: boolean;
  /** brightness of bulbs with no active event (keeps the parol readable) */
  idleLevel?: number;
  /** "light check" mode: every enabled group steady at full brightness */
  steady?: boolean;
}

export interface ShowFrame {
  timeMs: number;
  /** per bulb, same order as layout.bulbs */
  brightness: Float32Array;
  /** per bulb sRGB triplets in 0..1 */
  colors: Float32Array;
  /** id of the event driving each group (null = idle) */
  activeEvents: Record<string, string | null>;
  /** mean brightness per group, used to make panels glow along with their bulbs */
  groupLevel: Record<string, number>;
}

export const DEFAULT_IDLE = 0.12;

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Map any time to the show's valid range: wrap when looping, clamp otherwise. */
export function normalizeTime(timeMs: number, durationMs: number, loop: boolean): number {
  if (!Number.isFinite(timeMs)) return 0;
  if (loop) return ((timeMs % durationMs) + durationMs) % durationMs;
  return Math.min(durationMs, Math.max(0, timeMs));
}

/** Which event (if any) of a track is active at t. Rule 1 above. */
export function activeEventAt(events: readonly ShowEvent[], t: number): ShowEvent | null {
  let best: ShowEvent | null = null;
  for (const e of events) {
    if (t >= e.startMs && t < e.startMs + e.durationMs) {
      if (!best || e.startMs >= best.startMs) best = e;
    }
  }
  return best;
}

/** Per-bulb coordinates for effects, cached per layout object (layout is immutable). */
const coordCache = new WeakMap<BulbLayout, EffectBulb[]>();
export function effectCoords(layout: BulbLayout): EffectBulb[] {
  const hit = coordCache.get(layout);
  if (hit) return hit;
  const out: EffectBulb[] = new Array(layout.bulbs.length);
  for (const g of layout.groups) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = g.start; i < g.start + g.count; i++) {
      const r = layout.bulbs[i].radiusNorm;
      if (r < min) min = r;
      if (r > max) max = r;
    }
    const spread = max - min;
    for (let i = g.start; i < g.start + g.count; i++) {
      const b = layout.bulbs[i];
      // Groups on a single radius (rings) ripple from the top down both sides instead.
      const rLocal = spread > 0.08 ? (b.radiusNorm - min) / spread : 2 * Math.min(b.angleNorm, 1 - b.angleNorm);
      out[i] = { seg: b.motifIndex, segCount: b.segmentCount, a: b.angleNorm, r: b.radiusNorm, rLocal };
    }
  }
  coordCache.set(layout, out);
  return out;
}

export function evaluateShow(
  show: Show,
  layout: BulbLayout,
  layers: readonly Layer[],
  timeMs: number,
  options: EvaluateOptions,
): ShowFrame {
  const n = layout.bulbs.length;
  const brightness = new Float32Array(n);
  const colors = new Float32Array(n * 3);
  const activeEvents: Record<string, string | null> = {};
  const groupLevel: Record<string, number> = {};
  const idle = options.idleLevel ?? DEFAULT_IDLE;
  // The final instant of a non-looping show is shown as the last frame.
  let t = normalizeTime(timeMs, show.durationMs, show.loop);
  if (t >= show.durationMs) t = show.durationMs - 0.001;
  const coords = effectCoords(layout);
  const layerById = new Map(layers.map((l) => [l.id, l]));

  for (const g of layout.groups) {
    const layer = layerById.get(g.layerId);
    const on = layer ? layer.lightsOn !== false : false;
    const gain = layer ? (layer.brightness ?? 1) : 0;
    const base = layer ? hexToRgb(layer.lightColor) : [1, 1, 1];
    activeEvents[g.id] = null;
    let sum = 0;

    // Collect the winning event of every enabled track targeting this group.
    const winners: ShowEvent[] = [];
    if (!options.steady) {
      for (const track of show.tracks) {
        if (!track.enabled || track.groupId !== g.id) continue;
        const ev = activeEventAt(track.events, t);
        if (ev) winners.push(ev);
      }
    }
    if (winners.length) activeEvents[g.id] = winners[winners.length - 1].id;
    const winnerRgb = winners.map((e) => hexToRgb(e.color));

    for (let i = g.start; i < g.start + g.count; i++) {
      let b = 0;
      let rgb = base;
      if (on) {
        if (options.steady) {
          b = 1;
        } else {
          b = idle;
          let best = -1;
          for (let w = 0; w < winners.length; w++) {
            const e = winners[w];
            const u = (t - e.startMs) / e.durationMs;
            const params = { durationMs: e.durationMs, repeats: e.repeats, direction: e.direction, reducedFlashing: options.reducedFlashing };
            const v = e.intensity * envelope(u, e.durationMs, e.easing, options.reducedFlashing) * effectBrightness(e.effect, u, coords[i], params);
            if (v > best) {
              best = v;
              rgb = winnerRgb[w];
            }
          }
          if (best > b) b = best;
        }
        b *= gain;
      }
      brightness[i] = b;
      colors[i * 3] = rgb[0];
      colors[i * 3 + 1] = rgb[1];
      colors[i * 3 + 2] = rgb[2];
      sum += b;
    }
    groupLevel[g.id] = g.count ? sum / g.count : 0;
  }
  return { timeMs: t, brightness, colors, activeEvents, groupLevel };
}

/** Convenience lookup used by tests and tooling: bulb id -> {brightness, color}. */
export function frameToMap(frame: ShowFrame, layout: BulbLayout) {
  const m = new Map<string, { brightness: number; color: [number, number, number] }>();
  layout.bulbs.forEach((b, i) => {
    m.set(b.id, { brightness: frame.brightness[i], color: [frame.colors[i * 3], frame.colors[i * 3 + 1], frame.colors[i * 3 + 2]] });
  });
  return m;
}

/* ---------------- transport math (pure) ---------------- */

export interface AdvanceResult {
  timeMs: number;
  ended: boolean;
}

/** Advance the playhead by a real-time delta at a given speed, honouring loop. */
export function advancePlayhead(timeMs: number, deltaMs: number, speed: number, durationMs: number, loop: boolean): AdvanceResult {
  const next = timeMs + deltaMs * speed;
  if (next >= durationMs) {
    if (loop) return { timeMs: normalizeTime(next, durationMs, true), ended: false };
    return { timeMs: durationMs, ended: true };
  }
  return { timeMs: Math.max(0, next), ended: false };
}

/** Show time derived from local audio playback position (manual sync). */
export function showTimeFromAudio(audioSeconds: number, beatOffsetMs: number, durationMs: number, loop: boolean) {
  return normalizeTime(audioSeconds * 1000 - beatOffsetMs, durationMs, loop);
}

export function beatMs(bpm: number) {
  return 60000 / bpm;
}

/** Snap a time to the nearest beat of the grid defined by bpm + offset. */
export function snapToBeat(timeMs: number, bpm: number, offsetMs: number) {
  const b = beatMs(bpm);
  return offsetMs + Math.round((timeMs - offsetMs) / b) * b;
}

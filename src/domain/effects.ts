/**
 * Light effect math. Every function is pure: brightness depends only on the
 * event's normalised local time `u` (0..1), the event parameters and the
 * bulb's geometric metadata. No randomness, no wall clock.
 *
 * Bulb coordinates available to effects:
 *   seg / segCount – which motif (segment) around the circle the bulb belongs to
 *   a              – angle around the parol, 0 at the top, clockwise, [0,1)
 *   r              – distance from centre / parol radius
 *   rLocal         – radial position inside the bulb's own group (0 inner … 1 outer),
 *                    or, for groups that sit on one radius (rings), the symmetric
 *                    angular distance from the top (0 top … 1 bottom)
 */
import type { Easing, EffectId } from './schema';

export interface EffectBulb {
  seg: number;
  segCount: number;
  a: number;
  r: number;
  rLocal: number;
}

export interface EffectParams {
  durationMs: number;
  repeats?: number;
  direction?: 1 | -1;
  reducedFlashing: boolean;
}

export const EFFECT_INFO: Record<EffectId, { label: string; help: string }> = {
  allOn: { label: 'All-On', help: 'The whole group glows steadily. Good for finales.' },
  pulse: { label: 'Pulse', help: 'Brightness rises and falls smoothly (speed-capped in reduced-flashing mode).' },
  chase: { label: 'Chase', help: 'A lit window travels from segment to segment around the circle.' },
  ripple: { label: 'Ripple', help: 'Bands of light travel outward from the centre of the group.' },
  spiral: { label: 'Spiral', help: 'Angle and radius together make a rotating spiral arm.' },
  wave: { label: 'Wave', help: 'Soft sine-wave brightness rolls around the circle.' },
  starburst: { label: 'Starburst', help: 'Radial spokes light up, expanding gently from the centre.' },
};

/** Max cycles per second for oscillating effects. Reduced flashing halves it. */
export const MAX_HZ = 2;
export const MAX_HZ_REDUCED = 1;
/** In reduced-flashing mode oscillating effects never drop below this, lowering contrast. */
export const REDUCED_FLOOR = 0.25;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const frac = (v: number) => v - Math.floor(v);
const smoothstep = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

/** Default number of cycles/laps an effect performs over the event, before the Hz cap. */
function defaultCycles(effect: EffectId, seconds: number) {
  switch (effect) {
    case 'pulse':
      return Math.max(1, Math.round(seconds)); // ~1 pulse per second
    case 'chase':
    case 'wave':
    case 'spiral':
      return Math.max(1, Math.round(seconds / 3)); // ~1 lap per 3 s
    case 'ripple':
    case 'starburst':
      return Math.max(1, Math.round(seconds / 1.5)); // a burst every ~1.5 s
    default:
      return 1;
  }
}

/** Cycles actually used, after applying the flashing-rate cap. */
export function effectCycles(effect: EffectId, p: EffectParams) {
  const seconds = p.durationMs / 1000;
  const wanted = p.repeats ?? defaultCycles(effect, seconds);
  const cap = Math.max(1, Math.floor(seconds * (p.reducedFlashing ? MAX_HZ_REDUCED : MAX_HZ)));
  return Math.max(1, Math.min(wanted, cap));
}

/**
 * Attack/release envelope so events fade instead of snapping on/off.
 * smooth: smoothstep ramps; linear: linear ramps; none: hard edges
 * (reduced flashing upgrades `none` to a short linear ramp).
 */
export function envelope(u: number, durationMs: number, easing: Easing, reducedFlashing: boolean) {
  if (easing === 'none' && !reducedFlashing) return 1;
  const rampMs = easing === 'none' ? 150 : 400;
  const ramp = Math.min(0.25, rampMs / durationMs);
  const up = u / ramp;
  const down = (1 - u) / ramp;
  const raw = Math.min(1, up, down);
  return easing === 'smooth' ? smoothstep(raw) : clamp01(raw);
}

/** Number of virtual segments used when a group has a single motif (centre star, rim ring). */
export const VIRTUAL_SEGMENTS = 12;

export function effectBrightness(effect: EffectId, u: number, b: EffectBulb, p: EffectParams): number {
  const dir = p.direction ?? 1;
  const cycles = effectCycles(effect, p);
  const floor = p.reducedFlashing ? REDUCED_FLOOR : 0;
  const lift = (v: number) => floor + (1 - floor) * clamp01(v);
  switch (effect) {
    case 'allOn':
      return 1;

    case 'pulse': {
      // sin² envelope: 0 at u=0, `cycles` smooth peaks across the event
      const s = Math.sin(Math.PI * cycles * u);
      return lift(s * s);
    }

    case 'chase': {
      // Discrete moving window: head segment = floor(u * n * laps) mod n.
      // Bulbs in the head segment are full, the following `tail` segments fade.
      const n = b.segCount > 1 ? b.segCount : VIRTUAL_SEGMENTS;
      const seg = b.segCount > 1 ? b.seg : Math.floor(b.a * VIRTUAL_SEGMENTS) % VIRTUAL_SEGMENTS;
      let head = Math.floor(u * n * cycles) % n;
      if (dir < 0) head = (n - 1 - head + n) % n;
      const behind = dir > 0 ? (head - seg + n) % n : (seg - head + n) % n;
      const tail = Math.max(1, Math.round(n / 5));
      const v = behind < tail ? 1 - behind / tail : 0;
      return p.reducedFlashing ? 0.12 + 0.88 * v : v;
    }

    case 'wave': {
      // two soft lobes rolling around the circle
      const lobes = 2;
      return lift(0.5 + 0.5 * Math.cos(2 * Math.PI * (lobes * b.a - dir * cycles * u)));
    }

    case 'ripple': {
      // Gaussian band whose centre moves from rLocal=-0.15 to 1.15, `cycles` times.
      const front = frac(cycles * u) * 1.3 - 0.15;
      const pos = dir > 0 ? b.rLocal : 1 - b.rLocal;
      const d = (pos - front) / 0.18;
      return lift(Math.exp(-d * d));
    }

    case 'spiral': {
      // phase combines angle and radius → a curved arm that rotates
      const phase = frac(b.a + 0.6 * b.rLocal - dir * cycles * u);
      const d = Math.min(phase, 1 - phase);
      return lift(1 - d / 0.22);
    }

    case 'starburst': {
      // S spokes; bulbs near a spoke light when the expanding front has passed them
      const S = b.segCount > 1 ? Math.min(b.segCount, 12) : 8;
      const ds = Math.abs(frac(b.a * S + 0.5) - 0.5); // 0 on spoke … 0.5 between spokes
      const spoke = clamp01(1 - ds / 0.3);
      const front = frac(cycles * u) * 1.3;
      const radial = b.r <= front ? clamp01(1 - (front - b.r) / 0.6) : 0;
      return lift(radial * (0.2 + 0.8 * spoke));
    }
  }
}

import { describe, expect, it } from 'vitest';
import { generateBulbs } from '../domain/geometry';
import { getTemplate, SAMPLE_SHOW, buildShow } from '../domain/templates';
import {
  evaluateShow,
  frameToMap,
  advancePlayhead,
  normalizeTime,
  activeEventAt,
  showTimeFromAudio,
  snapToBeat,
  DEFAULT_IDLE,
} from '../domain/sequenceEvaluator';
import { effectBrightness, effectCycles, VIRTUAL_SEGMENTS } from '../domain/effects';
import { EFFECT_IDS, type Show } from '../domain/schema';

const geometry = getTemplate('classic-giant').geometry;
const layout = generateBulbs(geometry);
const layers = geometry.layers;
const opts = { reducedFlashing: false };
const show = (): Show => JSON.parse(JSON.stringify(SAMPLE_SHOW));
const groupSlice = (arr: Float32Array, id: string) => {
  const g = layout.groupById.get(id)!;
  return Array.from(arr.slice(g.start, g.start + g.count));
};

describe('evaluateShow – determinism', () => {
  it('same show at 2000ms twice gives identical output, and does not mutate input', () => {
    const s = show();
    const before = JSON.stringify(s);
    const a = evaluateShow(s, layout, layers, 2000, opts);
    const b = evaluateShow(s, layout, layers, 2000, opts);
    expect(Array.from(a.brightness)).toEqual(Array.from(b.brightness));
    expect(Array.from(a.colors)).toEqual(Array.from(b.colors));
    expect(JSON.stringify(s)).toBe(before);
  });

  it('output at t is independent of playback history', () => {
    const s = show();
    const direct = evaluateShow(s, layout, layers, 5500, opts);
    for (let t = 0; t < 5500; t += 137) evaluateShow(s, layout, layers, t, opts);
    const after = evaluateShow(s, layout, layers, 5500, opts);
    expect(Array.from(after.brightness)).toEqual(Array.from(direct.brightness));
  });
});

describe('evaluateShow – sample show timeline', () => {
  it('at 0ms: center pulse + inner wave active; other groups idle', () => {
    const f = evaluateShow(show(), layout, layers, 0, opts);
    expect(f.activeEvents['center-star']).toBe('c1');
    expect(f.activeEvents['inner-petals']).toBe('i1');
    expect(f.activeEvents['middle-ring']).toBeNull();
    expect(f.activeEvents['outer-petals']).toBeNull();
    expect(f.activeEvents['outer-ring']).toBeNull();
    groupSlice(f.brightness, 'outer-ring').forEach((v) => expect(v).toBeCloseTo(DEFAULT_IDLE, 5));
  });

  it('at 11999ms: every group is in the All-On finale', () => {
    const f = evaluateShow(show(), layout, layers, 11999, opts);
    expect(f.activeEvents).toEqual({ 'center-star': 'c2', 'inner-petals': 'i3', 'middle-ring': 'm2', 'outer-petals': 'o2', 'outer-ring': 'r2' });
  });

  it('finale fades gently: brighter mid-finale than in the last millisecond', () => {
    const mid = evaluateShow(show(), layout, layers, 10500, opts);
    const end = evaluateShow(show(), layout, layers, 11999, opts);
    expect(mid.groupLevel['middle-ring']).toBeGreaterThan(0.7);
    expect(end.groupLevel['middle-ring']).toBeLessThan(mid.groupLevel['middle-ring']);
  });

  it('active event colour is applied to that group only', () => {
    const f = evaluateShow(show(), layout, layers, 4000, opts);
    const m = frameToMap(f, layout);
    // m1 chase colour #3ce6ff on middle ring
    const c = m.get('middle-ring:0:0')!.color;
    expect(c[0]).toBeCloseTo(0x3c / 255, 5);
    expect(c[2]).toBeCloseTo(1, 5);
    // center star idle at 4000 -> layer light colour #ffca42
    expect(m.get('center-star:0:0')!.color[1]).toBeCloseTo(0xca / 255, 5);
  });

  it('pulse visibly varies the center brightness over time', () => {
    const vals = [0, 250, 500, 750, 1000, 1500].map((t) => evaluateShow(show(), layout, layers, t, opts).groupLevel['center-star']);
    expect(Math.max(...vals) - Math.min(...vals)).toBeGreaterThan(0.4);
  });
});

describe('scrub + loop', () => {
  it('scrub to 5500ms lights the expected middle-ring chase segment', () => {
    const f = evaluateShow(show(), layout, layers, 5500, opts);
    // m1: start 3000, dur 3000 -> u = 0.8333; 16 segments, 1 lap -> head = floor(0.8333*16) = 13
    const g = layout.groupById.get('middle-ring')!;
    const perSeg = new Array(16).fill(0);
    for (let i = g.start; i < g.start + g.count; i++) perSeg[layout.bulbs[i].motifIndex] = Math.max(perSeg[layout.bulbs[i].motifIndex], f.brightness[i]);
    const brightest = perSeg.indexOf(Math.max(...perSeg));
    expect(brightest).toBe(13);
    expect(perSeg[5]).toBeCloseTo(DEFAULT_IDLE, 5); // far from the head: idle glow
  });

  it('at 12000ms with loop on the frame equals 0ms; loop off holds the final frame', () => {
    const s = show();
    const zero = evaluateShow(s, layout, layers, 0, opts);
    const wrapped = evaluateShow(s, layout, layers, 12000, opts);
    expect(Array.from(wrapped.brightness)).toEqual(Array.from(zero.brightness));
    s.loop = false;
    const end = evaluateShow(s, layout, layers, 12000, opts);
    expect(end.activeEvents['outer-ring']).toBe('r2');
    expect(advancePlayhead(11900, 200, 1, 12000, true)).toEqual({ timeMs: 100, ended: false });
    expect(advancePlayhead(11900, 200, 1, 12000, false)).toEqual({ timeMs: 12000, ended: true });
    expect(advancePlayhead(1000, 100, 2, 12000, true).timeMs).toBe(1200); // 2x speed
    expect(advancePlayhead(1000, 100, 0.5, 12000, true).timeMs).toBe(1050);
  });

  it('normalizeTime wraps and clamps', () => {
    expect(normalizeTime(12000, 12000, true)).toBe(0);
    expect(normalizeTime(-500, 12000, true)).toBe(11500);
    expect(normalizeTime(13000, 12000, false)).toBe(12000);
    expect(normalizeTime(NaN, 12000, false)).toBe(0);
  });

  it('audio sync: show time follows audio position minus offset; +2s audio = +2s show', () => {
    expect(showTimeFromAudio(3, 0, 12000, true)).toBe(3000);
    expect(showTimeFromAudio(3.5, 500, 12000, true)).toBe(3000);
    const a = evaluateShow(show(), layout, layers, showTimeFromAudio(1.5, 0, 12000, true), opts);
    const b = evaluateShow(show(), layout, layers, showTimeFromAudio(3.5, 0, 12000, true), opts);
    const ref = evaluateShow(show(), layout, layers, 3500, opts);
    expect(Array.from(b.brightness)).toEqual(Array.from(ref.brightness));
    expect(Array.from(a.brightness)).not.toEqual(Array.from(b.brightness));
  });

  it('snaps to beats', () => {
    expect(snapToBeat(1230, 120, 0)).toBe(1000);
    expect(snapToBeat(1300, 120, 0)).toBe(1500);
    expect(snapToBeat(1300, 120, 100)).toBe(1100);
  });
});

describe('group mapping, mute and compositing', () => {
  it('muting only outer-ring turns its show output off and leaves others unchanged', () => {
    const s = show();
    const base = evaluateShow(s, layout, layers, 7000, opts);
    s.tracks.find((t) => t.groupId === 'outer-ring')!.enabled = false;
    const muted = evaluateShow(s, layout, layers, 7000, opts);
    expect(muted.activeEvents['outer-ring']).toBeNull();
    groupSlice(muted.brightness, 'outer-ring').forEach((v) => expect(v).toBeCloseTo(DEFAULT_IDLE, 5));
    for (const id of ['center-star', 'inner-petals', 'middle-ring', 'outer-petals']) {
      expect(groupSlice(muted.brightness, id)).toEqual(groupSlice(base.brightness, id));
    }
  });

  it('a single track changes exactly its own bulbs', () => {
    const s = show();
    s.tracks.forEach((t) => (t.events = []));
    const quiet = evaluateShow(s, layout, layers, 1000, opts);
    s.tracks.find((t) => t.groupId === 'middle-ring')!.events.push({ id: 'x', startMs: 0, durationMs: 3000, effect: 'allOn', color: '#ff0000', intensity: 1, easing: 'none' });
    const lit = evaluateShow(s, layout, layers, 1000, opts);
    layout.bulbs.forEach((b, i) => {
      if (b.groupId === 'middle-ring') expect(lit.brightness[i]).toBe(1);
      else expect(lit.brightness[i]).toBe(quiet.brightness[i]);
    });
  });

  it('layer lightsOn=false and brightness multiplier map to that group', () => {
    const ls = layers.map((l) => ({ ...l }));
    ls[0].lightsOn = false;
    ls[1].brightness = 0.5;
    const f = evaluateShow(show(), layout, ls, 10500, opts);
    groupSlice(f.brightness, 'center-star').forEach((v) => expect(v).toBe(0));
    const full = evaluateShow(show(), layout, layers, 10500, opts);
    groupSlice(f.brightness, 'inner-petals').forEach((v, i) => expect(v).toBeCloseTo(groupSlice(full.brightness, 'inner-petals')[i] * 0.5, 5));
  });

  it('overlapping events on one track: the later-starting event wins', () => {
    const evs = [
      { id: 'a', startMs: 0, durationMs: 5000, effect: 'allOn' as const, color: '#ff0000', intensity: 1, easing: 'none' as const },
      { id: 'b', startMs: 2000, durationMs: 1000, effect: 'allOn' as const, color: '#00ff00', intensity: 0.3, easing: 'none' as const },
    ];
    expect(activeEventAt(evs, 1000)!.id).toBe('a');
    expect(activeEventAt(evs, 2500)!.id).toBe('b');
    expect(activeEventAt(evs, 3500)!.id).toBe('a');
    expect(activeEventAt(evs, 5000)).toBeNull();
  });

  it('steady light-check mode lights every enabled group fully in its own colour', () => {
    const f = evaluateShow(show(), layout, layers, 0, { reducedFlashing: true, steady: true });
    expect(Math.min(...Array.from(f.brightness))).toBe(1);
  });

  it('editing an event start to 2500ms changes what is active', () => {
    const s = show();
    const ev = s.tracks.find((t) => t.groupId === 'middle-ring')!.events[0];
    expect(evaluateShow(s, layout, layers, 2700, opts).activeEvents['middle-ring']).toBeNull();
    ev.startMs = 2500;
    expect(evaluateShow(s, layout, layers, 2700, opts).activeEvents['middle-ring']).toBe('m1');
  });
});

describe('effects', () => {
  const bulb = { seg: 3, segCount: 16, a: 0.2, r: 0.5, rLocal: 0.5 };
  const p = { durationMs: 3000, reducedFlashing: false };

  it('all 7 effects return values in [0,1] across the event', () => {
    for (const e of EFFECT_IDS) for (let u = 0; u <= 1; u += 0.05) {
      const v = effectBrightness(e, u, bulb, p);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('chase moves segment by segment', () => {
    const lit = (u: number) => Array.from({ length: 16 }, (_, s) => effectBrightness('chase', u, { ...bulb, seg: s }, p)).indexOf(1);
    expect(lit(0)).toBe(0);
    expect(lit(1 / 16 + 0.001)).toBe(1);
    expect(lit(0.5)).toBe(8);
    expect(effectBrightness('chase', 0.5, { ...bulb, seg: 8 }, { ...p, direction: -1 })).toBeLessThan(1);
  });

  it('chase on single-motif groups uses virtual segments around the ring', () => {
    const b = (a: number) => ({ seg: 0, segCount: 1, a, r: 0.98, rLocal: 0 });
    expect(effectBrightness('chase', 0, b(0.01), p)).toBe(1);
    expect(effectBrightness('chase', 0, b(0.5), p)).toBe(0);
    expect(effectBrightness('chase', 6 / VIRTUAL_SEGMENTS + 0.001, b(0.51), p)).toBe(1);
  });

  it('ripple moves outward: inner bulbs peak before outer bulbs', () => {
    const peakU = (rLocal: number) => {
      let best = 0, bu = 0;
      for (let u = 0; u <= 0.5; u += 0.005) {
        const v = effectBrightness('ripple', u, { ...bulb, rLocal }, { ...p, repeats: 1 });
        if (v > best) { best = v; bu = u; }
      }
      return bu;
    };
    expect(peakU(0.1)).toBeLessThan(peakU(0.9));
  });

  it('spiral depends on both angle and radius', () => {
    const v1 = effectBrightness('spiral', 0.3, { ...bulb, a: 0.1, rLocal: 0 }, p);
    const v2 = effectBrightness('spiral', 0.3, { ...bulb, a: 0.1, rLocal: 0.6 }, p);
    const v3 = effectBrightness('spiral', 0.3, { ...bulb, a: 0.4, rLocal: 0 }, p);
    expect(v1).not.toBeCloseTo(v2, 3);
    expect(v1).not.toBeCloseTo(v3, 3);
  });

  it('starburst expands from the centre', () => {
    const at = (r: number, u: number) => effectBrightness('starburst', u, { seg: 0, segCount: 16, a: 0, r, rLocal: r }, { ...p, repeats: 1 });
    expect(at(0.1, 0.15)).toBeGreaterThan(0.3);
    expect(at(0.9, 0.15)).toBe(0);
    expect(at(0.9, 0.75)).toBeGreaterThan(0.3);
  });

  it('reduced flashing caps oscillation rate and raises the floor', () => {
    expect(effectCycles('pulse', { durationMs: 3000, repeats: 20, reducedFlashing: false })).toBe(6);
    expect(effectCycles('pulse', { durationMs: 3000, repeats: 20, reducedFlashing: true })).toBe(3);
    let min = 1;
    for (let u = 0; u <= 1; u += 0.01) min = Math.min(min, effectBrightness('pulse', u, bulb, { ...p, reducedFlashing: true }));
    expect(min).toBeGreaterThanOrEqual(0.25 - 1e-9);
  });
});

describe('show presets', () => {
  it('every preset only targets existing groups', () => {
    for (const id of ['festival', 'gentle', 'rotor', 'empty'] as const) {
      const s = buildShow(id, geometry);
      s.tracks.forEach((t) => expect(layout.groupById.has(t.groupId)).toBe(true));
    }
  });
});

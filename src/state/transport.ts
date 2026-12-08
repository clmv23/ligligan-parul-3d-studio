/**
 * Playback clock. Holds the single playhead outside React so the 3D render
 * loop can read it every frame without re-rendering the UI tree.
 *
 * Time source: performance.now() deltas (local clock), or – when audio sync is
 * enabled and audio is loaded – the local <audio> element's currentTime.
 */
import { create } from 'zustand';
import { advancePlayhead, normalizeTime, showTimeFromAudio } from '../domain/sequenceEvaluator';

export type Speed = 0.5 | 1 | 1.5 | 2;
export const SPEEDS: Speed[] = [0.5, 1, 1.5, 2];

interface TransportState {
  playing: boolean;
  speed: Speed;
  audioSync: boolean;
  setSpeed(s: Speed): void;
  setAudioSync(v: boolean): void;
}

export const useTransport = create<TransportState>((set) => ({
  playing: false,
  speed: 1,
  audioSync: false,
  setSpeed: (speed) => {
    set({ speed });
    if (audioEl) audioEl.playbackRate = speed;
  },
  setAudioSync: (audioSync) => set({ audioSync }),
}));

let timeMs = 0;
let lastTick = 0;
let durationMs = 12000;
let loop = true;
let beatOffsetMs = 0;
let audioEl: HTMLAudioElement | null = null;

export function configureTransport(opts: { durationMs: number; loop: boolean; beatOffsetMs: number }) {
  durationMs = opts.durationMs;
  loop = opts.loop;
  beatOffsetMs = opts.beatOffsetMs;
  timeMs = Math.min(timeMs, durationMs);
}

export function attachAudio(el: HTMLAudioElement | null) {
  audioEl = el;
  if (el) el.playbackRate = useTransport.getState().speed;
}

function syncing() {
  return !!audioEl && useTransport.getState().audioSync;
}

/** Advance & return the current playhead. Call once per animation frame. */
export function tick(now = performance.now()): number {
  const { playing, speed } = useTransport.getState();
  if (syncing() && audioEl) {
    timeMs = showTimeFromAudio(audioEl.currentTime, beatOffsetMs, durationMs, loop);
    if (!loop && audioEl.currentTime * 1000 - beatOffsetMs >= durationMs && playing) pause();
  } else if (playing) {
    const delta = Math.min(250, now - lastTick); // avoid giant jumps after a hidden tab
    const r = advancePlayhead(timeMs, delta, speed, durationMs, loop);
    timeMs = r.timeMs;
    if (r.ended) useTransport.setState({ playing: false });
  }
  lastTick = now;
  return timeMs;
}

export function getTime() {
  return timeMs;
}

export async function play() {
  lastTick = performance.now();
  if (!loop && timeMs >= durationMs) timeMs = 0;
  if (syncing() && audioEl) {
    try {
      audioEl.currentTime = (timeMs + beatOffsetMs) / 1000;
      await audioEl.play(); // must be triggered from a user gesture (Play button)
    } catch {
      useTransport.setState({ playing: false });
      throw new Error('The browser blocked audio playback. Press Play again.');
    }
  }
  useTransport.setState({ playing: true });
}

export function pause() {
  if (audioEl && !audioEl.paused) audioEl.pause();
  useTransport.setState({ playing: false });
}

export function stop() {
  pause();
  seek(0);
}

export function seek(ms: number) {
  timeMs = normalizeTime(ms, durationMs, false);
  if (timeMs >= durationMs && loop) timeMs = 0;
  if (audioEl && useTransport.getState().audioSync) {
    try {
      audioEl.currentTime = Math.max(0, (timeMs + beatOffsetMs) / 1000);
    } catch {
      /* not seekable yet */
    }
  }
  lastTick = performance.now();
}

export function togglePlay() {
  return useTransport.getState().playing ? (pause(), Promise.resolve()) : play();
}

// Pause the local clock while the tab is hidden; resume at the same playhead.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    lastTick = performance.now();
  });
}

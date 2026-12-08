/**
 * Local audio: the file is read from the user's device through an object URL.
 * Nothing is uploaded, stored in IndexedDB or written into project JSON (only
 * name/size/type metadata). After a page reload the user must pick it again.
 */
import { attachAudio, pause, useTransport } from '../state/transport';

let audio: HTMLAudioElement | null = null;
let objectUrl: string | null = null;

export const MAX_AUDIO_BYTES = 200 * 1024 * 1024;

export interface LoadedAudio {
  name: string;
  size: number;
  type: string;
  lastModified: number;
  durationSec: number;
}

export function loadLocalAudio(file: File): Promise<LoadedAudio> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|oga|m4a|aac|flac|webm|opus)$/i.test(file.name)) {
      reject(new Error('That file does not look like audio. Choose an MP3, WAV, OGG or M4A file.'));
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      reject(new Error('That audio file is very large (over 200 MB). Please choose a shorter file.'));
      return;
    }
    unloadLocalAudio();
    objectUrl = URL.createObjectURL(file);
    const el = new Audio();
    el.preload = 'auto';
    el.src = objectUrl;
    const done = () => {
      el.removeEventListener('loadedmetadata', done);
      el.removeEventListener('error', fail);
      audio = el;
      attachAudio(el);
      resolve({ name: file.name, size: file.size, type: file.type, lastModified: file.lastModified, durationSec: el.duration });
    };
    const fail = () => {
      el.removeEventListener('loadedmetadata', done);
      el.removeEventListener('error', fail);
      unloadLocalAudio();
      reject(new Error('Your browser could not decode this audio file. The light show still works without music.'));
    };
    el.addEventListener('loadedmetadata', done);
    el.addEventListener('error', fail);
  });
}

export function unloadLocalAudio() {
  pause();
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  audio = null;
  attachAudio(null);
  useTransport.getState().setAudioSync(false);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
}

export function getAudio() {
  return audio;
}

export function setVolume(v: number) {
  if (audio) audio.volume = Math.max(0, Math.min(1, v));
}

/** Tap tempo: average of the last taps' intervals, ignoring gaps over 2 s. */
const taps: number[] = [];
export function tapTempo(now = performance.now()): number | null {
  if (taps.length && now - taps[taps.length - 1] > 2000) taps.length = 0;
  taps.push(now);
  if (taps.length > 8) taps.shift();
  if (taps.length < 3) return null;
  const intervals = taps.slice(1).map((t, i) => t - taps[i]);
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  return Math.round(60000 / avg);
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', unloadLocalAudio);

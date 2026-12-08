import { useRef, useState } from 'react';
import { useStudio } from '../state/store';
import { useTransport } from '../state/transport';
import { EFFECT_IDS, EASINGS, LIMITS, type EffectId, type Easing } from '../domain/schema';
import { EFFECT_INFO } from '../domain/effects';
import { SHOW_PRESETS, type ShowPresetId } from '../domain/templates';
import { ColorField, Icon, Section, Select, Slider, Toggle } from './controls';
import { loadLocalAudio, tapTempo, unloadLocalAudio, setVolume } from '../audio/localAudio';

export function EventInspector() {
  const sel = useStudio((s) => s.selectedEvent);
  const show = useStudio((s) => s.project.show);
  const { updateEvent, deleteEvent, duplicateEvent } = useStudio.getState();
  const track = sel ? show.tracks.find((t) => t.id === sel.trackId) : undefined;
  const ev = track?.events.find((e) => e.id === sel?.eventId);
  if (!track || !ev) {
    return (
      <Section title="Light event" icon={<Icon name="sparkle" />}>
        <p className="hint">Select a block on the timeline to edit it, or use <strong>+ Add</strong> on a track to add one at the playhead.</p>
      </Section>
    );
  }
  const up = (patch: Parameters<typeof updateEvent>[2]) => updateEvent(track.id, ev.id, patch);
  return (
    <Section
      title={`Event on ${track.label}`}
      icon={<Icon name="sparkle" />}
      actions={
        <span className="row-actions">
          <button type="button" className="btn small" onClick={() => duplicateEvent(track.id, ev.id)} data-testid="dup-event">
            <Icon name="copy" size={14} /> Duplicate
          </button>
          <button type="button" className="btn small danger" onClick={() => deleteEvent(track.id, ev.id)} data-testid="delete-event">
            <Icon name="trash" size={14} /> Delete
          </button>
        </span>
      }
    >
      <Select<EffectId> label="Effect" value={ev.effect} testId="select-effect" options={EFFECT_IDS.map((e) => ({ value: e, label: EFFECT_INFO[e].label }))} onChange={(effect) => up({ effect })} />
      <p className="hint effect-help">{EFFECT_INFO[ev.effect].help}</p>
      <Slider label="Start" value={ev.startMs / 1000} min={0} max={(show.durationMs - ev.durationMs) / 1000} step={0.05} unit="s" onChange={(v) => up({ startMs: Math.round(v * 1000) })} testId="event-start" />
      <Slider label="Duration" value={ev.durationMs / 1000} min={0.1} max={show.durationMs / 1000} step={0.05} unit="s" onChange={(v) => up({ durationMs: Math.round(v * 1000) })} testId="event-duration" />
      <Slider label="Intensity" value={ev.intensity} min={0} max={1} step={0.05} onChange={(intensity) => up({ intensity })} testId="event-intensity" />
      <ColorField label="Colour" value={ev.color} onChange={(color) => up({ color })} testId="event-color" />
      <Select<Easing> label="Fade (easing)" value={ev.easing} options={EASINGS.map((e) => ({ value: e, label: e === 'none' ? 'None (hard edges)' : e === 'smooth' ? 'Smooth' : 'Linear' }))} onChange={(easing) => up({ easing })} />
      <Select<'1' | '-1'> label="Direction" value={String(ev.direction ?? 1) as '1' | '-1'} options={[{ value: '1', label: 'Clockwise / outward' }, { value: '-1', label: 'Counter-clockwise / inward' }]} onChange={(d) => up({ direction: Number(d) as 1 | -1 })} />
      <Slider label="Repeats (0 = auto)" value={ev.repeats ?? 0} min={0} max={LIMITS.repeats[1]} step={1} onChange={(v) => up({ repeats: v < 1 ? undefined : Math.round(v) })} hint="Pulses or laps across the event. Reduced flashing caps the rate." />
    </Section>
  );
}

export function ShowSettings() {
  const show = useStudio((s) => s.project.show);
  const snap = useStudio((s) => s.snap);
  const { edit, set } = useStudio.getState();
  return (
    <Section title="Show settings" icon={<Icon name="wave" />}>
      <Slider
        label="Show length"
        value={show.durationMs / 1000}
        min={LIMITS.durationMs[0] / 1000}
        max={120}
        step={1}
        unit="s"
        onChange={(v) =>
          edit('show:duration', (p) => {
            p.show.durationMs = Math.round(v * 1000);
            p.show.tracks.forEach((t) =>
              t.events.forEach((e) => {
                e.durationMs = Math.min(e.durationMs, p.show.durationMs);
                e.startMs = Math.min(e.startMs, p.show.durationMs - e.durationMs);
              }),
            );
          })
        }
      />
      <Slider label="Tempo (BPM)" value={show.bpm} min={LIMITS.bpm[0]} max={LIMITS.bpm[1]} step={1} onChange={(v) => edit('show:bpm', (p) => void (p.show.bpm = Math.round(v)))} testId="slider-bpm" />
      <Slider label="Beat offset" value={show.beatOffsetMs} min={-2000} max={2000} step={10} unit="ms" onChange={(v) => edit('show:offset', (p) => void (p.show.beatOffsetMs = Math.round(v)))} hint="Shifts the beat grid, and the music when audio sync is on." />
      <Toggle label="Loop show" checked={show.loop} onChange={(v) => edit(null, (p) => void (p.show.loop = v))} testId="toggle-loop" />
      <Toggle label="Snap blocks to beat grid" checked={snap} onChange={(v) => set('snap', v)} />
    </Section>
  );
}

export function ShowPresets() {
  const [choice, setChoice] = useState<ShowPresetId>('festival');
  const apply = useStudio((s) => s.applyShowPreset);
  return (
    <Section title="Show presets" icon={<Icon name="star" />}>
      <Select<ShowPresetId> label="Preset" value={choice} options={SHOW_PRESETS.map((p) => ({ value: p.id, label: p.title }))} onChange={setChoice} testId="select-show-preset" />
      <p className="hint">{SHOW_PRESETS.find((p) => p.id === choice)?.description}</p>
      <button
        type="button"
        className="btn"
        data-testid="apply-show-preset"
        onClick={() => {
          if (confirm('Replace the current timeline with this preset? You can undo this.')) apply(choice);
        }}
      >
        Apply to timeline
      </button>
    </Section>
  );
}

export function AudioPanel() {
  const audioName = useStudio((s) => s.audioName);
  const bpm = useStudio((s) => s.project.show.bpm);
  const sync = useTransport((s) => s.audioSync);
  const { setAudioSync } = useTransport.getState();
  const { toast, edit, set } = useStudio.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [vol, setVol] = useState(0.8);
  const [busy, setBusy] = useState(false);
  const [tapped, setTapped] = useState<number | null>(null);

  return (
    <Section title="Music sync (optional)" icon={<Icon name="music" />}>
      <p className="hint">Pick a song from your device. It plays locally and is never uploaded or saved. After a reload you'll need to pick it again. There's no automatic beat detection: set BPM and offset by hand, or tap along.</p>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        className="visually-hidden"
        data-testid="audio-input"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          try {
            const a = await loadLocalAudio(f);
            set('audioName', a.name);
            setVolume(vol);
            setAudioSync(true);
            edit(null, (p) => void (p.localAudioMetadata = { name: a.name, size: a.size, type: a.type, lastModified: a.lastModified, bpm: p.show.bpm, offsetMs: p.show.beatOffsetMs }));
            toast(`Audio loaded locally: ${a.name} (${Math.round(a.durationSec)} s). Press Play to start.`, 'success');
          } catch (err) {
            toast((err as Error).message, 'error');
          } finally {
            setBusy(false);
          }
        }}
      />
      <div className="row-actions wrap">
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Icon name="music" size={16} /> {audioName ? 'Choose another file' : 'Choose audio file'}
        </button>
        {audioName && (
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              unloadLocalAudio();
              set('audioName', null);
              edit(null, (p) => void (p.localAudioMetadata = null));
            }}
          >
            <Icon name="close" size={16} /> Remove
          </button>
        )}
      </div>
      {audioName ? (
        <>
          <p className="status-line">
            <span className="status-dot ok" aria-hidden>✔</span> Audio loaded locally: <strong>{audioName}</strong>
          </p>
          <Toggle label="Sync timeline to audio" checked={sync} onChange={setAudioSync} hint="When on, the playhead follows the song's position (minus the beat offset)." />
          <Slider label="Volume" value={vol} min={0} max={1} step={0.05} onChange={(v) => (setVol(v), setVolume(v))} />
        </>
      ) : (
        <p className="status-line">
          <span className="status-dot" aria-hidden>○</span> No audio. The show runs on its own clock.
        </p>
      )}
      <div className="row-actions wrap">
        <button
          type="button"
          className="btn small"
          onClick={() => {
            const t = tapTempo();
            setTapped(t);
          }}
        >
          Tap tempo
        </button>
        <span className="hint">{tapped ? `Tapped ≈ ${tapped} BPM` : 'Tap 3+ times in time with the beat'}</span>
        {tapped && tapped !== bpm && (
          <button type="button" className="btn small" onClick={() => edit(null, (p) => void (p.show.bpm = Math.max(LIMITS.bpm[0], Math.min(LIMITS.bpm[1], tapped))))}>
            Use {tapped} BPM
          </button>
        )}
      </div>
    </Section>
  );
}

export function AnimatePanel() {
  return (
    <div className="panel-body">
      <ShowSettings />
      <ShowPresets />
      <AudioPanel />
    </div>
  );
}

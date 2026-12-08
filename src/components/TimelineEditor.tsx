import { useEffect, useRef, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { useStudio } from '../state/store';
import { getTime, pause, play, seek, stop, useTransport, SPEEDS, type Speed } from '../state/transport';
import { snapToBeat, beatMs } from '../domain/sequenceEvaluator';
import { EFFECT_INFO } from '../domain/effects';
import { layerLabel, type ShowEvent, type Track } from '../domain/schema';
import { Icon, IconButton } from './controls';
import { EventInspector } from './AnimatePanel';

const fmt = (ms: number) => (ms / 1000).toFixed(2);
let dragSeq = 0;

export function TransportControls({ big }: { big?: boolean }) {
  const playing = useTransport((s) => s.playing);
  const speed = useTransport((s) => s.speed);
  const setSpeed = useTransport((s) => s.setSpeed);
  const loop = useStudio((s) => s.project.show.loop);
  const toast = useStudio((s) => s.toast);
  const edit = useStudio((s) => s.edit);
  const onPlay = () => (playing ? pause() : play().catch((e) => toast(e.message, 'error')));
  return (
    <div className="transport" role="group" aria-label="Playback">
      <button type="button" className={`play-btn ${big ? 'big' : ''}`} onClick={onPlay} aria-label={playing ? 'Pause show' : 'Play show'} data-testid="play-btn">
        <Icon name={playing ? 'pause' : 'play'} size={big ? 24 : 20} />
        {big && <span>{playing ? 'Pause Show' : 'Play Show'}</span>}
      </button>
      <IconButton label="Stop and rewind" onClick={stop} testId="stop-btn">
        <Icon name="stop" />
      </IconButton>
      <IconButton label={loop ? 'Loop is on' : 'Loop is off'} pressed={loop} onClick={() => edit(null, (p) => void (p.show.loop = !p.show.loop))} testId="loop-btn">
        <Icon name="loop" />
      </IconButton>
      <label className="speed">
        <span>Speed</span>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value) as Speed)} aria-label="Playback speed" data-testid="speed-select">
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      </label>
      <TimeReadout />
    </div>
  );
}

/** Time readout updated by rAF through a ref (no React re-render per frame). */
function TimeReadout() {
  const ref = useRef<HTMLSpanElement>(null);
  const duration = useStudio((s) => s.project.show.durationMs);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (ref.current) ref.current.textContent = `${fmt(getTime())} / ${fmt(duration)} s`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [duration]);
  return <span ref={ref} className="time-readout" aria-live="off" data-testid="time-readout" />;
}

function EventBlock({ track, ev, duration, mainWidth }: { track: Track; ev: ShowEvent; duration: number; mainWidth: () => number }) {
  const selected = useStudio((s) => s.selectedEvent?.eventId === ev.id);
  const st = useStudio.getState;
  const left = (ev.startMs / duration) * 100;
  const width = (ev.durationMs / duration) * 100;

  const startDrag = (e: RPointerEvent, mode: 'move' | 'left' | 'right') => {
    e.stopPropagation();
    e.preventDefault();
    st().set('selectedEvent', { trackId: track.id, eventId: ev.id });
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const orig = { start: ev.startMs, dur: ev.durationMs };
    const key = `drag:${ev.id}:${++dragSeq}`;
    const show = st().project.show;
    const snapT = (t: number, alt: boolean) => (st().snap && !alt ? Math.round(snapToBeat(t, show.bpm, show.beatOffsetMs)) : Math.round(t / 10) * 10);
    const move = (pe: PointerEvent) => {
      const dms = ((pe.clientX - x0) / Math.max(1, mainWidth())) * duration;
      if (mode === 'move') {
        const start = snapT(orig.start + dms, pe.altKey);
        st().updateEvent(track.id, ev.id, { startMs: start }, key);
      } else if (mode === 'right') {
        const end = snapT(orig.start + orig.dur + dms, pe.altKey);
        st().updateEvent(track.id, ev.id, { durationMs: Math.max(100, end - orig.start) }, key);
      } else {
        const start = Math.min(snapT(orig.start + dms, pe.altKey), orig.start + orig.dur - 100);
        st().updateEvent(track.id, ev.id, { startMs: Math.max(0, start), durationMs: orig.start + orig.dur - Math.max(0, start) }, key);
      }
    };
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };

  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 1000 : 100;
    const s = st();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      s.updateEvent(track.id, ev.id, { startMs: ev.startMs + (e.key === 'ArrowLeft' ? -step : step) });
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      s.updateEvent(track.id, ev.id, { durationMs: ev.durationMs + (e.key === 'ArrowDown' ? -step : step) });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      s.deleteEvent(track.id, ev.id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={`ev-block effect-${ev.effect} ${selected ? 'selected' : ''}`}
      style={{ left: `${left}%`, width: `${width}%`, ['--ev-color' as string]: ev.color, opacity: 0.45 + ev.intensity * 0.55 }}
      aria-label={`${EFFECT_INFO[ev.effect].label} on ${track.label}, ${fmt(ev.startMs)} to ${fmt(ev.startMs + ev.durationMs)} seconds, intensity ${Math.round(ev.intensity * 100)} percent. Arrow keys move, up and down change length, Delete removes.`}
      aria-pressed={selected}
      title={`${EFFECT_INFO[ev.effect].label}: ${EFFECT_INFO[ev.effect].help}`}
      data-testid={`ev-${ev.id}`}
      onPointerDown={(e) => startDrag(e, 'move')}
      onFocus={() => st().set('selectedEvent', { trackId: track.id, eventId: ev.id })}
      onKeyDown={onKey}
    >
      <span className="ev-handle left" onPointerDown={(e) => startDrag(e, 'left')} aria-hidden />
      <span className="ev-label">{EFFECT_INFO[ev.effect].label}</span>
      <span className="ev-handle right" onPointerDown={(e) => startDrag(e, 'right')} aria-hidden />
    </div>
  );
}

export function TimelineEditor() {
  const show = useStudio((s) => s.project.show);
  const layers = useStudio((s) => s.project.geometry.layers);
  const snap = useStudio((s) => s.snap);
  const st = useStudio.getState;
  const mainRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const duration = show.durationMs;

  // Playhead follows the clock via rAF + transform, never via React state.
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (headRef.current) headRef.current.style.left = `${(getTime() / duration) * 100}%`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [duration]);

  const mainWidth = () => mainRef.current?.getBoundingClientRect().width ?? 1;
  const timeAt = (clientX: number) => {
    const r = mainRef.current!.getBoundingClientRect();
    return Math.min(duration, Math.max(0, ((clientX - r.left) / r.width) * duration));
  };
  const scrub = (e: RPointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    seek(timeAt(e.clientX));
    const move = (pe: PointerEvent) => seek(timeAt(pe.clientX));
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };

  const seconds = Math.round(duration / 1000);
  const tickEvery = seconds > 40 ? 10 : seconds > 16 ? 4 : 2;
  const ticks = Array.from({ length: Math.floor(seconds / tickEvery) + 1 }, (_, i) => i * tickEvery);
  const beatPct = (beatMs(show.bpm) / duration) * 100;
  const offsetPct = ((((show.beatOffsetMs % beatMs(show.bpm)) + beatMs(show.bpm)) % beatMs(show.bpm)) / duration) * 100;

  const addAtPlayhead = (trackId: string) => {
    const start = st().snap ? Math.max(0, Math.round(snapToBeat(getTime(), show.bpm, show.beatOffsetMs))) : Math.round(getTime());
    st().addEvent(trackId, { startMs: start, durationMs: 3000 });
  };

  return (
    <div className="timeline" data-testid="timeline">
      <div className="tl-grid">
        <div className="tl-heads">
          <div className="tl-ruler-spacer">Tracks</div>
          {show.tracks.map((t) => {
            const layer = layers.find((l) => l.id === t.groupId);
            return (
              <div key={t.id} className={`tl-head ${t.enabled ? '' : 'muted'}`} onMouseEnter={() => st().set('highlightGroupId', t.groupId)} onMouseLeave={() => st().set('highlightGroupId', null)}>
                <span className="swatch" style={{ background: layer?.lightColor ?? '#888' }} aria-hidden />
                <button type="button" className="tl-name" onClick={() => st().selectLayer(t.groupId)} title={`Select ${t.label} in the 3D view`}>
                  {layer ? layerLabel(layer) : t.label}
                </button>
                <IconButton label={t.enabled ? `Mute ${t.label}` : `Unmute ${t.label}`} pressed={!t.enabled} onClick={() => st().updateTrack(t.id, { enabled: !t.enabled })} testId={`mute-${t.groupId}`}>
                  <Icon name={t.enabled ? 'eye' : 'eyeOff'} size={16} />
                </IconButton>
                <IconButton label={`Add event to ${t.label} at playhead`} onClick={() => addAtPlayhead(t.id)} testId={`add-${t.groupId}`}>
                  <Icon name="plus" size={16} />
                </IconButton>
              </div>
            );
          })}
        </div>
        <div className="tl-main" ref={mainRef}>
          <div className="tl-ruler" onPointerDown={scrub} role="slider" aria-label="Playhead position (scrub)" aria-valuemin={0} aria-valuemax={duration / 1000} aria-valuenow={0} tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') seek(getTime() - (e.shiftKey ? 1000 : 100));
              if (e.key === 'ArrowRight') seek(getTime() + (e.shiftKey ? 1000 : 100));
              if (e.key === 'Home') seek(0);
            }}
            data-testid="ruler"
          >
            {ticks.map((s) => (
              <span key={s} className="tick" style={{ left: `${((s * 1000) / duration) * 100}%` }}>
                {s}s
              </span>
            ))}
          </div>
          {show.tracks.map((t) => (
            <div
              key={t.id}
              className={`tl-lane ${t.enabled ? '' : 'muted'}`}
              style={snap ? { backgroundSize: `${beatPct}% 100%`, backgroundPosition: `${offsetPct}% 0` } : { backgroundImage: 'none' }}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) {
                  st().set('selectedEvent', null);
                  scrub(e);
                }
              }}
              onDoubleClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const start = timeAt(e.clientX);
                st().addEvent(t.id, { startMs: st().snap ? Math.round(snapToBeat(start, show.bpm, show.beatOffsetMs)) : Math.round(start), durationMs: 2000 });
              }}
              data-testid={`lane-${t.groupId}`}
            >
              {t.events.map((ev) => (
                <EventBlock key={ev.id} track={t} ev={ev} duration={duration} mainWidth={mainWidth} />
              ))}
            </div>
          ))}
          <div className="tl-playhead" ref={headRef} aria-hidden />
        </div>
      </div>
      <p className="hint tl-hint">Drag blocks to move them and drag their edges to resize. Double-click an empty lane to add a block. With a block focused, the arrow keys nudge it. Hold Alt to drag without snapping.</p>
    </div>
  );
}

export function Sequencer() {
  return (
    <div className="sequencer">
      <header className="panel-title">
        <Icon name="wave" size={26} />
        <div>
          <h2>Lighting Sequencer</h2>
          <p>Each track drives one light group on the parol.</p>
        </div>
      </header>
      <TransportControls />
      <TimelineEditor />
      <div className="panel-body inspector-slot">
        <EventInspector />
      </div>
    </div>
  );
}

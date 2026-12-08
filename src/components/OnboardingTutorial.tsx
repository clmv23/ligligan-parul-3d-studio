import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio, type Tab } from '../state/store';
import type { ParolProject } from '../domain/schema';
import { Icon } from './controls';
import { createProjectFromTemplate } from '../domain/templates';
import { saveNow } from '../app/projectActions';
import { enterFestival } from './PreviewPanel';
import { getTime } from '../state/transport';

/**
 * "First Parol" guided tutorial: 5 interactive steps. Each step is checked
 * against the real project state, so the green tick only appears once the user
 * (or the "Do it for me" button) has actually done it.
 */
interface Step {
  title: string;
  body: string;
  tab: Tab;
  done(p: ParolProject, base: ParolProject, flags: Flags): boolean;
  doIt(): void;
}
interface Flags {
  sawSide: boolean;
  sawFestival: boolean;
}

const countChases = (p: ParolProject) => p.show.tracks.reduce((n, t) => n + t.events.filter((e) => e.effect === 'chase').length, 0);

const STEPS: Step[] = [
  {
    title: '1 · Choose the Giant Circle',
    body: 'Use the Classic Circular Star template, then press Side above the viewer to see that the layers really have depth.',
    tab: 'build',
    done: (p, _b, f) => p.templateId === 'classic-giant' && f.sawSide,
    doIt: () => {
      const s = useStudio.getState();
      if (s.project.templateId !== 'classic-giant') s.setProject(createProjectFromTemplate('classic-giant', 'My First Parol'), { status: 'unsaved' });
      s.requestCamera('side');
    },
  },
  {
    title: '2 · Add inner petals',
    body: 'Select Inner Petals (click the pink petals or the layer list) and raise Motif count by 2. Then push its Depth offset forward.',
    tab: 'build',
    done: (p, b) => {
      const a = p.geometry.layers.find((l) => l.id === 'inner-petals');
      const o = b.geometry.layers.find((l) => l.id === 'inner-petals');
      return !!a && !!o && a.count > o.count;
    },
    doIt: () => {
      const s = useStudio.getState();
      const l = s.project.geometry.layers.find((x) => x.id === 'inner-petals');
      if (!l) return;
      s.selectLayer(l.id);
      s.updateLayer(l.id, { count: Math.min(48, l.count + 2), depthZ: Math.min(1.6, l.depthZ + 0.15) }, 'tutorial');
      s.requestCamera('perspective');
    },
  },
  {
    title: '3 · Colour two groups',
    body: 'In Design, pick a layer and change its Panel or Bulb colour. Do it for two different layers, or click a palette.',
    tab: 'design',
    done: (p, b) => p.geometry.layers.filter((l) => {
      const o = b.geometry.layers.find((x) => x.id === l.id);
      return o && (o.panelColor !== l.panelColor || o.lightColor !== l.lightColor);
    }).length >= 2,
    doIt: () => {
      const s = useStudio.getState();
      s.updateLayer('middle-ring', { panelColor: '#00e5ff', lightColor: '#7af3ff' }, 't1');
      s.updateLayer('outer-petals', { panelColor: '#ff8a00', lightColor: '#ffb347' }, 't2');
    },
  },
  {
    title: '4 · Create a chase',
    body: 'In Animate, click + on the Outer Petals track to add an event, then set its Effect to Chase. Press Play to watch it run around the ring.',
    tab: 'animate',
    done: (p, b) => countChases(p) > countChases(b),
    doIt: () => {
      const s = useStudio.getState();
      const t = s.project.show.tracks.find((x) => x.groupId === 'outer-petals') ?? s.project.show.tracks[0];
      if (t) s.addEvent(t.id, { effect: 'chase', startMs: Math.round(getTime() / 500) * 500, durationMs: 3000, intensity: 0.9 });
    },
  },
  {
    title: '5 · Preview and save',
    body: 'Open Festival Preview to watch your show, press Esc to come back, then press Save.',
    tab: 'preview',
    done: (p, _b, f) => f.sawFestival && useStudio.getState().saveStatus === 'saved' && !!p,
    doIt: () => {
      enterFestival();
      saveNow();
    },
  },
];

export function OnboardingTutorial() {
  const project = useStudio((s) => s.project);
  const camera = useStudio((s) => s.camera);
  const festival = useStudio((s) => s.festival);
  const saveStatus = useStudio((s) => s.saveStatus);
  const set = useStudio((s) => s.set);
  const [flags, setFlags] = useState<Flags>({ sawSide: false, sawFestival: false });
  const [step, setStep] = useState(0);
  const base = useRef(project);
  const baseId = useRef(project.id);
  if (baseId.current !== project.id) {
    base.current = project; // a new project (e.g. template switch) becomes the new reference
    baseId.current = project.id;
  }
  useEffect(() => {
    if (camera.preset === 'side') setFlags((f) => ({ ...f, sawSide: true }));
  }, [camera]);
  useEffect(() => {
    if (festival) setFlags((f) => ({ ...f, sawFestival: true }));
  }, [festival]);

  const done = useMemo(() => STEPS.map((s) => s.done(project, base.current, flags)), [project, flags, saveStatus]);
  const cur = STEPS[step];
  useEffect(() => {
    set('tab', cur.tab);
  }, [step, cur.tab, set]);

  return (
    <aside className="tutorial" aria-label="First Parol tutorial" data-testid="tutorial">
      <header>
        <strong>
          <Icon name="star" size={16} /> First Parol
        </strong>
        <span className="hint">{done.filter(Boolean).length} of {STEPS.length} done</span>
        <button type="button" className="icon-btn round" aria-label="Close tutorial" onClick={() => set('modal', null)}>
          <Icon name="close" size={16} />
        </button>
      </header>
      <ol className="tut-steps">
        {STEPS.map((s, i) => (
          <li key={i} className={`${i === step ? 'current' : ''} ${done[i] ? 'done' : ''}`}>
            <button type="button" onClick={() => setStep(i)}>
              <span aria-hidden>{done[i] ? '✔' : i + 1}</span>
              <span className="visually-hidden">{done[i] ? 'Done: ' : 'To do: '}</span>
              {s.title.replace(/^\d · /, '')}
            </button>
          </li>
        ))}
      </ol>
      <h3>{cur.title}</h3>
      <p>{cur.body}</p>
      <p className={`status-line ${done[step] ? 'ok' : ''}`} data-testid="tutorial-status">
        {done[step] ? '✔ Done! Nice work.' : '○ Not done yet'}
      </p>
      <div className="row-actions wrap">
        <button type="button" className="btn small" onClick={cur.doIt}>
          Do it for me
        </button>
        <button type="button" className="btn small" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn small primary" onClick={() => setStep(step + 1)} data-testid="tutorial-next">
            Next
          </button>
        ) : (
          <button type="button" className="btn small primary" onClick={() => set('modal', null)}>
            Finish
          </button>
        )}
      </div>
    </aside>
  );
}

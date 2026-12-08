import { useRef, useState } from 'react';
import { useStudio } from '../state/store';
import type { Environment, Quality } from '../domain/schema';
import { Icon, Section, Select, Toggle } from './controls';
import { exportJson, exportPng, importJsonFile, toggleRecording, webmSupported } from '../app/projectActions';
import { play } from '../state/transport';

export function EnvironmentSwitch({ compact }: { compact?: boolean }) {
  const env = useStudio((s) => s.project.sceneSettings.environment);
  const setEnv = useStudio((s) => s.setEnvironment);
  const opts: { id: Environment; label: string; icon: 'sun' | 'moon' | 'sparkle' }[] = [
    { id: 'day', label: 'Day', icon: 'sun' },
    { id: 'night', label: 'Night', icon: 'moon' },
    { id: 'festival', label: 'Festival', icon: 'sparkle' },
  ];
  return (
    <div className={`seg ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="Preview environment">
      {opts.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={env === o.id} className={env === o.id ? 'active' : ''} onClick={() => setEnv(o.id)} data-testid={`env-${o.id}`}>
          <Icon name={o.icon} size={16} />
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function enterFestival() {
  const st = useStudio.getState();
  st.set('festival', true);
  if (st.project.sceneSettings.environment !== 'festival') st.setEnvironment('festival');
  st.requestCamera('perspective');
  // Started by a click, so it's allowed; reduced motion keeps it paused.
  if (!st.reducedMotion) play().catch((e) => st.toast(e.message, 'error'));
}

export function PreviewPanel() {
  const quality = useStudio((s) => s.project.sceneSettings.quality);
  const autoRotate = useStudio((s) => s.autoRotate);
  const reducedMotion = useStudio((s) => s.reducedMotion);
  const { edit, set } = useStudio.getState();
  const [rec, setRec] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="panel-body">
      <Section title="Preview setting" icon={<Icon name="moon" />}>
        <EnvironmentSwitch />
        <Toggle label="Slow auto-rotate" checked={autoRotate} onChange={(v) => set('autoRotate', v)} hint={reducedMotion ? 'Paused because reduced motion is on.' : undefined} />
        <Select<Quality>
          label="Render quality"
          value={quality}
          options={[
            { value: 'auto', label: 'Auto (lighter on phones)' },
            { value: 'high', label: 'High (glow bloom)' },
            { value: 'low', label: 'Low (fastest)' },
          ]}
          onChange={(q) => edit('quality', (p) => void (p.sceneSettings.quality = q))}
        />
        <button type="button" className="btn primary wide" onClick={enterFestival} data-testid="festival-btn">
          <Icon name="play" size={16} /> Festival Preview
        </button>
      </Section>
      <Section title="Export" icon={<Icon name="download" />}>
        <div className="stack">
          <button type="button" className="btn" onClick={exportPng} data-testid="export-png">
            <Icon name="camera" size={16} /> Save PNG snapshot
          </button>
          <button type="button" className="btn" onClick={exportJson} data-testid="export-json">
            <Icon name="download" size={16} /> Export project (.json)
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={16} /> Import project (.json)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            data-testid="import-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) importJsonFile(f);
            }}
          />
          {webmSupported() ? (
            <button type="button" className={`btn ${rec ? 'danger' : ''}`} onClick={() => toggleRecording(setRec)}>
              <Icon name={rec ? 'stop' : 'record'} size={16} /> {rec ? 'Stop recording' : 'Record WebM video (beta)'}
            </button>
          ) : (
            <p className="hint">Video recording isn't available in this browser.</p>
          )}
        </div>
        <p className="hint">Your designs are saved in this browser. Export a JSON backup to keep them or to move them to another device. Imported audio stays on your device and is never uploaded.</p>
      </Section>
    </div>
  );
}

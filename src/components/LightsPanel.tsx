import { useStudio } from '../state/store';
import { LIMITS, layerLabel } from '../domain/schema';
import { totalBulbCount } from '../domain/geometry';
import { ColorField, Icon, Section, Slider, Toggle } from './controls';

export function LightsPanel() {
  const g = useStudio((s) => s.project.geometry);
  const steady = useStudio((s) => s.steadyLights);
  const reducedFlashing = useStudio((s) => s.project.sceneSettings.reducedFlashing);
  const highlight = useStudio((s) => s.highlightGroupId);
  const { set, updateLayer, edit } = useStudio.getState();

  return (
    <div className="panel-body">
      <Section title="Light check" icon={<Icon name="bulb" />}>
        <Toggle
          label="Steady preview (all groups on)"
          checked={steady}
          onChange={(v) => set('steadyLights', v)}
          hint="Turns on every enabled group at its set brightness and ignores the timeline. Turn it off to see the show."
          testId="toggle-steady"
        />
        <Toggle
          label="Reduced flashing"
          checked={reducedFlashing}
          onChange={(v) => edit('rf', (p) => void (p.sceneSettings.reducedFlashing = v))}
          hint="Caps pulses at 1 per second and keeps a minimum glow, so lights never strobe hard. On by default."
          testId="toggle-reduced-flashing"
        />
        <p className="hint">{totalBulbCount(g)} bulbs are drawn as one instanced mesh, with no per-bulb lights.</p>
      </Section>

      <Section title="Light groups" icon={<Icon name="layers" />}>
        <ul className="group-list">
          {g.layers.map((l) => {
            const on = l.lightsOn !== false;
            const n = l.motif === 'ring' ? l.bulbsPerMotif : l.count * l.bulbsPerMotif;
            return (
              <li key={l.id} className={`group-card ${highlight === l.id ? 'highlight' : ''}`} onMouseEnter={() => set('highlightGroupId', l.id)} onMouseLeave={() => set('highlightGroupId', null)}>
                <div className="group-head">
                  <span className="swatch" style={{ background: l.lightColor }} aria-hidden />
                  <strong>{layerLabel(l)}</strong>
                  <span className={`status-pill ${on ? 'on' : 'off'}`}>
                    {on ? '● On' : '○ Off'} · {n} bulbs
                  </span>
                </div>
                <Toggle label="Lights" checked={on} onChange={(v) => updateLayer(l.id, { lightsOn: v }, `lights:${l.id}`)} testId={`lights-${l.id}`} />
                <Slider label="Brightness" value={l.brightness ?? 1} min={0} max={1} step={0.05} onChange={(v) => updateLayer(l.id, { brightness: v })} />
                <ColorField label="Bulb colour" value={l.lightColor} onChange={(v) => updateLayer(l.id, { lightColor: v })} />
                <Slider
                  label={l.motif === 'ring' ? 'Bulbs on ring' : 'Bulbs per motif'}
                  value={l.bulbsPerMotif}
                  min={LIMITS.bulbsPerMotif[0]}
                  max={l.motif === 'ring' ? LIMITS.bulbsPerMotif[1] : 40}
                  step={1}
                  onChange={(v) => updateLayer(l.id, { bulbsPerMotif: Math.round(v) })}
                />
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}

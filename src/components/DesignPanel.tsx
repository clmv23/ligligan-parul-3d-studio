import { useStudio, selectedLayer } from '../state/store';
import { LIMITS, MOTIF_LABELS, MOTIF_TYPES, layerLabel, type MotifType } from '../domain/schema';
import { ColorField, Icon, Section, Select, Slider } from './controls';
import { LayerList } from './BuildPanel';

/** Original colour palettes; each entry = [panel, light] per layer from centre outward. */
const PALETTES: { id: string; name: string; colors: [string, string][]; frame: string }[] = [
  { id: 'jewel', name: 'Festival Jewel', frame: '#c9a45a', colors: [['#ffd06a', '#ffca42'], ['#ff47b8', '#ff3cba'], ['#05c8f3', '#17daff'], ['#ff8f2f', '#ffbb36'], ['#944ef6', '#b677ff']] },
  { id: 'gold', name: 'Warm Gold', frame: '#e0b860', colors: [['#fff1b8', '#ffe07a'], ['#ffb13b', '#ffc256'], ['#ff7a1f', '#ff9a3c'], ['#d9481c', '#ff6a2e'], ['#ffd34a', '#ffe48a']] },
  { id: 'ice', name: 'Cool Ice', frame: '#b9c6d8', colors: [['#ffffff', '#e8f6ff'], ['#7fe3ff', '#a9eeff'], ['#3aa0ff', '#64b9ff'], ['#6f5cff', '#9a8bff'], ['#2ef2d4', '#7dffe9']] },
  { id: 'bloom', name: 'Pink Bloom', frame: '#d8b07a', colors: [['#fff4d6', '#ffe9a8'], ['#ff7ac4', '#ff96d4'], ['#ffd6ec', '#ffe2f2'], ['#e542b1', '#ff66d6'], ['#3affda', '#8cffe9']] },
  { id: 'tricolor', name: 'Red-Blue-Gold', frame: '#d9b25f', colors: [['#ffd84a', '#ffe36e'], ['#e8283c', '#ff4b5c'], ['#f4f4f4', '#ffffff'], ['#1f4fd6', '#4a7bff'], ['#ffd84a', '#ffe36e']] },
];

export function DesignPanel() {
  const g = useStudio((s) => s.project.geometry);
  const layer = useStudio(selectedLayer);
  const locked = useStudio((s) => (layer ? s.lockedLayerIds.includes(layer.id) : false));
  const { edit, updateLayer } = useStudio.getState();

  const applyPalette = (pid: string) => {
    const pal = PALETTES.find((p) => p.id === pid)!;
    edit(null, (p) => {
      p.geometry.frameColor = pal.frame;
      p.geometry.layers.forEach((l, i) => {
        const [panel, light] = pal.colors[i % pal.colors.length];
        l.panelColor = panel;
        l.lightColor = light;
      });
    });
  };

  return (
    <div className="panel-body">
      <Section title="Colour palettes" icon={<Icon name="palette" />}>
        <div className="palette-grid">
          {PALETTES.map((p) => (
            <button key={p.id} type="button" className="palette-btn" onClick={() => applyPalette(p.id)} data-testid={`palette-${p.id}`}>
              <span className="palette-swatches" aria-hidden>
                {p.colors.map(([c], i) => (
                  <span key={i} style={{ background: c }} />
                ))}
              </span>
              {p.name}
            </button>
          ))}
        </div>
        <ColorField label="Metal frame colour" value={g.frameColor ?? '#c9a45a'} onChange={(v) => edit('g:frameColor', (p) => void (p.geometry.frameColor = v))} />
      </Section>

      <Section title="Choose a layer" icon={<Icon name="layers" />}>
        <LayerList compact />
      </Section>

      {layer && (
        <Section title={`Style: ${layerLabel(layer)}`} icon={<Icon name="sparkle" />}>
          {locked && <p className="notice">This layer is locked.</p>}
          <Select<MotifType>
            label="Motif shape"
            value={layer.motif}
            disabled={locked}
            testId="select-motif"
            options={MOTIF_TYPES.map((m) => ({ value: m, label: MOTIF_LABELS[m] }))}
            onChange={(m) => updateLayer(layer.id, { motif: m, ...(m === 'ring' ? { count: 1 } : layer.motif === 'ring' ? { count: 12 } : {}) })}
          />
          <ColorField label="Panel colour" value={layer.panelColor} disabled={locked} onChange={(v) => updateLayer(layer.id, { panelColor: v })} testId="color-panel" />
          <ColorField label="Bulb colour" value={layer.lightColor} disabled={locked} onChange={(v) => updateLayer(layer.id, { lightColor: v })} testId="color-light" />
          <Slider label="Rotation" value={layer.rotationDeg ?? 0} min={LIMITS.rotationDeg[0]} max={LIMITS.rotationDeg[1]} step={1} unit="°" disabled={locked} onChange={(v) => updateLayer(layer.id, { rotationDeg: v })} />
          <Slider label="Motif scale" value={layer.scale} min={LIMITS.scale[0]} max={LIMITS.scale[1]} step={0.01} disabled={locked} onChange={(v) => updateLayer(layer.id, { scale: v })} />
          {layer.motif !== 'ring' && (
            <Slider label="Repeat count" value={layer.count} min={LIMITS.count[0]} max={LIMITS.count[1]} step={1} disabled={locked} onChange={(v) => updateLayer(layer.id, { count: Math.round(v) })} />
          )}
          <label className="field">
            <span>Layer name</span>
            <input type="text" maxLength={40} value={layerLabel(layer)} disabled={locked} onChange={(e) => {
              const label = e.target.value;
              edit(`label:${layer.id}`, (p) => {
                p.geometry.layers.find((l) => l.id === layer.id)!.label = label;
                p.show.tracks.filter((t) => t.groupId === layer.id).forEach((t) => (t.label = label || t.label));
              });
            }} />
          </label>
        </Section>
      )}
    </div>
  );
}

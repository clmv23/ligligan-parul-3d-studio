import { useStudio, selectedLayer } from '../state/store';
import { LIMITS, layerLabel, MOTIF_LABELS } from '../domain/schema';
import { totalBulbCount } from '../domain/geometry';
import { TEMPLATES } from '../domain/templates';
import { Icon, IconButton, Section, Slider } from './controls';
import { ParolThumb } from './ParolThumb';
import { startFromTemplate } from '../app/projectActions';

export function TemplatePicker() {
  const current = useStudio((s) => s.project.templateId);
  return (
    <div className="template-grid" role="list">
      {TEMPLATES.map((t) => (
        <button
          key={t.id}
          role="listitem"
          type="button"
          className={`template-card ${current === t.id ? 'active' : ''}`}
          onClick={() => startFromTemplate(t.id)}
          title={t.description}
          data-testid={`template-${t.id}`}
        >
          <ParolThumb geometry={t.geometry} size={58} />
          <span>{t.title}</span>
        </button>
      ))}
    </div>
  );
}

export function LayerList({ compact }: { compact?: boolean }) {
  const layers = useStudio((s) => s.project.geometry.layers);
  const selectedId = useStudio((s) => s.selectedLayerId);
  const isolated = useStudio((s) => s.isolatedLayerId);
  const locked = useStudio((s) => s.lockedLayerIds);
  const st = useStudio.getState;
  return (
    <ul className="layer-list" aria-label="Layers (front to back order of editing)">
      {layers.map((l, i) => {
        const hidden = l.visible === false;
        const isLocked = locked.includes(l.id);
        return (
          <li key={l.id} className={`layer-row ${selectedId === l.id ? 'selected' : ''}`}>
            <button type="button" className="layer-name" aria-pressed={selectedId === l.id} onClick={() => st().selectLayer(l.id)} data-testid={`layer-${l.id}`}>
              <span className="swatch" style={{ background: l.panelColor }} aria-hidden />
              <span>{layerLabel(l)}</span>
              <small>
                {MOTIF_LABELS[l.motif]}
                {l.motif !== 'ring' ? ` ×${l.count}` : ''}
                {hidden ? ' · hidden' : ''}
                {isLocked ? ' · locked' : ''}
                {isolated === l.id ? ' · isolated' : ''}
              </small>
            </button>
            <span className="row-actions">
              <IconButton label={hidden ? `Show ${layerLabel(l)}` : `Hide ${layerLabel(l)}`} pressed={hidden} onClick={() => st().edit(null, (p) => void (p.geometry.layers[i].visible = hidden))} testId={`hide-${l.id}`}>
                <Icon name={hidden ? 'eyeOff' : 'eye'} />
              </IconButton>
              <IconButton label={isolated === l.id ? 'Stop isolating' : `Isolate ${layerLabel(l)}`} pressed={isolated === l.id} onClick={() => st().set('isolatedLayerId', isolated === l.id ? null : l.id)} testId={`isolate-${l.id}`}>
                <Icon name="target" />
              </IconButton>
              <IconButton
                label={isLocked ? `Unlock ${layerLabel(l)}` : `Lock ${layerLabel(l)}`}
                pressed={isLocked}
                onClick={() => st().set('lockedLayerIds', isLocked ? locked.filter((x) => x !== l.id) : [...locked, l.id])}
              >
                <Icon name={isLocked ? 'lock' : 'unlock'} />
              </IconButton>
              {!compact && (
                <>
                  <IconButton label="Move up" disabled={i === 0} onClick={() => st().moveLayer(l.id, -1)}>
                    <Icon name="up" />
                  </IconButton>
                  <IconButton label="Move down" disabled={i === layers.length - 1} onClick={() => st().moveLayer(l.id, 1)}>
                    <Icon name="down" />
                  </IconButton>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function BuildPanel() {
  const g = useStudio((s) => s.project.geometry);
  const layer = useStudio(selectedLayer);
  const locked = useStudio((s) => (layer ? s.lockedLayerIds.includes(layer.id) : false));
  const { edit, updateLayer, addLayer, removeLayer } = useStudio.getState();
  return (
    <div className="panel-body">
      <Section title="Start from a template" icon={<Icon name="star" />}>
        <TemplatePicker />
        <p className="hint">Picking a template starts a new project. Your current one stays saved in this browser.</p>
      </Section>

      <Section title="Frame & size" icon={<Icon name="cube" />}>
        <Slider label="Parol size (radius)" value={g.radius} min={LIMITS.radius[0]} max={LIMITS.radius[1]} step={0.1} unit="m" onChange={(v) => edit('g:radius', (p) => void (p.geometry.radius = v))} testId="slider-radius" />
        <Slider
          label="Layer depth spacing"
          value={g.depthScale ?? 1}
          min={LIMITS.depthScale[0]}
          max={LIMITS.depthScale[1]}
          step={0.05}
          unit="×"
          hint="Pushes the layers further apart front-to-back. Try the Side view."
          onChange={(v) => edit('g:depthScale', (p) => void (p.geometry.depthScale = v))}
          testId="slider-depthscale"
        />
        <Slider label="Rear frame depth" value={g.frameDepth} min={LIMITS.frameDepth[0]} max={LIMITS.frameDepth[1]} step={0.01} onChange={(v) => edit('g:frameDepth', (p) => void (p.geometry.frameDepth = v))} />
        <Slider label="Rim thickness" value={g.rimThickness} min={LIMITS.rimThickness[0]} max={LIMITS.rimThickness[1]} step={0.01} onChange={(v) => edit('g:rim', (p) => void (p.geometry.rimThickness = v))} />
        <Slider label="Support spokes" value={g.spokes ?? 16} min={LIMITS.spokes[0]} max={LIMITS.spokes[1]} step={1} onChange={(v) => edit('g:spokes', (p) => void (p.geometry.spokes = Math.round(v)))} />
      </Section>

      <Section
        title={`Layers (${g.layers.length})`}
        icon={<Icon name="layers" />}
        actions={
          <button type="button" className="btn small" onClick={addLayer} disabled={g.layers.length >= LIMITS.layers[1]} data-testid="add-layer">
            <Icon name="plus" size={14} /> Add layer
          </button>
        }
      >
        <LayerList />
        <p className="hint">Click a part of the parol, or a row here, to select it. {totalBulbCount(g)} bulbs in total.</p>
      </Section>

      {layer && (
        <Section
          title={`Selected: ${layerLabel(layer)}`}
          icon={<Icon name="target" />}
          actions={
            g.layers.length > 1 ? (
              <button
                type="button"
                className="btn small danger"
                onClick={() => {
                  if (confirm(`Remove ${layerLabel(layer)} and its timeline track? You can undo this.`)) removeLayer(layer.id);
                }}
              >
                <Icon name="trash" size={14} /> Remove
              </button>
            ) : undefined
          }
        >
          {locked && <p className="notice">This layer is locked. Unlock it in the list above to edit.</p>}
          {layer.motif !== 'ring' && (
            <Slider label="Motif count" value={layer.count} min={LIMITS.count[0]} max={LIMITS.count[1]} step={1} disabled={locked} onChange={(v) => updateLayer(layer.id, { count: Math.round(v) })} testId="slider-count" />
          )}
          <Slider label="Ring radius" value={layer.radius} min={0} max={4.2} step={0.01} disabled={locked} onChange={(v) => updateLayer(layer.id, { radius: v })} testId="slider-layer-radius" />
          <Slider
            label="Depth offset (Z)"
            value={layer.depthZ}
            min={LIMITS.depthZ[0]}
            max={LIMITS.depthZ[1]}
            step={0.01}
            disabled={locked}
            hint="Moves this layer toward (+) or away from (−) the front."
            onChange={(v) => updateLayer(layer.id, { depthZ: v })}
            testId="slider-depth"
          />
          <Slider label="Thickness" value={layer.thickness} min={LIMITS.thickness[0]} max={LIMITS.thickness[1]} step={0.01} disabled={locked} onChange={(v) => updateLayer(layer.id, { thickness: v })} />
          <Slider label="Motif scale" value={layer.scale} min={LIMITS.scale[0]} max={LIMITS.scale[1]} step={0.01} disabled={locked} onChange={(v) => updateLayer(layer.id, { scale: v })} />
        </Section>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useStudio } from '../state/store';
import { layerLabel, type CameraPreset } from '../domain/schema';
import { Icon, IconButton } from './controls';
import { EnvironmentSwitch } from './PreviewPanel';
import { frameStats } from '../scene/stats';

const VIEWS: { id: CameraPreset; label: string }[] = [
  { id: 'perspective', label: '3D View' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
];

function DebugStats() {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="debug-stats" aria-hidden>
      {frameStats.fps} fps · {frameStats.calls} draw calls · {frameStats.bulbs} bulbs · t={(frameStats.timeMs / 1000).toFixed(2)}s
    </div>
  );
}

export function ViewerOverlay({ viewerRef }: { viewerRef: React.RefObject<HTMLElement | null> }) {
  const camera = useStudio((s) => s.camera);
  const [view, setView] = useState<CameraPreset>('perspective');
  const selected = useStudio((s) => s.project.geometry.layers.find((l) => l.id === s.selectedLayerId));
  const hover = useStudio((s) => s.project.geometry.layers.find((l) => l.id === s.hoverLayerId));
  const isolated = useStudio((s) => s.isolatedLayerId);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const { requestCamera, undo, redo, set } = useStudio.getState();
  const [hint, setHint] = useState(true);
  const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

  useEffect(() => {
    if (camera.preset !== 'zoomIn' && camera.preset !== 'zoomOut' && camera.preset !== 'fit') setView(camera.preset);
  }, [camera]);
  useEffect(() => {
    const t = setTimeout(() => setHint(false), 9000);
    return () => clearTimeout(t);
  }, []);

  const fullscreen = () => {
    const el = viewerRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else el.requestFullscreen?.().catch(() => useStudio.getState().toast('Fullscreen is not available here. Try Festival Preview.', 'info'));
  };

  return (
    <>
      <div className="viewer-top">
        <EnvironmentSwitch compact />
        <div className="seg views" role="radiogroup" aria-label="Camera view">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" role="radio" aria-checked={view === v.id} className={view === v.id ? 'active' : ''} onClick={() => requestCamera(v.id)} data-testid={`view-${v.id}`}>
              {v.id === 'perspective' && <Icon name="cube" size={15} />}
              {v.label}
            </button>
          ))}
        </div>
        <IconButton label="Fullscreen viewer" onClick={fullscreen} className="round">
          <Icon name="fit" />
        </IconButton>
      </div>

      <div className="viewer-info" aria-live="polite">
        {hover ? (
          <span className="chip">Hover: {layerLabel(hover)}</span>
        ) : selected ? (
          <span className="chip gold" data-testid="selected-chip">
            Selected: {layerLabel(selected)}
          </span>
        ) : null}
        {isolated && (
          <button type="button" className="chip warn" onClick={() => set('isolatedLayerId', null)}>
            Isolating {layerLabel({ id: isolated })}. Click to show all.
          </button>
        )}
        {hint && <span className="chip subtle">Drag to orbit · scroll or pinch to zoom · right-drag or two fingers to pan · click a part to select</span>}
      </div>

      <div className="viewer-bottom" role="toolbar" aria-label="View tools">
        <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo} testId="undo-btn">
          <Icon name="undo" />
        </IconButton>
        <IconButton label="Redo (Ctrl+Y)" onClick={redo} disabled={!canRedo} testId="redo-btn">
          <Icon name="redo" />
        </IconButton>
        <span className="divider" />
        <IconButton label="Reset camera" onClick={() => requestCamera('perspective')} showLabel testId="reset-camera">
          <Icon name="reset" />
        </IconButton>
        <IconButton label="Fit" onClick={() => requestCamera('fit')} showLabel>
          <Icon name="fit" />
        </IconButton>
        <IconButton label="Zoom in" onClick={() => requestCamera('zoomIn')}>
          <Icon name="zoomIn" />
        </IconButton>
        <IconButton label="Zoom out" onClick={() => requestCamera('zoomOut')}>
          <Icon name="zoomOut" />
        </IconButton>
      </div>
      {debug && <DebugStats />}
    </>
  );
}

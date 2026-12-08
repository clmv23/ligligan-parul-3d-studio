import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useStudio } from '../state/store';
import { pause, play, seek, getTime, useTransport } from '../state/transport';
import { TopBar } from '../components/TopBar';
import { BottomBar } from '../components/BottomBar';
import { ViewerOverlay } from '../components/ViewerOverlay';
import { BuildPanel } from '../components/BuildPanel';
import { DesignPanel } from '../components/DesignPanel';
import { LightsPanel } from '../components/LightsPanel';
import { AnimatePanel } from '../components/AnimatePanel';
import { PreviewPanel, EnvironmentSwitch } from '../components/PreviewPanel';
import { Sequencer, TransportControls } from '../components/TimelineEditor';
import { HelpModal, ProjectGallery, SettingsModal, Toasts } from '../components/Modals';
import { OnboardingTutorial } from '../components/OnboardingTutorial';
import { Icon } from '../components/controls';
import { bootProject, exportPng, saveNow } from './projectActions';
import { layerLabel } from '../domain/schema';

const ParolCanvas = lazy(() => import('../scene/ParolCanvas'));

class ViewerErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  render() {
    if (this.state.error)
      return (
        <div className="webgl-fallback" role="alert">
          <h2>The 3D view stopped</h2>
          <p>Something went wrong while drawing the parol. Your project is saved locally. Reload the page to try again.</p>
          <button type="button" className="btn" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      );
    return this.props.children;
  }
}

function SidePanel() {
  const tab = useStudio((s) => s.tab);
  const titles = {
    build: ['Build Your Parol', 'Choose a base, then shape the frame and layers in 3D.'],
    design: ['Design & Colour', 'Motif shapes, palettes and materials.'],
    lights: ['Light Groups', 'Switch groups on or off and set bulb colours and brightness.'],
    animate: ['Animate', 'Show length, tempo, presets and optional music. Edit events under the timeline.'],
    preview: ['Preview & Export', 'Festival setting, snapshots and backups.'],
  } as const;
  const [h, p] = titles[tab];
  return (
    <>
      <header className="panel-title">
        <Icon name={tab === 'build' ? 'layers' : tab === 'design' ? 'palette' : tab === 'lights' ? 'bulb' : tab === 'animate' ? 'sparkle' : 'eye'} size={26} />
        <div>
          <h2>{h}</h2>
          <p>{p}</p>
        </div>
      </header>
      {tab === 'build' && <BuildPanel />}
      {tab === 'design' && <DesignPanel />}
      {tab === 'lights' && <LightsPanel />}
      {tab === 'animate' && <AnimatePanel />}
      {tab === 'preview' && <PreviewPanel />}
    </>
  );
}

function FestivalBar() {
  const set = useStudio((s) => s.set);
  return (
    <div className="festival-bar" role="toolbar" aria-label="Festival preview controls">
      <TransportControls />
      <EnvironmentSwitch compact />
      <button type="button" className="btn" onClick={exportPng}>
        <Icon name="camera" size={16} /> Snapshot
      </button>
      <button type="button" className="btn primary" onClick={() => set('festival', false)} data-testid="exit-festival">
        <Icon name="close" size={16} /> Exit (Esc)
      </button>
    </div>
  );
}

/** Debounced autosave to IndexedDB after edits. */
function useAutosave(ready: boolean) {
  const project = useStudio((s) => s.project);
  const status = useStudio((s) => s.saveStatus);
  useEffect(() => {
    if (!ready || status !== 'unsaved') return;
    const t = setTimeout(() => saveNow(true), 1200);
    return () => clearTimeout(t);
  }, [project, status, ready]);
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.closest('input, textarea, select, [contenteditable="true"]') && !(el instanceof HTMLInputElement && (el.type === 'range' || el.type === 'checkbox'));
      const s = useStudio.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveNow();
        return;
      }
      if (typing) return;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        s.redo();
        return;
      }
      if (mod || e.altKey) return;
      if (el.closest('.ev-block') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Backspace'].includes(e.key)) return;
      switch (e.key) {
        case ' ':
          if (el.closest('button, [role="button"], [role="slider"]')) return;
          e.preventDefault();
          if (useTransport.getState().playing) pause();
          else play().catch((err) => s.toast(err.message, 'error'));
          break;
        case 'Escape':
          if (s.festival) s.set('festival', false);
          break;
        case '0':
        case '1':
          s.requestCamera('perspective');
          break;
        case '2':
          s.requestCamera('front');
          break;
        case '3':
          s.requestCamera('side');
          break;
        case '4':
          s.requestCamera('back');
          break;
        case '[':
        case ']': {
          const ls = s.project.geometry.layers;
          const i = ls.findIndex((l) => l.id === s.selectedLayerId);
          const n = ls[(i + (e.key === ']' ? 1 : -1) + ls.length) % ls.length];
          s.selectLayer(n.id);
          s.toast(`Selected ${layerLabel(n)}`, 'info');
          break;
        }
        case 'h':
        case 'H': {
          const id = s.selectedLayerId;
          if (id) s.edit(null, (p) => {
            const l = p.geometry.layers.find((x) => x.id === id);
            if (l) l.visible = l.visible === false;
          });
          break;
        }
        case 'i':
        case 'I':
          s.set('isolatedLayerId', s.isolatedLayerId ? null : s.selectedLayerId);
          break;
        case 'Home':
          seek(0);
          break;
        case 'ArrowLeft':
        case 'ArrowRight':
          if (el === document.body) seek(getTime() + (e.key === 'ArrowLeft' ? -500 : 500));
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function App() {
  const tab = useStudio((s) => s.tab);
  const modal = useStudio((s) => s.modal);
  const festival = useStudio((s) => s.festival);
  const highContrast = useStudio((s) => s.highContrast);
  const reducedMotion = useStudio((s) => s.reducedMotion);
  const viewerRef = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    bootProject().then((r) => {
      setReady(true);
      if (r === 'new' && !localStorage.getItem('ligligan-parul-3d:welcomed')) {
        useStudio.getState().toast('Welcome! Try the First Parol tutorial (★ button), or press Play to see the sample show.', 'info');
        try {
          localStorage.setItem('ligligan-parul-3d:welcomed', '1');
        } catch {
          /* ignore */
        }
      }
    });
  }, []);
  useAutosave(ready);
  useShortcuts();

  // Warn before closing with unsaved edits (autosave normally prevents this).
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (useStudio.getState().saveStatus === 'unsaved') {
        saveNow(true);
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);

  return (
    <div className={`app tab-${tab} ${festival ? 'festival-mode' : ''} ${highContrast ? 'high-contrast' : ''} ${reducedMotion ? 'reduced-motion' : ''}`}>
      <a href="#viewer" className="skip-link">
        Skip to 3D viewer
      </a>
      <TopBar />
      <main className="workspace">
        <aside className="left-panel" aria-label="Editor panel">
          <SidePanel />
        </aside>
        <section className="viewer" id="viewer" ref={viewerRef} aria-label="3D parol viewer">
          <ViewerErrorBoundary>
            <Suspense fallback={<div className="viewer-loading">Loading 3D studio…</div>}>{ready && <ParolCanvas />}</Suspense>
          </ViewerErrorBoundary>
          {!festival && <ViewerOverlay viewerRef={viewerRef} />}
          {festival && <FestivalBar />}
        </section>
        <aside className="right-panel" aria-label="Lighting sequencer">
          <Sequencer />
        </aside>
      </main>
      <BottomBar />
      {modal === 'gallery' && <ProjectGallery />}
      {modal === 'help' && <HelpModal />}
      {modal === 'settings' && <SettingsModal />}
      {modal === 'tutorial' && <OnboardingTutorial />}
      <Toasts />
    </div>
  );
}

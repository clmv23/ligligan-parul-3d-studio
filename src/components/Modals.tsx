import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStudio } from '../state/store';
import { listProjects, loadProject, saveProject } from '../persistence/localProjects';
import type { ParolProject } from '../domain/schema';
import { Icon, Toggle } from './controls';
import { ParolThumb } from './ParolThumb';
import { deleteProjectConfirmed, duplicateProject, importJsonFile, openProject, saveNow, startFromTemplate } from '../app/projectActions';
import { TEMPLATES } from '../domain/templates';

export function Modal({ title, onClose, children, wide }: { title: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, input, select')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn round" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ProjectGallery() {
  const close = () => useStudio.getState().set('modal', null);
  const currentId = useStudio((s) => s.project.id);
  const [items, setItems] = useState<ParolProject[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = async () => {
    try {
      await saveNow(true);
      const list = await listProjects();
      const full = await Promise.all(list.map((s) => loadProject(s.id).catch(() => null)));
      setItems(full.filter((p): p is ParolProject => !!p));
    } catch (e) {
      setError((e as Error).message);
      setItems([]);
    }
  };
  useEffect(() => {
    refresh();
  }, []);

  return (
    <Modal title="Your parol projects" onClose={close} wide>
      <p className="notice">Projects are saved only in this browser on this device. Clearing browser data or using private mode can erase them, so export a JSON backup to keep a copy.</p>
      {error && <p className="notice error">{error}</p>}
      <div className="row-actions wrap">
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} data-testid="gallery-import">
          <Icon name="upload" size={16} /> Import JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) importJsonFile(f);
          }}
        />
      </div>
      <h3 className="sub">New from template</h3>
      <div className="gallery-grid">
        {TEMPLATES.map((t) => (
          <button key={t.id} type="button" className="gallery-card new" onClick={() => startFromTemplate(t.id).then(close)}>
            <ParolThumb geometry={t.geometry} size={84} />
            <strong>{t.title}</strong>
            <small>{t.description}</small>
          </button>
        ))}
      </div>
      <h3 className="sub">Saved in this browser</h3>
      {!items ? (
        <p className="hint">Loading…</p>
      ) : items.length === 0 ? (
        <p className="hint">Nothing saved yet.</p>
      ) : (
        <ul className="gallery-grid" data-testid="gallery-list">
          {items.map((p) => (
            <li key={p.id} className={`gallery-card ${p.id === currentId ? 'current' : ''}`}>
              <ParolThumb geometry={p.geometry} size={84} />
              <strong>{p.title}</strong>
              <small>
                {p.id === currentId ? 'Open now · ' : ''}
                {new Date(p.updatedAt).toLocaleString()}
              </small>
              <span className="row-actions wrap">
                {p.id !== currentId && (
                  <button type="button" className="btn small primary" onClick={() => openProject(p.id)}>
                    Open
                  </button>
                )}
                <button
                  type="button"
                  className="btn small"
                  onClick={async () => {
                    const name = prompt('Rename project', p.title);
                    if (!name) return;
                    if (p.id === currentId) useStudio.getState().edit(null, (d) => void (d.title = name.slice(0, 80)));
                    else {
                      await saveProject({ ...p, title: name.slice(0, 80), updatedAt: new Date().toISOString() });
                    }
                    refresh();
                  }}
                >
                  Rename
                </button>
                <button type="button" className="btn small" onClick={() => duplicateProject(p.id).then(refresh)}>
                  Duplicate
                </button>
                <button type="button" className="btn small danger" onClick={() => deleteProjectConfirmed(p.id, p.title).then((d) => { if (d) refresh(); })}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export function HelpModal() {
  const close = () => useStudio.getState().set('modal', null);
  return (
    <Modal title="Help & shortcuts" onClose={close} wide>
      <div className="help-grid">
        <section>
          <h3>Camera</h3>
          <ul>
            <li>Drag: orbit · Scroll or pinch: zoom · Right-drag or two-finger drag: pan</li>
            <li>
              <kbd>1</kbd> 3D view · <kbd>2</kbd> Front · <kbd>3</kbd> Side · <kbd>4</kbd> Back · <kbd>0</kbd> Reset
            </li>
            <li>Click part of the parol to select its layer</li>
          </ul>
        </section>
        <section>
          <h3>Timeline</h3>
          <ul>
            <li>
              <kbd>Space</kbd> play/pause · <kbd>Home</kbd> rewind (on the ruler)
            </li>
            <li>Drag a block to move it; drag its edges to resize; hold <kbd>Alt</kbd> to skip snapping</li>
            <li>Focused block: <kbd>←</kbd>/<kbd>→</kbd> move, <kbd>↑</kbd>/<kbd>↓</kbd> length (<kbd>Shift</kbd> = 1 s), <kbd>Delete</kbd> removes</li>
            <li>Double-click an empty lane to add an event there</li>
          </ul>
        </section>
        <section>
          <h3>Editing</h3>
          <ul>
            <li>
              <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>Ctrl</kbd>+<kbd>Y</kbd> or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> redo · <kbd>Ctrl</kbd>+<kbd>S</kbd> save
            </li>
            <li>
              <kbd>[</kbd> / <kbd>]</kbd> previous / next layer · <kbd>H</kbd> hide · <kbd>I</kbd> isolate selected layer
            </li>
            <li>
              <kbd>Esc</kbd> leave Festival Preview / close dialogs
            </li>
          </ul>
        </section>
        <section>
          <h3>Your data & privacy</h3>
          <p>Your designs are saved in this browser. Export a JSON backup to keep them or to move them to another device. Imported audio stays on your device and is never uploaded. There are no accounts and no tracking.</p>
        </section>
        <section>
          <h3>About</h3>
          <p>
            An independent creative learning tool inspired by the giant lantern (parol) artistry of San Fernando, Pampanga, often celebrated as the Ligligan Parul. It is <strong>not</strong> an official product of the festival, its organizers, any lantern maker or the local government. All designs are original procedural
            geometry. Light sequences are a digital simulation. Effects such as "rotor-inspired" do not document how artisans actually build or wire their lanterns.
          </p>
          <p>This is not a guide to building or wiring real lanterns. Electrical and structural work needs qualified professionals.</p>
          <p className="made-by-about">Made by <strong>CLMV</strong>.</p>
        </section>
      </div>
    </Modal>
  );
}

export function SettingsModal() {
  const close = () => useStudio.getState().set('modal', null);
  const reducedMotion = useStudio((s) => s.reducedMotion);
  const highContrast = useStudio((s) => s.highContrast);
  const reducedFlashing = useStudio((s) => s.project.sceneSettings.reducedFlashing);
  const { set, edit } = useStudio.getState();
  return (
    <Modal title="Settings & accessibility" onClose={close}>
      <Toggle label="Reduced motion" checked={reducedMotion} onChange={(v) => set('reducedMotion', v)} hint="Camera moves jump instead of glide, auto-rotate and twinkles stop, and Festival Preview won't auto-play." testId="toggle-reduced-motion" />
      <Toggle label="Reduced flashing" checked={reducedFlashing} onChange={(v) => edit('rf', (p) => void (p.sceneSettings.reducedFlashing = v))} hint="Limits pulse rate to 1 per second and keeps a minimum glow. Saved with the project." />
      <Toggle label="High-contrast interface" checked={highContrast} onChange={(v) => set('highContrast', v)} />
      <p className="hint">
        Add <code>?debug=1</code> to the address to show FPS, draw calls and bulb count.
      </p>
    </Modal>
  );
}

export function Toasts() {
  const toasts = useStudio((s) => s.toasts);
  const dismiss = useStudio((s) => s.dismissToast);
  return (
    <div className="toasts" aria-live="polite" role="status">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span aria-hidden>{t.kind === 'success' ? '✔' : t.kind === 'error' ? '⚠' : 'ℹ'}</span>
          <span>{t.text}</span>
          <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

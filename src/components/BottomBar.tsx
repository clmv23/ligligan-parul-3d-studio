import { useState } from 'react';
import { useStudio } from '../state/store';
import { Icon } from './controls';
import { ParolThumb } from './ParolThumb';
import { TemplatePicker } from './BuildPanel';
import { exportJson, exportPng, saveNow } from '../app/projectActions';
import { enterFestival } from './PreviewPanel';
import { TransportControls } from './TimelineEditor';

export function SaveStatus() {
  const status = useStudio((s) => s.saveStatus);
  const at = useStudio((s) => s.lastSavedAt);
  const text =
    status === 'saved'
      ? `Saved locally${at ? ` · ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`
      : status === 'saving'
        ? 'Saving…'
        : status === 'error'
          ? 'Not saved: export JSON!'
          : 'Unsaved changes';
  const symbol = status === 'saved' ? '✔' : status === 'saving' ? '…' : status === 'error' ? '!' : '●';
  return (
    <span className={`save-status ${status}`} role="status" data-testid="save-status">
      <span className="status-symbol" aria-hidden>
        {symbol}
      </span>
      {text}
    </span>
  );
}

export function ExportMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div className="export-menu">
      <button type="button" className="btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)} data-testid="export-btn">
        <Icon name="download" /> Export
      </button>
      {open && (
        <div className="menu-pop" role="menu" onClick={() => setOpen(false)}>
          <button role="menuitem" type="button" onClick={exportJson}>
            <Icon name="download" size={16} /> Project backup (.json)
          </button>
          <button role="menuitem" type="button" onClick={exportPng}>
            <Icon name="camera" size={16} /> PNG snapshot
          </button>
          <button role="menuitem" type="button" onClick={() => useStudio.getState().set('tab', 'preview')}>
            <Icon name="record" size={16} /> Video and import…
          </button>
        </div>
      )}
    </div>
  );
}

export function BottomBar() {
  const title = useStudio((s) => s.project.title);
  const geometry = useStudio((s) => s.project.geometry);
  const edit = useStudio((s) => s.edit);
  return (
    <footer className="bottombar">
      <div className="project-id">
        <ParolThumb geometry={geometry} size={46} />
        <div>
          <label className="visually-hidden" htmlFor="project-title">
            Project title
          </label>
          <input id="project-title" className="title-input" value={title} maxLength={80} onChange={(e) => edit('title', (p) => void (p.title = e.target.value))} data-testid="project-title" />
          <SaveStatus />
          <span className="made-by" data-testid="made-by">Made by <strong>CLMV</strong></span>
        </div>
      </div>
      <div className="bottom-templates hide-md">
        <TemplatePicker />
      </div>
      <div className="mobile-play">
        <TransportControls big />
      </div>
      <div className="bottom-actions">
        <button type="button" className="btn primary" onClick={() => saveNow()} data-testid="save-btn">
          <Icon name="save" /> <span>Save</span>
        </button>
        <ExportMenu />
        <button type="button" className="btn festival hide-sm" onClick={enterFestival} data-testid="festival-bottom">
          <Icon name="play" /> Festival Preview
        </button>
      </div>
    </footer>
  );
}

/** User-level project operations shared by buttons, keyboard shortcuts and the gallery. */
import { useStudio } from '../state/store';
import { stop } from '../state/transport';
import { createDemoProject, createProjectFromTemplate, getTemplate, newId } from '../domain/templates';
import { ValidationError, type ParolProject } from '../domain/schema';
import { saveProject, loadProject, lastProjectId, deleteProject as dbDelete } from '../persistence/localProjects';
import { downloadBlob, exportFileName, importProjectJson, serializeProject } from '../persistence/importExport';
import { canvasRef } from '../scene/stats';
import { unloadLocalAudio } from '../audio/localAudio';

const s = () => useStudio.getState();

export async function saveNow(silent = false): Promise<boolean> {
  const { project } = s();
  s().setSaveStatus('saving');
  try {
    await saveProject(project);
    // only mark saved if nothing changed while saving
    if (s().project === project) s().markSaved(new Date().toISOString());
    else s().setSaveStatus('unsaved');
    if (!silent) s().toast('Saved in this browser. Export a JSON backup to keep it safe.', 'success');
    return true;
  } catch (e) {
    s().setSaveStatus('error');
    s().toast(`Could not save locally: ${(e as Error).message}. Use Export JSON to keep your work.`, 'error');
    return false;
  }
}

function switchTo(p: ParolProject, status: 'saved' | 'unsaved' = 'unsaved') {
  stop();
  unloadLocalAudio();
  useStudio.setState({ audioName: null });
  s().setProject(p, { status });
  s().requestCamera('perspective');
}

/** Save the current project first, then open a new one, so nothing is lost. */
async function leaveCurrent() {
  if (s().saveStatus !== 'saved') await saveNow(true);
}

export async function startFromTemplate(templateId: string) {
  const t = getTemplate(templateId);
  if (!confirm(`Start a new project from "${t.title}"?\nYour current project stays saved in this browser.`)) return;
  await leaveCurrent();
  const p = createProjectFromTemplate(templateId);
  switchTo(p);
  await saveNow(true);
  s().toast(`New project: ${p.title}`, 'success');
}

export async function openProject(id: string) {
  await leaveCurrent();
  try {
    const p = await loadProject(id);
    if (!p) throw new Error('Project not found');
    switchTo(p, 'saved');
    s().set('modal', null);
  } catch (e) {
    s().toast(e instanceof ValidationError ? `That saved project is damaged and could not be opened: ${e.issues[0]}` : (e as Error).message, 'error');
  }
}

export async function duplicateProject(id?: string) {
  const src = id ? await loadProject(id) : s().project;
  if (!src) return;
  const now = new Date().toISOString();
  const copy: ParolProject = { ...JSON.parse(JSON.stringify(src)), id: newId(), title: `${src.title} copy`.slice(0, 80), createdAt: now, updatedAt: now };
  await saveProject(copy);
  s().toast(`Duplicated as “${copy.title}”`, 'success');
  return copy;
}

export async function deleteProjectConfirmed(id: string, title: string) {
  if (!confirm(`Delete “${title}” from this browser? This cannot be undone. Export a JSON backup first if you might need it.`)) return false;
  await dbDelete(id);
  if (s().project.id === id) {
    switchTo(createDemoProject());
    await saveNow(true);
  }
  s().toast(`Deleted “${title}”`, 'info');
  return true;
}

export async function bootProject() {
  const id = lastProjectId();
  if (id) {
    try {
      const p = await loadProject(id);
      if (p) {
        s().setProject(p, { status: 'saved' });
        return 'restored' as const;
      }
    } catch {
      s().toast('Your last project could not be read, so a fresh demo was opened instead.', 'error');
    }
  }
  s().setProject(createDemoProject(), { status: 'unsaved' });
  return 'new' as const;
}

export function exportJson() {
  const p = s().project;
  downloadBlob(new Blob([serializeProject(p)], { type: 'application/json' }), exportFileName(p.title, 'json'));
  s().toast('Project JSON downloaded. Keep it as a backup or move it to another device.', 'success');
}

export async function importJsonFile(file: File) {
  try {
    const text = await file.text();
    const p = importProjectJson(text);
    await leaveCurrent();
    switchTo(p);
    await saveNow(true);
    s().set('modal', null);
    s().toast(`Imported “${p.title}” as a new project.`, 'success');
  } catch (e) {
    const msg = e instanceof ValidationError ? e.issues.slice(0, 3).join(' · ') : (e as Error).message;
    s().toast(`Import failed: ${msg}`, 'error');
  }
}

export async function exportPng() {
  if (!canvasRef.capture) {
    s().toast('The 3D view is not ready yet.', 'error');
    return;
  }
  try {
    const blob = await canvasRef.capture();
    downloadBlob(blob, exportFileName(s().project.title, 'png'));
    s().toast('PNG snapshot saved to your downloads.', 'success');
  } catch {
    s().toast('Could not capture the 3D view.', 'error');
  }
}

/* ---- optional WebM recording (best effort, only where supported) ---- */
let recorder: MediaRecorder | null = null;

export function webmSupported() {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && MediaRecorder.isTypeSupported?.('video/webm');
}

export function isRecording() {
  return recorder?.state === 'recording';
}

export function toggleRecording(onChange: (rec: boolean) => void) {
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    return;
  }
  const canvas = canvasRef.current;
  if (!canvas || !webmSupported()) {
    s().toast('Video recording is not supported in this browser. Try Chrome, Edge or Firefox on desktop.', 'error');
    return;
  }
  const stream = canvas.captureStream(30);
  const type = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const chunks: Blob[] = [];
  recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    downloadBlob(new Blob(chunks, { type: 'video/webm' }), exportFileName(s().project.title, 'webm'));
    s().toast('WebM video saved (no audio track).', 'success');
    recorder = null;
    onChange(false);
  };
  recorder.start(500);
  onChange(true);
  s().toast('Recording the 3D view… press Stop recording when done.', 'info');
}

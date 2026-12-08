/** JSON backup export/import and PNG download helpers. All local. */
import { parseProjectJson, SCHEMA_VERSION, type ParolProject } from '../domain/schema';
import { newId } from '../domain/templates';

/** Canonical, stable JSON (fixed key order from the typed object; no audio bytes). */
export function serializeProject(p: ParolProject): string {
  const doc: ParolProject = {
    schemaVersion: SCHEMA_VERSION,
    id: p.id,
    title: p.title,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ...(p.templateId ? { templateId: p.templateId } : {}),
    geometry: p.geometry,
    sceneSettings: p.sceneSettings,
    show: p.show,
    localAudioMetadata: p.localAudioMetadata
      ? { name: p.localAudioMetadata.name, size: p.localAudioMetadata.size, type: p.localAudioMetadata.type, lastModified: p.localAudioMetadata.lastModified, bpm: p.localAudioMetadata.bpm, offsetMs: p.localAudioMetadata.offsetMs }
      : null,
  };
  return JSON.stringify(doc, null, 2);
}

/** Import into a NEW project id so nothing is ever overwritten by accident. */
export function importProjectJson(text: string, now = new Date()): ParolProject {
  const p = parseProjectJson(text);
  return { ...p, id: newId(), title: p.title.endsWith('(imported)') ? p.title : `${p.title} (imported)`.slice(0, 80), updatedAt: now.toISOString() };
}

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'parol';
}

export function exportFileName(title: string, ext: string, now = new Date()) {
  return `${slugify(title)}-${now.toISOString().slice(0, 10)}.${ext}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

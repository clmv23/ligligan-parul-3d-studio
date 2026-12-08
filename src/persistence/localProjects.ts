/**
 * Local-only project storage in IndexedDB. Nothing leaves the device.
 * Records are validated on read so an old/corrupted record can't crash the app.
 */
import { validateProject, type ParolProject } from '../domain/schema';

const DB_NAME = 'ligligan-parul-3d';
const STORE = 'projects';
const LAST_KEY = 'ligligan-parul-3d:lastProjectId';

export interface ProjectSummary {
  id: string;
  title: string;
  updatedAt: string;
  templateId?: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not allow local storage (IndexedDB). Use Export JSON to keep your work.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open local storage'));
  });
  dbPromise.catch(() => (dbPromise = null));
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        let result: T;
        req.onsuccess = () => (result = req.result);
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error ?? req.error);
        t.onabort = () => reject(t.error ?? new Error('Storage transaction aborted (storage may be full)'));
      }),
  );
}

export async function saveProject(p: ParolProject): Promise<ParolProject> {
  const record = JSON.parse(JSON.stringify(p)) as ParolProject; // plain data only
  await tx('readwrite', (s) => s.put(record));
  rememberLast(p.id);
  return record;
}

export async function loadProject(id: string): Promise<ParolProject | null> {
  const raw = await tx<unknown>('readonly', (s) => s.get(id));
  if (!raw) return null;
  return validateProject(raw);
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const all = await tx<unknown[]>('readonly', (s) => s.getAll());
  const out: ProjectSummary[] = [];
  for (const r of all) {
    const o = r as Partial<ParolProject>;
    if (o && typeof o.id === 'string') out.push({ id: o.id, title: String(o.title ?? 'Untitled'), updatedAt: String(o.updatedAt ?? ''), templateId: o.templateId });
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteProject(id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
  if (lastProjectId() === id) {
    try { localStorage.removeItem(LAST_KEY); } catch { /* ignore */ }
  }
}

export function rememberLast(id: string) {
  try { localStorage.setItem(LAST_KEY, id); } catch { /* private mode */ }
}

export function lastProjectId(): string | null {
  try { return localStorage.getItem(LAST_KEY); } catch { return null; }
}

/** test helper */
export function _resetDbForTests() {
  dbPromise = null;
}

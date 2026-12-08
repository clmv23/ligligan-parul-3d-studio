import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDemoProject, createProjectFromTemplate, TEMPLATES } from '../domain/templates';
import { parseProjectJson, validateProject, ValidationError, MAX_IMPORT_BYTES } from '../domain/schema';
import { serializeProject, importProjectJson, exportFileName } from '../persistence/importExport';
import { saveProject, loadProject, listProjects, deleteProject } from '../persistence/localProjects';
import { generateBulbs } from '../domain/geometry';
import { evaluateShow } from '../domain/sequenceEvaluator';

describe('serialization roundtrip', () => {
  it('export -> import preserves geometry, colours and show, with a new id', () => {
    const p = createProjectFromTemplate('sunburst-spiral');
    p.geometry.layers[1].panelColor = '#123456';
    p.show.tracks[2].events[0].startMs = 2500;
    const json = serializeProject(p);
    const back = importProjectJson(json);
    expect(back.id).not.toBe(p.id);
    expect(back.geometry).toEqual(p.geometry);
    expect(back.show).toEqual(p.show);
    expect(back.sceneSettings).toEqual(p.sceneSettings);
    // rendered output is identical
    const layout = generateBulbs(back.geometry);
    const a = evaluateShow(p.show, layout, p.geometry.layers, 4321, { reducedFlashing: true });
    const b = evaluateShow(back.show, layout, back.geometry.layers, 4321, { reducedFlashing: true });
    expect(Array.from(a.brightness)).toEqual(Array.from(b.brightness));
  });

  it('never writes audio bytes or paths into exported JSON', () => {
    const p = createDemoProject();
    p.localAudioMetadata = { name: 'song.mp3', size: 1234, type: 'audio/mpeg', lastModified: 1, bpm: 100, offsetMs: 0 };
    (p.localAudioMetadata as unknown as Record<string, unknown>).data = 'AAAA';
    const json = serializeProject(p);
    expect(json).not.toContain('AAAA');
    expect(JSON.parse(json).localAudioMetadata).toEqual({ name: 'song.mp3', size: 1234, type: 'audio/mpeg', lastModified: 1, bpm: 100, offsetMs: 0 });
  });

  it('all templates and the demo project validate', () => {
    for (const t of TEMPLATES) expect(() => validateProject(createProjectFromTemplate(t.id))).not.toThrow();
    expect(() => validateProject(createDemoProject())).not.toThrow();
  });

  it('predictable filenames', () => {
    expect(exportFileName('My Parol!', 'json', new Date('2026-12-08T10:00:00Z'))).toBe('my-parol-2026-12-08.json');
  });
});

describe('import validation rejects bad input safely', () => {
  const good = () => JSON.parse(serializeProject(createDemoProject()));
  const rejects = (data: unknown, msg: RegExp) => {
    expect(() => parseProjectJson(typeof data === 'string' ? data : JSON.stringify(data))).toThrow(ValidationError);
    try { parseProjectJson(typeof data === 'string' ? data : JSON.stringify(data)); } catch (e) { expect((e as Error).message).toMatch(msg); }
  };
  it('invalid JSON', () => rejects('{not json', /not valid JSON/));
  it('newer schema version', () => { const d = good(); d.schemaVersion = 99; rejects(d, /newer/); });
  it('missing schema version', () => { const d = good(); delete d.schemaVersion; rejects(d, /schemaVersion is missing/); });
  it('negative duration', () => { const d = good(); d.show.tracks[0].events[0].durationMs = -5; rejects(d, /durationMs/); });
  it('unknown effect id', () => { const d = good(); d.show.tracks[0].events[0].effect = 'strobe'; rejects(d, /effect/); });
  it('extreme bulb counts', () => { const d = good(); d.geometry.layers[1].bulbsPerMotif = 100000; rejects(d, /bulbsPerMotif/); });
  it('total bulb budget', () => { const d = good(); d.geometry.layers.forEach((l: { count: number; bulbsPerMotif: number }) => { l.count = 48; l.bulbsPerMotif = 120; }); rejects(d, /maximum/); });
  it('bad colour', () => { const d = good(); d.geometry.layers[0].panelColor = 'javascript:alert(1)'; rejects(d, /colour/); });
  it('track pointing to a missing group', () => { const d = good(); d.show.tracks[0].groupId = 'nope'; rejects(d, /does not match/); });
  it('huge field', () => { const d = good(); d.title = 'x'.repeat(5000); rejects(d, /too long/); });
  it('oversized file', () => rejects(' '.repeat(MAX_IMPORT_BYTES + 1), /too large/));
  it('prototype pollution keys are ignored, not executed', () => {
    const text = serializeProject(createDemoProject()).replace('"title"', '"__proto__": {"polluted": true}, "title"');
    const p = parseProjectJson(text);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((p as unknown as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('IndexedDB local projects', () => {
  it('save -> list -> load gives the same project; delete removes it', async () => {
    const p = createProjectFromTemplate('sampaguita-bloom', 'Bloom test');
    p.geometry.layers[2].depthZ = 0.61;
    await saveProject(p);
    const list = await listProjects();
    expect(list.some((s) => s.id === p.id && s.title === 'Bloom test')).toBe(true);
    const loaded = await loadProject(p.id);
    expect(loaded).toEqual(p);
    await deleteProject(p.id);
    expect(await loadProject(p.id)).toBeNull();
  });
});

import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { openApp, trackErrors, imageStats, imageDiff, studioState, seekTo, playheadMs, waitForScene } from './helpers';

test.describe('desktop studio', () => {
  test('loads a non-empty 3D scene without console errors', async ({ page }) => {
    const errors = trackErrors(page);
    await openApp(page);
    await expect(page.getByRole('heading', { name: /Ligligan Parul/ })).toBeVisible();
    const shot = await page.locator('.viewer canvas').screenshot();
    const s = await imageStats(page, shot);
    expect(s.std).toBeGreaterThan(12); // not a flat, empty canvas
    expect(s.colorfulFrac).toBeGreaterThan(0.01); // coloured panels/bulbs are visible
    expect(errors).toEqual([]);
  });

  test('front, side and back camera views all show the parol, and differ', async ({ page }) => {
    await openApp(page);
    const viewer = page.locator('.viewer canvas');
    await page.getByTestId('view-front').click();
    await page.waitForTimeout(1500);
    const front = await viewer.screenshot();
    await page.getByTestId('view-side').click();
    await page.waitForTimeout(1500);
    const side = await viewer.screenshot();
    await page.getByTestId('view-back').click();
    await page.waitForTimeout(1500);
    const back = await viewer.screenshot();
    for (const img of [front, side, back]) expect((await imageStats(page, img)).std).toBeGreaterThan(10);
    expect(await imageDiff(page, front, side)).toBeGreaterThan(8);
    expect(await imageDiff(page, front, back)).toBeGreaterThan(4);
    await page.getByTestId('reset-camera').click();
  });

  test('editing layer depth and count changes the 3D view and the document', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('view-side').click();
    await page.waitForTimeout(1500);
    const before = await page.locator('.viewer canvas').screenshot();
    await page.waitForTimeout(400);
    const noise = await imageDiff(page, before, await page.locator('.viewer canvas').screenshot());
    await page.getByTestId('layer-inner-petals').click();
    const depthInput = page.getByRole('spinbutton', { name: 'Depth offset (Z) value' });
    await depthInput.fill('1.2');
    await page.getByTestId('slider-count').fill('16');
    await page.waitForTimeout(800);
    const after = await page.locator('.viewer canvas').screenshot();
    expect(await imageDiff(page, before, after)).toBeGreaterThan(Math.max(0.5, noise * 4));
    const st = await studioState(page);
    const inner = st.project.geometry.layers.find((l) => l.id === 'inner-petals')!;
    expect(inner.depthZ).toBeCloseTo(1.2, 5);
    expect(inner.count).toBe(16);
    // undo restores the count
    await page.getByTestId('undo-btn').click();
    expect((await studioState(page)).project.geometry.layers.find((l) => l.id === 'inner-petals')!.count).toBe(12);
  });

  test('hide and isolate affect real layers', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('view-front').click();
    await page.waitForTimeout(1500);
    const all = await page.locator('.viewer canvas').screenshot();
    await page.getByTestId('isolate-center-star').click();
    await page.waitForTimeout(600);
    const iso = await page.locator('.viewer canvas').screenshot();
    expect((await studioState(page)).isolatedLayerId).toBe('center-star');
    expect(await imageDiff(page, all, iso)).toBeGreaterThan(8);
    expect((await imageStats(page, iso)).std).toBeGreaterThan(5); // the isolated star is still drawn
    await page.getByTestId('isolate-center-star').click();
    await page.getByTestId('hide-outer-ring').click();
    expect((await studioState(page)).project.geometry.layers.find((l) => l.id === 'outer-ring')!.visible).toBe(false);
  });

  test('timeline drives the bulbs: different times render differently, same time renders the same', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('view-front').click();
    await page.waitForTimeout(1500);
    const canvas = page.locator('.viewer canvas');
    await seekTo(page, 1500);
    const a1 = await canvas.screenshot();
    await seekTo(page, 10500);
    const finale = await canvas.screenshot();
    await seekTo(page, 1500);
    const a2 = await canvas.screenshot();
    expect(await imageDiff(page, a1, finale)).toBeGreaterThan(3);
    // environment twinkle is subtle; the parol frame itself must match closely
    expect(await imageDiff(page, a1, a2)).toBeLessThan(1.5);
  });

  test('play, pause, stop, scrub, loop and speed behave as labelled', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('play-btn').first().click();
    await page.waitForTimeout(1200);
    const t1 = await playheadMs(page);
    expect(t1).toBeGreaterThan(600);
    await page.getByTestId('play-btn').first().click(); // pause
    const p1 = await playheadMs(page);
    await page.waitForTimeout(500);
    expect(await playheadMs(page)).toBeCloseTo(p1, 0);
    await page.getByTestId('stop-btn').first().click();
    expect(await playheadMs(page)).toBe(0);
    await expect(page.getByTestId('time-readout').first()).toHaveText(/^0\.00 \//);
    // scrub: click the middle of the ruler
    const ruler = page.getByTestId('ruler');
    const box = (await ruler.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect(Math.abs((await playheadMs(page)) - 6000)).toBeLessThan(250);
    // 2x speed
    await page.getByTestId('speed-select').first().selectOption('2');
    await seekTo(page, 0);
    await page.getByTestId('play-btn').first().click();
    await page.waitForTimeout(1000);
    await page.getByTestId('play-btn').first().click();
    expect(await playheadMs(page)).toBeGreaterThan(1500);
    // loop wraps near the end
    await seekTo(page, 11700);
    await page.getByTestId('play-btn').first().click();
    await page.waitForTimeout(600);
    await page.getByTestId('play-btn').first().click();
    expect(await playheadMs(page)).toBeLessThan(2000);
    // loop off stops at the end
    await page.getByTestId('loop-btn').first().click();
    await seekTo(page, 11700);
    await page.getByTestId('play-btn').first().click();
    await page.waitForTimeout(700);
    expect(await playheadMs(page)).toBe(12000);
    await expect(page.getByRole('button', { name: 'Play show' }).first()).toBeVisible();
  });

  test('timeline events can be added, dragged, edited, deleted, and undone', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('tab-animate').click();
    // edit an existing event through the inspector
    await page.getByTestId('ev-c1').click();
    await page.getByTestId('select-effect').selectOption('chase');
    await expect(page.getByTestId('ev-c1')).toContainText('Chase');
    // drag it right by ~2 seconds
    const lane = (await page.getByTestId('lane-center-star').boundingBox())!;
    const blk = (await page.getByTestId('ev-c1').boundingBox())!;
    await page.mouse.move(blk.x + blk.width / 2, blk.y + blk.height / 2);
    await page.mouse.down();
    await page.mouse.move(blk.x + blk.width / 2 + (lane.width * 2) / 12, blk.y + blk.height / 2, { steps: 8 });
    await page.mouse.up();
    let ev = (await studioState(page)).project.show.tracks.find((t) => t.groupId === 'center-star')!.events.find((e) => e.id === 'c1')!;
    expect(ev.startMs).toBeGreaterThanOrEqual(1500);
    expect(ev.startMs).toBeLessThanOrEqual(2500);
    // numeric start input
    await page.getByRole('spinbutton', { name: 'Start value' }).fill('2.5');
    ev = (await studioState(page)).project.show.tracks.find((t) => t.groupId === 'center-star')!.events.find((e) => e.id === 'c1')!;
    expect(ev.startMs).toBe(2500);
    // add event via + at playhead
    await seekTo(page, 6000);
    await page.getByTestId('add-outer-ring').click();
    const ring = (await studioState(page)).project.show.tracks.find((t) => t.groupId === 'outer-ring')!;
    expect(ring.events.length).toBe(3);
    // delete then undo
    await page.getByTestId('delete-event').click();
    expect((await studioState(page)).project.show.tracks.find((t) => t.groupId === 'outer-ring')!.events.length).toBe(2);
    await page.keyboard.press('Control+z');
    expect((await studioState(page)).project.show.tracks.find((t) => t.groupId === 'outer-ring')!.events.length).toBe(3);
    // mute a track
    await page.getByTestId('mute-outer-ring').click();
    expect((await studioState(page)).project.show.tracks.find((t) => t.groupId === 'outer-ring')!.enabled).toBe(false);
  });

  test('save, reload and reopen keeps geometry and timeline', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('project-title').fill('Persistence Test');
    await page.getByTestId('layer-middle-ring').click();
    await page.getByRole('spinbutton', { name: 'Depth offset (Z) value' }).fill('0.9');
    await page.getByTestId('tab-animate').click();
    await page.getByTestId('ev-m1').click();
    await page.getByRole('spinbutton', { name: 'Start value' }).fill('2.5');
    await page.getByTestId('save-btn').click();
    await expect(page.getByTestId('save-status')).toContainText('Saved locally');
    const before = await studioState(page);
    await page.reload();
    await waitForScene(page);
    const after = await studioState(page);
    expect(after.project.title).toBe('Persistence Test');
    expect(after.project.id).toBe(before.project.id);
    expect(after.project.geometry).toEqual(before.project.geometry);
    expect(after.project.show).toEqual(before.project.show);
  });

  test('JSON export -> import roundtrip, and invalid files are rejected safely', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('project-title').fill('Roundtrip');
    await page.getByTestId('tab-preview').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-json').click()]);
    expect(dl.suggestedFilename()).toMatch(/^roundtrip-\d{4}-\d{2}-\d{2}\.json$/);
    const path = await dl.path();
    const text = fs.readFileSync(path!, 'utf8');
    const doc = JSON.parse(text);
    expect(doc.schemaVersion).toBe(1);
    const before = await studioState(page);
    await page.getByTestId('import-input').setInputFiles({ name: 'roundtrip.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(page.locator('.toast', { hasText: /Imported/ })).toBeVisible();
    const after = await studioState(page);
    expect(after.project.id).not.toBe(before.project.id);
    expect(after.project.title).toBe('Roundtrip (imported)');
    expect(after.project.geometry).toEqual(before.project.geometry);
    expect(after.project.show).toEqual(before.project.show);

    await page.getByTestId('import-input').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion": 99}') });
    await expect(page.locator('.toast.error')).toContainText(/Import failed/);
    await page.getByTestId('import-input').setInputFiles({ name: 'junk.json', mimeType: 'application/json', buffer: Buffer.from('<script>alert(1)</script>') });
    await expect(page.locator('.toast.error').last()).toContainText(/not valid JSON/);
    expect((await studioState(page)).project.id).toBe(after.project.id); // current project untouched
  });

  test('PNG snapshot downloads the rendered scene', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('tab-preview').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-png').click()]);
    expect(dl.suggestedFilename()).toMatch(/\.png$/);
    const buf = fs.readFileSync((await dl.path())!);
    expect(buf.subarray(1, 4).toString()).toBe('PNG');
    const s = await imageStats(page, buf);
    expect(s.std).toBeGreaterThan(10);
    expect(s.w).toBeGreaterThan(300);
  });

  test('templates are distinct and colour edits reach the 3D scene', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('view-front').click();
    await page.waitForTimeout(1500);
    const c = page.locator('.viewer canvas');
    const classic = await c.screenshot();
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('template-sunburst-spiral').first().click();
    await page.waitForTimeout(1800);
    const sun = await c.screenshot();
    expect(await imageDiff(page, classic, sun)).toBeGreaterThan(5);
    expect((await studioState(page)).project.geometry.layers.find((l) => l.id === 'outer-petals')!.panelColor).toBe('#e74d2d');
    await page.getByTestId('tab-design').click();
    await page.getByTestId('palette-ice').click();
    await page.waitForTimeout(600);
    const ice = await c.screenshot();
    expect(await imageDiff(page, sun, ice)).toBeGreaterThan(3);
  });

  test('festival preview enters and exits, tutorial checks real state', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('festival-bottom').click();
    await expect(page.locator('.festival-bar')).toBeVisible();
    await expect(page.locator('.left-panel')).toBeHidden();
    expect((await studioState(page)).project.show).toBeTruthy();
    await page.keyboard.press('Escape');
    await expect(page.locator('.left-panel')).toBeVisible();

    await page.getByTestId('open-tutorial').click();
    await expect(page.getByTestId('tutorial')).toBeVisible();
    await page.getByTestId('tutorial-next').click(); // step 2: add petals
    await expect(page.getByTestId('tutorial-status')).toContainText('Not done');
    await page.getByTestId('layer-inner-petals').click();
    await page.getByTestId('slider-count').fill('14');
    await expect(page.getByTestId('tutorial-status')).toContainText('Done');
  });

  test('SPA deep path and refresh load the app', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/some/deep/path?debug=1');
    await waitForScene(page);
    await page.reload();
    await waitForScene(page);
    expect(errors).toEqual([]);
  });
});

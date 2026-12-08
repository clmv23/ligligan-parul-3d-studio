import { test, expect } from '@playwright/test';
import { openApp, trackErrors, imageStats, studioState, playheadMs } from './helpers';

test.describe('mobile layout (Pixel 7 emulation, touch)', () => {
  test('viewer dominates, tabs and main actions are reachable, no horizontal overflow', async ({ page }) => {
    const errors = trackErrors(page);
    await openApp(page);
    const vw = page.viewportSize()!.width;
    const viewer = (await page.locator('.viewer').boundingBox())!;
    expect(viewer.width).toBeGreaterThan(vw * 0.9);
    expect(viewer.height).toBeGreaterThan(330);
    const s = await imageStats(page, await page.locator('.viewer canvas').screenshot());
    expect(s.std).toBeGreaterThan(10);
    for (const id of ['tab-build', 'tab-design', 'tab-lights', 'tab-animate']) await expect(page.getByTestId(id)).toBeVisible();
    await expect(page.getByTestId('tab-animate')).toContainText('Show');
    await expect(page.getByTestId('play-btn').last()).toBeVisible();
    await expect(page.getByTestId('save-btn')).toBeVisible();
    await expect(page.getByTestId('export-btn')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    // touch targets of the main nav are at least ~44px tall
    const tab = (await page.getByTestId('tab-build').boundingBox())!;
    expect(tab.height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test('Show tab exposes timeline and numeric event editing without dragging', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('tab-animate').tap();
    await expect(page.getByTestId('timeline')).toBeVisible();
    await page.getByTestId('ev-i2').tap();
    const start = page.getByRole('spinbutton', { name: 'Start value' });
    await start.scrollIntoViewIfNeeded();
    await start.fill('4');
    const ev = (await studioState(page)).project.show.tracks.find((t) => t.groupId === 'inner-petals')!.events.find((e) => e.id === 'i2')!;
    expect(ev.startMs).toBe(4000);
    await page.getByTestId('play-btn').last().tap();
    await page.waitForTimeout(800);
    expect(await playheadMs(page)).toBeGreaterThan(300);
  });

  test('menu opens project gallery with local-storage notice', async ({ page }) => {
    await openApp(page);
    await page.getByTestId('menu-btn').tap();
    await page.getByRole('menuitem', { name: /Projects/ }).tap();
    await expect(page.getByRole('dialog')).toContainText('saved only in this browser');
  });
});

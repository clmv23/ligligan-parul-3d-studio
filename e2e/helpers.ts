import { expect, type Page } from '@playwright/test';

/** Collect console errors and page errors for later assertions. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** Fresh app with empty storage, waiting until the 3D canvas has rendered. */
export async function openApp(page: Page, path = '/?debug=1') {
  await page.goto(path);
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise<void>((res) => {
      const r = indexedDB.deleteDatabase('ligligan-parul-3d');
      r.onsuccess = r.onerror = r.onblocked = () => res();
    });
  });
  await page.goto(path);
  await waitForScene(page);
}

export async function waitForScene(page: Page) {
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => !!(window as unknown as { __parol?: unknown }).__parol);
  await page.waitForTimeout(1200);
}

/** Pixel statistics of an element screenshot, decoded in the browser (no extra deps). */
export async function imageStats(page: Page, png: Buffer) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let sum = 0, sum2 = 0, bright = 0, colorful = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
      sum += l;
      sum2 += l * l;
      if (l > 140) bright++;
      if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 80) colorful++;
    }
    const mean = sum / n;
    return { mean, std: Math.sqrt(sum2 / n - mean * mean), brightFrac: bright / n, colorfulFrac: colorful / n, w: c.width, h: c.height };
  }, png.toString('base64'));
}

/** Mean absolute per-pixel difference between two screenshots (0..255). */
export async function imageDiff(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
    async ([x, y]) => {
      const load = async (s: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${s}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height).data;
      };
      const [da, db] = [await load(x), await load(y)];
      let diff = 0;
      for (let i = 0; i < Math.min(da.length, db.length); i += 4) diff += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      return diff / (da.length / 4) / 3;
    },
    [a.toString('base64'), b.toString('base64')] as const,
  );
}

type Studio = { getState(): Record<string, unknown> & { project: { id: string; title: string; show: { tracks: { groupId: string; enabled: boolean; events: { id: string; effect: string; startMs: number }[] }[] }; geometry: { layers: { id: string; depthZ: number; count: number; panelColor: string; visible?: boolean }[] } } } };

export async function studioState(page: Page) {
  return page.evaluate(() => {
    const s = (window as unknown as { __parol: { useStudio: Studio } }).__parol.useStudio.getState();
    return JSON.parse(JSON.stringify({ project: s.project, selectedLayerId: s.selectedLayerId, saveStatus: s.saveStatus, festival: s.festival, isolatedLayerId: s.isolatedLayerId }));
  }) as Promise<{
    project: ReturnType<Studio['getState']>['project'];
    selectedLayerId: string;
    saveStatus: string;
    festival: boolean;
    isolatedLayerId: string | null;
  }>;
}

export async function seekTo(page: Page, ms: number) {
  await page.evaluate((t) => {
    const tr = (window as unknown as { __parol: { transport: { pause(): void; seek(t: number): void } } }).__parol.transport;
    tr.pause();
    tr.seek(t);
  }, ms);
  await page.waitForTimeout(400);
}

export async function playheadMs(page: Page) {
  return page.evaluate(() => (window as unknown as { __parol: { transport: { getTime(): number } } }).__parol.transport.getTime());
}

import { test } from '@playwright/test';
import { openApp, seekTo } from './helpers';
const out = process.env.SHOT_DIR || 'e2e-shots';
test('capture screenshots', async ({ page }, info) => {
  test.setTimeout(180_000);
  await openApp(page);
  const p = info.project.name;
  await seekTo(page, 10300);
  await page.screenshot({ path: `${out}/${p}-full.png` });
  if (p === 'desktop') {
    for (const v of ['side', 'back']) {
      await page.getByTestId(`view-${v}`).click();
      await page.waitForTimeout(1600);
      await page.locator('.viewer').screenshot({ path: `${out}/${p}-${v}.png` });
    }
    await page.getByTestId('view-front').click();
    await seekTo(page, 4500);
    await page.waitForTimeout(1600);
    await page.locator('.viewer').screenshot({ path: `${out}/${p}-front-4500.png` });
    await page.getByTestId('env-day').click();
    await page.waitForTimeout(800);
    await page.locator('.viewer').screenshot({ path: `${out}/${p}-day.png` });
  } else {
    await page.getByTestId('tab-animate').tap();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${p}-show.png`, fullPage: true });
  }
});

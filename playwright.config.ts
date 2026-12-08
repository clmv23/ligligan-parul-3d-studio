import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests run against the PRODUCTION build served by `vite preview`
 * (run `npm run build` first). Uses the locally installed Chrome so no
 * browser download is needed; WebGL runs through SwiftShader in headless mode.
 */
const chromeArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export default defineConfig({
  testDir: './e2e',
  timeout: 150_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    launchOptions: { args: chromeArgs },
    acceptDownloads: true,
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } }, testIgnore: process.env.SHOT_DIR ? /mobile/ : /mobile|zz-shots/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome', launchOptions: { args: chromeArgs } }, testMatch: process.env.SHOT_DIR ? /mobile|zz-shots/ : /mobile/ },
  ],
});

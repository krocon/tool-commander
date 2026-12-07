import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const PORT = 4211;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = `${resolve(dirname(fileURLToPath(import.meta.url)), '../docs/screenshots')}/`;

async function waitForServer(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Dev server did not become ready at ${url}`);
}

await mkdir(OUT_DIR, { recursive: true });

const server = spawn('pnpm', ['ng', 'serve', '--host', '127.0.0.1', '--port', String(PORT)], {
  stdio: 'ignore',
});

try {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch();

  const captures = [
    {
      name: 'tools-dark.png',
      route: '/tools',
      viewport: { width: 1040, height: 720 },
      cfg: { theme: 'dark', windowMode: 'window' },
    },
    {
      name: 'tools-light.png',
      route: '/tools',
      viewport: { width: 1040, height: 720 },
      cfg: { theme: 'light', windowMode: 'window' },
    },
    {
      name: 'popover-dark.png',
      route: '/tools',
      viewport: { width: 440, height: 680 },
      cfg: { theme: 'dark', windowMode: 'popover' },
    },
    {
      name: 'projects-dark.png',
      route: '/projects',
      viewport: { width: 1040, height: 720 },
      cfg: { theme: 'dark', windowMode: 'window' },
    },
  ];

  for (const shot of captures) {
    const context = await browser.newContext({
      viewport: shot.viewport,
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.addInitScript((cfg) => {
      window.__TC_E2E_MODE__ = true;
      window.__TC_E2E_CONFIG__ = cfg;
    }, shot.cfg);
    await page.goto(`${BASE_URL}${shot.route}`, { waitUntil: 'networkidle' });
    await page.locator('main').waitFor({ state: 'visible' });
    await page.screenshot({ path: `${OUT_DIR}${shot.name}` });
    await context.close();
    console.log(`Captured ${shot.name}`);
  }

  await browser.close();
} finally {
  server.kill('SIGTERM');
}

// Run against the UI source with Playwright's headless Chromium.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../ui/', import.meta.url));
const { createServer } = await import(pathToFileURL(createRequire(root + 'package.json').resolve('vite')).href);
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    window.attempts = 0;
    Storage.prototype.setItem = key => {
      if (key === 'k-dash-sides-1') window.attempts++;
      throw new DOMException('Full storage', 'QuotaExceededError');
    };
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.attempts > 0, null, { timeout: 10000 });
  assert.deepEqual(errors, []);
  await page.locator('[data-tool=signals]').click({ timeout: 10000 });
  await page.locator('.tool[data-name=signals]').waitFor({ timeout: 3000 });
  await page.waitForFunction(() => window.attempts > 1);
  assert.deepEqual(errors, []);
  console.log('ok  side panels work with full storage');
} finally {
  await browser?.close();
  await server.close();
}

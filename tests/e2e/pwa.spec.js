import { expect, test } from '@playwright/test';

const PRODUCTION_URL = 'http://127.0.0.1:4174/';

test.describe('production PWA', () => {
  test('serves a valid manifest, registers a service worker and starts offline', async ({ page, context }) => {
    await page.goto(PRODUCTION_URL, { waitUntil: 'networkidle' });
    await expect(page.locator('#screen-menu')).toBeVisible();

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const response = await fetch(link.href);
      return { href: link.getAttribute('href'), status: response.status, json: await response.json() };
    });

    expect(manifest.status).toBe(200);
    expect(manifest.json.name).toBe('Cosmic Arkanoid');
    expect(manifest.json.display).toBe('standalone');
    expect(manifest.json.icons.length).toBeGreaterThan(2);

    for (const icon of manifest.json.icons) {
      const status = await page.evaluate(async (src) => {
        const response = await fetch(src);
        return response.status;
      }, icon.src);
      expect(status, icon.src).toBe(200);
    }

    const scope = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return registration.scope;
    });
    expect(scope).toContain('4174');

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#screen-menu')).toBeVisible();
    await expect(page.locator('#btn-play')).toBeVisible();
    await context.setOffline(false);
  });
});

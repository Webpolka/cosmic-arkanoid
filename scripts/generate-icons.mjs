import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const root = process.cwd();
const svgMarkup = fs.readFileSync(path.join(root, 'public/assets/icons/app-icon.svg'), 'utf8');
const output = path.join(root, 'public/assets/icons');
const executablePath = process.env.CHROMIUM_PATH
  || path.join(process.env.HOME ?? '', '.cache/ms-playwright/chromium-1155/chrome-linux/chrome');

const browser = await chromium.launch({
  executablePath,
  args: ['--no-sandbox'],
});

async function render(size, file, options = {}) {
  const { background = null, logoSize = size } = options;
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  await page.setContent(`
    <style>
      html, body { margin: 0; width: 100%; height: 100%; }
      body {
        display: grid;
        place-items: center;
        background: ${background ?? 'transparent'};
      }
      svg { display: block; width: ${logoSize}px; height: ${logoSize}px; }
    </style>
    ${svgMarkup}
  `);
  await page.waitForTimeout(120);
  await page.screenshot({
    path: path.join(output, file),
    omitBackground: background === null,
  });
  await page.close();
}

await render(512, 'icon-512.png');
await render(192, 'icon-192.png');
await render(512, 'icon-maskable-512.png', { background: '#050914', logoSize: 400 });
await render(180, 'apple-touch-icon.png', { background: '#04060e', logoSize: 156 });
await browser.close();
console.log('Generated PWA icons.');

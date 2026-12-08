import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1155/chrome-linux/chrome`, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, locale: 'en-US' });
await page.goto('http://127.0.0.1:4173/');
await page.locator('#btn-play').click();
await page.waitForTimeout(300);
await page.mouse.move(165 + (480/960)*1034, 98+689*0.7);
await page.waitForTimeout(100);
await page.keyboard.down('ArrowLeft');
await page.keyboard.down('ArrowRight');
for (let i=0;i<5;i++){ await page.waitForTimeout(50); console.log(i, await page.evaluate(()=>{const g=window.__COSMIC_ARKANOID__.game; return {x:g.paddle.x, axis:g.input.axis, pointer:g.input.pointerActive, keys:[...g.input.keys]};})); }
await page.keyboard.up('ArrowLeft');
await page.keyboard.up('ArrowRight');
await browser.close();

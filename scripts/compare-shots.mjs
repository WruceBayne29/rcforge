// Before/after comparison screenshots: desktop and phone, each element, plus the About dialog.
import { chromium } from 'playwright';
const [url, prefix] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
async function go(viewport, scale, name, fn) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('.sheet');
  await page.evaluate(() => document.fonts.ready);
  if (fn) await fn(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${prefix}-${name}.png`, fullPage: false });
  await ctx.close();
}
const ex = (id) => async (p) => {
  await p
    .selectOption('.actions select, select[aria-label="Load a worked example"]', id)
    .catch(async () => {
      await p.evaluate((id) => window.__loadExample?.(id), id);
    });
};
await go({ width: 1440, height: 900 }, 1, 'desktop-beam');
await go({ width: 1440, height: 900 }, 1, 'desktop-column', async (p) => {
  await p.keyboard.press('2');
});
await go({ width: 1440, height: 900 }, 1, 'desktop-footing', async (p) => {
  await p.keyboard.press('4');
});
await go({ width: 1440, height: 900 }, 1, 'desktop-scrolled', async (p) => {
  await p.evaluate(() => {
    const d = document.querySelector('.desk');
    if (d) d.scrollTop = 900;
    window.scrollTo(0, 900);
  });
});
await go({ width: 1440, height: 900 }, 1, 'desktop-about', async (p) => {
  await p.keyboard.press('?');
});
await go({ width: 390, height: 844 }, 2, 'phone-top');
await go({ width: 390, height: 844 }, 2, 'phone-sheet', async (p) => {
  await p.evaluate(() => document.querySelector('.sheet')?.scrollIntoView());
});
await browser.close();

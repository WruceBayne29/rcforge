// Measures layout shift on a cold, throttled load (DevTools "Slow 4G"), at phone and desktop width.
// Usage: node scripts/layout-shift.mjs [url]
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:4173/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let worst = 0;
for (const [label, viewport, mobile] of [
  ['phone', { width: 390, height: 844 }, true],
  ['desktop', { width: 1440, height: 900 }, false],
]) {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        window.__shifts.push({
          t: Math.round(e.startTime),
          value: e.value,
          afterInput: e.hadRecentInput,
          sources: e.sources.map((s) => {
            const n = s.node;
            return n && n.nodeType === 1
              ? `${n.tagName.toLowerCase()}.${[...n.classList].slice(0, 2).join('.')}`
              : String(n?.nodeName);
          }),
        });
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 562.5,
    downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8,
    uploadThroughput: (750 * 1024 * 0.9) / 8,
  });
  if (mobile) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForLoadState('networkidle', { timeout: 120000 });
  await page.waitForTimeout(3000);
  const shifts = await page.evaluate(() => window.__shifts);
  const load = shifts.filter((s) => !s.afterInput);
  // CLS as Chrome computes it: the largest session window (gaps < 1 s, window ≤ 5 s).
  let cls = 0;
  let current = 0;
  let start = -1;
  let last = -1;
  for (const s of load) {
    if (start < 0 || s.t - last > 1000 || s.t - start > 5000) {
      current = 0;
      start = s.t;
    }
    current += s.value;
    last = s.t;
    cls = Math.max(cls, current);
  }
  worst = Math.max(worst, cls);
  console.log(`${label}: CLS ${cls.toFixed(4)} over ${load.length} shifts`);
  for (const s of load)
    console.log(`  ${s.t} ms  ${s.value.toFixed(4)}  ${[...new Set(s.sources)].join(', ')}`);
  await context.close();
}
await browser.close();
process.exit(worst <= 0.1 ? 0 : 1);

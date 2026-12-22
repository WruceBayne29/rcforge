// End-to-end check: opens the app in headless Chromium and uses every feature.
// Usage: node scripts/e2e.mjs [url]   (default: the live GitHub Pages site)
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] ?? process.env.RCFORGE_URL ?? 'https://wrucebayne29.github.io/rcforge/';
const tmp = mkdtempSync(join(tmpdir(), 'rcforge-e2e-'));
const results = [];
const errors = [];

function check(name, condition, detail = '') {
  results.push({ name, ok: !!condition });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

// CHROMIUM_PATH points at a browser other than Playwright's own download, if needed.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const stamp = () => page.locator('.sheet .stamp-word').innerText();
const tab = (label) => page.getByRole('tab', { name: label }).click();
const selectedTab = () => page.locator('[role="tab"][aria-selected="true"]').innerText();
const openExamples = async () => {
  await page.getByRole('button', { name: 'Worked examples' }).click();
  await page.locator('[role="menu"]').waitFor();
};
const example = async (id) => {
  await openExamples();
  await page.locator(`[data-item="${id}"]`).click();
  await page.locator('[role="menu"]').waitFor({ state: 'detached' });
  await page.waitForTimeout(80);
};
const field = (name) => page.locator(`.inputs input[aria-label="${name}"]`);
const setField = async (name, value) => {
  const input = field(name);
  await input.fill(String(value));
  await input.press('Enter');
  await page.waitForTimeout(60);
};
const output = (title) =>
  page
    .locator('.calc tbody tr', { has: page.locator('.work b', { hasText: title }) })
    .first()
    .locator('.out-cell')
    .innerText();

try {
  // ---- 1. First load ----
  await page.goto(url, { waitUntil: 'networkidle' });
  check('page loads with the right title', (await page.title()).includes('RCForge'));
  await page.waitForSelector('.sheet');
  check('the beam sheet is shown by default', (await selectedTab()) === 'Beam');
  check('default beam is safe', (await stamp()) === 'SAFE');
  check('section drawing is drawn', (await page.locator('.figure svg circle').count()) >= 4);
  const steps = await page.locator('.calc:not(.schedule) tbody tr:not(.heading)').count();
  check('working is shown step by step', steps >= 15, `${steps} steps`);
  check(
    'steps carry clause references',
    (await page.locator('.ref-cell', { hasText: 'Cl. 38.1' }).count()) > 0,
  );
  check(
    'title block is present',
    (await page.locator('.title-block').innerText()).includes('IS 456 : 2000'),
  );
  check('bar schedule is shown', (await page.locator('.calc.schedule tbody tr').count()) >= 3);

  // ---- 2. Beam inputs drive the sheet ----
  const before = await output('Tension reinforcement');
  await setField('Overall depth', 600);
  const after = await output('Tension reinforcement');
  check('changing the depth changes the steel', before !== after, `${before} -> ${after}`);
  await setField('Width', 50);
  check(
    'impossible inputs are explained',
    (await page.locator('.problems').innerText()).includes('Width b must be at least 150'),
  );
  await setField('Width', 300);
  check('the sheet returns when the input is fixed', (await page.locator('.sheet').count()) === 1);

  await page.locator('.choice label', { hasText: 'T-beam' }).click();
  check('T-beam shows flange inputs', (await field('Flange width').count()) === 1);
  check(
    'T-beam applies the flange factor',
    (await page.locator('.ref-cell', { hasText: 'Fig. 6' }).count()) === 1,
  );
  await page.locator('.choice label', { hasText: 'Rectangular' }).click();

  await page.locator('.choice label', { hasText: 'Mu and Vu known' }).click();
  await setField('Design moment', 480);
  check(
    'a heavy moment gives a doubly reinforced section',
    (await output('Type of section')) === 'Doubly reinforced',
  );
  await setField('Design shear', 900);
  check('excessive shear is rejected', (await stamp()) === 'REVISE');
  await page.locator('.choice label', { hasText: 'Uniform load' }).click();
  await setField('Overall depth', 500);
  check('uniform loading restores a safe design', (await stamp()) === 'SAFE');

  // Form selects are Base UI selects: open, pick, and the sheet follows.
  const steelM25 = await output('Tension reinforcement');
  await page.getByRole('combobox', { name: 'Concrete grade' }).click();
  await page.getByRole('option', { name: 'M30' }).click();
  await page.waitForTimeout(60);
  check(
    'a form select changes the design',
    (await page.getByRole('combobox', { name: 'Concrete grade' }).innerText()).includes('M30') &&
      (await output('Tension reinforcement')) !== steelM25,
    `${steelM25} -> ${await output('Tension reinforcement')}`,
  );
  await page.locator('[role="listbox"]').waitFor({ state: 'hidden' });
  await page.getByRole('combobox', { name: 'Concrete grade' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('[role="listbox"]').waitFor({ state: 'visible' });
  await page.waitForTimeout(100);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  check(
    'a form select works from the keyboard',
    (await page.getByRole('combobox', { name: 'Concrete grade' }).innerText()).includes('M25'),
  );

  // ---- 3. Column ----
  await tab('Column');
  check(
    'column sheet shows the interaction chart',
    (await page.locator('.figure svg polyline').count()) === 2,
  );
  check('default column is safe', (await stamp()) === 'SAFE');
  check(
    'biaxial check is worked',
    (await page.locator('.work b', { hasText: 'Biaxial bending check' }).count()) === 1,
  );
  await setField('Axial load', 9000);
  check('an overloaded column must be revised', (await stamp()) === 'REVISE');
  await setField('Axial load', 1200);
  await setField('Unsupported length', 6);
  check(
    'a tall column is treated as slender',
    (await output('Slenderness ratios')).includes('Slender'),
  );
  await setField('Unsupported length', 3.2);
  await page.locator('.choice label', { hasText: 'Circular' }).click();
  check('circular columns are drawn', (await page.locator('.figure svg circle').count()) >= 8);
  await page.locator('.choice label', { hasText: 'Rectangular' }).click();

  // ---- 4. Slab ----
  await tab('Slab');
  check(
    'two-way slab uses Table 26',
    (await page.locator('.ref-cell', { hasText: 'Table 26' }).count()) === 1,
  );
  check('default slab is safe', (await stamp()) === 'SAFE');
  await page.locator('.choice label', { hasText: 'One-way' }).click();
  check(
    'one-way slab has distribution steel',
    (await page.locator('.work b', { hasText: 'Distribution steel' }).count()) === 1,
  );
  await setField('Short span', 7);
  check('a thin long slab fails deflection', (await stamp()) === 'REVISE');
  await setField('Short span', 4);
  await page.locator('.choice label', { hasText: 'Two-way' }).click();

  // ---- 5. Footing ----
  await tab('Footing');
  check(
    'footing plan and section are drawn',
    (await page.locator('.figure svg line').count()) > 20,
  );
  check('default footing is safe', (await stamp()) === 'SAFE');
  check(
    'punching shear is checked',
    (await page.locator('.work b', { hasText: 'Punching shear' }).count()) === 1,
  );
  await setField('Depth', 250);
  check('a shallow footing fails in shear', (await stamp()) === 'REVISE');
  await setField('Depth', 0);

  // ---- 6. Worked examples ----
  await openExamples();
  const examples = await page
    .locator('[role="menu"] [data-item]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-item')));
  await page.keyboard.press('Escape');
  check('there are at least 8 worked examples', examples.length >= 8, `${examples.length}`);
  for (const id of examples) {
    await example(id);
    check(`example "${id}" gives a workable design`, ['SAFE', 'CHECK'].includes(await stamp()));
  }

  // ---- 7. Save, open, share, PDF ----
  await example('beam-tee');
  await page.locator('.title-block input[aria-label="Prepared by"]').fill('A. Student');
  const [json] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.actions button', { hasText: 'Save' }).click(),
  ]);
  const jsonPath = join(tmp, 'design.json');
  await json.saveAs(jsonPath);
  const saved = JSON.parse(readFileSync(jsonPath, 'utf8'));
  check(
    'save downloads the design as JSON',
    saved.format === 'rcforge-project' &&
      saved.beam.shape === 'tee' &&
      saved.author === 'A. Student',
  );

  await example('footing-square');
  await page.setInputFiles('input[type="file"]', jsonPath);
  await page.waitForTimeout(150);
  check(
    'open restores the saved design',
    (await page.locator('.title-block input[aria-label="Job title"]').inputValue()).includes(
      'T-beam',
    ),
  );
  const bad = join(tmp, 'bad.json');
  writeFileSync(bad, '{"beam": {"b": "wide"}}');
  await page.setInputFiles('input[type="file"]', bad);
  const errorToast = page.locator('[data-sonner-toast][data-type="error"]');
  await errorToast.first().waitFor();
  check(
    'a malformed file is refused with a reason',
    (await errorToast.first().innerText()).includes('must be a number'),
  );

  await page.locator('.actions button', { hasText: 'Share' }).click();
  await page.waitForFunction(() => location.hash.startsWith('#m='));
  const shared = page.url();
  check(
    'share puts the design in the link',
    shared.includes('#m=1.'),
    `${shared.length} characters`,
  );
  check(
    'share copies the link',
    (await page.evaluate(() => navigator.clipboard.readText()).catch(() => '')) === shared,
  );
  const second = await context.newPage();
  second.on('pageerror', (e) => errors.push(String(e)));
  await second.goto(shared, { waitUntil: 'networkidle' });
  await second.waitForSelector('.sheet');
  await second.waitForTimeout(250);
  check(
    'opening the link shows the same design',
    (await second.locator('.title-block input[aria-label="Job title"]').inputValue()).includes(
      'T-beam',
    ),
  );
  await second.close();

  const [pdf] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.locator('.actions button', { hasText: 'Download PDF' }).click(),
  ]);
  const pdfPath = join(tmp, 'sheet.pdf');
  await pdf.saveAs(pdfPath);
  const bytes = readFileSync(pdfPath);
  check(
    'PDF calculation sheet downloads',
    bytes.subarray(0, 5).toString() === '%PDF-' && bytes.length > 15000,
    `${bytes.length} bytes`,
  );
  check(
    'PDF is named after the job',
    pdf.suggestedFilename().endsWith('-beam.pdf'),
    pdf.suggestedFilename(),
  );

  // ---- 8. Guide, keys, layout, persistence ----
  await page.locator('.actions button', { hasText: 'About' }).click();
  const about = page.getByRole('dialog', { name: 'How to read this sheet' });
  check('the About note opens', (await about.innerText()).includes('How to read this sheet'));
  await page.keyboard.press('Escape');
  await about.waitFor({ state: 'detached' });
  check('Escape closes the About note', (await about.count()) === 0);
  await page.locator('.desk').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  await about.waitFor();
  check('"?" opens the About note', (await about.count()) === 1);
  await page.locator('.note button', { hasText: 'Show me round' }).click();
  check(
    'the tour starts',
    (await page.locator('.tour-card').innerText()).includes('1 OF 4') ||
      (await page.locator('.tour-card').innerText()).includes('1 of 4'),
  );
  check(
    'the tour highlights the element tabs first',
    (await page.locator('.tour-frame').count()) === 1,
  );
  await page.keyboard.press('ArrowRight');
  check(
    'arrow keys move through the tour',
    (await page.locator('.tour-card').innerText()).includes('2 of 4'),
  );
  for (let k = 0; k < 2; k++) await page.locator('.tour-card button.solid').click();
  await page.locator('.tour-card button.solid').click();
  check('the tour finishes', (await page.locator('.tour-frame').count()) === 0);
  await page.waitForTimeout(250);

  await page.locator('.desk').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('2');
  check('number keys switch element', (await selectedTab()) === 'Column');
  await page.getByRole('tab', { name: 'Column' }).focus();
  await page.keyboard.press('ArrowRight');
  check('arrow keys move between the element tabs', (await selectedTab()) === 'Slab');
  check(
    'keyboard focus is visible',
    await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'),
  );
  await page.keyboard.press('1');

  await page.getByRole('button', { name: 'Share' }).hover();
  await page.waitForTimeout(700);
  check(
    'toolbar buttons explain themselves on hover',
    (
      await page
        .locator('.tip')
        .innerText()
        .catch(() => '')
    ).includes('link'),
  );
  await page.mouse.move(700, 600);

  await page.emulateMedia({ media: 'print' });
  check(
    'printing shows the sheet alone',
    (await page.locator('.masthead').isHidden()) &&
      (await page.locator('.inputs').isHidden()) &&
      (await page.locator('.sheet').isVisible()),
  );
  await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' });
  check(
    'reduced motion turns the stamp animation off',
    (await page
      .locator('.sheet .stamp')
      .evaluate((el) => parseFloat(getComputedStyle(el).animationDuration))) <= 0.002,
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(150);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  check('phone layout has no sideways scroll', !overflow);
  check(
    'the sheet is still readable on a phone',
    (await page.locator('.sheet').boundingBox()).width > 300,
  );
  check(
    'on a phone the form waits in a bar at the bottom',
    (await page.locator('.input-bar').isVisible()) &&
      (await page.locator('aside.inputs').count()) === 0,
  );
  await page.locator('.input-bar').getByRole('button', { name: 'Edit' }).click();
  const drawer = page.getByRole('dialog', { name: 'Design inputs' });
  await drawer.waitFor();
  await drawer.locator('input[aria-label="Overall depth"]').fill('300');
  await drawer.locator('input[aria-label="Overall depth"]').press('Enter');
  await page.waitForTimeout(100);
  check(
    'the bottom sheet edits the design and shows the verdict',
    (await drawer.locator('.stamp-word').innerText()) === (await stamp()) &&
      (await page.locator('.input-bar').innerText()).includes('300'),
  );
  await drawer.getByRole('button', { name: 'Done' }).click();
  await drawer.waitFor({ state: 'detached' });
  check('the bottom sheet closes', (await drawer.count()) === 0);
  check(
    'the phone toolbar keeps every action in a menu',
    await (async () => {
      await page.getByRole('button', { name: 'More actions' }).click();
      await page.locator('[role="menu"]').waitFor();
      await page.waitForTimeout(200);
      const items = await page.locator('[role="menu"] [role="menuitem"]').allInnerTexts();
      await page.keyboard.press('Escape');
      return ['Open', 'Save', 'Share', 'Print', 'About'].every((a) =>
        items.some((t) => t.startsWith(a)),
      );
    })(),
  );
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.sheet');
  check(
    'the last design is restored after a reload',
    (await page.locator('.title-block input[aria-label="Job title"]').inputValue()).includes(
      'T-beam',
    ),
  );
} catch (e) {
  check('script ran to completion', false, String(e).slice(0, 300));
}

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed on ${url}`);
process.exit(failed.length === 0 ? 0 : 1);

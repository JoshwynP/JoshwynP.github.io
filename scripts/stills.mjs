// Photographs the mountain at every stop, for the inside pages, link previews and browsers without WebGL.
// Start the site (npm run dev), then: npm i --no-save playwright && npx playwright install chromium && node scripts/stills.mjs [stop ...]
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import sharp from 'sharp';
const { chromium } = createRequire(import.meta.url)('playwright');

const site = process.env.SITE ?? 'http://localhost:4321/', out = process.env.OUT ?? 'src/assets/stills', only = process.argv.slice(2), shots = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 2400, height: 1300 } });
await page.goto(site);
await page.waitForFunction(() => document.documentElement.classList.contains('running'), null, { timeout: 120_000 });
await page.addStyleTag({ content: 'header, .run, .profile { visibility: hidden !important; }' });
const ids = await page.evaluate(() => { window.run.frozen = true; return [...document.querySelectorAll('[data-stop]')].map((e) => e.dataset.stop); });
for (const id of ids.filter((i) => !only.length || only.includes(i))) {
  await page.evaluate((stop) => {
    const { run } = window, k = run.sections.findIndex((e) => e.dataset.stop === stop);
    run.seen = run.marks[k];
    run.still(run.marks[k]);
  }, id);
  shots.push([id, await page.screenshot({ type: 'png' })]);
  console.log(id);
}
await browser.close();
// Saved at the end, because the dev server reloads the page when a picture changes.
await mkdir(out, { recursive: true });
for (const [id, png] of shots) await sharp(png).jpeg({ quality: 84, mozjpeg: true }).toFile(`${out}/${id}.jpg`);

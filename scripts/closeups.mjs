// Takes the pictures that come from the board on the home page:
//   src/assets/closeups  the block on the chip, for the top of each project page
//   src/assets/stills    each small model, for the display on the home page and the version without 3D
//   public/og.jpg        the whole board, for link previews
//
//   npm run dev
//   node scripts/closeups.mjs            all of them
//   node scripts/closeups.mjs bert       just one
// Needs Playwright, which isn't a dependency of the site: npm i --no-save playwright
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
const { chromium } = createRequire(import.meta.url)('playwright');
const pages = readdirSync('src/content/projects').map((f) => f.replace('.mdx', '')), models = [...readFileSync('src/chip/models.ts', 'utf8').matchAll(/^  '?([\w-]+)'?\(\) \{$/gm)].map((m) => m[1]).filter((id) => id !== 'build');
const only = process.argv.slice(2), jobs = [...pages.map((id) => ['chip', id]), ...models.map((id) => ['model', id]), ['home', 'home']].filter(([, id]) => !only.length || only.includes(id));
// Saved elsewhere until the end, because the dev server reloads when a picture changes.
const out = mkdtempSync(join(tmpdir(), 'board-'));
for (const d of ['src/assets/closeups', 'src/assets/stills', 'public']) mkdirSync(join(out, d), { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const views = { chip: { width: 1600, height: 760 }, model: { width: 484, height: 480 }, home: { width: 1440, height: 756 } };
// One page for each kind, moved from item to item, because loading the board takes longer than drawing it.
async function take(kind) {
  const ids = jobs.filter((j) => j[0] === kind).map((j) => j[1]);
  if (!ids.length) return;
  const page = await browser.newPage({ viewport: views[kind], deviceScaleFactor: kind === 'chip' ? 1.5 : 1, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:4321/${kind === 'home' ? '' : `?shot=${kind}#${ids[0]}`}`);
  await page.waitForSelector('html.ready', { state: 'attached', timeout: 60000 });
  for (const id of ids) {
    if (kind !== 'home') await page.evaluate((id) => { location.hash = id; }, id);
    await page.waitForTimeout(900);
    const shot = sharp(await page.screenshot({ timeout: 60000 }));
    if (kind === 'home') await shot.resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 88 }).toFile(join(out, 'public/og.jpg'));
    else await shot.jpeg({ quality: 84, mozjpeg: true }).toFile(join(out, `src/assets/${kind === 'chip' ? 'closeups' : 'stills'}/${id}.jpg`));
    console.log(kind, id);
  }
}
await Promise.all(Object.keys(views).map(take));
await browser.close();
cpSync(out, '.', { recursive: true });

// Takes the close-up of each block that heads its project page, and the picture for link previews.
//   npm run dev
//   node scripts/closeups.mjs            all of them
//   node scripts/closeups.mjs bert       just one
// Needs Playwright, which isn't a dependency of the site: npm i --no-save playwright
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import sharp from 'sharp';
const { chromium } = createRequire(import.meta.url)('playwright');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : [...readdirSync('src/content/projects').map((f) => f.replace('.mdx', '')), 'home'];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(ids.map(async (id) => {
  const home = id === 'home', page = await browser.newPage({ viewport: home ? { width: 1200, height: 690 } : { width: 1600, height: 760 }, deviceScaleFactor: home ? 1 : 1.5, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:4321/${home ? '' : `?shot#${id}`}`);
  await page.waitForSelector('html.ready', { timeout: 120000 });
  await page.waitForTimeout(2500);
  const shot = await page.screenshot({ timeout: 120000 });
  if (home) await sharp(shot).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 88 }).toFile('public/og.jpg');
  else await sharp(shot).jpeg({ quality: 84, mozjpeg: true }).toFile(`src/assets/closeups/${id}.jpg`);
  console.log(id);
}));
await browser.close();

// Photographs each project's 3D scene for the project cards, link previews and the no-3D fallback.
// Only needed after changing a scene. With `npm run dev` running in another window:
//   npx playwright install chromium && node scripts/stills.mjs
import { readdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4321';
const ids = process.argv[3]?.split(',') ?? readdirSync('src/content/projects').map((f) => f.replace('.mdx', ''));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
for (const id of ids) {
  await page.goto(`${base}/projects/${id}/#still`);
  await page.waitForSelector('.running');
  await page.addStyleTag({ content: '[data-scene]{height:1000px!important} .say,header.site{display:none!important}' });
  // Part way down the page is where each scene is at its most complete.
  await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }));
  await page.waitForTimeout(3500);
  const picture = await page.evaluate(() => {
    const { stage } = window.world;
    stage.renderer.render(stage.scene, stage.camera);
    return stage.renderer.domElement.toDataURL('image/jpeg', 0.92);
  });
  writeFileSync(`src/assets/stills/${id}.jpg`, Buffer.from(picture.split(',')[1], 'base64'));
  await page.goto('about:blank');
  console.log(id);
}
await browser.close();

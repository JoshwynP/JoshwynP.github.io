// Photographs the 3D scenes for the project cards, link previews and the version of the site without 3D.
// Only needed after changing a scene. With `npm run dev` running in another window:
//   npx playwright install chromium && node scripts/stills.mjs
// Add names to redo only some of them: node scripts/stills.mjs http://localhost:4321 geotab,tennis
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4321';
const only = process.argv[3]?.split(',');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
for (const path of ['/', '/jobs/', '/projects/', '/school/']) {
  await page.goto(base + path);
  const ids = await page.locator('[data-stop]').evaluateAll((all) => all.map((s) => s.id));
  for (const id of ids.filter((i) => only?.includes(i) ?? true)) {
    await page.goto('about:blank');
    await page.goto(`${base}${path}#still=${id}`);
    await page.waitForSelector('.running');
    // The opening tiles take a moment to land.
    await page.waitForTimeout(['jobs', 'projects', 'school'].includes(id) ? 9000 : 3500);
    if (id === 'bert') {
      // Caught with a wave part way across.
      await page.evaluate(() => window.world.stops.find((s) => s.id === 'bert').piece.controls[0].press());
      await page.waitForTimeout(1800);
    }
    const picture = await page.evaluate(() => {
      const { stage } = window.world;
      stage.renderer.render(stage.scene, stage.camera);
      return stage.renderer.domElement.toDataURL('image/jpeg', 0.92);
    });
    writeFileSync(`src/assets/stills/${id}.jpg`, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(id);
  }
}
await browser.close();

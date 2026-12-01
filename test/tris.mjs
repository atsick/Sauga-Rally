// usage: node test/tris.mjs q frac -> triangles by category (in-frustum approximation using camera frustum test on bounding spheres)
import puppeteer from 'puppeteer-core';
const [q = 'medium', frac = '0.12'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message));
await page.goto('file://' + new URL('../dist/gravel-road.html', import.meta.url).pathname + '?q=' + q);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
await page.evaluate((f) => window.__game.teleport(+f, 60, 0), frac);
await new Promise((r) => setTimeout(r, 5000));
const res = await page.evaluate(() => {
  const g = window.__game, cam = g.camera, scene = g.sc.scene || g.renderer.__scene;
  const out = {}; let tot = 0;
  const proj = cam.projectionMatrix, view = cam.matrixWorldInverse;
  const pm = proj.clone().multiply(view);
  const e = pm.elements;
  const planes = [];
  for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) planes.push([e[3] + s * e[a], e[7] + s * e[a + 4], e[11] + s * e[a + 8], e[15] + s * e[a + 12]]);
  const seen = scene || null;
  return { hasScene: !!seen, keys: Object.keys(g.sc).slice(0, 30) };
});
console.log(JSON.stringify(res));
await browser.close();

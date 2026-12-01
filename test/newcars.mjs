// Browser smoke test of the car bodies in the real game (no screenshots): node test/newcars.mjs [html] after a build.
// Loads on Low with traffic, reports the load time, the traffic pool, then drives each body as the player's car for a moment, puts one of
// each new body in traffic behind and ahead (so the main view and the mirror both draw them), damages them, and lists console errors.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const html = process.argv[2] || fileURLToPath(new URL('../dist/gravel-road.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=640,360', '--enable-precise-memory-info'] });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || ((m.type() === 'warn' || m.type() === 'warning') && !/ReadPixels|willReadFrequently/.test(m.text()))) logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
const t0 = Date.now();
await page.goto('file://' + html + '?q=low&police=0');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 600000 });
const loadS = (Date.now() - t0) / 1000;
const out = await page.evaluate(async () => {
  const g = window.__game, T = g.traffic, R = g.renderer, wait = (ms) => new Promise((r) => setTimeout(r, ms)), res = {};
  res.pool = T.pool.filter((t) => !t.cop).map((t) => t.name).join(','); res.poolSize = T.pool.length;
  res.geometries = R.info.memory.geometries; res.programs0 = R.info.programs.length; res.heapMB = Math.round(performance.memory.usedJSHeapSize / 1048576);
  g.teleport(0.3, 40, 0); T.clear(); await wait(500);
  const s = T.playerS(), bodies = res.pool.split(','), placed = [];
  res.player = {};
  for (const b of bodies) { g.setBody(b); g.carMesh.reset(); g.carMesh.sync(g.car); await wait(400); res.player[b] = g.body === b; }
  let k = 0;
  for (const b of ['pickup', 'lada', 'niva', 'jeep', 'loaf', 'truck', 'estate', 'coupe', 'mini']) { const t = T.place(b, s + (k % 2 ? -1 : 1) * (16 + 11 * k), 1, 11); k++; if (t) { t.A.applyDamage(0.3, 1.2, 0.2, 0, -1, 8); placed.push(b + ':' + t.A.dents.length); } else placed.push(b + ':NOT PLACED'); }
  await wait(4000);
  res.placed = placed.join(' '); res.programs1 = R.info.programs.length; res.mirrorRenders = g.mirror.renders;
  return res;
});
console.log(JSON.stringify(Object.assign({ loadSeconds: Math.round(loadS) }, out), null, 1)); console.log('console:', logs.length ? logs.slice(0, 10) : 'clean');
await browser.close();

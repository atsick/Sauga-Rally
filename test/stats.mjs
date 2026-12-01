// usage: node test/stats.mjs [q] [frac] [speed]  -> per-frame draw calls / triangles with all passes counted
import puppeteer from 'puppeteer-core';
const [q = 'medium', frac = '0.1', spd = '60'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GL Driver|GPU stall|\[t\]/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file://' + new URL('../dist/gravel-road.html', import.meta.url).pathname + '?q=' + q);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
await page.evaluate((f, s) => window.__game.teleport(+f, +s, 0), frac, spd);
await new Promise((r) => setTimeout(r, 3000));
await page.evaluate(() => { const g = window.__game; g.sc.prime(g.camera.position.x, g.camera.position.z); });
await new Promise((r) => setTimeout(r, 3000));
const res = await page.evaluate(() => new Promise((resolve) => {
  const g = window.__game; g.renderer.info.autoReset = false;
  requestAnimationFrame(() => { g.renderer.info.reset(); requestAnimationFrame(() => { const i = g.renderer.info; resolve({ calls: i.render.calls, tris: i.render.triangles, geo: i.memory.geometries, tex: i.memory.textures, progs: i.programs.length }); }); });
}));
console.log(q, frac, JSON.stringify(res));
console.log(logs.slice(0, 8).join('\n') || 'no console output');
await browser.close();

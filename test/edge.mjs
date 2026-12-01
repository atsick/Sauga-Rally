import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=medium');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 120000 });
await page.keyboard.press('KeyH');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// same place as the crash screenshot: look down at a stretch of road
const info = await page.evaluate(() => {
  const g = window.__game;
  g.setPaused(true);
  const w = g.world, i = 300;
  const x = w.road.rx[i], z = w.road.rz[i], y = w.road.ry[i];
  g.camera.position.set(x + 10, y + 14, z + 10);
  g.camera.lookAt(x, y, z);
  // sample heights across the road to compare terrain function with ribbon height
  const nx = -w.road.tz[i], nz = w.road.tx[i];
  const rows = [];
  for (let d = -9; d <= 9; d += 1.5) rows.push([d, +(w.heightAt(x + nx * d, z + nz * d) - y).toFixed(3)]);
  return { i, y, rows, tx: w.road.tx[i], tz: w.road.tz[i] };
});
console.log(JSON.stringify(info));
await sleep(1500);
await page.screenshot({ path: '/tmp/edge_a.png' });
await page.evaluate(() => { window.__game.sc.scene.traverse((o) => { if (o.isMesh && o.material && o.material.vertexColors && !o.material.map) o.material.wireframe = true; }); });
await sleep(1200);
await page.screenshot({ path: '/tmp/edge_b.png' });
await browser.close();

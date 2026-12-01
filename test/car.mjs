// usage: node test/car.mjs out.png "camX,camY,camZ" [offsetFromCar yes] [hour] ; places the camera relative to the car
import puppeteer from 'puppeteer-core';
const [out = '/tmp/car.png', rel = '5,1.6,5', hour = '14', q = '?q=medium', dmg, dirt] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GL Driver|GPU stall|\[t\]/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 400)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html' + q);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 150000 }).catch((e) => logs.push('wait: ' + e.message));
await page.keyboard.press('h');
await page.evaluate((rel, hour, dmg, dirt) => {
  if (dirt) window.__game.setDirt(+dirt);
  const g = window.__game; g.sc.setTimeOfDay(+hour);
  const [dx, dy, dz] = rel.split(',').map(Number);
  const c = g.car;
  // rel is in car-local axes: x right, z behind
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  const px = c.px + dx * cy + dz * sy, pz = c.pz - dx * sy + dz * cy;
  window.__camOverride = { pos: [px, c.y + dy - 0.5, pz], target: [c.px, c.y + 0.1, c.pz] };
  if (dmg) { for (const d of dmg.split(';')) { const [lon, lat, depth, nx, nz] = d.split(',').map(Number); c.dents.push({ lon, lat, y: 0.6, depth, radius: 0.8, nx: nx || 0, nz: nz === undefined ? -1 : nz }); } c.parts.hood = 1; c.parts.doorR = 1; c.parts.glassF = 1; c.parts.bumperF = 2; c.parts.lightL = 2; }
}, rel, hour, dmg || '', dirt || '');
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ path: out });
console.log(logs.slice(0, 12).join('\n') || 'no console output');
await browser.close();

// usage: node test/hud.mjs out.png "?q=medium&heat=3.5" frac speedKmh [dmg yes]
import puppeteer from 'puppeteer-core';
const [out = '/tmp/hud.png', q = '?q=medium', frac = '0.1', spd = '90', dmg] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1364,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1364, height: 768 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html' + q);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
await page.evaluate((frac, spd, dmg) => {
  const g = window.__game; g.teleport(+frac, +spd, 0); window.__input.up = true;
  if (dmg) { const c = g.car; c.dmg.front = 0.55; c.dmg.left = 0.3; c.wheels[0].dmg = 0.6; c.wheels[3].dmg = 0.25; c.engineHealth = 0.55; }
}, frac, spd, dmg || '');
await new Promise((r) => setTimeout(r, 3000));
await page.evaluate(() => { const g = window.__game; g.sc.prime(g.camera.position.x, g.camera.position.z); });
await new Promise((r) => setTimeout(r, 6000));
await page.screenshot({ path: out });
console.log(logs.slice(0, 8).join('\n') || 'no errors');
await browser.close();

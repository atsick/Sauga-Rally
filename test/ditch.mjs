// (20 Nov) pictures of the gravel road crown, the ditches and the dust: node test/ditch.mjs out [stage] [q] [n]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ditch', stage = '0', q = 'low', n = '3'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('file://' + html + '?q=' + q + '&hour=' + (process.env.HOUR || 16) + '&weather=' + (process.env.WX || 'sun') + '&stage=' + stage + '&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 300 });
// spots: gravel with a ditch on both sides, spread along the stage
const spots = process.env.SPOTS ? process.env.SPOTS.split(',').map(Number) : await page.evaluate((n) => { const W = window.__game.world, D = W.ditchA, c = []; for (let i = 20; i < W.M - 20; i++) if (D[i * 2] > 0.99 && D[i * 2 + 1] > 0.99) c.push(i * W.DS); const r = []; for (let k = 0; k < n; k++) r.push(c[Math.floor((k + 0.5) / n * c.length)]); return r; }, +n);
console.log('spots', spots.join(','));
for (const [k, s] of spots.entries()) {
  await page.evaluate((s) => { const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); g.car.vx = -Math.sin(g.car.yaw) * 22; g.car.vz = -Math.cos(g.car.yaw) * 22; g.input.up = true; }, s);
  await wait(4500);
  await page.screenshot({ path: `${out}_${k}_chase.png` });
  await page.evaluate(() => { window.__game.input.up = false; });
  if (process.env.SIDE) { // stopped, the camera turned to look across the road
    await page.evaluate((s) => { const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); }, s);
    await wait(1500); await page.keyboard.down('KeyQ'); await wait(+process.env.SIDE); await page.keyboard.up('KeyQ'); await wait(300);
    await page.screenshot({ path: `${out}_${k}_side.png` });
    await wait(3000);
  }
}
console.log(JSON.stringify(logs));
await browser.close();

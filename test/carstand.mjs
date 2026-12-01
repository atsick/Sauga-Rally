// (28 Nov, step 19) like carshots_rally.mjs, but the car STANDS on the road (no dust cloud in the way), optionally dirty and dented:
// [DIRT=0.7] [DENT=1] node test/carstand.mjs outDir cars stage s hour
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ps', cars = 'ridge,cub,sapphire,trio,solar,savanna', stage = '3', s0 = '4700', hour = '17'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + (process.env.Q || 'low') + '&hour=' + hour + '&weather=sun&stage=' + stage + '&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hideUI = () => page.evaluate(() => { for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui', 'rallyMenu', 'menu']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } document.querySelectorAll('body > div').forEach((d) => { if (d.id !== 'loading' && getComputedStyle(d).position === 'fixed') d.style.visibility = 'hidden'; }); });
const names = cars.split(',');
// 2. on the stage, the chase camera, the car rolling
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 300 });
for (const name of names) {
  await page.evaluate((n, s, DIRT, DENT) => { const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS); g.setBody(n); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); g.carMesh.reset(); g.carMesh.sync(g.car); g.car.vx = 0; g.car.vz = 0; if (DENT) { g.car.applyDamage && g.car.applyDamage(0.5, 0.2, 0.95, 1, 0); g.car.applyDamage && g.car.applyDamage(0.45, -1.7, -0.95, -1, 0); } g.carMesh.reset(); g.carMesh.sync(g.car); g.setDirt && g.setDirt(DIRT); }, name, Number(s0), Number(process.env.DIRT || 0), !!process.env.DENT);
  await wait(3500); await hideUI();
  await page.screenshot({ path: `${out}/s_${name}${process.env.DENT ? '_dent' : ''}.jpg`, type: 'jpeg', quality: 85 });
  await page.evaluate(() => { window.__game.input.up = false; });
}
console.log(JSON.stringify(logs));
await browser.close();

// Headless pictures of the rally screens (no physics needed): node test/rallyui.mjs outPrefix. Menu at the start, the progress bar
// during a run (car moved along the road, clock fed by hand), the results with split breakdown and standings; also checks car switching.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ui'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,620'] });
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 620 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
// one earlier run on record, so the bar has record pace and the results have something to compare with
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('rally_stage_best_v1', JSON.stringify({ sauga1: { all: { t: 300, car: 'hatch', splits: [105, 205] }, byCar: { hatch: 300 }, runs: [{ t: 300, car: 'hatch', splits: [105, 205], date: '13.11.2026' }, { t: 318.4, car: 'mini', splits: [112, 219], date: '13.11.2026' }] } })); } catch (e) { /* */ } });
await page.goto('file://' + html + '?q=low&hour=15');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 600000 });
await page.keyboard.press('h');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(4000);
const res = {};
await page.screenshot({ path: out + '_main.png' });
await page.keyboard.press('Enter'); await wait(800); await page.keyboard.press('Enter'); await wait(1500); // main menu -> stage -> car
res.carsInMenu = await page.evaluate(() => [...document.querySelectorAll('#rallyCard [data-car]')].map((b) => b.dataset.car).join(','));
await page.screenshot({ path: out + '_menu.png' });
res.body0 = await page.evaluate(() => window.__game.body);
await page.keyboard.press('ArrowRight'); await wait(1500); res.body1 = await page.evaluate(() => window.__game.body);
await page.keyboard.press('ArrowLeft'); await wait(1500);
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
res.run = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car;
  const put = (s) => { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); };
  for (let s = 30; s <= 3060; s += 30) { put(s); r.update(1.15); }
  return { prog: Math.round(r.progress), t: +r.time.toFixed(1), splits: r.splits.map((x) => +x.toFixed(1)), barCar: document.querySelector('#rallyBar [data-car]').style.left, rec: document.querySelector('#rallyBar [data-rec]').style.left, s1: document.querySelector('#rallyBar [data-st="0"]').textContent };
});
await wait(6000); await page.screenshot({ path: out + '_bar.png' });
res.end = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car;
  const put = (s) => { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); };
  for (let s = 3090; s <= W.stage.finishS + 20; s += 30) { put(s); r.update(1.0); if (r.state === 'done') break; }
  return { state: r.state, t: +r.time.toFixed(1), runs: r.best.runs.length, panel: document.getElementById('rallyCard').style.display, furniture: null };
});
await wait(3000); await page.screenshot({ path: out + '_results.png' });
res.logs = logs;
console.log(JSON.stringify(res, null, 1));
await browser.close();

// Pictures along a stage from the driver's eye height: node test/shots.mjs outPrefix stageIndex "s1,s2,..." [low] [hour]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/shot', stage = '1', list = '100', q = 'low', hour = '15'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) console.log('console.error: ' + m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + q + '&hour=' + hour + '&stage=' + stage);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of list.split(',').map(Number)) {
  await page.evaluate((s) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i];
    const x = R.rx[i] - tx * 9, z = R.rz[i] - tz * 9, j = Math.min(W.M - 1, i + 20);
    g.car.reset(R.rx[i], R.rz[i], Math.atan2(-tx, -tz));
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    window.__camOverride = { pos: [x, W.heightAt(x, z) + 2.6, z], target: [R.rx[j], R.ry[j] + 1.2, R.rz[j]] };
    g.sc.prime(x, z);
  }, s);
  await wait(Number(process.env.WAIT) || 8000); await page.screenshot({ path: `${out}_s${String(s).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 80 });
}
await browser.close();

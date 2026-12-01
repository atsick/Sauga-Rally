// (25 Nov) pictures along a stage from 2.6 m above the road, 9 m behind the spot, looking 60 m on, WITH the stage started (the menu pages
// show the garage since 20 Nov, so test/shots.mjs no longer shows the stage): node test/stageshots.mjs outPrefix stageIndex "s1,s2,..." [low] [hour]
// LOOK=deg turns the view (+ left), WX=sun|cloud|rain|snow
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/shot', stage = '3', list = '100', q = 'low', hour = '15'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + q + (hour === 'stage' ? '' : '&hour=' + hour) + '&stage=' + stage + '&weather=' + (process.env.WX || 'sun') + '&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run' || window.__game.rally.state === 'count', { timeout: 300000, polling: 300 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const look = (Number(process.env.LOOK) || 0) * Math.PI / 180;
for (const s of list.split(',').map(Number)) {
  await page.evaluate((s, look) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.max(0, Math.min(W.M - 1, Math.round(s / W.DS))), tx = R.tx[i], tz = R.tz[i];
    const x = R.rx[i] - tx * 9, z = R.rz[i] - tz * 9, j = Math.min(W.M - 1, i + 20);
    let dx = R.rx[j] - x, dz = R.rz[j] - z; const c = Math.cos(look), sn = Math.sin(look); [dx, dz] = [dx * c + dz * sn, -dx * sn + dz * c];
    g.car.reset(R.rx[i], R.rz[i], Math.atan2(-tx, -tz));
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    window.__camOverride = { pos: [x, W.heightAt(x, z) + 2.6, z], target: [x + dx, R.ry[j] + 1.2, z + dz] };
    g.sc.prime(x, z);
  }, s, look);
  await wait(Number(process.env.WAIT) || 7000); await page.screenshot({ path: `${out}_s${String(s).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 80 });
}
console.log(JSON.stringify(logs));
await browser.close();

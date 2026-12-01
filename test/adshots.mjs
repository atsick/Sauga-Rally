// (28 Nov) the advert boards of a stage, each from the driver's height 32 m before it: node test/adshots.mjs outPrefix stageIndex [low] [hour]
// (from stageshots.mjs) pictures along a stage from 2.6 m above the road, 9 m behind the spot, looking 60 m on, WITH the stage started (the menu pages
// show the garage since 20 Nov, so test/shots.mjs no longer shows the stage): node test/stageshots.mjs outPrefix stageIndex "s1,s2,..." [low] [hour]
// LOOK=deg turns the view (+ left), WX=sun|cloud|rain|snow
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ad', stage = '0', q = 'low', hour = '15'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + q + '&hour=' + hour + '&stage=' + stage + '&weather=' + (process.env.WX || 'sun') + '&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run' || window.__game.rally.state === 'count', { timeout: 300000, polling: 300 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const F = await page.evaluate(() => { const f = window.__game.stageFx.furniture; return { ads: f.ads, signs: f.signs, kraavi: f.kraavi, list: f.adList }; });
console.log(JSON.stringify(F));
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const [n, a] of F.list.entries()) {
  if (only && !only.includes(String(n))) continue;
  await page.evaluate((a, back) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.max(0, Math.min(W.M - 1, Math.round((a.s - back) / W.DS))), tx = R.tx[i], tz = R.tz[i];
    const x = R.rx[i], z = R.rz[i];
    g.car.reset(R.rx[i] - tx * 30, R.rz[i] - tz * 30, Math.atan2(-tx, -tz));
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui', 'mission', 'mapw', 'cluster', 'dmg']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    window.__camOverride = { pos: [x, W.heightAt(x, z) + 1.4, z], target: [a.x, a.y + 1.6, a.z] };
    g.sc.prime(x, z);
  }, a, Number(process.env.BACK) || 32);
  await wait(Number(process.env.WAIT) || 6000);
  if (process.env.DBG) console.log(await page.evaluate(() => JSON.stringify({ cam: window.__game.camera.position.toArray().map((v) => +v.toFixed(1)), ov: window.__camOverride && window.__camOverride.pos, st: window.__game.rally.state, gar: !!(window.__game.rally.garage || window.__game.rally.inGarage) })));
  await page.screenshot({ path: `${out}_${n}_${a.key}.jpg`, type: 'jpeg', quality: 82 });
}
console.log(JSON.stringify(logs));
await browser.close();

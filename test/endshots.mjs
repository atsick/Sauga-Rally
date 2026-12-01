// Pictures of places along a stage: node test/endshots.mjs outPrefix stage s1,s2,... [hour=17] [back=14] [up=2.4]
// The camera stands `back` m behind each distance and looks along the road (first = the road's direction).
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/es', stage = '0', list = '7400,7540', hour = '17', back = '14', up = '2.4'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) console.log('console.error: ' + m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=low&hour=' + hour + '&stage=' + stage + (process.env.PARAMS ? '&' + process.env.PARAMS : ''));
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of list.split(',').map(Number)) {
  await page.evaluate((s, back, up, look) => { window.__LOOK = look;
    const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i];
    g.car.reset(R.rx[i], R.rz[i], Math.atan2(-tx, -tz)); g.carMesh.reset(); g.carMesh.sync(g.car);
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    const x = R.rx[i] - tx * back, z = R.rz[i] - tz * back;
    window.__camOverride = { pos: [x, W.heightAt(x, z) + up, z], target: [R.rx[i] + tx * (window.__LOOK || 60), R.ry[i] + 1.2, R.rz[i] + tz * (window.__LOOK || 60)] };
    g.sc.prime(x, z);
  }, s, Number(back), Number(up), Number(process.env.LOOK || 60));
  await wait(Number(process.env.WAIT) || 6000);
  await page.screenshot({ path: `${out}_s${s}.jpg`, type: 'jpeg', quality: 80 });
}
await browser.close();

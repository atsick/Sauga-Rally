// The rally cars in the real game world and light: node test/carshots.mjs outPrefix [stage=0] [s=1300] [hour=16] [cars=a,b,...]
// Each car stands on the road and is photographed from front three-quarter and side-rear three-quarter.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/cs', stage = '0', s0 = '1300', hour = '16', cars = ''] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) console.log('console.error: ' + m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=low&hour=' + hour + '&stage=' + stage);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const names = (cars || 'ridge,cub,sapphire,trio,solar,savanna').split(',');
console.log('bodies', names.join(','));
for (const name of names) {
  for (const view of ['front', 'rear']) {
    await page.evaluate((name, view, s) => {
      const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i], lx = tz, lz = -tx;
      g.setBody(name); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-tx, -tz)); g.car.repair && g.car.repair(); g.carMesh.reset(); g.carMesh.sync(g.car);
      g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
      const cx = R.rx[i], cz = R.rz[i], d = view === 'front' ? 7.0 : 6.4, a = view === 'front' ? 0.62 : -0.62, side = view === 'front' ? 1 : 1;
      // front view: camera ahead of the car and to its left; rear view: behind and to the left
      const fwd = view === 'front' ? 1 : -1;
      const x = cx + tx * -fwd * d * Math.cos(a) * -1 + lx * d * Math.sin(Math.abs(a)) * side, z = cz + tz * -fwd * d * Math.cos(a) * -1 + lz * d * Math.sin(Math.abs(a)) * side;
      window.__camOverride = { pos: [x, W.heightAt(x, z) + 1.5, z], target: [cx, R.ry[i] + 0.7, cz] };
      g.sc.prime(x, z);
    }, name, view, Number(s0));
    await wait(Number(process.env.WAIT) || 6000);
    await page.screenshot({ path: `${out}_${name}_${view}.jpg`, type: 'jpeg', quality: 82 });
  }
}
await browser.close();

// (28 Nov, step 25) where each car's tyres meet the ground, by numbers: the car standing on a stage after it has settled; for every
// wheel the lowest tyre point (world) minus the ground height under that wheel (physics w.h), and the hub height above the ground.
// node test/rideheight.mjs [cars] [stage] [s]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [cars = '', stage = '0', s0 = '1300'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=640,360'] });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
await page.goto('file://' + html + '?q=low&weather=sun&stage=' + stage + '&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 300 });
const names = cars ? cars.split(',') : await page.evaluate(() => window.__game.bodyNames || []);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const name of names) {
  await page.evaluate((n, s) => { const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS); g.setBody(n); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); g.carMesh.reset(); g.carMesh.sync(g.car); g.car.vx = 0; g.car.vz = 0; }, name, Number(s0));
  await wait(4000);
  const r = await page.evaluate(() => {
    const g = window.__game, A = g.car, M = g.carMesh, out = [];
    M.root.updateMatrixWorld(true);
    for (let n = 0; n < 4; n++) {
      const w = A.wheels[n], grp = M.wheels[n].group; grp.updateMatrixWorld(true);
      let minY = 1e9; const v = grp.position.clone();
      grp.traverse((o) => { if (!o.isMesh || !o.geometry) return; const p = o.geometry.attributes.position; for (let k = 0; k < p.count; k += 3) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); if (v.y < minY) minY = v.y; } });
      out.push({ tyreBelow: +(minY - w.h).toFixed(3), hub: +(grp.position.y - w.h).toFixed(3), comp: +w.comp.toFixed(3) });
    }
    return { roll: +A.roll.toFixed(3), pitch: +A.pitch.toFixed(3), y: +(A.y - A.wheels.reduce((a, w) => a + w.h, 0) / 4).toFixed(3), wheelR: A.P.wheelR, lfree: A.P.lfree, w: out };
  });
  console.log(name, JSON.stringify(r));
}
await browser.close();

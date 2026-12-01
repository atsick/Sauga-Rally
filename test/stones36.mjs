// (step 36) the REAL roadside / forest-floor stones of a stage, headless: find stones of each size class near the road (world.collideCircle
// reports the stone's size), drive the car into each at about 45 km/h (repaired before each), and read what it did: mechanical damage
// (zones + wheels + engine), bodywork only (car.bodyCos), dents, parts. During the countdown the throttle lets the car go, so no 130 s
// wait for green is needed. node test/stones36.mjs outPrefix [stage]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/st36', stage = '0'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=low&police=0&traffic=0&weather=sun&stage=' + stage);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.evaluate(() => window.__game.rally.start()); await page.keyboard.down('ArrowUp');
const rows = [], want = [[0.3, 0.45, 'pebble'], [0.45, 0.6, 'small'], [0.7, 1.0, 'medium'], [1.15, 3, 'big']];
for (const [lo, hi, cls] of want) {
  let found = null;
  for (let s0 = 600; !found && s0 < 6600; s0 += 600) {
    await page.evaluate((s0) => { const g = window.__game, W = g.world, Rd = W.road, i = Math.round(s0 / W.DS); g.car.reset(Rd.rx[i], Rd.rz[i], Math.atan2(-Rd.tx[i], -Rd.tz[i])); }, s0); await wait(5000); // (let the verge be built there)
    found = await page.evaluate((lo, hi, s0) => { const g = window.__game, W = g.world, Rd = W.road, i0 = Math.round(s0 / W.DS);
      for (let i = i0 - 60; i < i0 + 60; i++) for (const sd of [1, -1]) for (const o of [W.halfW + 2.5, W.halfW + 5.5]) {
        const px = Rd.rx[i] - Rd.tz[i] * o * sd, pz = Rd.rz[i] + Rd.tx[i] * o * sd, P = 2.5, h = W.collideCircle(px, pz, P);
        if (!h || h.kind !== 2 || !(h.rock >= lo && h.rock < hi)) continue;
        const d = P + h.rock * 1.02 - h.pen, x = px - h.nx * d, z = pz - h.nz * d; // (the stone's centre)
        if (W.nearestRoad(x, z, W.halfW + 1.2)) continue;
        return { i, x, z, rock: +h.rock.toFixed(2) }; }
      return null; }, lo, hi, s0);
  }
  if (!found) { rows.push({ cls, found: null }); continue; }
  await page.evaluate((f) => { const g = window.__game, c = g.car, Rd = g.world.road, a = f.i - 6; c.repair(); c.lastImpact = 0; const dx = f.x - Rd.rx[a], dz = f.z - Rd.rz[a], l = Math.hypot(dx, dz), v = 12.5;
    c.reset(Rd.rx[a], Rd.rz[a], Math.atan2(-dx, -dz)); c.vx = dx / l * v; c.vz = dz / l * v; for (const w of c.wheels) w.omega = v / c.P.wheelR; c.gear = 3; }, found);
  try { await page.waitForFunction(() => window.__game.car.lastImpact > 0, { timeout: 240000, polling: 300 }); } catch (e) { /* missed */ }
  await wait(1500);
  const r = await page.evaluate(() => { const c = window.__game.car; return { impact: +c.lastImpact.toFixed(1), mech: +(c.dmg.front + c.dmg.rear + c.dmg.left + c.dmg.right + c.wheels.reduce((a, w) => a + w.dmg, 0) + (1 - c.engineHealth)).toFixed(3), wheels: c.wheels.map((w) => +w.dmg.toFixed(2)), engine: +c.engineHealth.toFixed(2), body: +Object.values(c.bodyCos).reduce((a, b) => a + b, 0).toFixed(3), dents: c.dents.length, parts: Object.keys(c.parts).filter((k) => c.parts[k]).length }; });
  rows.push(Object.assign({ cls, rock: found.rock }, r));
  await page.evaluate(() => { window.__game.setPhoto(true); }); await wait(800);
  await page.screenshot({ path: out + '_' + cls + '.jpg', type: 'jpeg', quality: 82 });
  await page.evaluate(() => { window.__game.setPhoto(false); });
}
await page.keyboard.up('ArrowUp');
for (const r of rows) console.log(JSON.stringify(r)); console.log('LOGS', JSON.stringify(logs));
await browser.close();

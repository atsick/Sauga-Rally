// Headless check of the rally game (gravel-road-rally.html): node test/stage.mjs [outDir] [q]. Saves a few pictures (start, gate, bridge,
// village, finish) and checks the run logic by moving the car along the road: countdown, splits in order, finish, best time saved,
// restart; also that cutting ahead does not count. Prints numbers and any console errors.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/stage', q = 'low', hour = '15'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=800,450'] });
const page = await browser.newPage(); await page.setViewport({ width: 800, height: 450 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || ((m.type() === 'warn' || m.type() === 'warning') && !/ReadPixels|willReadFrequently/.test(m.text()))) logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.evaluateOnNewDocument(() => { try { localStorage.removeItem('rally_stage_best_v1'); } catch (e) { /* */ } });
const t0 = Date.now();
await page.goto('file://' + html + '?q=' + q + '&hour=' + hour);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 600000 });
console.log('load s', Math.round((Date.now() - t0) / 1000));
await page.keyboard.press('h');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.env.SHOTS ? process.env.SHOTS.split(',') : null; // SHOTS=bridge,river: only those pictures, no run check
const shot = async (name, s, rel, look) => {
  if (ONLY && !ONLY.includes(name)) return;
  await page.evaluate((s, rel, look) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i], nx = -tz, nz = tx;
    const [a, up, side] = rel, x = R.rx[i] - tx * a + nx * side, z = R.rz[i] - tz * a + nz * side;
    const j = Math.min(W.M - 1, Math.round((s + look[0]) / W.DS));
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    window.__camOverride = { pos: [x, W.heightAt(x, z) + up, z], target: [R.rx[j] + nx * look[1], R.ry[j] + look[2], R.rz[j] + nz * look[1]] };
    g.sc.prime(x, z);
  }, s, rel, look);
  await wait(9000);
  await page.screenshot({ path: `${out}_${name}.png` });
};
const res = ONLY ? 'skipped' : await page.evaluate(async () => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car, wait = (ms) => new Promise((rs) => setTimeout(rs, ms)), o = {};
  o.stage = W.stage; o.state0 = r.state; o.mission = document.querySelector('#mission .l1').textContent;
  o.mirror = g.mirror.enabled; o.traffic = !!g.traffic; o.heatShown = document.getElementById('heat').style.display;
  const press = (code) => dispatchEvent(new KeyboardEvent('keydown', { code, key: code }));
  // the car must not move during the countdown even with the throttle down
  // (headless software GL runs at 1-2 frames a second and the game clock is physics time, so wait on the state, not on real time)
  const p0 = [car.px, car.pz]; r.start(); await wait(1500); o.stateCount = r.state; // (r.start() = main menu -> stage -> car -> Start)
  for (let k = 0; k < 120 && r.state === 'count'; k++) { o.movedInCountdown = +Math.hypot(car.px - p0[0], car.pz - p0[1]).toFixed(2); await wait(500); }
  o.jumpWithoutThrottle = r.jump;
  o.stateRun = r.state;
  const put = (s) => { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); };
  // cutting: jump 1 km ahead; progress must not follow
  put(1500); r.update(0.1); r.update(0.1); o.progAfterJump = Math.round(r.progress);
  // drive along in 30 m hops, 2 s of stage time each (the clock is fed by hand here)
  for (let s = 30; s <= W.stage.finishS + 20; s += 30) { put(s); r.update(1); r.update(1); if (r.state === 'done') break; }
  o.stateEnd = r.state; o.splits = r.splits.map((t) => +t.toFixed(1)); o.time = +r.time.toFixed(1);
  o.best = JSON.parse(localStorage.getItem('rally_stage_best_v1') || 'null');
  // a jump start: throttle down during the countdown
  press('Enter'); await wait(500); press('Enter'); await wait(1500); press('Enter'); await wait(800); window.__input.up = true; // (save the name, drive again, start)
  for (let k = 0; k < 120 && r.state === 'count'; k++) await wait(500);
  window.__input.up = false; o.jumpWithThrottle = r.jump; o.carsInMenu = [...document.querySelectorAll('[data-car]')].map((b) => b.dataset.car).join(',');
  await wait(1500); press('Enter'); await wait(1500); o.afterRestart = r.state; o.carAtStart = +Math.hypot(car.px - W.spawn.x, car.pz - W.spawn.z).toFixed(2);
  o.houses = W.houses.length; o.programs = g.renderer.info.programs.length;
  return o;
});
console.log(JSON.stringify(res, null, 1));
await shot('start', 5, [-10, 2.4, 3.5], [40, 0, 1.0]);
await shot('house', 2, [-6, 4.5, -8], [0, 15, 2]);
await shot('chase', 70, [7, 2.2, 0], [30, 0, 0.8]);
await shot('gate', 30, [22, 1.6, 0], [55, 0, 0.8]);
await shot('bridge', 900, [-5, 1.5, 0.5], [70, 0, 0]);
await shot('river', 945, [0, 2.4, 2.2], [0, 70, -2]);
await shot('river2', 945, [-30, 4, -22], [0, 0, -1.5]);
if (!ONLY || ONLY.includes('riverview')) { // from the river bank downstream, looking up the river at the bridge
  await page.evaluate(() => { const g = window.__game; g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } const W = g.world, rv = W.rivers[0], p = rv.pts[Math.max(0, rv.pts.length / 2 - 5 | 0)], q = rv.pts[rv.pts.length / 2 | 0], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
    const x = p[0] + dz / l * 9, z = p[1] - dx / l * 9; window.__camOverride = { pos: [x, W.heightAt(x, z) + 2.2, z], target: [q[0], rv.waterY + 1.5, q[1]] }; g.sc.prime(x, z); });
  await wait(9000); await page.screenshot({ path: `${out}_riverview.png` });
}
await shot('arch', 0, [0, 2.4, 0], [30, 0, 3.5]);
await shot('crowd', 870, [6, 1.8, 0.5], [45, 0, 1]);
await shot('tape', 120, [5, 1.7, 0.4], [40, 0, 0.8]);
await shot('marshal', 1925, [6, 1.6, 0.5], [35, -4, 1]);
await shot('fin', 7180, [6, 1.6, 0.5], [95, 0, 2.5]);
await shot('forest', 1700, [6, 1.5, 0.5], [60, 0, 0.6]);
await shot('village', 2470, [8, 1.6, 0.5], [90, 0, 1]);
await shot('flats', 2700, [4, 5, -6], [40, 10, 1]);
await shot('tower', 2985, [6, 1.6, 0.5], [60, 6, 6]);
await shot('farm', 3080, [6, 1.6, 0.5], [50, 14, 1]);
await shot('south', 3330, [6, 1.6, 0.5], [70, 0, 1]);
await shot('pond', 5370, [6, 1.6, 0.5], [40, -30, 0]);
await shot('fields', 5600, [6, 1.6, 0.5], [80, 0, 1]);
await shot('finish', 7200, [6, 1.6, 0.5], [70, 0, 1]);
await shot('above', 2700, [0, 160, 0], [1, 0, 0]);
console.log('console:', logs.length ? logs.slice(0, 12) : 'clean');
await browser.close();

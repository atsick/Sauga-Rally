// Headless check of the 15 Nov work: node test/step5.mjs outPrefix [low]
// Esc menu 'Car setup' tab with the tuning panel docked in it, no P pause, the car locked during a stage, the car braking by itself
// after the finish, number plates, and pictures of the arches and of the corrected corners of SS1.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/s5', q = 'low'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,620'] });
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 620 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
await page.goto('file://' + html + '?q=' + q + '&hour=15&weather=sun'); // (15 Nov: dry, and slicks for the finish check below: the old handling exactly)
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(2500);
const res = {};
// ---- Esc menu: Car setup ----
await key('KeyP'); res.pDoesNothing = await page.evaluate(() => document.getElementById('paused').classList.contains('hide'));
await key('Escape', 1200);
await page.evaluate(() => [...document.querySelectorAll('#menu .tab')].find((b) => b.dataset.t === 'Car setup').click()); await wait(1200);
await page.screenshot({ path: out + '_1setup.png' });
res.setup = await page.evaluate(() => {
  const t = document.getElementById('tune'), r = t.getBoundingClientRect(), g = window.__game, P = g.car.P;
  const rows = [...t.querySelectorAll('label')], row = rows.find((l) => /Ride height/.test(l.textContent)), inp = row.querySelector('input');
  const before = P.lfree; inp.value = 0.4; inp.dispatchEvent(new Event('input', { bubbles: true })); const after = P.lfree;
  const top = document.elementFromPoint(r.left + 40, r.top + 200);
  inp.value = before; inp.dispatchEvent(new Event('input', { bubbles: true }));
  return { docked: t.classList.contains('dock') && t.classList.contains('open'), onTheRight: r.left > innerWidth / 2 && r.right <= innerWidth + 1, clickable: !!(top && t.contains(top)), sliders: rows.length, rideHeight: [before, after, P.lfree] };
});
await page.evaluate(() => [...document.querySelectorAll('#menu .tab')].find((b) => b.dataset.t === 'Settings').click()); await wait(800);
res.carTabUndocks = await page.evaluate(() => !document.getElementById('tune').classList.contains('open'));
// (20 Nov) the car is chosen in the Garage page of the rally menu (the Esc menu of the rally game has no Car tab any more)
await key('Escape', 1000); await page.evaluate(() => window.__game.rally.go('garage')); await wait(800);
await page.evaluate(() => [...document.querySelectorAll('#rallyCard [data-car]')].find((b) => b.dataset.car === 'cubN').click()); await wait(1500);
res.carChosenInMenu = await page.evaluate(() => window.__game.body);
await page.screenshot({ path: out + '_2car.png' });
res.menuClosed = await page.evaluate(() => !document.getElementById('menu').classList.contains('open') && !document.getElementById('tune').classList.contains('dock'));
// ---- a stage: car locked, then the finish ----
await page.evaluate(() => window.__game.rally.go('stage')); await key('Enter', 1200); await key('Enter', 800); await key('Enter', 800); // (stage -> car -> tyres -> start)
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
await key('Escape', 1000);
res.lockedInRun = await page.evaluate(() => { const b0 = window.__game.body, tabs = [...document.querySelectorAll('#menu .tab')].map((b) => b.dataset.t); return { tabs, noCarTab: !tabs.includes('Car'), bodyStays: window.__game.body === b0 }; });
await key('KeyV', 600); res.vInRun = await page.evaluate(() => window.__game.body);
await key('Escape', 1000);
res.finish = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car, fin = W.stage.finishS; g.setTyre('slick');
  for (let s = 30; s <= fin - 45; s += 30) { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); r.update(1.1); }
  const i = Math.round((fin - 15) / W.DS), v = 33; car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); car.vx = R.tx[i] * v; car.vz = R.tz[i] * v; for (const w of car.wheels) w.omega = v / 0.31; car.gear = 4;
  let tDone = null, tStop = null, t = 0, sStop = 0;
  for (let k = 0; k < 240 * 20; k++) { const keys = r.input({ up: true, down: false, left: false, right: false, hand: false }); car.step(1 / 240, keys); r.update(1 / 240); t += 1 / 240; if (tDone === null && r.state === 'done') tDone = t; if (tDone !== null && tStop === null && car.speed < 0.5) { tStop = t; const n = W.nearestRoad(car.px, car.pz, 30); sStop = n ? n.s : -1; break; } }
  return { state: r.state, speedAtFinishKmh: Math.round(v * 3.6), secondsToStopWithThrottleHeld: tStop === null ? null : +(tStop - tDone).toFixed(1), stoppedMetresPastFinish: Math.round(sStop - fin), runOutLeft: Math.round(W.L - sStop), speedAfter3sMore: (() => { for (let k = 0; k < 720; k++) { car.step(1 / 240, r.input({ up: true })); } return +car.speed.toFixed(2); })() };
});
// ---- pictures ----
const shot = async (name, s, back, up, look) => {
  await page.evaluate((s, back, up, look) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i], x = R.rx[i] - tx * back, z = R.rz[i] - tz * back, j = Math.min(W.M - 1, i + look);
    g.car.repair(); g.carMesh.reset(); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-tx, -tz)); g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    window.__camOverride = { pos: [x, W.heightAt(x, z) + up, z], target: [R.rx[j], R.ry[j] + 1, R.rz[j]] }; g.sc.prime(x, z);
  }, s, back, up, look);
  await wait(7000); await page.screenshot({ path: `${out}_${name}.png` });
};
const F = await page.evaluate(() => ({ fin: window.__game.world.stage.finishS, old: [745, 800, 3030, 3220, 3560, 4860, 4900, 6000, 6850].map((s) => [s, 0]) }));
await shot('3plate', 12, 3.2, 0.8, 3);
await shot('4start', 9, 9, 2.4, 12); await shot('5finish', F.fin - 22, 9, 2.4, 12);
for (const s of [7600]) await shot('s' + s, s, 9, 2.6, 20);
res.furniture = await page.evaluate(() => window.__game.stageFx.furniture);
res.logs = logs; console.log(JSON.stringify(res, null, 1));
await browser.close();

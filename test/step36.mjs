// (step 36) headless, Low: (A) single stage SS1 with a seeded stage record: the new top-left HUD in the run (place among the crews, the
// gap to the fastest of them, the crew ahead, the record in the corner), a split; the finish at speed: the car stops by itself on the road,
// then (Drive again) a big boulder put on the road after the line: hit, but no damage counted. (The real roadside stones: test/stones36.mjs)
// node test/step36.mjs outPrefix
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/s36'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 }); // (headless software GL runs about 0.5-1 frame a second, the physics 1/12 s a frame)
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); localStorage.setItem('rally_records_epoch', '2');
  localStorage.setItem('rally_stage_best_v1', JSON.stringify({ sauga1: { all: { t: 330, car: 'ridgeN', name: 'Ats', splits: [110, 220] }, byCar: { ridgeN: 330 }, runs: [{ t: 330, car: 'ridgeN', name: 'Ats', splits: [110, 220], date: '29.11.2026' }] } })); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const R = {};
let F = 0;
const again = async () => { for (let k = 0; k < 5 && await page.evaluate(() => window.__game.rally.state === 'done'); k++) { await page.keyboard.press('Enter'); await wait(1200); } };
await page.goto('file://' + html + '?q=low&police=0&traffic=0&stage=0&weather=sun'); await loaded(); await wait(1500);
// place the car on the road at s (m), along it, at v m/s
const put = (s, v, side = 0) => page.evaluate((s, v, side) => { const g = window.__game, W = g.world, Rd = W.road, i = Math.round(s / W.DS); g.car.reset(Rd.rx[i] - Rd.tz[i] * side, Rd.rz[i] + Rd.tx[i] * side, Math.atan2(-Rd.tx[i], -Rd.tz[i])); g.car.vx = Rd.tx[i] * v; g.car.vz = Rd.tz[i] * v; for (const w of g.car.wheels) w.omega = v / g.car.P.wheelR; g.car.gear = v > 25 ? 5 : v > 12 ? 3 : 1; }, s, v, side);
// (the stage progress only follows the car in steps under 900 m, so long moves go in hops)
const hop = async (s1, v) => { let p = await page.evaluate(() => window.__game.rally.progress); while (s1 - p > 700) { p += 600; await put(p, 20); await wait(4000); } await put(s1, v); };
const hud = () => page.evaluate(() => { const b = document.getElementById('rallyBar'), q = (s) => b.querySelector(s); return { clock: q('[data-clock]').textContent, place: q('[data-live]').style.display !== 'none' ? q('[data-live]').textContent : '', gap: q('[data-gap]').style.display !== 'none' ? q('[data-gap]').textContent : '', near: q('[data-near]').textContent, next: q('[data-next]').textContent, rec: q('[data-recl]').textContent, splits: [...b.querySelectorAll('[data-st]')].map((e) => e.textContent), bubbles: [...b.querySelectorAll('[data-rvs] > div')].filter((e) => e.style.display === 'block').length, ring: q('[data-rec]').style.display }; });
F = await page.evaluate(() => window.__game.world.stage.finishS);
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 900000, polling: 500 });
R.hudStart = await hud();
await page.keyboard.down('ArrowUp'); await hop(1200, 25); await wait(25000);
R.hudRun = await hud();
await page.screenshot({ path: out + '_hud_run.png', clip: { x: 0, y: 0, width: 470, height: 175 } });
await page.screenshot({ path: out + '_hud_full.jpg', type: 'jpeg', quality: 82 });
const sp1 = await page.evaluate(() => window.__game.world.stage.splits ? window.__game.world.stage.splits[0] : 0);
await hop(sp1 - 25, 25); await page.waitForFunction(() => window.__game.rally.splits.length >= 1, { timeout: 300000, polling: 200 }); await wait(1500);
R.hudSplit = await hud(); R.splitBanner = await page.evaluate(() => { const e = document.getElementById('banner'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
await page.screenshot({ path: out + '_hud_split.png', clip: { x: 0, y: 0, width: 960, height: 260 } });
await page.keyboard.up('ArrowUp');
await page.evaluate(() => window.__game.car.repair()); await page.keyboard.down('ArrowUp');
// the finish at about 110 km/h
await hop(F - 50, 31); await wait(300);
await page.waitForFunction(() => window.__game.rally.state === 'done', { timeout: 300000, polling: 100 });
await page.keyboard.up('ArrowUp');
const stopTrack = async (tag) => {
  const d0 = await page.evaluate(() => JSON.stringify(window.__game.car.dmg) + JSON.stringify(window.__game.car.parts));
  const path = []; let shot = false;
  for (let k = 0; k < 200; k++) {
    const p = await page.evaluate(() => { const g = window.__game, c = g.car, q = g.world.nearestRoad(c.px, c.pz, 200); return { v: +c.speed.toFixed(1), s: q ? Math.round(q.s) : null, d: q ? +q.d.toFixed(1) : null, str: +c.str.toFixed(2), brk: +c.brk.toFixed(2) }; });
    path.push(p);
    if (!shot && p.v < 18) { shot = true; await page.screenshot({ path: out + '_' + tag + '_braking.jpg', type: 'jpeg', quality: 82 }); }
    if (p.v < 0.6 && k > 3) break; await wait(2500);
  }
  await page.screenshot({ path: out + '_' + tag + '_stopped.jpg', type: 'jpeg', quality: 82 });
  const d1 = await page.evaluate(() => JSON.stringify(window.__game.car.dmg) + JSON.stringify(window.__game.car.parts));
  return { stopPastLine: path[path.length - 1].s - F, maxOff: Math.max(...path.map((p) => p.d || 0)), endOff: path[path.length - 1].d, samples: path.filter((_, k) => k % 3 === 0), damageSame: d0 === d1, hw: await page.evaluate(() => window.__game.world.halfW) };
};
R.stop1 = await stopTrack('fin1');
await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 });
await page.screenshot({ path: out + '_results.jpg', type: 'jpeg', quality: 82 });
// Drive again, a big boulder on the road 45 m after the line, a crash after the finish must not count
await again();
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 900000, polling: 500 });
await page.evaluate((F) => { const g = window.__game, W = g.world, Rd = W.road, i = Math.round((F + 45) / W.DS); W.addCollider(Rd.rx[i], Rd.rz[i], 1.6, 1.5); }, F);
await page.keyboard.down('ArrowUp'); await put(F - 40, 33); await page.waitForFunction(() => window.__game.rally.state === 'done', { timeout: 300000, polling: 100 }); await page.keyboard.up('ArrowUp');
R.dmgAtLine2 = await page.evaluate(() => JSON.stringify(window.__game.car.dmg));
R.stop2 = await stopTrack('fin2');
R.dmgAfter2 = await page.evaluate(() => JSON.stringify(window.__game.car.dmg));
console.log(JSON.stringify(R, null, 1)); console.log('LOGS', JSON.stringify(logs));
await browser.close();

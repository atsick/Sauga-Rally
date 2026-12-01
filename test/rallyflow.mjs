// Headless check of the 14 Nov work: [CAR=trioN] node test/rallyflow.mjs outPrefix [low]  (CAR: the car the rally is driven with, step 19)
//  1. saved times without a driver name are deleted at load, the record is worked out again
//  2. solid things on SS1: bridge rails, the gate fence, roadside boulders, farm fences (the real car is stepped into them)
//  3. the rally: Start rally -> SS1 (car chosen) -> result -> SERVICE page -> SS2 loads with the same car -> result -> SERVICE -> SS3 -> result -> SERVICE -> SS4 -> result -> final result, saved
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/flow', q = 'low'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,620'] });
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 620 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument((CAR) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); window.__reseeded = (window.__reseeded || 0) + 1; localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); if (CAR) localStorage.setItem('rally_body', CAR); localStorage.setItem('rally_records_epoch', '2'); /* (25 Nov) else rally.js RECORDS_EPOCH wipes the seeded records: keep in step with it */
  localStorage.setItem('rally_stage_best_v1', JSON.stringify({ sauga1: { all: { t: 300, car: 'ridge', splits: [105, 205] }, byCar: { ridge: 300, cub: 318.4, trio: 330 }, runs: [{ t: 300, car: 'ridge', splits: [105, 205], date: '13.11.2026' }, { t: 318.4, car: 'cub', name: 'Ats', splits: [110, 215], date: '14.11.2026' }, { t: 325, car: 'ridge', name: '  ', splits: [112, 220] }, { t: 330, car: 'trio', name: 'Mari', splits: [115, 222], date: '14.11.2026' }] } })); } } catch (e) { /* */ } }, process.env.CAR || '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const st = () => page.evaluate(() => ({ reseeded: !!window.__reseeded && performance.getEntriesByType('navigation')[0].type, state: window.__game.rally.state, page: window.__game.rally.page, stage: window.__game.world.stage.id, car: window.__game.body, ev: window.__game.rally.event }));
const drive = () => page.evaluate(() => { // move the car along the road to the finish (the clock gets 1.1 s per 30 m)
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car;
  for (let s = 30; s <= W.stage.finishS + 45; s += 30) { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); r.update(1.1); if (r.state === 'done') break; }
  return { state: r.state, t: +r.time.toFixed(1), splits: r.splits.length };
});
// (step 32) Enter on the service park; a question box (repairs not chosen / tyres for a turning forecast) takes one more Enter each
const svcGo = async () => { const nav = page.waitForNavigation({ timeout: 900000, waitUntil: 'load' }); await page.keyboard.press('Enter');
  for (let k = 0; k < 3; k++) { await wait(1500); let ask = false; try { ask = await page.evaluate(() => !!document.querySelector('[data-ask]')); } catch (e) { break; } if (!ask) break; res.asked = (res.asked || 0) + 1; await page.keyboard.press('Enter'); }
  await nav; };
const res = {};
await page.goto('file://' + html + '?q=' + q + '&hour=15'); await loaded(); await wait(2500);
// ---- 1. nameless times gone ----
res.purge = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('rally_stage_best_v1')).sauga1; return { runs: b.runs.map((r) => [r.name, r.t, r.car]), record: b.all && [b.all.name, b.all.t, b.all.car], byCar: b.byCar }; });
res.open = await st(); await page.screenshot({ path: out + '_1main.png' });
// ---- 2. solid things (SS1) ----
res.solid = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, car = g.car, hw = W.halfW, o = {};
  const launch = (x, z, dx, dz, v) => { car.repair(); car.reset(x, z, Math.atan2(-dx, -dz)); car.vx = dx * v; car.vz = dz * v; for (const w of car.wheels) w.omega = v / 0.31; car.gear = 2; car.events.length = 0; };
  const dmg = () => +(car.dmg.front + car.dmg.rear + car.dmg.left + car.dmg.right).toFixed(3);
  { // bridge rail: across the deck at 30 degrees into the right-hand rail
    const b = W.bridges[0], i = Math.round((b.s0 + 6) / W.DS), tx = R.tx[i], tz = R.tz[i], nx = -tz, nz = tx, c = Math.cos(0.52), s = Math.sin(0.52);
    launch(R.rx[i], R.rz[i], tx * c + nx * s, tz * c + nz * s, 14);
    let far = 0, hit = null; for (let k = 0; k < 240 * 2.5; k++) { car.step(1 / 240, { up: true }); const r = W.nearestRoad(car.px, car.pz, 30); if (r && r.s < b.s1) far = Math.max(far, r.d); if (!hit) hit = car.events.find((e) => e.type === 'impact'); }
    o.bridge = { farthestFromCentre: +far.toFixed(2), railAt: +(hw + 0.35).toFixed(2), impactKind: hit && hit.kind, impactSpeed: hit && +hit.speed.toFixed(1), damage: dmg() };
  }
  { // the fence beside the gate: along the road, 12 m out to the right, into the fence line
    const i = Math.round(W.stage.gate / W.DS), tx = R.tx[i], tz = R.tz[i], nx = -tz, nz = tx, off = hw + 12;
    launch(R.rx[i] + nx * off - tx * 14, R.rz[i] + nz * off - tz * 14, tx, tz, 12);
    let along = -1e9, hit = null; for (let k = 0; k < 240 * 3; k++) { car.step(1 / 240, { up: true }); along = Math.max(along, (car.px - R.rx[i]) * tx + (car.pz - R.rz[i]) * tz); if (!hit) hit = car.events.find((e) => e.type === 'impact'); }
    o.gateFence = { farthestPastTheFence: +along.toFixed(2), impactKind: hit && hit.kind, damage: dmg() };
    // and the gate itself is open: straight down the middle of the road
    launch(R.rx[i] - tx * 14, R.rz[i] - tz * 14, tx, tz, 10);
    let a2 = -1e9, h2 = null; for (let k = 0; k < 240 * 3; k++) { car.step(1 / 240, { up: true }); a2 = Math.max(a2, (car.px - R.rx[i]) * tx + (car.pz - R.rz[i]) * tz); if (!h2) h2 = car.events.find((e) => e.type === 'impact'); }
    o.throughTheGate = { reached: +a2.toFixed(1), impact: !!h2 };
  }
  { // boulders: look for them where foliage.js puts them, then drive at the first big one
    let n = 0, first = null;
    for (let i = 0; i < W.M; i += 1) for (const sd of [-1, 1]) for (let d = hw + 2; d < hw + 10; d += 0.7) { const x = R.rx[i] - R.tz[i] * sd * d, z = R.rz[i] + R.tx[i] * sd * d, h = W.collideCircle(x, z, 0.05); if (h && h.kind === 2) { n++; if (!first && h.pen > 0.5 && !W.collideCircle(x - R.tx[i] * 9, z - R.tz[i] * 9, 1.2) && !W.collideCircle(x - R.tx[i] * 5, z - R.tz[i] * 5, 1.2)) first = { x, z, i }; d += 3; } }
    o.boulderProbeHits = n;
    if (first) { const tx = R.tx[first.i], tz = R.tz[first.i]; launch(first.x - tx * 9, first.z - tz * 9, tx, tz, 10); let hit = null, along = -1e9; for (let k = 0; k < 240 * 2; k++) { car.step(1 / 240, {}); along = Math.max(along, (car.px - first.x) * tx + (car.pz - first.z) * tz); if (!hit) hit = car.events.find((e) => e.type === 'impact'); } o.boulder = { atS: first.i * W.DS, carCentreGotTo: +along.toFixed(2), impactKind: hit && hit.kind, damage: dmg() }; }
  }
  { // farm fences: 2.4 m in front of the long wall of a house
    let withFence = 0; for (const h of W.houses) { const c = Math.cos(h.rot), s = Math.sin(h.rot); let f = false; for (const fr of [-1, 1]) for (const lx of [-h.w / 2 - 2, h.w / 2 + 2]) { const lz = fr * (h.d / 2 + 2.4), x = h.x + lx * c + lz * s, z = h.z - lx * s + lz * c, hh = W.collideCircle(x, z, 0.05); if (hh && hh.kind === 2) f = true; } if (f) withFence++; }
    o.housesWithSolidFence = withFence; o.houses = W.houses.length;
  }
  o.colliders = W.extraColliders; car.repair(); car.reset(W.spawn.x, W.spawn.z, W.spawn.yaw); g.carMesh.reset(); car.events.length = 0;
  return o;
});
// ---- 3. the rally ----
await key('Enter', 1500); res.rallyOverview = (await st()).page; await page.screenshot({ path: out + '_1bseason.png' });
// (28 Nov, step 26) the rally page chooses the season (SEASON=winter: one arrow press), Enter reloads SS1 with that season's weather
if (process.env.SEASON === 'winter') await key('ArrowRight', 800);
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(1500);
res.rallyStart = await st(); res.season = await page.evaluate(() => ({ season: window.__game.rally.event && window.__game.rally.event.season, plan: window.__game.wxPlan })); await page.screenshot({ path: out + '_2car.png' }); // (main > rally + season > car)
await key('ArrowRight', 1500); res.carPicked = (await st()).car;
await key('Enter', 1200); res.ss1service = (await st()).page; await key('Enter', 1200); res.ss1grid = (await st()).page; await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 }); // (car > service before SS1 > start line > countdown)
res.ss1 = await drive(); await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); await page.screenshot({ path: out + '_3ss1result.png' });
await key('Enter', 1500); // the name (prefilled) is saved
await key('Enter', 2500); res.service = await st(); await page.screenshot({ path: out + '_4service.png' });
await key('KeyV', 800); res.carAfterV = (await st()).car;
await svcGo();
await loaded(); await wait(3000); res.ss2grid = await st(); await page.screenshot({ path: out + '_5ss2grid.png' });
res.ss2furniture = await page.evaluate(() => window.__game.stageFx.furniture);
await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
res.ss2 = await drive(); await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); await page.screenshot({ path: out + '_6ss2result.png' });
await key('Enter', 1500); await key('Enter', 2500); res.service2 = await st(); await page.screenshot({ path: out + '_6bservice2.png' }); // (16 Nov: SS3 joined the rally)
await svcGo();
await loaded(); await wait(3000); res.ss3grid = await st(); await page.screenshot({ path: out + '_6css3grid.png' });
await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
res.ss3 = await drive(); await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); await page.screenshot({ path: out + '_6dss3result.png' });
await key('Enter', 1500); await key('Enter', 2500); res.service3 = await st(); await page.screenshot({ path: out + '_6eservice3.png' }); // (25 Nov: SS4 joined the rally)
await svcGo();
await loaded(); await wait(3000); res.ss4grid = await st(); await page.screenshot({ path: out + '_6fss4grid.png' });
await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
res.ss4 = await drive(); await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); await page.screenshot({ path: out + '_6gss4result.png' });
await key('Enter', 1500); await key('Enter', 2500); res.final = await st(); await page.screenshot({ path: out + '_7final.png' });
res.saved = await page.evaluate(() => ({ rally: JSON.parse(localStorage.getItem('rally_event_best_v1') || '[]').map((r) => [r.name, +r.total.toFixed(1), r.car, r.legs.map((t) => +t.toFixed(1))]), ss2runs: (JSON.parse(localStorage.getItem('rally_stage_best_v1')).sauga2 || { runs: [] }).runs.map((r) => [r.name, +r.t.toFixed(1), r.car]) }));
await key('Enter', 1500); res.afterFinal = await st();
await key('ArrowDown'); await key('ArrowDown'); await key('ArrowDown'); await key('Enter'); for (let k = 0; k < 4; k++) await key('ArrowRight'); /* (one tab per stage, then the whole rally) */ res.standings = await st(); await page.screenshot({ path: out + '_8rallystandings.png' });
await key('Backspace'); await key('ArrowUp'); await key('ArrowUp'); await key('Enter'); res.single = await st(); await page.screenshot({ path: out + '_9stagelist.png' });
res.logs = logs;
console.log(JSON.stringify(res, null, 1));
await browser.close();

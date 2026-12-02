// (step 39) Does the GAME change the driving physics? The same scripted keys from the same spot, driven (a) in node with car.js alone and
// (b) inside the built rally game on a real run (SS1 or SS4, sun, the right tyres: the tyre wear, spares, weather grip, stone and finish
// code all running as in play). Every physics step of the game is compared with node. Also prints what the game feeds the physics.
//   node test/slide39.mjs [stage 0 | 3] [steps]     (after node build.mjs; headless Chrome, a few minutes)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar, DEFAULTS as DEF } from '../src/car.js';
const [stArg = '0', nArg = '2400'] = process.argv.slice(2);
const ST = Number(stArg), NSTEP = Number(nArg), I0 = 40;
// the driver: the same function runs in node and in the page. Steers along the road ahead, holds about 60 km/h, brakes for bends.
function drive(car, W, s) {
  const R = W.road, M = R.rx.length, DS = W.DS;
  let best = 1e18; for (let j = Math.max(0, s.idx - 4); j < Math.min(M, s.idx + 30); j++) { const d = (R.rx[j] - car.px) ** 2 + (R.rz[j] - car.pz) ** 2; if (d < best) { best = d; s.idx = j; } }
  const v = car.speed, P = car.P, sp = Math.abs(car.u), idx = s.idx;
  let kmax = 0; for (let j = idx; j < Math.min(M - 3, idx + Math.round(40 / DS)); j++) { const a = R.tx[j - 2], b = R.tz[j - 2], c = R.tx[j + 2], d = R.tz[j + 2]; kmax = Math.max(kmax, Math.abs(a * d - b * c) / (4 * DS)); }
  const vt = Math.min(17, Math.sqrt((0.45 * 9.81) / Math.max(kmax, 1e-4)));
  const L = Math.max(7, 5 + 0.45 * v), j = Math.min(M - 1, idx + Math.round(L / DS));
  const beta = Math.atan2(car.w, Math.max(2, sp)), sV = Math.sin(car.yaw - beta), cV = Math.cos(car.yaw - beta);
  const dx = R.rx[j] - car.px, dz = R.rz[j] - car.pz, lat = dx * cV - dz * sV;
  const delta = Math.atan((2 * P.wheelbase * lat) / Math.max(25, dx * dx + dz * dz)) + beta;
  const dmax = P.steerMinAngle + (P.steerMaxAngle - P.steerMinAngle) * Math.exp(-((sp / P.steerSpeedRef) ** 2));
  const want = Math.max(-1, Math.min(1, delta / dmax));
  return { up: v < vt - 0.5, down: v > vt + 1.5, left: car.str > want + 0.02, right: car.str < want - 0.02, hand: false };
}
const FIELDS = ['px', 'pz', 'y', 'vx', 'vz', 'yaw', 'yawRate', 'roll', 'pitch'];

const W = createWorld(11, { stage: STAGES[ST] });
// (b) the game (run first: node then copies its spare-wheel weight)
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('file://' + html + '?q=low&police=0&traffic=0&weather=sun&wchange=none&stage=' + ST); await loaded(); await wait(1500);
const tyre = STAGES[ST].surfaces && STAGES[ST].surfaces[0][1] === 'tarmac' ? 'slick' : 'gravel';
await page.evaluate((t) => { const g = window.__game; g.setTyre(t); g.rally.start(); }, tyre);
await wait(800); await page.evaluate(() => window.__game.rally.update(6)); // (past the countdown)
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 120000, polling: 300 });
const before = await page.evaluate(() => { const g = window.__game, c = g.car, P = {}; for (const k in c.P) if (typeof c.P[k] !== 'object') P[k] = c.P[k];
  return { P, mu: c.P.surf.map((s) => s.name + ' ' + s.mu + ' rough ' + s.rough), wet: g.WEATHER.wet, gk: g.WEATHER.gk ? Object.assign({}, g.WEATHER.gk) : null, tyre: g.tyre, wheelsGk: c.wheels.map((w) => w.gk), dmg: c.wheels.map((w) => w.dmg), extraMass: c.P.extraMass, wx: g.wxNow, roadWet: g.roadWet }; });
// put the car at the same spot as node, then let the game's own frame loop run the physics with the driver's keys
await page.evaluate((src, i0, n, fields) => {
  const g = window.__game, c = g.car, W = g.world, R = W.road, drive = new Function('return ' + src)();
  c.repair(); c.reset(R.rx[i0], R.rz[i0], Math.atan2(-R.tx[i0], -R.tz[i0]));
  for (const w of c.wheels) w.hF = 0;
  const s = { idx: i0 }, inp = g.input, orig = c.step, log = []; window.__log = log; window.__extra = [];
  c.step = function (dt, keys) {
    if (log.length >= n) return orig.call(c, dt, keys);
    const k = drive(c, W, s); Object.assign(inp, k);
    if (keys !== inp) window.__extra.push('keys object not the input at step ' + log.length);
    orig.call(c, dt, inp);
    log.push(fields.map((f) => c[f]));
    if (log.length % 240 === 0) window.__extra.push({ step: log.length, gk: c.wheels.map((w) => +w.gk.toFixed(4)), wet: g.WEATHER.wet, Wgk: g.WEATHER.gk && g.WEATHER.gk.Gravel + '/' + g.WEATHER.gk.Tarmac, extraMass: c.P.extraMass, dmg: c.wheels.map((w) => +w.dmg.toFixed(3)) });
  };
}, drive.toString(), I0, NSTEP, FIELDS);
await page.waitForFunction((n) => window.__log.length >= n, { timeout: 1700000, polling: 2000 }, NSTEP);
const game = await page.evaluate(() => window.__log), extra = await page.evaluate(() => window.__extra);
await browser.close();
// (a) node, the same weight
const R = W.road;
const car = createCar(W); car.P.extraMass = before.extraMass || 0; // (the game carries one spare by default: the same weight here)
car.reset(R.rx[I0], R.rz[I0], Math.atan2(-R.tx[I0], -R.tz[I0]));
const ref = []; { const s = { idx: I0 }; for (let k = 0; k < NSTEP; k++) { car.step(1 / 240, drive(car, W, s)); ref.push(FIELDS.map((f) => car[f])); } }


let first = null, maxD = 0;
for (let k = 0; k < NSTEP; k++) for (let f = 0; f < FIELDS.length; f++) { if (!Object.is(ref[k][f], game[k][f]) && first === null) first = { step: k, field: FIELDS[f], node: ref[k][f], game: game[k][f] }; }
for (let k = 0; k < NSTEP; k++) maxD = Math.max(maxD, Math.hypot(ref[k][0] - game[k][0], ref[k][1] - game[k][1]));
console.log(JSON.stringify({ stage: ST + 1, tyre, steps: NSTEP, sameBitForBit: first === null, firstDifference: first, maxPositionGapM: +maxD.toFixed(4), logs }));
console.log(JSON.stringify({ P: Object.keys(before.P).filter((k) => before.P[k] !== (DEF[k])).map((k) => k + '=' + before.P[k]), mu: before.mu, wet: before.wet, gk: before.gk, tyre: before.tyre, wheelsGk: before.wheelsGk, dmg: before.dmg, extraMass: before.extraMass, wx: before.wx }));
for (const e of extra.slice(0, 8)) console.log(JSON.stringify(e));

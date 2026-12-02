// (step 36) the stop after the flying finish, in node (no rendering): the car crosses the line at speed on every stage, then stagecare.js
// autoStop drives (steers along the road + gentle brake pulses); OLD = the step-35 way (brake only, nobody steering). Per case: how far past
// the line it stops, how far it got off the road centre, the hardest braking, whether it hit anything.
// node test/finishstop.mjs [stages 0,1,2,3] [wet 0..1]
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar } from '../src/car.js';
import { WEATHER } from '../src/tire.js';
import { createStageCare } from '../src/stagecare.js';
const [stArg = '0,1,2,3', wet = '0'] = process.argv.slice(2);
WEATHER.wet = Number(wet);
const dt = 1 / 240, out = [];
// distance to the road centre line, by brute force over the samples near the last one (world.nearestRoad only looks in its grid cells)
function roadDist(R, x, z, near) { let best = 1e9, bs = 0; const M = R.rx.length; for (let i = Math.max(0, near - 120); i < Math.min(M - 1, near + 120); i++) { const sx = R.rx[i + 1] - R.rx[i], sz = R.rz[i + 1] - R.rz[i]; let t = ((x - R.rx[i]) * sx + (z - R.rz[i]) * sz) / (sx * sx + sz * sz); t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(R.rx[i] + sx * t - x, R.rz[i] + sz * t - z); if (d < best) { best = d; bs = i + t; } } return { d: best, idx: Math.floor(bs), s: bs * 3 }; }
for (const st of stArg.split(',').map(Number)) {
  const W = createWorld(11, { stage: STAGES[st] }), R = W.road, M = R.rx.length, DS = W.DS, F = W.stage.finishS, hw = W.halfW;
  for (const mode of ['new', 'old']) for (const [v0, off, yawE] of [[25, 0, 0], [33, 0, 0], [40, 0, 0], [33, 1.6, 0.06], [33, -1.6, -0.06], [36, 0.8, 0.12], [30, 0, 0.25], [30, -1, -0.25]]) {
    const car = createCar(W), care = createStageCare(car, W), i = Math.round((F - 12) / DS);
    if (process.env.ABS) car.P.abs = process.env.ABS === '1';
    const nx = -R.tz[i], nz = R.tx[i]; // (left of travel, see NOTES 'GOTCHA')
    car.reset(R.rx[i] + nx * off, R.rz[i] + nz * off, Math.atan2(-R.tx[i], -R.tz[i]) + yawE);
    car.vx = R.tx[i] * v0; car.vz = R.tz[i] * v0; for (const w of car.wheels) w.omega = v0 / car.P.wheelR; car.gear = 5;
    let done = false, t = 0, still = 0, maxD = 0, maxDec = 0, v1 = 0, hits = 0, sF = 0, lastV = v0, roll = 0;
    for (let k = 0; k < 240 * 30; k++) {
      const q = roadDist(R, car.px, car.pz, i);
      if (!done && q && q.s >= F) { done = true; sF = q.s; v1 = car.speed; }
      care.frame(done);
      const n0 = care.before();
      const keys = !done ? { up: true, down: false, left: false, right: false, hand: false }
        : mode === 'new' ? care.autoStop({ left: false, right: false }) : car.speed > 1.2 ? { up: true, down: true, left: false, right: false, hand: false } : { up: false, down: false, left: false, right: false, hand: true };
      car.step(dt, keys); care.after(n0);
      for (const e of car.events) if (e.type === 'impact') hits++;
      car.events.length = 0;
      if (done) {
        t += dt; if (q) maxD = Math.max(maxD, q.d); roll = Math.max(roll, Math.abs(car.roll));
        if (car.speed < 0.3) { still += dt; if (still > 1.5) break; } else still = 0;
      }
      lastV = car.speed;
    }
    const q = roadDist(R, car.px, car.pz, i);
    out.push({ st: STAGES[st].short, mode, v0, off, yawE, stopM: q ? Math.round(q.s - sF) : null, roadLeft: q ? Math.round((M - 1) * DS - q.s) : null, endOff: q ? +q.d.toFixed(1) : 99, maxOff: +maxD.toFixed(1), onRoad: !!q && q.d < hw + 0.3, avgDecG: +(v1 / Math.max(0.1, t - 1.5) / 9.81).toFixed(2), hits, secs: +t.toFixed(1), rollDeg: +(roll * 57.3).toFixed(1), dmg: +Object.values(car.dmg).reduce((a, b) => a + b, 0).toFixed(2) });
  }
}
for (const r of out) console.log(JSON.stringify(r));
const nw = out.filter((r) => r.mode === 'new'), ol = out.filter((r) => r.mode === 'old');
console.log('NEW: on the road at the stop', nw.filter((r) => r.onRoad).length, '/', nw.length, '· hits', nw.reduce((a, r) => a + r.hits, 0), '· max off centre', Math.max(...nw.map((r) => r.maxOff)), 'm · damage after the line', nw.reduce((a, r) => a + r.dmg, 0));
console.log('OLD: on the road at the stop', ol.filter((r) => r.onRoad).length, '/', ol.length, '· hits', ol.reduce((a, r) => a + r.hits, 0), '· max off centre', Math.max(...ol.map((r) => r.maxOff)), 'm · damage after the line', +ol.reduce((a, r) => a + r.dmg, 0).toFixed(2));

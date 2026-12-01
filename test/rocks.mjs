// (step 36) stones vs boulders, in node: the car is driven straight into one stone at a time (as the roadside boulders are registered:
// collider radius 1.02 x size) at two speeds; a post of the same radius (no size = not a stone) for comparison. Then the guard after the
// finish line: a big boulder hit after the line leaves the damage as it was. node test/rocks.mjs
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar } from '../src/car.js';
import { createStageCare } from '../src/stagecare.js';
const W = createWorld(11, { stage: STAGES[3] }), R = W.road, DS = W.DS;
const s0 = 6200, i = Math.round(s0 / DS), yaw = Math.atan2(-R.tx[i], -R.tz[i]);
const rows = []; let k = 0, ok = true;
const mech = (c) => +(c.dmg.front + c.dmg.rear + c.dmg.left + c.dmg.right + c.wheels.reduce((a, w) => a + w.dmg, 0) + (1 - c.engineHealth)).toFixed(3);
function hitOne(size, v, done, post) {
  const j = i + 30 + (k++) * 40; // (each on its own stretch of road, 120 m apart, 90 m after the car)
  const x = R.rx[j], z = R.rz[j], r = (post ? size : size) * 1.02;
  W.addCollider(x, z, r, post ? 0 : size);
  const car = createCar(W), care = createStageCare(car, W), a = j - 12; // (12 samples = 36 m before it)
  car.reset(R.rx[a], R.rz[a], Math.atan2(-R.tx[a], -R.tz[a])); car.vx = R.tx[a] * v; car.vz = R.tz[a] * v; for (const w of car.wheels) w.omega = v / car.P.wheelR; car.gear = 3;
  if (done) { car.applyDamage(0.15, 1.5, 0.2, 0, 1, 8); car.events.length = 0; }
  const m0 = mech(car), dents0 = car.dents.length, parts0 = JSON.stringify(car.parts); let hit = null;
  for (let n = 0; n < 240 * 3; n++) {
    care.frame(done); const n0 = care.before();
    car.step(1 / 240, { up: true }); care.after(n0);
    for (const e of car.events) if (e.type === 'impact' && !hit) hit = e;
    car.events.length = 0;
    if (hit && n > 0 && car.speed < 2) break;
  }
  W.addCollider(x, z, 0.0001, 0); // (cannot remove: the next case is on another stretch anyway)
  const r0 = { size, kmh: Math.round(v * 3.6), what: done ? 'after the finish' : post ? 'post' : 'stone', hit: hit ? +hit.speed.toFixed(1) : 0, sev: hit ? +hit.sev.toFixed(3) : 0, mech: +(mech(car) - m0).toFixed(3), body: +Object.values(car.bodyCos).reduce((a, b) => a + b, 0).toFixed(3), dents: car.dents.length - dents0, parts: JSON.stringify(car.parts) === parts0 ? 'same' : JSON.stringify(car.parts) };
  rows.push(r0); return r0;
}
for (const v of [12, 22]) for (const size of [0.4, 0.5, 0.6, 0.75, 0.9, 1.05, 1.2, 1.5]) { hitOne(size, v, false, false); hitOne(size, v, false, true); }
for (const r of rows) console.log(JSON.stringify(r));
const fin = [hitOne(1.5, 22, true, false), hitOne(0.9, 15, true, true)];
for (const r of fin) console.log('FINISH', JSON.stringify(r));
for (const r of rows) {
  if (r.what === 'stone' && r.size < 0.6 && r.mech > 1e-6) { ok = false; console.log('FAIL small stone did mechanical damage', r); }
  if (r.what === 'stone' && r.size < 0.45 && (r.body > 0 || r.dents > 0)) { ok = false; console.log('FAIL pebble left a mark', r); }
}
for (const sz of [1.2, 1.5]) /* (each case is on its own stretch, so the impact speeds differ a little: 15 %) */ for (const v of [43, 79]) { const st = rows.find((r) => r.what === 'stone' && r.size === sz && r.kmh === v), po = rows.find((r) => r.what === 'post' && r.size === sz && r.kmh === v); if (st && po && st.hit && po.hit && Math.abs(st.mech - po.mech) > 0.15 * po.mech) { ok = false; console.log('FAIL big boulder not full damage', st, po); } }
for (const r of fin) if (r.hit && (r.mech !== 0 || r.dents !== 0 || r.parts !== 'same')) { ok = false; console.log('FAIL damage counted after the finish', r); }
console.log(ok ? 'ALL OK' : 'FAILED');

// (step 38) thin trees vs big trunks, in node: the car is driven straight into one tree at a time (put on the road, its drawn trunk radius
// set as foliage.js would) at two speeds. A thin trunk (under 0.13 m) must do 10-20 % of a big trunk's damage, snap (onTreeBreak, not
// solid any more) and leave the car most of its speed; a big trunk stops it as before. node test/trees38.mjs
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar } from '../src/car.js';
import { createStageCare } from '../src/stagecare.js';
const W = createWorld(11, { stage: STAGES[3] }), R = W.road, DS = W.DS;
const s0 = 6200, i = Math.round(s0 / DS);
const rows = []; let k = 0, ok = true, broke = 0;
W.onTreeBreak = () => { broke++; };
const mech = (c) => +(c.dmg.front + c.dmg.rear + c.dmg.left + c.dmg.right + c.wheels.reduce((a, w) => a + w.dmg, 0) + (1 - c.engineHealth)).toFixed(3);
const spot = [];
function hitOne(tr, v, kk) { // kk: the stretch (the same for a thin and a big trunk: the same impact)
  const j = i + 30 + kk * 40;
  const x = R.rx[j], z = R.rz[j];
  let t = spot[kk]; if (!t) { t = spot[kk] = { x, z, y: W.heightAt(x, z), r: 0.32, h: 12, kind: 2, site: 0, rot: 0 }; W.treesInCell(Math.floor(x / W.TC), Math.floor(z / W.TC)).push(t); }
  t.tr = tr; t.broken = false;
  const car = createCar(W), care = createStageCare(car, W), a = j - 10; broke = 0;
  const yaw = Math.atan2(-(x - R.rx[a]), -(z - R.rz[a])), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  car.reset(R.rx[a], R.rz[a], yaw); car.vx = fx * v; car.vz = fz * v; for (const w of car.wheels) w.omega = v / car.P.wheelR; car.gear = 3;
  const m0 = mech(car); let hit = null, vHit = 0, vAfter = 0, n1 = 0;
  for (let n = 0; n < 240 * 3; n++) {
    const vb = car.speed; care.frame(false); const n0 = care.before();
    car.step(1 / 240, { up: true }); care.after(n0);
    for (const e of car.events) if (e.type === 'impact' && !hit) { hit = e; vHit = vb; n1 = n; }
    car.events.length = 0;
    if (hit && n === n1 + 24) vAfter = car.speed; // (0.1 s after)
    if (hit && n > n1 + 30) break;
  }
  t.broken = true; // (out of the way of the next cases)
  const r0 = { tr, kmh: Math.round(v * 3.6), hit: hit ? +hit.speed.toFixed(1) : 0, mech: +(mech(car) - m0).toFixed(3), body: +Object.values(car.bodyCos).reduce((a, b) => a + b, 0).toFixed(3), broke, keep: vHit ? +(vAfter / vHit).toFixed(2) : 0 };
  return r0;
}
for (const v of [12, 22]) for (const tr of [0.05, 0.09, 0.12, 0.16, 0.25]) { const kk = k++; rows.push(Object.assign(hitOne(tr, v, kk), { ref: hitOne(0.35, v, kk).mech })); }
for (const r of rows) console.log(JSON.stringify(r));
for (const v of [43, 79]) {
  for (const r of rows.filter((r) => r.kmh === v && r.tr < 0.13)) {
    const sh = r.mech / r.ref;
    if (!r.hit || sh < 0.05 || sh > 0.25) { ok = false; console.log('FAIL thin tree damage share', sh.toFixed(2), r); }
    if (!r.broke) { ok = false; console.log('FAIL thin tree did not snap', r); }
    if (r.keep < 0.7) { ok = false; console.log('FAIL thin tree stopped the car', r); }
  }
}
console.log(ok ? 'ALL OK' : 'FAILED');

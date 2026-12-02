// (step 37) the tyre hook in car.js (per-wheel gk / rr / sag + P.extraMass): with full, fresh tyres and no spares the car must drive EXACTLY
// as the car.js before it (test/car_30nov.js): the same scripted drive on SS1 and SS2, every state compared bit for bit at every step.
// (step 39) with the two step-39 changes switched off (brakeValve 0, rollDampBody 0); test/handling39.test.mjs checks them switched on
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar } from '../src/car.js';
import { createCar as createOld } from './car_30nov.js';
for (const st of [0, 1]) test('fresh tyres, no spares = the old car.js bit for bit (SS' + (st + 1) + ')', () => {
  const W = createWorld(11, { stage: STAGES[st] }), R = W.road, M = R.rx.length, DS = W.DS, i0 = 20;
  const a = createCar(W), b = createOld(W);
  a.P.brakeValve = 0; a.P.rollDampBody = 0; a.P.awdFront = 0.4; a.P.abs = false; a.P.awdFrontFast = null; a.P.arbF = 33000; a.P.arbR = 23500; a.P.slideDamp = 0; // (step 39 off)
  for (const c of [a, b]) c.reset(R.rx[i0], R.rz[i0], Math.atan2(-R.tx[i0], -R.tz[i0]));
  let idx = i0, steer = 0, bad = null;
  for (let k = 0; k < 240 * 40 && !bad; k++) {
    let best = 1e9; for (let j = Math.max(0, idx - 5); j < Math.min(M, idx + 40); j++) { const d = (R.rx[j] - a.px) ** 2 + (R.rz[j] - a.pz) ** 2; if (d < best) { best = d; idx = j; } }
    const v = Math.hypot(a.vx, a.vz), la = Math.min(M - 1, idx + Math.round((6 + 0.45 * v) / DS)), dx = R.rx[la] - a.px, dz = R.rz[la] - a.pz;
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), e = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz); // (the driver of test/stagedrive.mjs)
    if (k % 6 === 0) steer = e > 0.03 ? 1 : e < -0.03 ? -1 : 0;
    const keys = { up: v < 30, down: v > 34, left: steer < 0, right: steer > 0, hand: k % 900 < 30 };
    a.step(1 / 240, keys); b.step(1 / 240, keys);
    for (const f of ['px', 'pz', 'y', 'vx', 'vz', 'vy', 'yaw', 'yawRate', 'pitch', 'roll', 'rpm', 'engineHealth']) if (!Object.is(a[f], b[f])) { bad = f + ' at step ' + k; break; }
    for (let n = 0; n < 4 && !bad; n++) for (const f of ['omega', 'N', 'comp', 'y', 'dmg']) if (!Object.is(a.wheels[n][f], b.wheels[n][f])) { bad = 'wheel ' + n + ' ' + f + ' at step ' + k; break; }
  }
  assert.equal(bad, null);
  assert.ok(Math.hypot(a.vx, a.vz) > 5 || a.odometer > 200, 'the car really drove');
});

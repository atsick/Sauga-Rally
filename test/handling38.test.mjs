// (2 Dec, step 52b) Ats, with the step-38 game attached: 'the turning is excellent and exactly as I wanted it to be: make sure the newest
// version has the same turning'. The rally game's 'classic' handling (car.js HANDLING_CLASSIC + the tyre shapes SURF_C_OLD) must drive
// exactly as the step-38 car.js (test/car_step38.js, a copy from git 0265a90): the same keys, step by step, the same car, to the last digit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { SURF_PARAMS, WEATHER, SURF_C_OLD } from '../src/tire.js';
import { createCar, HANDLING_CLASSIC } from '../src/car.js';
import { createCar as createCar38 } from './car_step38.js';
import { padWorld } from './grip39.mjs';

const base = createWorld(11);
const STEP = 1 / 240;
// a drive: away, a slalom, full brakes in a bend, the handbrake in a hairpin, power out (keys on / off, as the player's)
function keysAt(k) {
  const t = k * STEP;
  if (t < 4) return { up: true };
  if (t < 9) return { up: t % 2 < 1.4, left: t % 2.4 < 1.2, right: t % 2.4 >= 1.2 };
  if (t < 11) return { down: true, right: true };
  if (t < 12.5) return { up: true, left: true };
  if (t < 13.2) return { hand: true, left: true };
  if (t < 16) return { up: true, left: t < 14.5, right: t >= 15 };
  return { down: true };
}
function drive(make, surf, classic) {
  const car = make(padWorld(surf, base));
  if (classic) Object.assign(car.P, HANDLING_CLASSIC);
  car.reset(0, 0, 0);
  const out = [];
  for (let k = 0; k < 240 * 17; k++) { car.step(STEP, keysAt(k)); if (k % 120 === 0) out.push([car.px, car.pz, car.yaw, car.u, car.w, car.yawRate, car.wheels[2].omega]); }
  return out;
}
for (const [name, surf] of [['gravel', 1], ['tarmac', 0], ['grass', 3]]) {
  test('classic handling = the step-38 car, ' + name, () => {
    WEATHER.wet = 0; WEATHER.gk = null;
    const now = SURF_PARAMS.map((sp) => sp.C);
    SURF_PARAMS.forEach((sp, i) => { sp.C = SURF_C_OLD[i]; });
    try {
      const a = drive(createCar38, surf, false), b = drive(createCar, surf, true);
      let worst = 0; for (let i = 0; i < a.length; i++) for (let j = 0; j < a[i].length; j++) worst = Math.max(worst, Math.abs(a[i][j] - b[i][j]));
      assert.ok(worst < 1e-9, 'differs by ' + worst);
      const moved = Math.hypot(a[a.length - 1][0], a[a.length - 1][1]); assert.ok(moved > 100, 'it drove: ' + moved.toFixed(0) + ' m');
    } finally { SURF_PARAMS.forEach((sp, i) => { sp.C = now[i]; }); }
  });
}

// (step 116) the car characters: the Nitsubishi drives the same line as before to the digit; the setup values are put back after every step
import test from 'node:test'; import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js'; import { STAGES } from '../src/stages.js'; import { createCar } from '../src/car.js'; import { CHARS, stepWith } from '../src/carchar.js';
const W = createWorld(11, { stage: STAGES[0] }), R = W.road, DT = 1 / 240;
const run = (step) => { const c = createCar(W); c.reset(R.rx[5], R.rz[5], Math.atan2(-R.tx[5], -R.tz[5])); for (let k = 0; k < 240 * 12; k++) step(c, { up: true, down: false, left: k % 700 > 500 && k % 700 < 560, right: k % 900 > 700 && k % 900 < 760, hand: false }); return [c.px, c.pz, c.y, c.yaw, c.speed, c.rpm, c.roll, c.pitch]; };
test('the Nitsubishi is untouched', () => { assert.equal(CHARS.ridgeN, undefined); assert.deepEqual(run((c, k) => stepWith(c, CHARS.ridgeN, DT, k)), run((c, k) => c.step(DT, k))); });
test('every other car differs, and leaves the setup as it was', () => {
  const base = run((c, k) => c.step(DT, k));
  for (const id of ['cubN', 'sapphireN', 'trioN', 'solarN', 'savannaN']) {
    const c = createCar(W), P0 = JSON.stringify(c.P); c.reset(R.rx[5], R.rz[5], 0); for (let k = 0; k < 500; k++) stepWith(c, CHARS[id], DT, { up: true }); assert.equal(JSON.stringify(c.P), P0, id);
    assert.notDeepEqual(run((q, k) => stepWith(q, CHARS[id], DT, k)), base, id);
  }
});

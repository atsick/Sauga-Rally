// (step 90) rollovers: the maths, the thresholds, and two set pieces on SS1 with the rally values (main.js: rollOver 2.5, rollAirW 2.2)
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromEuler, toEuler, tipsOver } from '../src/rollover.js';
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar, DEFAULTS, HANDLING_CLASSIC } from '../src/car.js';

test('quaternion <-> YXZ angles round trip', () => {
  const e = {};
  for (const [y, p, r] of [[0.3, -0.2, 0.5], [-2.9, 0.4, -2.8], [1.2, 0.1, 3.0]]) {
    toEuler(fromEuler(y, p, r), e);
    assert.ok(Math.abs(e.yaw - y) < 1e-6 && Math.abs(e.pitch - p) < 1e-6 && Math.abs(e.roll - r) < 1e-6, JSON.stringify(e));
  }
});

test('tipsOver: off by default, needs speed, energy and spin', () => {
  const P = { ...DEFAULTS };
  assert.equal(tipsOver(P, 1150, 'roll', 9, false, 30), false); // (rollOver 0: the open world, never)
  P.rollOver = 2.5; P.rollAirW = 2.2;
  assert.equal(tipsOver(P, 1150, 'roll', 9, false, 8), false); // (creeping: never)
  assert.equal(tipsOver(P, 1150, 'roll', 1.2, false, 30), false); // (a lean that settles back)
  assert.equal(tipsOver(P, 1150, 'roll', 2.5, false, 30), true);
  assert.equal(tipsOver(P, 1150, 'roll', 1.8, true, 30), false); // (in the air: a slow twist lands)
  assert.equal(tipsOver(P, 1150, 'roll', 2.6, true, 30), true);
});

const W = createWorld(11, { stage: STAGES[0] }), R = W.road, DS = W.DS;
function slide(kmh) { // broadside off the road at s 5195, across the verge and the ditch (step 120: s 2600 until the corners were put where the map has them)
  const i = Math.round(5195 / W.DS), car = createCar(W); Object.assign(car.P, HANDLING_CLASSIC, { rollOver: 2.5, rollAirW: 2.2 });
  const nx = -R.tz[i], nz = R.tx[i], v = kmh / 3.6;
  car.reset(R.rx[i] - nx, R.rz[i] - nz, Math.atan2(-R.tx[i], -R.tz[i])); car.vx = nx * v + R.tx[i] * v * 0.3; car.vz = nz * v + R.tz[i] * v * 0.3;
  const seen = [];
  for (let k = 0; k < 240 * 10; k++) { car.step(1 / 240, {}); for (const e of car.events) if (e.type !== 'impact' && e.type !== 'part') seen.push(e.type + (e.how ? ':' + e.how : '')); car.events.length = 0; }
  return { seen, car };
}

test('sideways off the road at 40 km/h: no rollover', () => {
  const { seen, car } = slide(40);
  assert.deepEqual(seen, []); assert.equal(car.tumble, null);
});

test('sideways off the road at 90 km/h: it rolls, lands on its roof, the spectators put it back', () => {
  const { seen, car } = slide(90);
  assert.deepEqual(seen, ['rollover', 'rolled:roof']);
  assert.ok(car.dmg.left + car.dmg.right > 0.5, 'the roof hits dent it');
  car.rightUp();
  assert.equal(car.tumble, null); assert.equal(car.roll, 0);
  for (let k = 0; k < 240; k++) car.step(1 / 240, {});
  assert.ok(Math.abs(car.roll) < 0.3 && car.groundedCount >= 3, 'on its wheels again');
});

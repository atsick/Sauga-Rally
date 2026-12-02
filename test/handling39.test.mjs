// (step 39) the slide fix: with the right tyres in the dry the car must not slide as if on ice. Braking in a bend must not swap the car's
// ends (the load-sensing rear brake valve), a gravel ripple under one wheel must not lift the other off the ground (the roll damper on the
// body only), and the steady cornering grip and the step-27 lean stay as they were. Numbers from test/grip39.mjs (the full table).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { WEATHER } from '../src/tire.js';
import { createCar } from '../src/car.js';
import { createCar as createOld } from './car_30nov.js';
import { padWorld, sweep, transient, hop, hairpin, withOldC } from './grip39.mjs';
const base = createWorld(11);
WEATHER.wet = 0; WEATHER.gk = null;
test('full brakes in a 0.45 g bend: no spin on tarmac, under 8 deg on gravel (step 27-38: 35 deg and spun / 16-18 deg)', () => {
  for (const V of [17, 25]) {
    const t = transient(createCar, padWorld(0, base), V, 'brake'), g = transient(createCar, padWorld(1, base), V, 'brake');
    assert.ok(!t.spun && t.betaMax < 5, 'tarmac ' + V + ': ' + JSON.stringify(t));
    assert.ok(!g.spun && g.betaMax < 8, 'gravel ' + V + ': ' + JSON.stringify(g));
    assert.ok(withOldC(() => transient(createOld, padWorld(0, base), V, 'brake').betaMax) > 30, 'the old car did slide (the test sees the problem)');
  }
});
test('gravel: a wheel in the air at 54 km/h under 5 % of the time (step 27-38: 10 %)', () => {
  assert.ok(hop(createCar, padWorld(1, base), 15).air < 5);
});
test('steady cornering grip within 5 % of the step-27 car on gravel and tarmac', () => {
  for (const si of [0, 1]) for (const V of [15, 22]) {
    const a = sweep(createCar, padWorld(si, base), V).peakG, b = withOldC(() => sweep(createOld, padWorld(si, base), V).peakG);
    assert.ok(Math.abs(a / b - 1) < 0.05, 'surf ' + si + ' ' + V + ': ' + a + ' vs ' + b);
  }
});
test('the step-39 switches off = the step-27-38 car bit for bit on the gravel pad, braking included', () => {
  const a = createCar(padWorld(1, base)), b = createOld(padWorld(1, base));
  a.P.brakeValve = 0; a.P.rollDampBody = 0; a.P.awdFront = 0.4; a.P.abs = false; a.P.awdFrontFast = null; a.P.arbF = 33000; a.P.arbR = 23500; a.P.slideDamp = 0;
  for (const c of [a, b]) c.reset(0, 0, 0);
  for (let k = 0; k < 240 * 12; k++) {
    const keys = { up: k < 240 * 6, down: k >= 240 * 6 && k < 240 * 8, right: k > 240 * 4 && k % 200 < 90, hand: k > 240 * 9 && k < 240 * 10 };
    a.step(1 / 240, keys); b.step(1 / 240, keys);
    for (const f of ['px', 'pz', 'yaw', 'yawRate', 'roll', 'vx', 'vz']) assert.ok(Object.is(a[f], b[f]), f + ' at ' + k);
  }
});
test('(step 40, 46) out of a gravel hairpin on full throttle and full lock the rear no longer swings round (22 / 43 km/h: under 20 / 50 deg; step 38: 40 / 85)', () => {
  assert.ok(hairpin(createCar, padWorld(1, base), 6) < 20);
  assert.ok(hairpin(createCar, padWorld(1, base), 12) < 50);
});

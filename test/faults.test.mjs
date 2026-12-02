// (step 49) mechanical trouble is rare and earned: none below the stress line, a modest chance after real punishment, more late in the stage
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faultChance, pickFault, FAULTS } from '../src/faults.js';
// the chance of at least one fault over a stage of km kilometres when the stress is s from the start (the worst case: early crashes)
export const stageOdds = (s, km = 7) => { let none = 1; for (let h = 1; h <= km * 10; h++) none *= 1 - faultChance(s, h / (km * 10)); return 1 - none; };
test('no punishment, no trouble; the odds grow with the punishment and late in the stage', () => {
  assert.equal(stageOdds(0), 0); assert.equal(stageOdds(FAULTS.minStress - 0.01), 0);
  const a = stageOdds(0.8), b = stageOdds(1.5), c = stageOdds(3);
  assert.ok(a > 0.02 && a < 0.09, 'stress 0.8: ' + a); assert.ok(b > a && b < 0.25, 'stress 1.5: ' + b); assert.ok(c > b && c < 0.5, 'stress 3: ' + c);
  assert.ok(faultChance(1.5, 0.95) > 3 * faultChance(1.5, 0.1));
});
test('front hits mostly bring the radiator, off-road driving the gearbox; a fault the car has is not drawn again', () => {
  const rnd = Math.random;
  const cnt = (f, s, o) => { const c = {}; for (let k = 0; k < 2000; k++) { const x = pickFault([], f, s, o, rnd); c[x] = (c[x] || 0) + 1; } return c; };
  const fr = cnt(2, 0, 0), of = cnt(0, 0, 3);
  assert.ok(fr.radiator > fr.gearbox * 2); assert.ok(of.gearbox > of.radiator * 2);
  for (let k = 0; k < 50; k++) assert.notEqual(pickFault(['radiator'], 2, 0, 0, rnd), 'radiator');
});

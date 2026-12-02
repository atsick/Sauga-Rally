// (step 50) road sweeping: dry = the first car on loose gravel, later cars a clean line; rain = ruts, the later the worse
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sweepGrip, sweepTime } from '../src/rivals.js';
test('dry: first 95 %, 6th 100 %, 8th+ up to 102 %; rain: first 100 %, later down to 95 %; tarmac stages hardly change', () => {
  assert.equal(sweepGrip(1, false), 0.95); assert.ok(Math.abs(sweepGrip(5, false) - 1) < 0.0001); assert.equal(sweepGrip(12, false), 1.02);
  assert.equal(sweepGrip(1, true), 1); assert.ok(sweepGrip(12, true) < sweepGrip(3, true)); assert.ok(sweepGrip(30, true) >= 0.95);
  assert.ok(sweepTime(1, false, 1) > 1.025 && sweepTime(1, false, 1) < 1.035); assert.equal(sweepTime(1, false, 0), 1);
});

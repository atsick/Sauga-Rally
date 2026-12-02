// (step 43) difficulty levels: the rivals' times, Normal exactly as before, Easy slower, Hard and Expert faster
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageResults, DIFFICULTY } from '../src/rivals.js';
test('Normal = the step-29 field to the tenth; Easy > Normal > Hard > Expert for the winner and the median', () => {
  const run = (d) => stageResults(12345, 300, 0.6, 'sun', [], d).filter((r) => !r.dnf).map((r) => r.t).sort((a, b) => a - b);
  const n0 = stageResults(12345, 300, 0.6, 'sun', []).map((r) => r.t), n1 = stageResults(12345, 300, 0.6, 'sun', [], 'normal').map((r) => r.t);
  assert.deepEqual(n0, n1);
  const [e, n, h, x] = ['easy', 'normal', 'hard', 'expert'].map(run), med = (a) => a[Math.floor(a.length / 2)];
  assert.ok(e[0] > n[0] && n[0] > h[0] && h[0] > x[0], [e[0], n[0], h[0], x[0]].join(' '));
  assert.ok(med(e) > med(n) && med(n) > med(h) && med(h) > med(x));
  assert.ok(x[0] >= 300 * DIFFICULTY.expert.floor - 0.1);
});

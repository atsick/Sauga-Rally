// (step 29) the rivals: the same seed gives the same results, the field is ordered by pace on average, a rival's position along the stage
// grows with time, stops while a problem holds them up, and reaches the finish at their stage time
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RIVALS, stageResults, rivalPos, idealProfile } from '../src/rivals.js';

// a fake straight-and-bendy road: 3 m samples, a bend every 300 m
const M = 2000, DS = 3, curv = new Float32Array(M); for (let i = 0; i < M; i++) curv[i] = (Math.floor(i / 100) % 3 === 2) ? 1 / 40 : 0.001;
const world = { road: { curv }, DS, M, roadSurfAt: (s) => (s < 3000 ? 1 : 0) };

test('ideal profile and rivals', () => {
  const prof = idealProfile(world, 0, 5800);
  assert.ok(prof.total > 120 && prof.total < 300, 'ideal ' + prof.total);
  const a = stageResults(42, prof.total, 0.5, 'sun', []), b = stageResults(42, prof.total, 0.5, 'sun', []);
  assert.deepEqual(a, b);
  assert.equal(a.length, RIVALS.length);
  for (const r of a) if (!r.dnf) assert.ok(r.t > prof.total, 'slower than ideal');
  // rain makes everyone slower
  const wet = stageResults(42, prof.total, 0.5, 'rain', []);
  for (let k = 0; k < a.length; k++) if (!a[k].dnf && !wet[k].dnf && !a[k].d && !wet[k].d) assert.ok(wet[k].t > a[k].t);
  // out of the rally = not in the field
  assert.equal(stageResults(42, prof.total, 0.5, 'sun', ['ogier']).length, RIVALS.length - 1);
  // the position along the stage
  const r = { f: 1.1, tr: 0.5, d: 30, t: prof.total * 1.1 + 30 }, len = (prof.n - 1) * prof.DS;
  let prev = -1; for (let t = 0; t <= r.t + 5; t += 2) { const p = rivalPos(r, prof, t); assert.ok(p >= prev - 1e-6); prev = p; }
  assert.ok(Math.abs(rivalPos(r, prof, r.t + 1) - len) < 1e-6, 'at the finish after their time');
  const tStop = prof.at(0.5 * len) * 1.1; assert.ok(Math.abs(rivalPos(r, prof, tStop + 10) - rivalPos(r, prof, tStop + 25)) < 1e-6, 'held up by the problem');
});

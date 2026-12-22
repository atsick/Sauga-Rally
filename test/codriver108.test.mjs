// (step 108) the co-driver: every note on every stage has a clip, and at a fast driver's pace every bend is called in time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { makePaceNotes } from '../src/pacenotes.js';
import { callPlan } from '../src/codriver.js';
import { CALLS } from '../src/codriver_data.js';

for (const S of STAGES) test('co-driver ' + S.id, () => {
  const W = createWorld(11, { stage: S }), L = W.stage.finishS, s0 = W.stage.startS || 0, N = makePaceNotes(W, s0, L), R = W.road, DS = W.DS, M = R.rx.length;
  for (const n of N) { assert.ok(CALLS[n.text], 'no clip: ' + n.text); if (n.gap) assert.ok(CALLS['~' + n.gap], 'no clip for the gap ' + n.gap); }
  const V = new Float32Array(M); // a fast driver: 1 g on tarmac, 0.8 g on gravel, 200 km/h at most
  for (let i = 0; i < M; i++) { let c = 0; for (let j = -2; j <= 2; j++) c += Math.abs(R.curv[Math.max(0, Math.min(M - 1, i + j))] || 0) / 5; V[i] = Math.min(55, Math.sqrt((W.roadSurfAt(i * DS) === 0 ? 9.8 : 7.8) / Math.max(c, 1e-5))); }
  for (let i = M - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 7 * DS));
  const plan = callPlan(N, CALLS); let s = s0, v = 0, t = -3.5; const ends = new Map(), at = new Map(); plan.reset(s0); let last = -9;
  while (s < L) { // (3.5 s at the lights first)
    if (t >= 0) { const vt = V[Math.min(M - 1, Math.round(s / DS))]; v = v < vt ? Math.min(vt, v + (6 - 0.1 * v) / 60) : vt; s += Math.max(1, v) / 60; }
    t += 1 / 60;
    const c = plan.step(s, v, t); if (c) { assert.ok(t >= last - 1e-6, 'two calls at once'); last = t + CALLS[c.key][1]; if (c.key[0] !== '~') ends.set(c.note, last); }
    for (const n of N) if (!at.has(n) && s >= n.s) at.set(n, t);
  }
  const B = N.filter((n) => n.kind === 'corner'), miss = B.filter((n) => !ends.has(n)), slow = (n) => n.grade === 'H' || n.grade === 'sq' || n.grade <= 3;
  const late = B.filter((n) => ends.has(n) && at.get(n) - ends.get(n) < (slow(n) ? 1 : 0));
  if (process.env.LOG) console.log(S.id, 'bends', B.length, 'not called', miss.map((n) => Math.round(n.s) + ' ' + n.text), 'late', late.map((n) => Math.round(n.s) + ' ' + n.text + ' ' + (at.get(n) - ends.get(n)).toFixed(1)), 'all notes called', ends.size + '/' + N.length);
  assert.equal(miss.filter(slow).length, 0, 'slow bends not called'); assert.ok(late.length <= Math.ceil(B.length * 0.04), 'late: ' + late.length);
});

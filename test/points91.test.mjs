// (step 91) championship points and the two rallies' stage lists
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rallyPoints, champTable, RALLY_PTS } from '../src/points.js';
import { RALLIES, rallyIdOf, rallyStages } from '../src/rallies.js';

test('rally points 25-17-15..., Super Sunday and Power Stage 5-4-3-2-1 among the finishers only', () => {
  // 12 crews: a..l in rally order, x is out. Stage times: 3 stages; the final day = the last 2.
  const ids = 'abcdefghijkl'.split('');
  const final = ids.map((id) => ({ id })).concat([{ id: 'x', dnf: true }]);
  const T = { b: [100, 50, 40] }; // b is the fastest over SS2 + SS3 and on SS3
  const time = (id, k) => (T[id] ? T[id][k] : 100 + ids.indexOf(id)) ;
  const P = rallyPoints(final, time, 3, 2);
  assert.deepEqual(ids.slice(0, 10).map((id) => P[id].rally), RALLY_PTS);
  assert.equal(P.k.rally, 0); assert.equal(P.x.total, 0); assert.equal(P.x.pos, 0);
  assert.equal(P.b.sunday, 5); assert.equal(P.b.power, 5); assert.equal(P.b.total, 17 + 10);
  assert.equal(P.a.sunday, 4); assert.equal(P.a.power, 4); assert.equal(P.a.total, 33);
  assert.equal(P.f.sunday, 0);
});

test('championship table adds the rallies and sorts by points', () => {
  const crews = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'me', name: 'Ats' }];
  const done = { uru: { pts: { a: { total: 25, pos: 1 }, b: { total: 30, pos: 2 }, me: { total: 15, pos: 3 } } }, tartu: { pts: { me: { total: 35, pos: 1 }, a: { total: 17, pos: 2 } } } };
  const t = champTable(done, ['uru', 'tartu'], crews);
  assert.deepEqual(t.map((r) => [r.id, r.total]), [['me', 50], ['a', 42], ['b', 30]]);
  assert.equal(t[2].per[1], null);
  const tie = champTable({ uru: { pts: { a: { total: 20, pos: 2 }, b: { total: 20, pos: 1 } } } }, ['uru', 'tartu'], crews);
  assert.deepEqual(tie.map((r) => r.id).slice(0, 2), ['b', 'a']);
});

test('the six Uru stages are the Uru Rally; any other stage joins Rally Tartu in order', () => {
  const all = ['sauga1', 'sauga2', 'sauga3', 'sauga4', 'sauga5', 'sauga6', 'tartu1', 'raadi'].map((id) => ({ id }));
  assert.deepEqual(rallyStages(all, 'uru').map((S) => S.id), ['sauga1', 'sauga2', 'sauga3', 'sauga4', 'sauga5', 'sauga6']);
  assert.deepEqual(rallyStages(all, 'tartu').map((S) => S.id), ['tartu1', 'raadi']);
  assert.equal(rallyIdOf({ id: 'whatever', rally: 'uru' }), 'uru');
  assert.deepEqual(RALLIES.map((R) => R.name), ['Uru Rally', 'Rally Tartu']);
});

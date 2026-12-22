// (step 109) three sets of tyres for a rally
import test from 'node:test';
import assert from 'node:assert/strict';
import { startSets, setsLeft, setFor, fitSet } from '../src/tyresets.js';
import { wearK } from '../src/weather.js';
const W = (w) => [0, 1, 2, 3].map(() => ({ wear: w, air: 1, state: 'ok' }));

test('three sets: a set taken off keeps its wear and comes back; the fourth is refused', () => {
  const ts = startSets('gravel'); assert.equal(setsLeft(ts), 2);
  assert.equal(setFor(ts, 'gravel', W(0.4)).kind, 'on'); assert.equal(setFor(ts, 'slick', null).kind, 'new');
  assert.equal(fitSet(ts, 'slick', W(0.4)), null); assert.equal(setsLeft(ts), 1); // new slicks
  const g = setFor(ts, 'gravel', W(0.2)); assert.equal(g.kind, 'used'); assert.ok(Math.abs(g.wear - 0.4) < 1e-9);
  assert.equal(fitSet(ts, 'gravel', W(0.2))[0].wear, 0.4); assert.equal(setsLeft(ts), 1); // the old gravel set, no new one used
  assert.equal(setFor(ts, 'slick', null).wear, 0.2);
  assert.equal(fitSet(ts, 'gravel', W(0.9), true), null); assert.equal(setsLeft(ts), 0); // a new set of the same compound
  assert.equal(setFor(ts, 'soft', null).kind, 'none');
  const same = W(0.5); assert.equal(fitSet(ts, 'gravel', same, true), same); // (none left: nothing changes)
  assert.equal(fitSet(ts, 'slick', W(0.5))[0].wear, 0.2);
});
test('wear: the gravel tyre wears as it always did; the others wear faster off their own ground', () => {
  for (const s of [0, 1, 2, 3, 4]) assert.equal(wearK('gravel', s, 0, 0), 1);
  assert.equal(wearK('slick', 0, 0, 0), 1); assert.ok(wearK('slick', 1, 0, 0) > 1.5); assert.ok(wearK('soft', 0, 0, 0) > 1.5); assert.equal(wearK('soft', 0, 0.6, 0), 1); assert.equal(wearK('snow', 0, 1, 1), 1);
});

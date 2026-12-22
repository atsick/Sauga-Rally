// (step 111) the season: both rallies, the champion once in the history, a new season keeps the history
import test from 'node:test'; import assert from 'node:assert/strict';
import { champTable, seasonDone, nextRally, closeSeason, newSeason, addRally, titles } from '../src/points.js';
const ids = ['uru', 'tartu'], crews = [{ id: 'a', name: 'A' }, { id: 'me', name: 'Ats', me: true }], rec = (me, a) => ({ pts: { me: { total: me, pos: 1 }, a: { total: a, pos: 2 } } });
test('a season runs through both rallies and is counted once', () => {
  let c = { rallies: {} }; assert.equal(nextRally(c, ids), 'uru');
  c = addRally(c, 'uru', rec(35, 20)); assert.equal(nextRally(c, ids), 'tartu'); assert.ok(!seasonDone(c, ids));
  c = addRally(c, 'tartu', rec(10, 20)); assert.equal(nextRally(c, ids), null); assert.ok(seasonDone(c, ids));
  const rows = champTable(c.rallies, ids, crews); c = closeSeason(closeSeason(c, rows, 1), rows, 2);
  assert.equal(c.seasons.length, 1); assert.deepEqual(c.seasons[0], { champ: 'Ats', pos: 1, pts: 45, at: 1 }); assert.equal(titles(c), 1);
  const n = newSeason(c); assert.deepEqual(n.rallies, {}); assert.equal(titles(n), 1); assert.equal(nextRally(n, ids), 'uru');
  const d = addRally(c, 'tartu', rec(1, 2)); assert.deepEqual(Object.keys(d.rallies), ['tartu']); assert.ok(!d.closed); assert.equal(titles(d), 1);
});
test('starting with the other rally: the next one is the one not driven', () => { assert.equal(nextRally(addRally({ rallies: {} }, 'tartu', rec(1, 2)), ids), 'uru'); });

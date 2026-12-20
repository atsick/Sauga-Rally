// (step 67) the hidden paths (hidden jumps, the quarry) start as plain roadside: grass for their first HIDE_IN metres, then dirt; the way in
// stays clear of trees all along, so it can still be driven
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, SURF } from '../src/world.js';
import { STAGES } from '../src/stages.js';

test('hidden paths: grass at the road, dirt further in, no trees on the way', () => {
  for (let si = 0; si < STAGES.length; si++) {
    if (STAGES[si].town) continue; // (step 97: a town stage, Rally Tartu SS6, has no hidden dirt paths: houses and yards all along)
    const W = createWorld(11, { stage: STAGES[si] }), H = W.tracks.filter((T) => T.hidden);
    assert.ok(H.length >= 2, 'SS' + (si + 1) + ' has hidden paths');
    for (const T of H) {
      const at = (d) => { const k = Math.min(T.n - 1, Math.round(d / W.DS)); return [T.x[k], T.z[k]]; };
      const [ax, az] = at(6), [bx, bz] = at(W.HIDE_IN + 9);
      assert.equal(W.openTrack(ax, az, W.TW), null);
      assert.notEqual(W.surfaceAt(ax, az), SURF.DIRT, 'SS' + (si + 1) + ' path start is not dirt');
      assert.equal(W.surfaceAt(bx, bz), SURF.DIRT, 'SS' + (si + 1) + ' path is dirt further in');
      for (let k = 0; k < T.n; k++) {
        const ci = Math.floor(T.x[k] / (W.TC || 7)), cj = Math.floor(T.z[k] / (W.TC || 7));
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of W.treesInCell(ci + a, cj + b)) assert.ok(Math.hypot(t.x - T.x[k], t.z - T.z[k]) > W.TW, 'SS' + (si + 1) + ' tree on a hidden path');
      }
    }
  }
});

// (3 Dec, step 59) Ats: 'cars can jump over trees, buildings, rocks: 20 m above a tree the car still crashes into it'. Every solid has a top
// now: world.collideCircle(x, z, r, y) with y = the bottom of the car's body; a car above the top passes over it (without y: as before)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
const W = createWorld(11);
test('a tree: hit at the ground, passed over above its top', () => {
  let t = null; for (let i = -20; i < 20 && !t; i++) for (let j = -20; j < 20 && !t; j++) { const L = W.treesInCell(i, j); if (L.length) t = L[0]; }
  assert.ok(t, 'a tree');
  assert.ok(W.collideCircle(t.x + 0.5, t.z, 0.9), 'no y: hit (as before)');
  assert.ok(W.collideCircle(t.x + 0.5, t.z, 0.9, t.y + 0.3), 'at the ground: hit');
  assert.equal(W.collideCircle(t.x + 0.5, t.z, 0.9, t.y + t.h + 1), null, 'a metre over the top: no hit');
});
test('a house: hit beside its wall, passed over above the roof', () => {
  const hs = W.houses || []; const h = hs[0]; if (!h) return;
  const c = Math.cos(h.rot), s = Math.sin(h.rot), lx = h.w / 2 + 0.5, x = h.x + lx * c, z = h.z - lx * s;
  assert.ok(W.collideCircle(x, z, 0.9, h.y + 0.5), 'beside the wall: hit');
  assert.equal(W.collideCircle(x, z, 0.9, h.y + h.h + h.d * 0.5 + 1), null, 'over the roof: no hit');
});

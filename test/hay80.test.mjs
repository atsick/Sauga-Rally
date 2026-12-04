// (step 80) a hay bale is a breakable that lives in an instanced mesh: knocking it calls its own hide / piece, the replay stands it up
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBreakables } from '../src/breakables.js';

test('a bale is hidden, stood up again and makes its own debris', () => {
  const B = createBreakables(), log = [];
  const b = { x: 10, z: 5, r: 0.7, kind: 'bale', big: true, boxes: [], hide: (on) => log.push(on), piece: () => 'halves' };
  B.add(b);
  const car = { px: 10, pz: 6.5, yaw: 0 };
  assert.equal(B.hits(car).length, 1);
  assert.equal(B.fold(null, b), 1); assert.deepEqual(log, [true]);
  B.unfold(b); assert.deepEqual(log, [true, false]);
  assert.equal(B.piece(b), 'halves');
  b.hit = true; assert.equal(B.hits(car).length, 0);
});
test('a bale off to the side is not hit', () => {
  const B = createBreakables(); B.add({ x: 10, z: 5, r: 0.45, kind: 'bale', boxes: [], hide() {}, piece() {} });
  assert.equal(B.hits({ px: 14, pz: 5, yaw: 0 }).length, 0);
});

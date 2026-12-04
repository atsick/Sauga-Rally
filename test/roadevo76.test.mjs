// (step 76) road evolution: the racing line, the cut asphalt corners, the dirt carried out of gravel, the levels by start order
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, SURF } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { roadEvo, evoLevels, bandAt, trackAt, TRACK } from '../src/roadevo.js';
import { sweepTime, sweepGrip, evoText } from '../src/rivals.js';

test('SS6: the line stays on the road, the dirt only on asphalt, carried out of the gravel at 10.37 km', () => {
  const W = createWorld(11, { stage: STAGES[5] }), E = roadEvo(W), M = W.M, DS = W.DS;
  assert.ok(E && E.line.length === M);
  const lim = W.halfW - 1.05 + 1e-6;
  for (let i = 0; i < M; i++) {
    assert.ok(Math.abs(E.line[i]) <= lim, 'line inside the road at ' + i * DS);
    if (W.roadSurfAt(i * DS) !== SURF.TARMAC) assert.equal(E.cut[i] + E.carry[i], 0, 'no asphalt dirt on gravel at ' + i * DS);
  }
  // the first asphalt after the gravel: carried dirt high, gone 400 m on
  let t0 = -1; for (let i = 1; i < M; i++) if (W.roadSurfAt(i * DS) === SURF.TARMAC && W.roadSurfAt((i - 1) * DS) !== SURF.TARMAC && i * DS > 10000) { t0 = i; break; }
  assert.ok(t0 > 0 && Math.abs(t0 * DS - 10370) < 30, 'asphalt starts at ' + t0 * DS);
  assert.ok(E.carry[t0 + 2] > 0.85 && E.carry[t0 + Math.round(400 / DS)] === 0);
  // the hairpin onto 12.3 km: the line on the inside, the inside edge dirty, the outside edge clean
  const h = Math.round(12309 / DS), sg = Math.sign(E.cut[h]);
  assert.ok(Math.abs(E.cut[h]) > 0.9 && Math.sign(E.line[h]) === sg, 'line and cut on the inside');
  assert.ok(E.dirtAt(h, 0, sg * (W.halfW - 0.3)) > 0.8 && E.dirtAt(h, 0, -sg * (W.halfW - 0.3)) < 0.15);
  assert.equal(roadEvo(W), E, 'computed once per world');
});

test('no road evolution off a rally stage (the open world)', () => {
  const W = createWorld(11);
  assert.equal(roadEvo(W), null);
});

test('levels by start order: the first car finds a clean road; later cars ruts, dirt and a dried line (not in a downpour)', () => {
  assert.deepEqual(evoLevels(1, 0), { ruts: 0, dirt: 0, dry: 0 });
  const L = evoLevels(12, 0);
  assert.equal(L.ruts, 1); assert.equal(L.dirt, 1); assert.ok(Math.abs(L.dry - 0.8) < 1e-9);
  assert.ok(evoLevels(12, 1).dry < 0.25 && evoLevels(12, 0.45).dry > evoLevels(12, 1).dry);
  assert.ok(evoLevels(4, 0).ruts < evoLevels(8, 0).ruts);
  assert.equal(bandAt(0), 1); assert.equal(bandAt(2), 0); assert.ok(trackAt(TRACK) === 1 && trackAt(0) < 0.01);
});

test('rivals: the dirt on the asphalt costs the later cars a little on tarmac stages, nothing on pure gravel', () => {
  assert.equal(sweepTime(1, false, 0), 1);
  assert.ok(sweepTime(12, false, 0) > 1.005 && sweepTime(12, false, 0) < 1.007);
  assert.equal(sweepTime(12, false, 1), 1 + (1 - sweepGrip(12, false)) * 0.6); // (pure gravel: the step-50 rule alone)
  assert.equal(evoText(1, 0.5), ''); assert.ok(/9 cars/.test(evoText(10, 0.5)));
});

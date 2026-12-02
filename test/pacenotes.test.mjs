// (step 41) pace notes from the road: grades by radius, left / right, gaps, crests, and the four stages all get notes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePaceNotes } from '../src/pacenotes.js';
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
// a test road (x east, z south, 3 m samples): 150 m north, a bend of radius `r` turning `deg` (dir +1 right), 150 m straight
function road(r, deg, dir, crestAt = -1) {
  const DS = 3, pts = []; let x = 0, z = 0, h = -Math.PI / 2; // heading as an angle in x-z (north = -z)
  const step = (len, k) => { for (let d = 0; d < len; d += DS) { pts.push([x, z]); h += k * DS * dir; x += Math.cos(h) * DS; z += Math.sin(h) * DS; } };
  step(150, 0); step((Math.PI * r * deg) / 180, 1 / r); step(150, 0);
  const M = pts.length, rx = new Float32Array(M), rz = new Float32Array(M), ry = new Float32Array(M), tx = new Float32Array(M), tz = new Float32Array(M), curv = new Float32Array(M);
  pts.forEach((p, i) => { rx[i] = p[0]; rz[i] = p[1]; ry[i] = crestAt >= 0 ? 1.2 * Math.exp(-(((i * DS - crestAt) / 14) ** 2)) : 0; });
  for (let i = 0; i < M; i++) { const a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1), dx = rx[b] - rx[a], dz = rz[b] - rz[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; }
  for (let i = 0; i < M; i++) { const a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1); curv[i] = Math.asin(Math.max(-1, Math.min(1, tx[a] * tz[b] - tz[a] * tx[b]))) / (2 * DS); }
  return { road: { rx, rz, ry, tx, tz, curv }, DS, halfW: 2.7, jumps: [], bridges: [] };
}
test('a right bend of radius 30 is "right 2", a left of 60 "left 4", a 160 deg radius 10 is a hairpin', () => {
  const a = makePaceNotes(road(30, 70, 1)).filter((n) => n.kind === 'corner');
  assert.equal(a.length, 1); assert.equal(a[0].dir, 'R'); assert.equal(a[0].grade, 2);
  const b = makePaceNotes(road(60, 50, -1)).filter((n) => n.kind === 'corner');
  assert.equal(b[0].dir, 'L'); assert.equal(b[0].grade, 4);
  const c = makePaceNotes(road(10, 160, 1)).filter((n) => n.kind === 'corner');
  assert.equal(c[0].grade, 'H'); assert.match(c[0].text, /hairpin right/);
});
test('a crest just before a bend is called with it; a long straight before a slow bend = caution', () => {
  const n = makePaceNotes(road(18, 90, 1, 140)).filter((x) => x.kind === 'corner');
  assert.match(n[0].text, /over (big )?crest right 1/);
  const W = road(18, 90, 1); const rx2 = makePaceNotes(W); // 150 m straight is under the caution distance
  assert.ok(!rx2[0].caution);
});
test('the four stages get notes all the way, in order, with gaps', () => {
  for (let st = 0; st < 4; st++) {
    const W = createWorld(11, { stage: STAGES[st] }), S = W.stage, n = makePaceNotes(W, S.startS || 0, S.finishS);
    assert.ok(n.length >= 12, 'SS' + (st + 1) + ' ' + n.length);
    for (let i = 1; i < n.length; i++) assert.ok(n[i].s >= n[i - 1].s);
    assert.ok(n[n.length - 1].s > S.finishS * 0.6, 'notes to the end');
    assert.ok(n.every((x) => typeof x.text === 'string' && x.text.length > 2));
  }
});

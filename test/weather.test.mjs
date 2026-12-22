// weather forecast + tyre choice (15 Nov): the grip table, the forecast's honesty, and that the physics is unchanged without the multiplier
import test from 'node:test';
import assert from 'node:assert/strict';
import { tyreGrip, makePlan, drawOutcome, TYRES, treadAt, forecastText } from '../src/weather.js';
import { tireForce, SURF_PARAMS, WEATHER } from '../src/tire.js';

test('tyre grip: right tyre in the dry is exactly 1, wrong ones a bit less but never hugely', () => {
  let g = tyreGrip('gravel', false, 0); assert.equal(g.Gravel, 1); assert.equal(g.Dirt, 1);
  g = tyreGrip('slick', false, 0); assert.equal(g.Tarmac, 1.08); // (step 109: slicks pay on dry tarmac)
  for (const T of TYRES) for (const sn of [false, true]) for (const w of [0, 0.3, 0.6, 1]) {
    const k = tyreGrip(T.id, sn, w);
    for (const v of Object.values(k)) assert.ok(v >= 0.75 && v <= 1.1, T.id + ' ' + v);
  }
  // the best tyre for each condition
  const best = (sn, w, surf) => TYRES.map((T) => [T.id, tyreGrip(T.id, sn, w)[surf]]).sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(best(false, 0, 'Gravel'), 'gravel');
  assert.equal(best(false, 0, 'Tarmac'), 'slick');
  assert.equal(best(false, 1, 'Gravel'), 'soft');
  assert.equal(best(false, 1, 'Tarmac'), 'soft');
  assert.equal(best(true, 0, 'Gravel'), 'snow');
  assert.equal(best(true, 0, 'Tarmac'), 'snow');
});

test('tire.js: no multiplier (open world) and a multiplier of 1 give bit-identical forces', () => {
  const S = SURF_PARAMS[1];
  WEATHER.gk = null; const a = tireForce(S, 3000, 20, 1.5, 21, 1); const fa = [a.fx, a.fy];
  WEATHER.gk = tyreGrip('gravel', false, 0); const b = tireForce(S, 3000, 20, 1.5, 21, 1);
  assert.deepEqual([b.fx, b.fy], fa);
  WEATHER.gk = tyreGrip('slick', false, 0); const c = tireForce(S, 3000, 20, 1.5, 21, 1);
  assert.ok(Math.abs(c.fy) < Math.abs(fa[1]) * 0.9); // (slicks on gravel: less side force)
  WEATHER.gk = null;
});

test('forecast: the chance shown is the chance that comes; snow never changes; forced change', () => {
  let n = 0, turned = 0;
  for (let k = 0; k < 4000; k++) { const p = makePlan({ start: 'cloud' }); if (p.alt) { n += p.p; if (drawOutcome(p)) turned++; } }
  assert.ok(Math.abs(turned - n) < 0.1 * n + 30, turned + ' vs ' + n);
  for (let k = 0; k < 200; k++) { const p = makePlan({ start: 'snow' }); assert.equal(p.alt, null); }
  const f = makePlan({ start: 'cloud', change: 'rain' }); assert.equal(f.alt, 'rain'); assert.equal(f.p, 1);
  const o = drawOutcome(f); assert.ok(o.at >= 0.25 && o.at <= 0.75);
  assert.equal(makePlan({ start: 'rain', change: 'none' }).alt, null);
  assert.equal(forecastText(f)[0], 'Cloudy');
});

test('tread patterns: slick is smooth, the others have grooves, studs have studs', () => {
  const count = (tr) => { const c = [0, 0, 0]; for (let u = 0; u < 0.2; u += 0.001) for (let a = -0.07; a < 0.07; a += 0.002) c[treadAt(tr, u, a)]++; return c; };
  assert.equal(count(0)[0], 0);
  const g = count(1), m = count(2), s = count(3);
  assert.ok(g[0] > 0 && m[0] / (m[0] + m[1]) > g[0] / (g[0] + g[1])); // (the mud tyre has more void than the gravel tyre)
  assert.ok(s[2] > 0);
});

// (28 Nov, step 26) seasons: summer never snows and has no studs; winter gives every stage one of three winters, each with its best tyre
test('seasons: summer without snow or studs; winter snow / frozen / slush and the right tyre for each', async () => {
  const W = await import('../src/weather.js');
  for (let k = 0; k < 600; k++) { const p = W.makePlan({ season: 'summer' }); assert.ok(['sun', 'cloud', 'rain'].includes(p.start), p.start); }
  assert.ok(!W.tyresFor('summer').some((t) => t.id === 'snow')); assert.equal(W.tyresFor('winter').length, 4);
  const seen = {};
  for (let k = 0; k < 600; k++) { const p = W.makePlan({ season: 'winter' }); seen[p.start] = (seen[p.start] || 0) + 1; const T = W.WINTER[p.start].t; assert.ok(p.temp >= T[0] && p.temp <= T[1]); assert.equal(p.alt, null); }
  assert.ok(seen.snow > 150 && seen.frozen > 120 && seen.slush > 80, JSON.stringify(seen));
  const best = (kind) => { const p = { start: kind, rainK: 0.7 }; return W.TYRES.map((t) => [t.id, W.tyreForPlan(t.id, p, 0.5)]).sort((a, b) => b[1] - a[1])[0][0]; };
  assert.equal(best('snow'), 'snow'); assert.equal(best('frozen'), 'snow'); assert.equal(best('slush'), 'soft');
  // full snow as before (bit for bit), no snow = the old dry / wet grip
  const a = W.tyreGrip('gravel', true, 0).Gravel, b = W.tyreGrip('gravel', 1, 0).Gravel; assert.equal(a, b); assert.equal(W.tyreGrip('slick', 0, 0).Tarmac, 1.08);
});

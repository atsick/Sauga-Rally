// (step 37) tyres.js: the hook values of a fresh set, the spare weight, wear, a slow puncture going flat and then off the rim, punctures
// from hits at a wheel (never from a house), the wheel change (needs a spare and the car stopped), and the state carried as data
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTyres, TYRE } from '../src/tyres.js';
const mkCar = () => { const P = { mass: 1150 }; return { P, speed: 0, wheels: [[1.1, -0.75], [1.1, 0.75], [-1.5, -0.75], [-1.5, 0.75]].map(([lon, lat]) => ({ lon, lat, gk: 1, rr: 0, sag: 0, grounded: true, surf: 1, slip: 0.3 })) }; };
test('fresh set: exactly the old hook values; spares weigh', () => {
  const c = mkCar(), t = createTyres(c, { rnd: () => 0.5 });
  for (const w of c.wheels) { assert.equal(w.gk, 1); assert.equal(w.rr, 0); assert.equal(w.sag, 0); }
  assert.equal(c.P.extraMass, 0);
  t.setSpares(2); assert.equal(c.P.extraMass, 2 * TYRE.spareKg); t.setSpares(1); assert.equal(c.P.extraMass, TYRE.spareKg);
});
test('wear: about 1 km of gravel = wearPerKm, grip down by wearGrip x wear; faster when sliding', () => {
  const c = mkCar(), t = createTyres(c); c.speed = 20;
  for (let k = 0; k < 50 * 240; k++) t.step(1 / 240, true); // 1 km
  assert.ok(Math.abs(t.T[0].wear - TYRE.wearPerKm[1]) < 1e-6);
  assert.ok(Math.abs(c.wheels[0].gk - (1 - TYRE.wearGrip * TYRE.wearPerKm[1])) < 1e-9);
  const c2 = mkCar(), t2 = createTyres(c2); c2.speed = 20; for (const w of c2.wheels) w.slip = 1.4;
  for (let k = 0; k < 50 * 240; k++) t2.step(1 / 240, true);
  assert.ok(t2.T[0].wear > t.T[0].wear * 1.5);
  const c3 = mkCar(), t3 = createTyres(c3); c3.speed = 20; for (let k = 0; k < 50 * 240; k++) t3.step(1 / 240, false); // (not on a stage: no wear)
  assert.equal(t3.T[0].wear, 0);
});
test('slow puncture -> flat -> on the rim; flat and rim cost grip, drag and let the corner down', () => {
  const c = mkCar(), t = createTyres(c, { rnd: () => 0.99 }); c.speed = 25;
  assert.ok(t.puncture(1, 25)); assert.equal(t.T[1].state, 'slow');
  let k = 0; while (t.T[1].state === 'slow' && k < 240 * 200) { t.step(1 / 240, true); k++; }
  assert.equal(t.T[1].state, 'flat'); assert.ok(k / 240 >= 30 && k / 240 <= 115, 'leaks out in 35-110 s: ' + k / 240);
  assert.ok(Math.abs(c.wheels[1].gk / (1 - TYRE.wearGrip * Math.min(1, t.T[1].wear)) - TYRE.flatGrip) < 1e-9); assert.equal(c.wheels[1].sag, TYRE.flatSag); assert.equal(c.wheels[1].rr, TYRE.flatRR);
  while (t.T[1].state === 'flat') t.step(1 / 240, true);
  assert.equal(t.T[1].state, 'rim'); assert.equal(c.wheels[1].sag, TYRE.rimSag); assert.ok(c.wheels[1].gk < 0.4);
  assert.deepEqual(t.events.map((e) => e.type), ['puncture', 'flat', 'rim']);
});
test('a hit at a wheel from the side may puncture THAT tyre; a house never; far from a wheel never', () => {
  const c = mkCar(), t = createTyres(c, { rnd: () => 0 });
  assert.equal(t.impact({ lon: -1.4, lat: 0.85, speed: 12, sev: 0.2 }, 2, 0.7), 3);
  assert.equal(t.T[3].state === 'flat' || t.T[3].state === 'slow', true);
  const c2 = mkCar(), t2 = createTyres(c2, { rnd: () => 0 });
  assert.equal(t2.impact({ lon: 1.2, lat: -0.8, speed: 15, sev: 0.3 }, 3, 0), -1);
  assert.equal(t2.impact({ lon: -0.2, lat: 0.95, speed: 15, sev: 0.3 }, 1, 0), -1); // (the door: not at a wheel)
  assert.equal(t2.impact({ lon: 1.1, lat: -0.8, speed: 2, sev: 0.01 }, 1, 0), -1); // (too slow)
});
test('wheel change: a spare and standing still; the wheel fresh after it, one spare fewer, lighter', () => {
  const c = mkCar(), t = createTyres(c, { rnd: () => 0 }); t.setSpares(1); t.puncture(0, 20);
  c.speed = 5; assert.equal(t.startChange(), null);
  c.speed = 0.2; const ch = t.startChange(); assert.ok(ch && ch.k === 0 && ch.dur >= 30 && ch.dur <= 48);
  let n = 0; while (t.change && n < 240 * 60) { t.changeStep(1 / 240); n++; }
  assert.equal(t.T[0].state, 'ok'); assert.equal(t.T[0].air, 1); assert.equal(t.sparesLeft, 0); assert.equal(c.P.extraMass, 0); assert.equal(c.wheels[0].gk, 1);
  t.puncture(2, 20); assert.equal(t.startChange(), null); // (no spare left)
  const D = JSON.parse(JSON.stringify(t.get())), c2 = mkCar(), t2 = createTyres(c2); t2.set(D);
  assert.equal(t2.T[2].state, t.T[2].state); assert.equal(c2.wheels[2].gk, c.wheels[2].gk);
});

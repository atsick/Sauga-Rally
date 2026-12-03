// (step 63) what else breaks in a crash (breakage.js): the tail lamp on the side that was hit, the side windows, the mudflaps; and the
// model cars' lamp and mudflap triangles found for every car (carglb.js breakGroups), with nothing of the shell lost on the way
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCar } from '../src/car.js';
import { createBreakage, BREAK } from '../src/breakage.js';
import { breakGroups } from '../src/carglb.js';

const flat = { heightAt: () => 0, surfaceAt: () => 0, N: { n2: () => 0 }, spawn: { x: 0, z: 0, yaw: 0 }, collideCircle: () => null };
function setup() { const car = createCar(flat); car.reset(0, 0, 0); return { car, brk: createBreakage(car) }; }
// one hit as car.js makes it: its damage first, then the impact event; then breakage looks at the new events
function hit(S, sev, lon, lat, extra) {
  const n0 = S.car.events.length;
  S.car.applyDamage(sev, lon, lat, 0, 0, 15);
  S.car.events.push(Object.assign({ type: 'impact', sev, lon, lat, speed: 15, kind: 2 }, extra || {}));
  S.brk.after(n0);
}

test('a hit on the left rear breaks the left tail lamp only; square on breaks both', () => {
  const S = setup(); hit(S, 0.7, -2.1, -0.7);
  assert.ok(S.car.dmg.rear >= BREAK.tail[1]); assert.equal(S.car.parts.lightTL, 2); assert.equal(S.car.parts.lightTR, undefined);
  const T = setup(); hit(T, 0.4, -2.1, 0); assert.equal(T.car.parts.lightTL, 1); assert.equal(T.car.parts.lightTR, 1);
  assert.ok(T.car.events.some((e) => e.type === 'part' && e.name === 'lightTL' && e.state === 1)); // (the sound, the glass, the replay)
});

test('side windows crack, then break out, by side; a state never goes back', () => {
  const S = setup(); hit(S, 0.45, 0, -0.9);
  assert.equal(S.car.parts.glassSL, 1); assert.equal(S.car.parts.glassSR, undefined);
  hit(S, 0.3, 0, -0.9); assert.equal(S.car.parts.glassSL, 2);
  hit(S, 0.05, 0, -0.9); assert.equal(S.car.parts.glassSL, 2);
  const R = setup(); hit(R, 0.2, 0, 0.9); assert.equal(R.car.parts.glassSR, undefined); // (a light knock: nothing)
});

test('mudflaps tear off at a badly hit wheel, not on the other side', () => {
  const S = setup(); const w = S.car.wheels[3]; hit(S, 0.4, w.lon - 0.3, w.lat);
  assert.equal(S.car.parts.flapRR, 2); assert.equal(S.car.parts.flapFL, undefined); assert.equal(S.car.parts.flapRL, undefined);
});

test('hits that do not count break nothing (past the finish; softened by stagecare)', () => {
  const S = setup(); hit(S, 0.8, -2.1, 0, { free: true }); assert.deepEqual(Object.keys(S.car.parts).filter((k) => /^lightT|^glassS|^flap/.test(k)), []);
  const T = setup(); hit(T, 0.8, -2.1, 0, { mech: 0.02 }); assert.equal(T.car.parts.lightTL, undefined);
});

test('every model car has its four lamps, four mudflaps and window spots, and keeps all its triangles', () => {
  for (const id of ['trioN', 'ridgeN', 'solarN', 'savannaN', 'sapphireN', 'cubN']) {
    const B = breakGroups(id);
    for (let c = 1; c <= 8; c++) assert.ok(B.has[c], id + ' group ' + c);
    for (const nm of ['lightL', 'lightR', 'lightTL', 'lightTR', 'flapFL', 'flapRR', 'glassF', 'glassR', 'glassSL', 'glassSR']) assert.ok(B.spots[nm], id + ' ' + nm);
    assert.ok(B.spots.lightL[0] < 0 && B.spots.lightR[0] > 0 && B.spots.lightL[2] < B.spots.lightTL[2], id + ' lamp sides'); // (left = x < 0, front = -z)
    for (const nm of ['body', 'body_glass']) {
      const d = B[nm]; assert.equal(d.idx.length, d.e.ni, id + ' ' + nm + ' triangles');
      for (let t = 0; t < d.idx.length; t += 3) assert.ok(d.brk[d.idx[t]] === d.brk[d.idx[t + 1]] && d.brk[d.idx[t]] === d.brk[d.idx[t + 2]], id + ' a triangle split between groups');
    }
  }
});

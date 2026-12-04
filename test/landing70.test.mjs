// (step 70) LANDINGS: a car falling from high up stops on the ground (no trampoline), takes damage by how hard it came down, and a steep bank
// face hit at speed does not throw it tens of metres into the air; small jumps land exactly as before (tyrehook.test: bit for bit)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCar } from '../src/car.js';

const world = (hAt) => ({ heightAt: hAt, surfaceAt: () => 1, N: { n2: () => 0 }, spawn: { x: 0, z: 0, yaw: 0 }, collideCircle: () => null });
const dt = 1 / 240;
function drop(H, v) {
  const car = createCar(world(() => 0)); car.reset(0, 0, 0);
  for (let k = 0; k < 480; k++) car.step(dt, {});
  const rest = car.y; car.y += H; car.vz = -v; car.vy = 0; for (const w of car.wheels) w.omega = v / car.P.wheelR;
  let landed = false, maxUp = 0, lo = 9, events = [];
  for (let k = 0; k < 240 * 6; k++) {
    car.step(dt, {}); events.push(...car.events.filter((e) => e.type === 'impact')); car.events.length = 0;
    if (!car.airborne) landed = true;
    if (landed) { maxUp = Math.max(maxUp, car.y - rest); lo = Math.min(lo, car.y - rest); }
  }
  return { car, maxUp, lo, events };
}

test('a 20 m fall: no bounce, real damage, the body not sunk into the ground', () => {
  const r = drop(20, 40);
  assert.ok(r.maxUp < 0.4, 'bounced ' + r.maxUp.toFixed(2) + ' m');
  assert.ok(r.lo > -0.6, 'sank ' + r.lo.toFixed(2) + ' m');
  assert.ok(r.car.dmg.front > 0.2 && r.car.dmg.rear > 0.2, 'damage ' + JSON.stringify(r.car.dmg));
  assert.ok(r.events.some((e) => e.land && e.sev > 0.3), 'a landing impact event');
});

test('a 60 m fall is a wreck-size impact; a 1.5 m hop does no damage and makes no event', () => {
  assert.ok(drop(60, 45).events.some((e) => e.land && e.sev >= 0.98));
  const s = drop(1.5, 25); assert.equal(s.events.length, 0); assert.deepEqual(Object.values(s.car.dmg), [0, 0, 0, 0]);
});

test('a 2 m bank face at 144 km/h: a front hit, not a 45 m flight', () => {
  const hAt = (x, z) => (z > -60 ? 0 : z < -61 ? 2 : 2 * (-60 - z));
  const car = createCar(world(hAt)); car.reset(0, 0, 0); for (let k = 0; k < 240; k++) car.step(dt, {});
  const rest = car.y; car.vz = -40; for (const w of car.wheels) w.omega = 40 / car.P.wheelR;
  let top = 0, hit = false;
  for (let k = 0; k < 240 * 5; k++) { car.step(dt, { up: true }); top = Math.max(top, car.y - rest - hAt(car.px, car.pz)); if (car.events.some((e) => e.bank)) hit = true; car.events.length = 0; }
  assert.ok(top < 5, 'thrown ' + top.toFixed(1) + ' m up');
  assert.ok(hit && car.dmg.front > 0.1, 'the front took it');
});

// (step 48) what counts as a HUGE crash (main.js WRECK): straight into a solid wall at 75 km/h is over the wreck line (severity 0.7),
// at 45 km/h it is not (fixed with F); the numbers come from car.js's own impact severity
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCar } from '../src/car.js';
// flat ground with a wall across the road 8 m ahead (z < -8), kind 2 (a post / rail / wall)
const wall = { heightAt: () => 0, surfaceAt: () => 0, N: { n2: () => 0 }, spawn: { x: 0, z: 0, yaw: 0 },
  collideCircle: (x, z, r) => (z - r < -8 ? { nx: 0, nz: 1, pen: -8 - (z - r), kind: 2, rock: 0 } : null) };
function hitAt(kmh) {
  const car = createCar(wall); car.reset(0, 0, 0); const v = kmh / 3.6; car.vz = -v; for (const w of car.wheels) w.omega = v / 0.31; car.gear = 3;
  let sev = 0; for (let k = 0; k < 240 * 3; k++) { car.step(1 / 240, {}); for (const e of car.events.splice(0)) if (e.type === 'impact') sev = Math.max(sev, e.sev); }
  return sev;
}
test('the severity scale: 75 km/h into a wall is 0.7+, 45 km/h under 0.35 (the step-48 lines; step 55 raised them, below)', () => {
  const a = hitAt(75), b = hitAt(45);
  assert.ok(a >= 0.7, 'at 75: ' + a); assert.ok(b < 0.35, 'at 45: ' + b);
});
// (3 Dec, step 55: 'less retire-y') the lines are now 0.98 for one hit (the severity is capped at 1) and 0.6 with three broken wheels
test('step 55: 75 km/h into a wall is NOT a wreck any more, 90 km/h is; 60 km/h is under the suspension line', () => {
  const a = hitAt(75), b = hitAt(90), c = hitAt(60);
  assert.ok(a < 0.98, 'at 75: ' + a); assert.ok(b >= 0.98, 'at 90: ' + b); assert.ok(c < 0.6, 'at 60: ' + c);
  console.log('severity at 60 / 75 / 90 km/h:', c.toFixed(2), a.toFixed(2), b.toFixed(2));
});

// node test/rollcap.mjs : the car on a perfectly flat pad (asphalt, then gravel), old physics (test/car_14nov.js = car.js as it was on
// 14 Nov) against the new: gentle driving must be bit-identical, hard cornering must keep the inner wheels on the ground.
const A = await import('./car_14nov.js'), B = await import('../src/car.js');
const flat = (surf) => ({ heightAt: () => 0, surfaceAt: () => surf, N: { n2: () => 0 }, collideCircle: () => null, spawn: { x: 0, z: 0, yaw: 0 } });
function run(mod, surf, v0, keysAt, secs, tweak) {
  const car = mod.createCar(flat(surf)); if (tweak) tweak(car.P);
  car.reset(0, 0, 0); car.vz = -v0; for (const w of car.wheels) w.omega = v0 / 0.31; car.gear = v0 > 30 ? 4 : v0 > 20 ? 3 : 2;
  let maxRoll = 0, lifted = 0, maxLat = 0, minInner = 1e9; const n = Math.round(secs * 240);
  for (let k = 0; k < n; k++) {
    car.step(1 / 240, keysAt(k / 240)); maxRoll = Math.max(maxRoll, Math.abs(car.roll)); maxLat = Math.max(maxLat, Math.abs(car.accLat || 0));
    if (k > 240) { const g = car.wheels.filter((w) => w.comp > 0).length; if (g <= 2) lifted++; }
  }
  return { px: car.px, pz: car.pz, yaw: car.yaw, maxLeanDeg: +(maxRoll * 57.3).toFixed(1), secondsOnTwoWheels: +(lifted / 240).toFixed(2), maxSidewaysG: +(maxLat / 9.81).toFixed(2), endKmh: +(car.speed * 3.6).toFixed(0) };
}
const hold = (t) => ({ up: true, left: t > 1 && t < 7 }), gentle = (t) => ({ up: t < 3, left: t > 1 && ((t * 5) % 1) < 0.25, right: t > 4 && ((t * 5) % 1) < 0.25 });
const cases = [['asphalt 50 km/h, light steering taps', 0, 14, gentle, 8], ['gravel 50 km/h, light steering taps', 1, 14, gentle, 8], ['asphalt 80 km/h, steering held', 0, 22, hold, 8], ['asphalt 110 km/h, steering held', 0, 30, hold, 8], ['asphalt 140 km/h, steering held', 0, 39, hold, 8],
  ['gravel 90 km/h, steering held', 1, 25, hold, 8], ['asphalt 110 km/h, held, +20 % grip (T menu)', 0, 30, hold, 8, (P) => { P.grip = 1.2; }], ['asphalt 110 km/h, held, car raised 10 cm (T menu)', 0, 30, hold, 8, (P) => { P.cgHeight += 0.1; }],
  ['asphalt 120 km/h, flick right then left held', 0, 33, (t) => ({ up: true, right: t > 1 && t < 1.7, left: t > 1.7 && t < 6 }), 8],
  ['asphalt 120 km/h, flick, +40 % grip', 0, 33, (t) => ({ up: true, right: t > 1 && t < 1.7, left: t > 1.7 && t < 6 }), 8, (P) => { P.grip = 1.4; }],
  ['asphalt 120 km/h, held, +40 % grip', 0, 33, hold, 8, (P) => { P.grip = 1.4; }],
  ['asphalt 120 km/h, held, +40 % grip, raised 10 cm', 0, 33, hold, 8, (P) => { P.grip = 1.4; P.cgHeight += 0.1; }],
  ['asphalt 110 km/h, held, Calm preset (+20 % grip at speed)', 0, 30, hold, 8, (P) => { P.hsGrip = 0.2; P.yawDamp = 1.5; }]];
for (const [name, ...c] of cases) { const a = run(A, ...c), b = run(B, ...c), same = a.px === b.px && a.pz === b.pz && a.yaw === b.yaw; const f = (o) => `lean ${o.maxLeanDeg} deg, on two wheels ${o.secondsOnTwoWheels} s, ${o.maxSidewaysG} g, ends at ${o.endKmh} km/h`; console.log(name + '\n   before: ' + f(a) + '\n   after:  ' + f(b) + (same ? '   (IDENTICAL path)' : '')); }

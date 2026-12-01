import { createWorld } from '../src/world.js';
import { createCar } from '../src/car.js';
const w = createWorld(11);
for (const idx of [0, 2, 5, 9]) {
  const h = w.houses[idx];
  const car = createCar(w);
  // approach along the house's local z axis from the road side, and along local x axis
  for (const [name, ang] of [['face-on', 0], ['side', Math.PI / 2]]) {
    const c = Math.cos(h.rot + ang), s = Math.sin(h.rot + ang);
    const dist = 30;
    const sx = h.x + s * dist, sz = h.z + c * dist; // start point on the local axis
    car.reset(sx, sz, 0);
    const dx = h.x - sx, dz = h.z - sz, d = Math.hypot(dx, dz);
    car.yaw = Math.atan2(-dx, -dz);
    const v = 70 / 3.6; car.vx = dx / d * v; car.vz = dz / d * v;
    for (const wl of car.wheels) wl.omega = v / 0.31; car.gear = 3;
    let hit = null, minD = 1e9;
    for (let i = 0; i < 240 * 3; i++) {
      car.step(1 / 240, {});
      minD = Math.min(minD, Math.hypot(car.px - h.x, car.pz - h.z));
      const ie = car.events.find((e) => e.type === "impact"); if (ie) { hit = ie; break; }
    }
    console.log(`house ${idx} ${name}: size ${h.w.toFixed(1)}x${h.d.toFixed(1)} -> ${hit ? 'IMPACT at ' + hit.speed.toFixed(1) + ' m/s kind ' + hit.kind + ' lon ' + hit.lon.toFixed(2) : 'NO HIT, closest centre ' + minD.toFixed(1) + ' m, speed now ' + car.speed.toFixed(1)}`);
  }
}

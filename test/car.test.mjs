import { createCar, DEFAULTS } from '../src/car.js';
import { SURF_PARAMS } from '../src/tire.js';

function flat(surf) {
  return {
    spawn: { x: 0, z: 0, yaw: 0 },
    N: { n2: () => 0 },
    heightAt: () => 0,
    surfaceAt: () => surf,
    collideCircle: () => null,
  };
}
const DT = 1 / 240;
function run(surf, secs, ctrl, opts = {}) {
  const w = flat(surf);
  const car = createCar(w);
  Object.assign(car.P, opts.P || {});
  car.reset(0, 0, 0);
  if (opts.speed) { car.vz = -opts.speed; for (const wl of car.wheels) wl.omega = opts.speed / car.P.wheelR; car.gear = opts.gear || 3; }
  const log = [];
  for (let i = 0; i < secs / DT; i++) {
    const t = i * DT;
    car.step(DT, ctrl(t, car));
    if (i % 24 === 0) log.push({ t, car: { u: car.u, w: car.w, yawRate: car.yawRate, rpm: car.rpm, gear: car.gear, y: car.y, pitch: car.pitch, roll: car.roll, accLat: car.accLat, accLong: car.accLong } });
    if (opts.stop && opts.stop(car, t)) break;
  }
  return { car, log };
}
const kmh = (v) => (v * 3.6).toFixed(0);

// 1. standing start on tarmac
let t100 = null, t60 = null;
{
  const r = run(0, 25, () => ({ up: true }), { stop: (c, t) => { if (!t60 && c.u * 3.6 >= 60) t60 = t; if (!t100 && c.u * 3.6 >= 100) t100 = t; return false; } });
  const last = r.log[r.log.length - 1];
  console.log('AWD tarmac: 0-60 km/h', t60?.toFixed(2), 's, 0-100', t100?.toFixed(2), 's, speed after 25 s', kmh(last.car.u), 'km/h gear', last.car.gear);
  console.log('  settle: y', r.log[2].car.y.toFixed(3), 'pitch at 1 s', (r.log[4].car.pitch * 57.3).toFixed(2), 'deg (nose up = +)');
}
for (const d of ['FWD', 'RWD', 'AWD']) {
  let t = null;
  run(1, 25, () => ({ up: true }), { P: { drive: d }, stop: (c, tt) => { if (!t && c.u * 3.6 >= 80) t = tt; return !!t; } });
  console.log(`${d} gravel 0-80 km/h:`, t ? t.toFixed(2) + ' s' : 'not reached in 25 s');
}

// 2. braking from 100 km/h
for (const [s, name] of [[0, 'tarmac'], [1, 'gravel'], [4, 'mud']]) {
  for (const abs of [false, true]) {
    const r = run(s, 12, () => ({ down: true }), { speed: 100 / 3.6, gear: 4, P: { abs }, stop: (c) => c.u < 0.5 });
    const c = r.car;
    console.log(`brake 100->0 on ${name}${abs ? ' +ABS' : ''}: ${(-c.pz).toFixed(1)} m, ${r.log[r.log.length - 1].t.toFixed(2)} s, peak decel ${Math.max(...r.log.map(l => -l.car.accLong)).toFixed(2)} m/s2`);
  }
}

// 3. cornering: hold steer at 60 km/h, throttle to hold speed, measure steady lateral accel
for (const [s, name] of [[0, 'tarmac'], [1, 'gravel'], [3, 'grass'], [4, 'mud']]) {
  const r = run(s, 6, (t, c) => ({ up: c.u < 60 / 3.6, right: t > 0.5 }), { speed: 60 / 3.6, gear: 3 });
  const last = r.log.slice(-4);
  const lat = last.reduce((a, l) => a + Math.abs(l.car.accLat), 0) / last.length;
  const rad = (last[last.length - 1].car.u ** 2) / Math.max(0.1, lat);
  console.log(`corner at 60 km/h, full right, ${name}: lateral ${(lat / 9.81).toFixed(2)} g, speed ${kmh(last[last.length - 1].car.u)} km/h, ~radius ${rad.toFixed(0)} m, body slip ${(Math.atan2(last[last.length - 1].car.w, last[last.length - 1].car.u) * 57.3).toFixed(1)} deg, roll ${(last[last.length - 1].car.roll * 57.3).toFixed(1)} deg`);
}

// 4. handbrake turn on gravel
{
  const r = run(1, 5, (t, c) => ({ up: true, right: t > 0.4 && t < 1.2, hand: t > 0.6 && t < 1.4 }), { speed: 70 / 3.6, gear: 3 });
  const l = r.log.filter((x, i) => i % 6 === 0).map(x => `${x.t.toFixed(1)}s yaw rate ${(x.car.yawRate).toFixed(2)} slip ${(Math.atan2(x.car.w, x.car.u) * 57.3).toFixed(0)}deg spd ${kmh(Math.hypot(x.car.u, x.car.w))}`);
  console.log('handbrake on gravel:\n  ' + l.join('\n  '));
}

// 5. stability: stationary should stay still; no NaN anywhere
{
  const r = run(0, 5, () => ({}));
  console.log('idle 5 s: speed', r.car.speed.toExponential(1), 'y', r.car.y.toFixed(3), 'pitch', (r.car.pitch * 57.3).toFixed(2), 'deg');
  const r2 = run(2, 10, (t) => ({ up: t < 6, left: t % 2 < 1, right: t % 2 >= 1 }));
  console.log('weaving on dirt: finite =', [r2.car.px, r2.car.pz, r2.car.yaw, r2.car.y].every(Number.isFinite));
}

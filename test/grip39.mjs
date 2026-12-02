// (step 39) how much the car grips in a steady corner, and how far it slides: the same tests for the car of today and the older car.js
// copies kept in test/ (car_30nov.js = the step-27..36 physics). Numbers only, no browser.
//   node test/grip39.mjs   -> the step-27 car (test/car_30nov.js) against today's car.js, side by side
// The pad: flat ground of ONE surface (its own bumps as in the game: S.rough x the world's noise). The driver holds a speed and turns the
// steering in very slowly (0 -> full lock over 24 s), so the car is in a steady corner at every moment. Reported: the most sideways grip
// it holds (g, averaged over 0.5 s), the body slip angle there (deg, how far the car points into the corner beyond its path) and the slip
// angle at 0.5 g. Then braking in a bend, powering out and lifting off in a bend, and how often a wheel is off the ground on gravel.
import { createWorld } from '../src/world.js';
import { SURF_PARAMS, WEATHER, SURF_C_OLD } from '../src/tire.js';

// (step 45) run fn with the tyre curve shapes of up to step 44 (for the old car's column), then put today's back
export function withOldC(fn) { const now = SURF_PARAMS.map((sp) => sp.C); SURF_PARAMS.forEach((sp, i) => { sp.C = SURF_C_OLD[i]; }); try { return fn(); } finally { SURF_PARAMS.forEach((sp, i) => { sp.C = now[i]; }); } }
export function padWorld(surf, base, smooth) {
  return { N: base.N, spawn: { x: 0, z: 0, yaw: 0 }, heightAt: () => 0, surfaceAt: () => surf, collideCircle: () => null,
    smooth };
}
const STEP = 1 / 240;
// keys that hold car.str near a wanted value and the speed near V (the keys are on / off, like the player's)
function keysFor(car, strWant, V) {
  const sp = car.u;
  const up = sp < V, down = sp > V + 1.5;
  const right = car.str < strWant - 0.006, left = car.str > strWant + 0.006;
  return { up, down: down && !up, left, right, hand: false };
}
// steering sweep at speed V (m/s): returns { peakG, betaPeak, beta05 }
export function sweep(createCar, world, V, opts = {}) {
  const car = createCar(world); if (opts.setup) opts.setup(car);
  car.reset(0, 0, 0);
  // get up to speed straight
  for (let k = 0; k < 240 * 30 && car.u < V; k++) car.step(STEP, { up: true });
  const T = opts.T || 24, sgn = opts.left ? -1 : 1;
  const win = []; let peak = 0, betaPk = 0, beta05 = null, spin = false;
  for (let k = 0; k < 240 * T; k++) {
    const want = sgn * Math.min(1, k / (240 * T));
    car.step(STEP, keysFor(car, want, V));
    const beta = Math.atan2(car.w, Math.max(1, Math.abs(car.u))) * 180 / Math.PI;
    win.push(Math.abs(car.accLat)); if (win.length > 120) win.shift();
    const g = win.reduce((a, b) => a + b, 0) / win.length / 9.81;
    if (Math.abs(car.u) < V * 0.5 || Math.abs(beta) > 35) { spin = true; break; }
    if (win.length === 120 && Math.abs(car.u - V) < 2.5) {
      if (g > peak) { peak = g; betaPk = Math.abs(beta); }
      if (beta05 === null && g >= 0.5) beta05 = Math.abs(beta);
    }
  }
  return { peakG: peak, betaPeak: betaPk, beta05, spin };
}
// a corner at a steady 0.45 g, then (a) full brakes for 1.5 s with the steering held (turning in on the brakes) or (b) full throttle for
// 2 s (powering out): the worst slide angle and whether it spun (over 35 deg). The keyboard way: the pedal is on or off.
export function transient(createCar, world, V, mode, opts = {}) {
  const car = createCar(world); if (opts.setup) opts.setup(car);
  car.reset(0, 0, 0);
  for (let k = 0; k < 240 * 30 && car.u < V; k++) car.step(STEP, { up: true });
  let want = 0, g = 0; const win = [];
  for (let k = 0; k < 240 * 8; k++) { // find the steering for 0.45 g and hold it
    car.step(STEP, keysFor(car, want, V));
    win.push(car.accLat); if (win.length > 120) win.shift(); g = Math.abs(win.reduce((a, b) => a + b, 0) / win.length) / 9.81;
    if (k % 60 === 0 && win.length === 120) want = Math.min(1, want + (g < 0.45 ? 0.01 : -0.005));
  }
  let bMax = 0, spun = false; const v0 = car.speed;
  for (let k = 0; k < 240 * (mode === 'brake' ? 1.5 : 2); k++) {
    const keys = keysFor(car, want, 0); keys.up = mode === 'power'; keys.down = mode === 'brake';
    car.step(STEP, keys);
    const b = Math.abs(Math.atan2(car.w, Math.max(1, Math.abs(car.u)))) * 57.3; bMax = Math.max(bMax, b); if (b > 35) { spun = true; break; }
  }
  return { g0: +g.toFixed(2), betaMax: +bMax.toFixed(1), spun, vLost: +((v0 - car.speed) * 3.6).toFixed(1) };
}

// how often a wheel is off the ground (no load) driving straight at V on the pad, and how much the wheel loads swing (std / mean)
export function hop(createCar, world, V, opts = {}) {
  const car = createCar(world); if (opts.setup) opts.setup(car); car.reset(0, 0, 0);
  for (let k = 0; k < 240 * 20 && car.u < V; k++) car.step(STEP, { up: true });
  let n = 0, s = 0, s2 = 0, zero = 0;
  for (let k = 0; k < 240 * 4; k++) { car.step(STEP, { up: car.u < V }); for (const w of car.wheels) { n++; s += w.N; s2 += w.N * w.N; if (w.N <= 0) zero++; } }
  const m = s / n; return { air: +((100 * zero) / n).toFixed(1), cv: +(Math.sqrt(s2 / n - m * m) / m).toFixed(2) };
}

// (step 40) out of a hairpin: rolling at V, full lock held and full throttle for 3 s (the keyboard way): the worst slide angle
export function hairpin(createCar, world, V, opts = {}) {
  const car = createCar(world); if (opts.setup) opts.setup(car); car.reset(0, 0, 0);
  for (let k = 0; k < 240 * 20 && car.u < V; k++) car.step(STEP, { up: true });
  let b = 0; for (let k = 0; k < 240 * 3; k++) { car.step(STEP, { up: true, right: true }); b = Math.max(b, Math.abs(Math.atan2(car.w, Math.max(1, Math.abs(car.u)))) * 57.3); }
  return +b.toFixed(1);
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const base = createWorld(11);
  const cars = { 'step 27-38 (car_30nov.js)': (await import('./car_30nov.js')).createCar, 'now (car.js)': (await import('../src/car.js')).createCar };
  WEATHER.wet = 0; WEATHER.gk = null;
  const both = (f) => Object.entries(cars).map(([n, c]) => '  ' + n.padEnd(26) + (n.startsWith('step') ? withOldC(() => f(c)) : f(c))).join('\n');
  for (const [sn, si] of [['GRAVEL', 1], ['TARMAC', 0]]) {
    console.log('== ' + sn + ' (flat pad, right tyres, dry, fresh)');
    console.log('steady corner, steering wound in slowly: most sideways grip | slide angle there | slide angle at 0.5 g (left + right averaged)');
    console.log(both((c) => [15, 22, 30].map((V) => { const a = sweep(c, padWorld(si, base), V), b = sweep(c, padWorld(si, base), V, { left: true }); return Math.round(V * 3.6) + ' km/h ' + ((a.peakG + b.peakG) / 2).toFixed(2) + ' g ' + ((a.betaPeak + b.betaPeak) / 2).toFixed(1) + '° ' + (((a.beta05 || 0) + (b.beta05 || 0)) / 2).toFixed(1) + '°'; }).join(' | ')));
    console.log('full brakes in a 0.45 g bend (steering held, 1.5 s): worst slide angle');
    console.log(both((c) => [17, 25].map((V) => { const x = transient(c, padWorld(si, base), V, 'brake'); return Math.round(V * 3.6) + ' km/h ' + x.betaMax + '°' + (x.spun ? ' SPUN' : '') + ' (-' + x.vLost + ' km/h)'; }).join(' | ')));
    console.log('full throttle / throttle off in a 0.45 g bend: worst slide angle');
    console.log(both((c) => [17, 25].map((V) => { const p = transient(c, padWorld(si, base), V, 'power'), l = transient(c, padWorld(si, base), V, 'lift'); return Math.round(V * 3.6) + ' km/h power ' + p.betaMax + '° lift ' + l.betaMax + '°'; }).join(' | ')));
    console.log('out of a hairpin: full lock + full throttle for 3 s: worst slide angle');
    console.log(both((c) => [6, 9, 12].map((V) => Math.round(V * 3.6) + ' km/h ' + hairpin(c, padWorld(si, base), V) + '°').join(' | ')));
    console.log('a wheel off the ground, straight line (share of the time) | load swing');
    console.log(both((c) => [8, 15, 25].map((V) => { const h = hop(c, padWorld(si, base), V); return Math.round(V * 3.6) + ' km/h ' + h.air + ' % | ' + h.cv; }).join('   ')));
  }
}

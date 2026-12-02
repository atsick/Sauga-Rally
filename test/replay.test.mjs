// (step 52) the replay: the samples go in and out of the car unchanged, and the roadside cameras cover the whole stage
import test from 'node:test';
import assert from 'node:assert/strict';
import { planCameras, readCar, writeCar, STRIDE, REPLAY } from '../src/replay.js';

function path(L, bend) { // a road L m long, straight or a long left bend
  const x = [], z = [], y = [], d = [];
  for (let s = 0; s <= L; s += 2) { const a = bend ? s / 300 : 0; x.push(bend ? 300 * Math.sin(a) : 0); z.push(bend ? -300 * (1 - Math.cos(a)) : -s); y.push(0); d.push(s); }
  // (d as driven: the same as s here)
  return { x, z, y, d };
}
const flat = () => 0;

test('a sample goes into the car and back unchanged', () => {
  const W = () => ({ x: 1, z: 2, h: 0.3, comp: 0.05, steer: 0.1, spin: 4, slip: 0.2, slipLong: 0.1, surf: 1, grounded: true });
  const car = { px: 10, y: 2, pz: -30, vx: 1, vy: 0, vz: -20, yaw: 1.2, pitch: 0.01, roll: -0.02, yawRate: 0.3, speed: 20, u: 20, rpm: 5000, thr: 1, brk: 0, str: 0.2, gear: 3, airborne: false, wheels: [W(), W(), W(), W()] };
  const v = new Float32Array(STRIDE); readCar(car, v, 2);
  const c2 = { wheels: [{}, {}, {}, {}] }; writeCar(c2, v, 2);
  for (const k of ['px', 'pz', 'yaw', 'speed', 'rpm', 'gear']) assert.ok(Math.abs(c2[k] - car[k]) < 1e-3, k);
  assert.equal(c2.airborne, false); assert.equal(c2.wheels[2].grounded, true); assert.equal(c2.wheels[1].surf, 1);
});

test('open country: roadside cameras all the way, one after another', () => {
  const P = path(2000, true), cams = planCameras(P, { heightAt: flat, blocked: () => false, halfW: 3.5 });
  assert.ok(cams.length >= 2000 / REPLAY.maxShot - 1, 'enough shots: ' + cams.length);
  assert.ok(cams.every((c) => c.kind === 'tv'));
  for (let i = 1; i < cams.length; i++) assert.equal(cams[i].d0, cams[i - 1].d1, 'no gap');
  assert.equal(cams[0].d0, 0);
  for (const c of cams) { assert.ok(c.d1 - c.d0 >= REPLAY.minShot || c === cams[cams.length - 1]); assert.ok(c.y >= 1.8); }
});

test('a wall of trees right at the road: the helicopter', () => {
  const P = path(800, false), cams = planCameras(P, { heightAt: flat, blocked: (x) => Math.abs(x) > 3.9, halfW: 3.5 });
  assert.ok(cams.length && cams.every((c) => c.kind === 'heli'));
});

test('a hill hides the road: no camera looks through it', () => {
  const P = path(1200, false), hill = (x, z) => (z < -500 && z > -560 ? 30 : 0); // (a wall 30 m high across the road: the road tunnels)
  const cams = planCameras(P, { heightAt: hill, blocked: () => false, halfW: 3.5 });
  for (const c of cams) if (c.kind === 'tv' && c.z > -500) assert.ok(c.d1 <= 545, 'a camera before the hill stops at it');
});

test('the hero spot (a hairpin) gets a camera that sees it', () => {
  const P = path(1500, true), hero = 700;
  const cams = planCameras(P, { heightAt: flat, blocked: () => false, halfW: 3.5 }, [hero]);
  const c = cams.find((k) => k.d0 <= hero && k.d1 >= hero);
  assert.ok(c && c.kind === 'tv');
  const i = Math.round(hero / 2), dist = Math.hypot(P.x[i] - c.x, P.z[i] - c.z);
  assert.ok(dist < 45, 'close to the hero spot: ' + dist.toFixed(1));
});

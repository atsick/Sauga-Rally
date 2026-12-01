// Swapping into traffic cars (Stage 2c): who can be taken, damage going both ways, what happens to the car that is left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorld } from '../src/world.js';
import { createCar } from '../src/car.js';
import { createTraffic } from '../src/traffic.js';

let seed = 777;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const world = createWorld(11), R = world.road, BODIES = ['rally', 'muscle', 'sedan', 'hatch', 'suv', 'van']; // (the six original bodies, two meshes each, as the game had when these tests were written; the game now builds eleven bodies, one each)
const stubMesh = () => {
  const m = { root: new THREE.Group(), body: new THREE.Group(), wheels: [0, 1, 2, 3].map(() => ({ group: new THREE.Group() })), debris: [], resets: 0, paintMat: { color: new THREE.Color(0x888888) } };
  m.sync = () => {}; m.update = () => {}; m.setDirt = (v) => { m.dirt = v; }; m.reset = () => { m.resets++; };
  return m;
};
function setup(cops = []) {
  const car = createCar(world), scene = new THREE.Scene();
  const traffic = createTraffic({ world, scene, car, fx: null, bodyNames: BODIES, makeMesh: stubMesh, spawnDebris() {}, cfg: { count: 0, perBody: 2, cops, patrols: 0 } });
  const cam = { position: car, getWorldDirection(v) { v.set(-Math.sin(car.yaw), 0, -Math.cos(car.yaw)); return v; } };
  let crashes = 0; traffic.hooks.onCrash = () => { crashes++; };
  return { car, traffic, cam, crashes: () => crashes };
}
const at = (s, lat) => { const i = Math.round(s / world.DS) % world.M; return { x: R.rx[i] - R.tz[i] * lat, z: R.rz[i] + R.tx[i] * lat, i }; };
const yawOf = (i, dir) => Math.atan2(-dir * R.tx[i], -dir * R.tz[i]);
function straight() { // the flattest 100 m of the loop
  const win = Math.round(100 / world.DS); let best = 1e9, at0 = 0;
  for (let i = 0; i < world.M; i++) { let m = 0; for (let k = 0; k < win; k++) m = Math.max(m, Math.abs(R.curv[(i + k) % world.M])); if (m < best) { best = m; at0 = i; } }
  return at0 * world.DS;
}
const S0 = straight() + 20;
function drive(car, s, lat, dir, v) { const p = at(s, lat); car.px = p.x; car.pz = p.z; car.yaw = yawOf(p.i, dir); car.vx = dir * R.tx[p.i] * v; car.vz = dir * R.tz[p.i] * v; car.speed = v; car.y = world.heightAt(p.x, p.z) + 0.6; }
function run(sim, secs) {
  for (let f = 0; f < secs * 60; f++) { for (let k = 0; k < 4; k++) sim.traffic.collidePlayer(); sim.traffic.update(1 / 60, { camera: sim.cam, night: 0 }); }
}
const hurt = (A, n = 1) => { for (let i = 0; i < n; i++) A.applyDamage(0.3, 1.3, 0.2 * (i % 2 ? -1 : 1), 0, -1, 9); };
const dmgSum = (A) => A.dmg.front + A.dmg.rear + A.dmg.left + A.dmg.right;

test('only a civilian car close by and at a similar speed can be taken', () => {
  const sim = setup(['sedan']), { car, traffic } = sim;
  const T = traffic.place('sedan', S0 + 6, 1, 14);
  drive(car, S0, 1.8, 1, 16); run(sim, 0.1);
  let c = traffic.swapTarget();
  assert.ok(c && c.T === T && c.ok, 'within reach, similar speed');
  drive(car, S0 - 20, 1.8, 1, 16); c = traffic.swapTarget();
  assert.ok(c && !c.ok && c.d > 10, 'in sight but too far');
  drive(car, S0 - 60, 1.8, 1, 16); assert.equal(traffic.swapTarget(), null, 'too far to be marked');
  drive(car, S0, 1.8, -1, 16); c = traffic.swapTarget();
  assert.ok(c && c.d < 10 && !c.ok && c.rel > 18, 'oncoming at speed is too fast');
  traffic.clear();
  const cop = traffic.spawnCop({ mode: 'path', s: S0 + 5, dir: 1 }); assert.ok(cop);
  drive(car, S0, 1.8, 1, 16); assert.equal(traffic.swapTarget(), null, 'police cars cannot be taken');
});

test('damage goes both ways and the old car appears where it was left, with its paint and dirt', () => {
  const sim = setup(), { car, traffic } = sim;
  const T = traffic.place('sedan', S0 + 7, 1, 14);
  T.mesh.paintMat.color.setHex(0x2244aa); T.dirt = 0.4;
  hurt(T.A, 3);
  drive(car, S0, 1.8, 1, 15); hurt(car, 2); car.parts = { hood: 1 };
  const partsT = Object.assign({}, T.A.parts);
  const dT = { dents: T.A.dents.length, front: T.A.dmg.front, rear: T.A.dmg.rear, eng: T.A.engineHealth }, dP = { dents: car.dents.length, front: car.dmg.front, eng: car.engineHealth };
  const pose = { x: car.px, z: car.pz, yaw: car.yaw }, tpose = { x: T.A.px, z: T.A.pz };
  run(sim, 0.02);
  const r = traffic.swap(T, { name: 'muscle', color: 0x00ff00, dirt: 0.7 });
  assert.equal(r.name, 'sedan'); assert.equal(r.color, 0x2244aa); assert.equal(r.dirt, 0.4);
  assert.ok(Math.hypot(r.px - T.A.px, r.pz - T.A.pz) < 1e-9 && Math.hypot(r.px - tpose.x, r.pz - tpose.z) < 1.5, 'the player goes where that car was');
  assert.equal(car.dents.length, dT.dents); assert.equal(car.dmg.front, dT.front); assert.equal(car.dmg.rear, dT.rear); assert.equal(car.engineHealth, dT.eng);
  assert.deepEqual(car.parts, partsT, 'the broken parts of the car he took');
  assert.equal(T.active, false, 'the car he took leaves traffic');
  const L = r.left;
  assert.ok(L && L.active && L.name === 'muscle', 'his old car is in traffic');
  assert.equal(L.A.dents.length, dP.dents); assert.equal(L.A.dmg.front, dP.front); assert.equal(L.A.engineHealth, dP.eng); assert.deepEqual(L.A.parts, { hood: 1 });
  assert.equal(L.mesh.paintMat.color.getHex(), 0x00ff00); assert.equal(L.mesh.dirt, 0.7);
  assert.ok(L.mesh.resets > 0, 'the mesh is told to redraw its dents');
  assert.ok(Math.hypot(L.A.px - pose.x, L.A.pz - pose.z) < 0.5, 'left where the player was');
  // the two damage records do not share anything
  car.dents[0].depth = 9; assert.notEqual(L.A.dents[0].depth, 9);
});

test('left on the road and pointing along it, the old car drives on; sideways, off the road or badly hurt it is left standing', () => {
  const cases = [
    ['path', (car) => drive(car, S0, 1.8, 1, 14)],
    ['path', (car) => drive(car, S0, -1.8, -1, 14)],
    ['free', (car) => { drive(car, S0, 1.8, 1, 14); car.yaw += Math.PI / 2; }],
    ['free', (car) => { drive(car, S0, 1.8, 1, 14); car.dmg.front = 0.9; }],
    ['free', (car) => { drive(car, S0, 40, 1, 14); }],
  ];
  for (const [want, setupCar] of cases) {
    const sim = setup(), { car, traffic } = sim;
    const T = traffic.place('suv', S0 + 8, 1, 14);
    setupCar(car);
    if (want === 'free' && Math.abs(Math.hypot(0)) === 0) { /* keep the T on the other side of the road from a car 40 m off it */ }
    run(sim, 0.02);
    const r = traffic.swap(T, { name: 'hatch', color: 0xaa0000, dirt: 0.2 }), L = r.left;
    assert.ok(L, 'old car placed');
    assert.equal(L.mode, want, 'mode for ' + want);
    const x0 = L.A.px, z0 = L.A.pz;
    run(sim, 4);
    for (const k of ['px', 'pz', 'yaw', 'vx', 'vz', 'y']) assert.ok(Number.isFinite(L.A[k]), k);
    if (want === 'path') assert.ok(Math.hypot(L.A.px - x0, L.A.pz - z0) > 10, 'it drives on');
  }
});

test('the car just left cannot crash into the new one for a moment (no damage, no heat), then it can', () => {
  const sim = setup(), { car, traffic } = sim;
  const T = traffic.place('sedan', S0 + 6, 1, 15);
  drive(car, S0, 1.8, 1, 22);
  run(sim, 0.02);
  const r = traffic.swap(T, { name: 'muscle', color: 0, dirt: 0 }), L = r.left;
  car.reset(r.px, r.pz, r.yaw); car.vx = r.vx; car.vz = r.vz; // as main.js does
  assert.ok(L && L.grace > 2);
  // the left car comes up 4.3 m behind the new one, 8 m/s faster
  const comeUp = () => { const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw); L.A.px = car.px - fx * 4.3; L.A.pz = car.pz - fz * 4.3; L.A.yaw = car.yaw; L.A.vx = car.vx + fx * 8; L.A.vz = car.vz + fz * 8; L.mode = 'free'; };
  const c0 = sim.crashes(), d0 = car.dents.length;
  comeUp(); traffic.collidePlayer();
  assert.equal(sim.crashes(), c0); assert.equal(car.dents.length, d0, 'no crash during the grace period');
  L.grace = 0; comeUp(); traffic.collidePlayer();
  assert.ok(sim.crashes() > c0 && car.dents.length > d0, 'the same contact is a crash once it is over');
  // and it runs out by itself
  const sim2 = setup(), T2 = sim2.traffic.place('sedan', S0 + 6, 1, 15);
  drive(sim2.car, S0, 1.8, 1, 15); run(sim2, 0.02);
  const L2 = sim2.traffic.swap(T2, { name: 'muscle', color: 0, dirt: 0 }).left;
  run(sim2, 3); assert.ok(L2.grace <= 0);
});

test('when every car of the old body is busy it borrows a far one, or leaves none if they are close; nothing breaks either way', () => {
  for (const farOff of [400, 60]) {
    const sim = setup(), { car, traffic } = sim;
    const v1 = traffic.place('van', S0 + farOff, 1, 14), v2 = traffic.place('van', S0 - farOff, 1, 14);
    const T = traffic.place('sedan', S0 + 7, 1, 14);
    drive(car, S0, 1.8, 1, 14); run(sim, 0.02);
    const n = traffic.pool.length;
    const r = traffic.swap(T, { name: 'van', color: 0x333333, dirt: 0 });
    assert.equal(traffic.pool.length, n);
    if (farOff > 120) { assert.ok(r.left && (r.left === v1 || r.left === v2) && r.left.active && r.left.mode); assert.equal(traffic.pool.filter((t) => t.active && t.name === 'van').length, 2); }
    else assert.equal(r.left, null);
    run(sim, 1);
  }
});

test('forty swaps in a row keep the pool, the cars and the numbers sane', () => {
  const sim = setup(['sedan', 'suv']), { car, traffic } = sim;
  let name = 'muscle', paint = 0x777777, s = S0;
  traffic.spawnCop({ mode: 'path', s: S0 - 150, dir: 1 });
  for (let k = 0; k < 40; k++) {
    s += 60;
    if (k % 4 === 0) traffic.clear();
    assert.ok(traffic.place(BODIES[k % 6], s + 6, k % 2 ? 1 : -1, 14) || (traffic.clear(), traffic.place(BODIES[k % 6], s + 6, k % 2 ? 1 : -1, 14)));
    drive(car, s, k % 2 ? 1.8 : -1.8, k % 2 ? 1 : -1, 14);
    run(sim, 0.3);
    const c = traffic.swapTarget();
    assert.ok(c && c.ok && !c.T.cop, 'target ' + k);
    const r = traffic.swap(c.T, { name, color: paint, dirt: 0.1 });
    name = r.name; paint = r.color;
    car.reset(r.px, r.pz, r.yaw); car.vx = r.vx; car.vz = r.vz;
    if (k % 5 === 0) hurt(car, 2);
    run(sim, 0.5);
    assert.ok([car.px, car.pz, car.vx, car.vz, car.yaw].every(Number.isFinite));
  }
  assert.equal(new Set(traffic.pool.map((t) => t.mesh.root)).size, traffic.pool.length, 'no mesh used twice');
  for (const t of traffic.pool) assert.ok(Number.isFinite(t.A.px) && Number.isFinite(t.A.pz));
  assert.equal(traffic.pool.filter((t) => t.cop).length, 2, 'police cars still in their own slots');
});

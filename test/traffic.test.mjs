// Traffic: lanes, car-following, avoiding the player and wrecks, crash damage on both cars, clean-up of wrecks, night lights.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorld } from '../src/world.js';
import { createCar } from '../src/car.js';
import { createTraffic } from '../src/traffic.js';

// repeatable "random"
let seed = 12345;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const world = createWorld(11), R = world.road, BODIES = ['rally', 'muscle', 'sedan', 'hatch', 'suv', 'van'];
const stubMesh = () => {
  const m = { root: new THREE.Group(), body: new THREE.Group(), wheels: [0, 1, 2, 3].map(() => ({ group: new THREE.Group() })), debris: [], resets: 0, paintMat: { color: new THREE.Color(0x888888) } };
  m.sync = () => {}; m.update = () => {}; m.setDirt = () => {}; m.reset = () => { m.resets++; };
  return m;
};
function setup(count = 8) {
  const car = createCar(world), scene = new THREE.Scene();
  const traffic = createTraffic({ world, scene, car, fx: null, bodyNames: BODIES, makeMesh: stubMesh, spawnDebris() {}, cfg: { count, perBody: 2, cops: [], patrols: 0 } }); // (police have their own tests)
  const cam = { position: car, getWorldDirection(v) { v.set(-Math.sin(car.yaw), 0, -Math.cos(car.yaw)); return v; } };
  return { car, scene, traffic, cam };
}
const at = (s, lat) => { const i = Math.round(s / world.DS) % world.M; return { x: R.rx[i] - R.tz[i] * lat, z: R.rz[i] + R.tx[i] * lat, i }; };
const yawOf = (i, dir) => Math.atan2(-dir * R.tx[i], -dir * R.tz[i]);
// the flattest 100 m of the loop, to stage crashes on (the road is windy: this is the best it offers, radius > 500 m)
function straight() {
  const win = Math.round(100 / world.DS); let best = 1e9, at0 = 0;
  for (let i = 0; i < world.M; i++) { let m = 0; for (let k = 0; k < win; k++) m = Math.max(m, Math.abs(R.curv[(i + k) % world.M])); if (m < best) { best = m; at0 = i; } }
  return at0 * world.DS;
}
const PLACES = [1500, 3300, 5200, 7000]; // windy parts of the loop, for the avoidance tests
function park(car, s, lat, dir = 1) {
  const p = at(s, lat);
  car.reset(p.x, p.z, yawOf(p.i, dir)); car.vx = car.vz = 0;
}
function drive(car, s, lat, dir, v) { // player moved by hand along the road (no tyre physics): used where the test is about the traffic
  const p = at(s, lat); car.px = p.x; car.pz = p.z; car.yaw = yawOf(p.i, dir); car.vx = dir * R.tx[p.i] * v; car.vz = dir * R.tz[p.i] * v;
}
const wdist = (a, b) => (((b - a) % world.L) + world.L * 1.5) % world.L - world.L / 2;
const gap = (A, B) => { // closest distance between the two bodies' collision circles, minus the contact distance
  let m = 1e9;
  for (const a of [1.35, 0, -1.35]) for (const b of [1.35, 0, -1.35]) {
    const d = Math.hypot(A.px - Math.sin(A.yaw) * a - (B.px - Math.sin(B.yaw) * b), A.pz - Math.cos(A.yaw) * a - (B.pz - Math.cos(B.yaw) * b));
    m = Math.min(m, d - 1.8);
  }
  return m;
};
function run(sim, secs, frame) { // 60 fps frames, four 240 Hz physics steps each (as the game does); the player is moved by `frame` unless sim.physics
  const { car, traffic, cam } = sim;
  for (let f = 0; f < secs * 60; f++) {
    if (frame && frame(f / 60) === false) return f / 60;
    for (let k = 0; k < 4; k++) { if (sim.physics) car.step(1 / 240, sim.input || {}); traffic.collidePlayer(); }
    traffic.update(1 / 60, { camera: cam, night: sim.night || 0 });
  }
  return secs;
}

test('a mesh for every one of the six car bodies', () => {
  const { traffic } = setup();
  assert.deepEqual([...new Set(traffic.pool.map((t) => t.name))].sort(), [...BODIES].sort());
});

test('cars appear in their own lanes, out of sight, and stay on the road', () => {
  const sim = setup(8); const { car, traffic } = sim;
  park(car, 500, 1.8);
  traffic.populate();
  assert.equal(traffic.active.length, 8);
  for (const T of traffic.active) {
    const r = world.nearestRoad(T.A.px, T.A.pz, 10);
    assert.ok(r, 'on the road');
    assert.ok(Math.abs(r.side * r.d - T.dir * 1.8) < 0.2, 'right-hand lane for its direction');
    assert.ok(Math.hypot(T.A.px - car.px, T.A.pz - car.pz) >= 110, 'not spawned next to the player');
  }
  let worst = 0, minGap = 1e9;
  run(sim, 60, () => {
    const a = traffic.active;
    for (const T of a) { const r = world.nearestRoad(T.A.px, T.A.pz, 10); if (r) worst = Math.max(worst, r.d); assert.ok(T.v <= T.vDes + 1e-6); }
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) minGap = Math.min(minGap, gap(a[i].A, a[j].A));
  });
  assert.ok(worst < 2.7, 'never leaves the tarmac: ' + worst.toFixed(2));
  assert.ok(minGap > 0, 'cars never touch each other: ' + minGap.toFixed(2));
  assert.ok(traffic.active.every((t) => t.mode === 'path'), 'nobody crashed');
});

for (const [name, lat, dirP, dirT] of [['in its lane', 1.8, 1, 1], ['in the middle of the road', 0, 1, 1], ['on the verge', 3.3, 1, 1], ['facing it in its own lane', 1.8, -1, 1], ['when it is oncoming', -1.8, 1, -1], ['when it is oncoming and the player sits mid-road', 0, 1, -1]]) {
  test('traffic avoids a parked player ' + name, () => {
    for (const s0 of PLACES) {
      const sim = setup(0); const { car, traffic } = sim;
      park(car, s0, lat, dirP);
      const T = traffic.place('sedan', s0 - dirT * 220, dirT, 16); T.vDes = 16;
      let minGap = 1e9;
      run(sim, 45, () => { minGap = Math.min(minGap, gap(car, T.A)); });
      assert.ok(minGap > 0.1, `s=${s0}: did not touch the player (closest ${minGap.toFixed(2)} m)`);
      assert.equal(car.dents.length, 0); assert.equal(T.A.dents.length, 0);
      assert.ok(T.mode === 'path');
      // it either went past or is waiting a safe distance behind
      const along = dirT * wdist(s0, world.nearestRoad(T.A.px, T.A.pz, 10).s);
      assert.ok(along > 6 || (T.v < 0.1 && gap(car, T.A) > 1.5), `s=${s0}: passed or waiting, along ${along.toFixed(1)} v ${T.v.toFixed(1)}`);
    }
  });
}

test('traffic and a moving player pass each other on the road', () => {
  for (const s0 of PLACES) {
    const sim = setup(0); const { car, traffic } = sim;
    const T = traffic.place('hatch', s0 + 330, -1, 15); T.vDes = 15;
    let s = s0, minGap = 1e9;
    run(sim, 9, () => { s += 22 / 60; drive(car, s, 1.8, 1, 22); minGap = Math.min(minGap, gap(car, T.A)); });
    assert.ok(minGap > 0.5, `s=${s0}: passed with room: ` + minGap.toFixed(2));
    assert.equal(car.dents.length, 0);
  }
});

test('a stopped wreck in the lane: the car behind goes round when the other lane is clear, waits when it is not', () => {
  for (const [oncoming, s0] of [[false, 1500], [true, 1500], [false, 5200], [true, 5200]]) {
    const sim = setup(0); const { car, traffic } = sim;
    park(car, s0 - 100, 14, 1); // the player watches from the forest beside the road, not in anyone's way
    const wreck = traffic.place('van', s0, 1, 0); wreck.mode = 'free'; wreck.A.vx = wreck.A.vz = 0;
    const T = traffic.place('suv', s0 - 200, 1, 15); T.vDes = 15;
    let O = null;
    if (oncoming) { O = traffic.place('muscle', s0 + 260, -1, 14); O.vDes = 14; }
    let minGap = 1e9;
    run(sim, 45, () => { minGap = Math.min(minGap, gap(wreck.A, T.A)); if (O) minGap = Math.min(minGap, gap(T.A, O.A)); });
    assert.ok(minGap > 0.1, `oncoming=${oncoming}: no contact (closest ${minGap.toFixed(2)})`);
    const along = wdist(s0, world.nearestRoad(T.A.px, T.A.pz, 10).s);
    assert.ok(along > 6 || T.v < 0.1, `oncoming=${oncoming}: passed or stopped (along ${along.toFixed(1)}, v ${T.v.toFixed(1)})`);
    if (!oncoming) assert.ok(along > 6, 'with a clear road it drives round the wreck');
  }
});

test('crash: damage on both cars, momentum exchanged, the traffic car stops where it ended up', () => {
  const sim = setup(0); const { car, traffic } = sim, s0 = straight() + 70;
  const T = traffic.place('sedan', s0, 1, 0); T.vDes = 0; // standing in its lane
  const v0 = 16; let sp = s0 - 45;
  const fwd = (X) => X.vx * -Math.sin(car.yaw) + X.vz * -Math.cos(car.yaw);
  let hit = null, wait = 0, pAfter = null; const p = car.P.mass * v0;
  run(sim, 8, () => {
    if (!hit) { const e = car.events.find((q) => q.type === 'impact'); if (e) { hit = e; wait = 2; } }
    if (!hit) { sp += v0 / 60; drive(car, sp, 1.8, 1, v0); return true; }
    if (wait > 0) { if (--wait === 0) pAfter = car.P.mass * fwd(car) + T.A.P.mass * fwd(T.A); return true; } // let the contact play out untouched
    car.vx = car.vz = 0; return true; // (the player's own aftermath is not what is tested here)
  });
  assert.ok(hit, 'the player felt an impact');
  assert.ok(hit.speed > 12, 'impact speed ' + hit.speed.toFixed(1));
  assert.ok(car.dents.length > 0 && T.A.dents.length > 0, 'both cars dented');
  assert.ok(car.dmg.front > 0.02 && T.A.dmg.rear > 0.02, 'front of the player and rear of the traffic car damaged: ' + car.dmg.front.toFixed(2) + ' / ' + T.A.dmg.rear.toFixed(2));
  assert.equal(T.mode, 'free');
  assert.ok(Math.abs(pAfter - p) / p < 0.1, 'momentum along the road kept: ' + (pAfter / p).toFixed(3));
  run(sim, 20);
  assert.ok(Math.hypot(T.A.vx, T.A.vz) < 0.05, 'wreck at rest');
  assert.ok(T.active);
});

test('a damaged car is removed once far away and out of view; a fresh car replaces it, repaired', () => {
  const sim = setup(0); const { car, traffic } = sim, s0 = straight() + 70;
  const T = traffic.place('hatch', s0, 1, 0); T.vDes = 0;
  let sp = s0 - 40, hit = false;
  run(sim, 3, () => { hit = hit || car.events.some((q) => q.type === 'impact'); if (!hit) { sp += 14 / 60; drive(car, sp, 1.8, 1, 14); } else { sim.physics = true; sim.input = {}; } });
  assert.ok(T.A.dents.length > 0 && T.active);
  // the player is now far down the road and the wreck is behind
  sim.physics = false;
  const p = at(s0 + 700, 1.8); car.reset(p.x, p.z, yawOf(p.i, 1));
  run(sim, 2);
  assert.ok(!T.active, 'wreck removed');
  const T2 = traffic.place('hatch', s0 + 900, 1, 10);
  assert.equal(T2, T); assert.equal(T2.A.dents.length, 0); assert.equal(Object.keys(T2.A.parts).length, 0);
  assert.ok(T2.mesh.resets > 0, 'mesh dents cleared on reuse');
});

test('undamaged cars far from the player are recycled so the road stays populated', () => {
  const sim = setup(6); const { car, traffic } = sim;
  park(car, 300, 1.8, 1); traffic.populate();
  const first = new Set(traffic.active);
  for (let k = 0; k < 8; k++) { const p = at(1200 + k * 1000, 1.8); car.reset(p.x, p.z, yawOf(p.i, 1)); run(sim, 8); }
  assert.equal(traffic.active.filter((t) => t.mode === 'path').length, 6);
});

test('night: only four shared headlight beams, none by day, and they follow the nearest cars', () => {
  const sim = setup(6); const { car, traffic, scene } = sim;
  park(car, 700, 1.8, 1); traffic.populate();
  const lights = () => { const l = []; scene.traverse((o) => { if (o.isSpotLight) l.push(o); }); return l; };
  assert.equal(lights().length, 4);
  sim.night = 0; run(sim, 1);
  assert.ok(lights().every((l) => l.intensity === 0), 'off by day');
  sim.night = 1; run(sim, 1);
  const lit = lights().filter((l) => l.intensity > 0);
  assert.ok(lit.length > 0 && lit.length <= 4);
  assert.equal(lights().length, 4, 'light count never changes');
});

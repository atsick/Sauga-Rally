// Police: patrols, heat from speeding / crashes, dispatch, the chase itself, escaping, getting busted, wrecked cars, roadblock.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorld } from '../src/world.js';
import { createCar } from '../src/car.js';
import { createTraffic } from '../src/traffic.js';
import { createPolice } from '../src/police.js';

let seed = 4242;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const world = createWorld(11), R = world.road, BODIES = ['rally', 'muscle', 'sedan', 'hatch', 'suv', 'van']; // (the six original bodies, two meshes each, as the game had when these tests were written; the game now builds eleven bodies, one each)
const stubMesh = (opts) => {
  const m = { root: new THREE.Group(), body: new THREE.Group(), wheels: [0, 1, 2, 3].map(() => ({ group: new THREE.Group() })), debris: [], resets: 0, paintMat: { color: new THREE.Color(0x888888) } };
  m.sync = () => {}; m.update = () => {}; m.setDirt = () => {}; m.reset = () => { m.resets++; };
  if (opts && opts.police) m.siren = { l: { color: new THREE.Color() }, r: { color: new THREE.Color() } };
  return m;
};
function setup(o = {}) {
  seed = 4242; hv = 0;
  const car = createCar(world), scene = new THREE.Scene();
  const traffic = createTraffic({ world, scene, car, fx: null, bodyNames: BODIES, makeMesh: (n, opts) => stubMesh(opts), spawnDebris() {}, cfg: Object.assign({ count: 0, perBody: 2 }, o.cfg) });
  const hud = { heat: 0, l1: null, l2: '', msgs: [], faded: false, blips: [], setHeat(v) { this.heat = v; }, setMission(a, b) { this.l1 = a; this.l2 = b; }, announce(t) { this.msgs.push(t); }, fade(on) { this.faded = on; }, setBlips(a) { this.blips = a; } };
  const audio = { vol: 0, siren(v) { this.vol = v; } };
  const sim = { car, scene, traffic, hud, audio, busted: 0 };
  sim.police = createPolice({ world, car, traffic, hud, audio, onBusted: () => { sim.busted++; } });
  sim.cam = { position: car, getWorldDirection(v) { v.set(-Math.sin(car.yaw), 0, -Math.cos(car.yaw)); return v; } };
  return sim;
}
const at = (s, lat) => { const i = Math.round(s / world.DS) % world.M; return { x: R.rx[i] - R.tz[i] * lat, z: R.rz[i] + R.tx[i] * lat, i }; };
const yawOf = (i, dir) => Math.atan2(-dir * R.tx[i], -dir * R.tz[i]);
const drive = (car, s, lat, dir, v) => { const p = at(s, lat); car.px = p.x; car.pz = p.z; car.yaw = yawOf(p.i, dir); car.vx = dir * R.tx[p.i] * v; car.vz = dir * R.tz[p.i] * v; car.speed = Math.abs(v); };
const park = (car, s, lat, dir = 1) => { const p = at(s, lat); car.reset(p.x, p.z, yawOf(p.i, dir)); car.vx = car.vz = 0; car.speed = 0; };
const wdist = (a, b) => (((b - a) % world.L) + world.L * 1.5) % world.L - world.L / 2;
const dist = (a, b) => Math.hypot(a.px - b.px, a.pz - b.pz);
function run(sim, secs, frame) {
  for (let f = 0; f < secs * 60; f++) {
    if (frame && frame(f / 60) === false) return f / 60;
    for (let k = 0; k < 4; k++) { if (sim.physics) sim.car.step(1 / 240, sim.input || {}); sim.traffic.collidePlayer(); }
    sim.traffic.update(1 / 60, { camera: sim.cam, night: 0 });
    sim.police.update(1 / 60, { camera: sim.cam });
  }
  return secs;
}
const chasers = (sim) => sim.traffic.cops.filter((t) => t.mode === 'chase' && !t.retire);
const finite = (T) => [T.A.px, T.A.pz, T.A.vx, T.A.vz, T.A.yaw, T.A.yawRate, T.A.y].every(Number.isFinite);
const S0 = 3300; // a stretch of the loop to play on
// a competent human: as fast as `vmax` but no quicker than the bends ahead allow (about 6.5 m/s2 of cornering)
const humanV = (s, dir, vmax) => { let k = 0; for (let d = 0; d <= 70; d += world.DS) k = Math.max(k, Math.abs(R.curv[(Math.round((s + dir * d) / world.DS) % world.M + world.M) % world.M])); return Math.min(vmax, Math.max(9, Math.sqrt(6.5 / Math.max(k, 1e-6)))); };
let hv = 0; // smoothed, so the scripted player brakes and accelerates like a car
const humanStep = (s, vmax) => { const t = humanV(s, 1, vmax); hv += (t - hv) * (t < hv ? 0.06 : 0.02); return hv; };

test('police cars are built flagged, civilians never use their slots, and one patrol cruises the loop in its lane', () => {
  const sim = setup({ cfg: { count: 6 } }); const { traffic, car } = sim;
  assert.equal(traffic.pool.filter((t) => t.cop).length, 5);
  park(car, 500, 1.8); traffic.populate();
  assert.equal(traffic.active.filter((t) => t.cop).length, 0, 'no police yet');
  assert.equal(traffic.active.length, 6);
  run(sim, 12, () => { park(car, 500, 1.8); });
  const cops = traffic.cops;
  assert.equal(cops.length, 1, 'one patrol');
  assert.equal(cops[0].mode, 'path'); assert.ok(!cops[0].siren);
  assert.ok(dist(cops[0].A, car) >= 150, 'out of sight at first: ' + dist(cops[0].A, car).toFixed(0));
  assert.equal(sim.police.heat, 0);
});

test('a patrol car that sees you speeding switches its siren on and starts a chase; driving slowly past it does not', () => {
  for (const [v, expect] of [[20, false], [36, true]]) {
    const sim = setup(); const { traffic, car, hud } = sim;
    sim.police.setEnabled(true);
    const T = traffic.spawnCop({ mode: 'path', s: S0 + 300, dir: 1, v: 17 }); T.vDes = 17;
    let s = S0 + 200;
    run(sim, 6, () => { s += v / 60; drive(car, s, 1.8, 1, v); });
    if (expect) {
      assert.equal(T.mode, 'chase'); assert.ok(T.siren);
      assert.ok(sim.police.heat >= 0.8 && hud.heat >= 0.8, 'heat shown on the HUD');
      assert.ok(hud.l1 && /police/i.test(hud.l1), 'mission box says why');
    } else {
      assert.equal(T.mode, 'path'); assert.equal(sim.police.heat, 0);
    }
  }
});

test('hitting a civilian car hard adds heat and sends police; a gentle touch does not', () => {
  const sim = setup(); const { traffic, car } = sim;
  const s0 = S0;
  const T = traffic.place('sedan', s0 + 60, 1, 0); T.vDes = 0;
  let sp = s0 + 15, hit = false;
  run(sim, 8, () => { if (!hit && car.events.some((e) => e.type === 'impact')) hit = true; if (!hit) { sp += 16 / 60; drive(car, sp, 1.8, 1, 16); } else { car.vx = car.vz = 0; } });
  assert.ok(hit, 'crashed');
  assert.ok(sim.police.heat >= 0.45 - 1e-9, 'heat ' + sim.police.heat);
  run(sim, 15, () => { car.vx = car.vz = 0; });
  assert.ok(chasers(sim).length >= 1, 'a car was sent');
});

test('the heat level decides how many cars come, up behind the player and not on top of him', () => {
  for (const lvl of [1, 3, 5]) {
    const sim = setup(); const { traffic, car } = sim;
    park(car, S0, 1.8, 1);
    sim.police.setHeat(lvl);
    let sp = S0, most = 0, nearSpawn = 1e9; hv = 14;
    run(sim, 25, () => { const v = humanStep(sp, 18); sp += v / 60; drive(car, sp, 1.8, 1, v); const on = traffic.cops.filter((T) => !T.retire && (T.mode === 'chase' || T.block)); if (on.length > most) { most = on.length; nearSpawn = Math.min(nearSpawn, ...on.map((T) => dist(T.A, car))); } });
    assert.equal(most, lvl, `level ${lvl}: ${most} cars out (chasers + roadblock)`);
    assert.ok(nearSpawn > 100, 'turned up out of sight (' + nearSpawn.toFixed(0) + ' m)');
    for (const T of traffic.cops) assert.ok(finite(T), 'numbers stay finite');
  }
});

test('a chaser catches up with a player who keeps to a brisk speed, and rams or tails him', () => {
  const sim = setup(); const { traffic, car } = sim;
  let sp = S0, closest = 1e9, tailTime = 0; hv = 14;
  park(car, sp, 1.8, 1);
  sim.police.setHeat(2);
  run(sim, 120, () => { const v = humanStep(sp, 24); sp += v / 60; drive(car, sp, 1.8, 1, v); for (const T of chasers(sim)) { const d = dist(T.A, car); closest = Math.min(closest, d); if (d < 25) tailTime += 1 / 60; } });
  assert.ok(closest < 15, 'closed to ' + closest.toFixed(1) + ' m');
  assert.ok(tailTime > 3, 'stayed with him for ' + tailTime.toFixed(1) + ' s');
  for (const T of traffic.cops) assert.ok(finite(T));
});

test('outrun them: out of sight long enough and the heat cools, ESCAPED shows, the cars drive off and are removed', () => {
  const sim = setup(); const { traffic, car, hud } = sim;
  let sp = S0;
  park(car, sp, 1.8, 1);
  sim.police.setHeat(1);
  // a player who simply goes faster than a level-1 car can, along the loop
  run(sim, 260, () => { sp += 52 / 60; drive(car, sp, 1.8, 1, 52); return sim.police.heat > 0 || sim.police.state === 'busted' ? true : false; });
  assert.equal(sim.police.heat, 0, 'heat gone');
  assert.ok(hud.msgs.includes('ESCAPED'));
  assert.equal(chasers(sim).length, 0);
  // the cars that were after him drive away and vanish
  run(sim, 120, () => { sp += 30 / 60; drive(car, sp, 1.8, 1, 30); });
  assert.equal(traffic.cops.filter((t) => t.retire).length, 0, 'retired cars removed');
});

test('busted: stopped with a police car beside you for three seconds ends the chase and puts you back on the road', () => {
  const sim = setup(); const { traffic, car, hud } = sim;
  park(car, S0, 1.8, 1);
  sim.police.setHeat(1);
  run(sim, 60, () => { park(car, S0, 1.8, 1); });
  assert.ok(hud.msgs.includes('BUSTED'), 'busted: ' + hud.msgs.join(','));
  assert.ok(hud.faded || sim.busted > 0);
  run(sim, 5, () => { park(car, S0, 1.8, 1); });
  assert.equal(sim.busted, 1, 'player recovered once');
  assert.equal(sim.police.heat, 0); assert.equal(sim.police.state, 'play');
  assert.equal(traffic.cops.length, 0, 'police gone');
});

test('a car that is badly wrecked stops chasing; wrecking one adds heat', () => {
  const sim = setup(); const { traffic, car } = sim;
  park(car, S0, 1.8, 1);
  sim.police.setHeat(1);
  run(sim, 40, () => { park(car, S0 - 0, 1.8, 1); return chasers(sim).length === 0; });
  const T = chasers(sim)[0] || traffic.cops[0];
  assert.ok(T, 'a cop turned up');
  T.hitByPlayer = 1e9; // (the player's own recent hit)
  const h0 = sim.police.heat;
  T.A.dmg.front = 0.95;
  run(sim, 1, () => { car.vx = car.vz = 0; });
  assert.equal(T.mode, 'free'); assert.ok(T.disabled);
  assert.ok(sim.police.heat >= h0 - 1e-9);
});

test('a chaser goes across country to a player parked in a field, stops beside him and is not stuck', () => {
  // a spot 22-40 m off the road with open ground
  let spot = null;
  for (let s = 600; s < world.L - 600 && !spot; s += 97) for (const lat of [28, -28, 36, -36]) {
    const p = at(s, lat); if (world.forestAt(p.x, p.z) < 0.05 && !world.collideCircle(p.x, p.z, 6) && world.surfaceAt(p.x, p.z) === 3) { spot = { s, lat }; break; }
  }
  assert.ok(spot, 'found open ground');
  const sim = setup(); const { car } = sim;
  park(car, spot.s, spot.lat, 1);
  sim.police.setHeat(1);
  let near = 1e9, stuck = 0, last = null;
  run(sim, 90, () => { park(car, spot.s, spot.lat, 1); const ch = chasers(sim); for (const T of ch) { near = Math.min(near, dist(T.A, car)); stuck = Math.max(stuck, T.stuckN || 0); } if (!ch.length) last = null; });
  assert.ok(near < 14, 'arrived: closest ' + near.toFixed(1) + ' m');
  assert.ok(stuck <= 3, 'reversed out at most ' + stuck + ' times');
});

test('level 5: a roadblock appears across the road ahead and cars join in', () => {
  const sim = setup(); const { traffic, car } = sim;
  let sp = S0, seen = 0, ahead = 0, most = 0; hv = 8; park(car, sp, 1.8, 1);
  sim.police.setHeat(5);
  run(sim, 40, () => { const v = humanStep(sp, 9); sp += v / 60; drive(car, sp, 1.8, 1, v); const block = traffic.cops.filter((T) => T.block); most = Math.max(most, chasers(sim).length);
    if (block.length > seen) { seen = block.length; for (const T of block) ahead = Math.max(ahead, wdist(sp, world.nearestRoad(T.A.px, T.A.pz, 12).s)); } });
  assert.equal(seen, 2, 'two cars across the road');
  assert.ok(ahead > 100, 'ahead of the player: ' + ahead.toFixed(0));
  assert.ok(most >= 3, 'chasers ' + most);
});

test('soak: five minutes of heat 5 with a wandering player keeps every number finite and the cars near the map', () => {
  const sim = setup({ cfg: { count: 8 } }); const { traffic, car } = sim;
  let sp = S0; park(car, sp, 1.8, 1); traffic.populate();
  sim.police.setHeat(5);
  let t = 0;
  run(sim, 300, (tt) => { const v = 14 + 10 * Math.sin(tt / 9); sp += v / 60; drive(car, sp, 1.8 + 1.2 * Math.sin(tt / 3), 1, v); t = tt; if (sim.police.state === 'busted') sim.police.setHeat(5); });
  for (const T of traffic.pool) if (T.active) { assert.ok(finite(T), T.name); assert.ok(Math.hypot(T.A.px, T.A.pz) < 20000); }
});

test('police can be switched off: no patrols, no heat, nothing left on the road', () => {
  const sim = setup(); const { traffic, car } = sim;
  park(car, S0, 1.8, 1); sim.police.setHeat(3); run(sim, 20, () => { park(car, S0, 1.8, 1); });
  assert.ok(traffic.cops.length > 0);
  sim.police.setEnabled(false);
  assert.equal(traffic.cops.length, 0); assert.equal(sim.police.heat, 0);
  run(sim, 30, () => { park(car, S0, 1.8, 1); });
  assert.equal(traffic.cops.length, 0, 'no patrols when off');
  sim.police.setHeat(3); assert.equal(sim.police.heat, 0, 'setHeat ignored');
});

// ---- bank or push ----
const hideoutOf = (sim) => sim.police.hideouts[0];
const sit = (car, x, z, v = 0) => { car.px = x; car.pz = z; car.vx = v; car.vz = 0; car.speed = Math.abs(v); };
function escapeOnce(sim, level = 1) {
  let sp = S0; park(sim.car, sp, 1.8, 1); sim.police.setHeat(level);
  run(sim, 400, () => { sp += 52 / 60; drive(sim.car, sp, 1.8, 1, 52); return sim.police.heat > 0; });
  assert.equal(sim.police.heat, 0, 'escaped');
  run(sim, 120, () => { sp += 25 / 60; drive(sim.car, sp, 1.8, 1, 25); }); // the cars drive off (under the speed limit: no new chase)
  assert.equal(sim.police.heat, 0);
}
test('there are five hideouts (junkyard, bunker, sawmill, two camps) and they are flagged on the places', () => {
  const sim = setup();
  assert.deepEqual(sim.police.hideouts.map((p) => p.kind).sort(), ['bunker', 'camp', 'camp', 'junkyard', 'sawmill']);
  assert.ok(sim.police.hideouts.every((p) => p.hide) && world.pois.filter((p) => p.hide).length === 5);
});
test('escaping does not bank: the stars are at risk until the car is slow inside a hideout', () => {
  const sim = setup(); const { car, hud, police } = sim;
  escapeOnce(sim, 1);
  assert.ok(police.score.risk >= 1, 'at risk after the escape: ' + police.score.risk);
  assert.equal(police.score.total, 0, 'nothing banked yet');
  const risk = police.score.risk, h = hideoutOf(sim);
  run(sim, 3, () => { sit(car, h.x + h.r + 60, h.z); });           // near, but outside
  assert.equal(police.score.total, 0);
  run(sim, 3, () => { sit(car, h.x + 2, h.z, 20); });               // inside but driving through fast
  assert.equal(police.score.total, 0, 'too fast to bank');
  run(sim, 1, () => { sit(car, h.x + 2, h.z); });                   // not long enough
  assert.equal(police.score.total, 0);
  run(sim, 1, () => { sit(car, h.x + 2, h.z); });
  assert.equal(police.score.total, risk); assert.equal(police.score.risk, 0); assert.equal(police.atRisk, 0);
  assert.ok(hud.msgs.includes('BANKED')); assert.equal(police.score.banks, 1);
});
test('no banking while a police car can see you; once it is gone the stars bank', () => {
  const sim = setup(); const { car, traffic, police } = sim;
  escapeOnce(sim, 1);
  const risk = police.score.risk, h = hideoutOf(sim);
  sit(car, h.x + 2, h.z);
  const T = traffic.spawnCop({ mode: 'path', s: 100, dir: 1, v: 0 });
  T.A.px = h.x + 60; T.A.pz = h.z; // a patrol car parked 60 m away
  for (let f = 0; f < 180; f++) { sit(car, h.x + 2, h.z); T.A.px = h.x + 60; T.A.pz = h.z; police.update(1 / 60, { camera: sim.cam }); }
  assert.equal(police.watched(), true); assert.equal(police.score.total, 0, 'seen: not banked'); assert.equal(police.score.risk, risk);
  traffic.hide(T);
  for (let f = 0; f < 120; f++) { sit(car, h.x + 2, h.z); police.update(1 / 60, { camera: sim.cam }); }
  assert.equal(police.score.total, risk);
});
test('busted loses what is at risk (old escapes and the chase in progress) but not what is banked', () => {
  const sim = setup(); const { car, hud, police } = sim;
  police.score.total = 7; police.score.risk = 4;
  park(car, S0, 1.8, 1); police.setHeat(2);
  run(sim, 60, () => { park(car, S0, 1.8, 1); return police.state === 'play' || hud.msgs.includes('BUSTED') ? !hud.msgs.includes('BUSTED') : true; });
  assert.ok(hud.msgs.includes('BUSTED'));
  assert.equal(police.score.risk, 0); assert.equal(police.atRisk, 0); assert.equal(police.score.total, 7);
});
test('a chase is worth more the longer it lasts and the higher the heat', () => {
  const worth = (level, secs) => {
    const sim = setup(); const { car, traffic, police } = sim;
    park(car, S0, 1.8, 1);
    const T = traffic.spawnCop({ mode: 'chase', s: S0 - 300, dir: 1, v: 0 });
    for (let f = 0; f < secs * 60; f++) { police.setHeat(level); T.A.px = car.px + 60; T.A.pz = car.pz; T.mode = 'chase'; T.retire = false; car.speed = 20; police.update(1 / 60, { camera: sim.cam }); }
    return police.atRisk;
  };
  const a = worth(1, 30), b = worth(1, 240), c = worth(4, 30), d = worth(4, 240);
  assert.ok(a === 1 && b > a && c > a && d > b && d > c, [a, b, c, d].join(' '));
  assert.equal(b, 1 + 4); assert.equal(d, 5 + 16); // level 1: a star a minute on top of 1; level 4: one every 15 s on top of 5
});

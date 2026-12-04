// (step 82) the quarry's games: a lap round the bowl, a drift in it, the hill climb through its gates
import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuarryGames } from '../src/quarrygames.js';
import { GAMES, Q } from '../src/quarry.js';

function drive(G, pts, speed, slip = 0) { // move the car along the points (local frame) at speed m/s, its nose turned by slip (deg)
  const car = { px: 0, pz: 0, vx: 0, vz: 0, yaw: 0 }; const dt = 1 / 60;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / (speed * dt)));
    for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; car.vx = (bx - ax) / L * speed; car.vz = (bz - az) / L * speed;
      car.yaw = Math.atan2(-car.vx, -car.vz) + slip * Math.PI / 180; car.px = x + Q.X0; car.pz = z + Q.Z0; G.update(dt, car, true); }
  }
}
test('a whole lap round the bowl counts, half a lap does not', () => {
  const said = []; const G = createQuarryGames({ announce: (a, b) => said.push(a) }), B = GAMES.bowl;
  const ring = (a0, a1, r) => { const P = []; for (let a = a0; a <= a1 + 1e-9; a += 0.05) P.push([B.x + r * Math.cos(a), B.z + r * Math.sin(a)]); return P; };
  drive(G, ring(-Math.PI / 2 - 0.3, -Math.PI / 2 + Math.PI, 34), 15); assert.equal(G.best.lap, undefined);
  drive(G, ring(Math.PI / 2, Math.PI * 1.5 + 0.3, 34), 15);
  assert.ok(G.best.lap > 12 && G.best.lap < 16, 'lap ' + G.best.lap); assert.ok(said.some((s) => s.startsWith('LAP ')));
});
test('sliding round the bowl scores; driving straight does not', () => {
  const G = createQuarryGames({ announce: () => {} }), B = GAMES.bowl;
  const arc = []; for (let a = 0; a < 2.5; a += 0.05) arc.push([B.x + 33 * Math.cos(a), B.z + 33 * Math.sin(a)]);
  drive(G, arc, 14); assert.equal(G.best.drift, undefined);
  drive(G, arc, 14, 30); const e = arc[arc.length - 1];
  drive(G, [e, [e[0] - 10, e[1] - 30]], 14); // (then straight on, towards the middle: the slide ends after a second and is banked)
  assert.ok(G.best.drift > 500, 'drift ' + G.best.drift);
});
test('the hill climb runs from the start line through the gates to the finish', () => {
  const said = []; const G = createQuarryGames({ announce: (a) => said.push(a) }), C = GAMES.climb, at = GAMES.at;
  const P = []; const a0 = C.gates[0].ar, a1 = C.gates[1].ar - 2 * Math.PI, a2 = C.gates[3].ar;
  for (let d = -45; d <= 16; d += 2) P.push(at(a0, d));
  for (let a = a0; a >= a1; a -= 0.02) P.push(at(a, 16));
  for (let d = 16; d <= 68; d += 2) P.push(at(a1, d));
  for (let a = a1 + 2 * Math.PI; a >= a2; a -= 0.02) P.push(at(a, 64));
  for (let d = 56; d <= 116; d += 2) P.push(at(a2, d));
  drive(G, P, 20);
  assert.ok(said.includes('MÄKITÕUS'), said.join('|')); assert.ok(G.best.climb > 30 && G.best.climb < 200, 'climb ' + G.best.climb);
});
// (step 83) skipping over the lake from VEEHÜPE; the hidden things
test('VEEHÜPE: how far over the water before the car stops', () => {
  const said = [], Wt = GAMES.water, wet = (x, z) => z - Q.Z0 > Wt.lip + 12; // (the water from 12 m past the lip, for the test)
  const G = createQuarryGames({ announce: (a) => said.push(a), quarry: { waterAt: (x, z) => (wet(x, z) ? 0.12 : -1e9) } });
  const car = { px: Wt.x + Q.X0, pz: Wt.lip - 10 + Q.Z0, vx: 0, vz: 20, yaw: Math.PI }, dt = 1 / 60;
  for (let k = 0; k < 600; k++) { car.pz += car.vz * dt; if (wet(car.px, car.pz)) car.vz = Math.max(0, car.vz - 9 * dt); G.update(dt, car, true); }
  assert.ok(said.some((s) => s.startsWith('VEEHÜPE ')), said.join('|')); assert.ok(G.best.water > 25 && G.best.water < 50, 'water ' + G.best.water);
});
test('driving up to a hidden thing finds it once', () => {
  const said = [], hid = []; const G = createQuarryGames({ announce: (a) => said.push(a), quarry: { hideItem: (id) => hid.push(id), waterAt: () => -1e9 } });
  const it = GAMES.items.find((i) => i.id === 'crate'), car = { px: it.x + Q.X0 - 12, pz: it.z + Q.Z0, vx: 8, vz: 0, yaw: -Math.PI / 2 };
  for (let k = 0; k < 240; k++) { car.px += car.vx / 60; G.update(1 / 60, car, true); }
  assert.deepEqual(hid, ['crate']); assert.ok(said.some((s) => s === 'FOUND: ' + it.name)); assert.deepEqual(G.found, ['crate']);
});

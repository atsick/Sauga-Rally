// Police driving. A police car owns the same car.js state object as every traffic car (pose + damage only, never stepped);
// here it is moved by a small grip-limited vehicle model instead of the kinematic lane follower:
//  - body-frame velocity (u forward, w sideways), yaw rate chasing a pure-pursuit target, tyre force that pulls w back to zero
//    but saturates at the friction circle, so a cop that comes in too hot understeers and slides like anything else
//  - on the road: follows the loop towards the player with a look-ahead and a curve-speed limit
//  - off the road: heads for the player round trees and houses (probe rays on the world's collision circles)
//  - near the player: presses on and rams (more at higher heat) or stops alongside when the player has stopped
//  - stuck: backs out
import { SURF_PARAMS, WEATHER } from './tire.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const G = 9.81, WB = 2.6;

export const CHASE = {
  vBase: 30, vPerLevel: 4,   // top speed by heat level, m/s (34 m/s = 122 km/h at level 1, 50 m/s = 180 km/h at level 5)
  retireSpeed: 14,           // cruising away once the heat is gone
  catchUp: 1.22,             // speed bonus when far behind (so a chase can be won by skill, not by the cop being slow)
};

export function createChase(env) {
  const { world, PB, live, roadAt, wd, collideWorld } = env;
  const cand = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.4, -1.4];

  function surfaceGrip(x, z) {
    const S = SURF_PARAMS[world.surfaceAt(x, z)];
    return { mu: S.mu * (1 - WEATHER.wet * (S.wl || 0)), crr: S.crr };
  }
  const open = (x, z, ang, d) => { // is there room for a car along this heading? (a probe every 2.5 m, so no trunk slips between two of them)
    const sx = -Math.sin(ang), sz = -Math.cos(ang);
    for (let k = 2.5; k < d + 1; k += 2.5) if (world.collideCircle(x + sx * k, z + sz * k, 1.3)) return false;
    return true;
  };

  // ---------- one frame of driving ----------
  const aim = { x: 0, z: 0 };
  function step(T, dt) {
    const A = T.A, car = PB.A, level = env.level();
    const sub = Math.max(1, Math.ceil(dt / (1 / 90))), h = dt / sub;
    let fx = -Math.sin(A.yaw), fz = -Math.cos(A.yaw), rx = Math.cos(A.yaw), rz = -Math.sin(A.yaw);
    let u = A.vx * fx + A.vz * fz, w = A.vx * rx + A.vz * rz;
    const dx = car.px - A.px, dz = car.pz - A.pz, dist = Math.hypot(dx, dz);
    const pSpeed = Math.hypot(car.vx, car.vz);
    const sg = surfaceGrip(A.px, A.pz), aGrip = sg.mu * G;
    T.dirHold = Math.max(0, (T.dirHold || 0) - dt);

    // ----- where to go -----
    let vMax = CHASE.vBase + CHASE.vPerLevel * level, mode = 'direct', laneKeep = 0;
    if (dist > 110 && dist < 330) vMax *= CHASE.catchUp;      // closing up on a fast player
    if (T.retire) vMax = CHASE.retireSpeed;
    const rr0 = world.nearestRoad(A.px, A.pz, 9), r = rr0 ? { s: rr0.s } : null; // (the world reuses its result object: copy what is needed now)
    let vCorner = 99;
    if (T.retire) {
      // drive off along the road, away from the player
      if (r) {
        const away = wd(r.s, PB.rs) > 0 ? -1 : 1;
        if (!T.dirS || T.dirHold <= 0) { T.dirS = away; T.dirHold = 5; }
        const Ld = clamp(10 + u, 12, 40), p = roadAt(r.s + T.dirS * Ld);
        aim.x = p.x + p.nx * T.dirS * 1.8; aim.z = p.z + p.nz * T.dirS * 1.8; mode = 'road';
      } else { aim.x = A.px - dx; aim.z = A.pz - dz; }
    } else if (r && dist > 45 && (PB.rok || Math.abs(wd(r.s, env.playerS())) > 40)) {
      // on the loop: run along it towards the player (or, if he has left the road, to the spot on it nearest to him)
      const pS = PB.rok ? PB.rs : env.playerS();
      const ds = wd(r.s, pS);
      if (!T.dirS || (T.dirHold <= 0 && Math.abs(ds) > 25)) { T.dirS = ds >= 0 ? 1 : -1; T.dirHold = 4; }
      const Ld = clamp(10 + 0.9 * Math.abs(u), 12, 60), p = roadAt(r.s + T.dirS * Ld);
      laneKeep = PB.rok && Math.abs(ds) < 120 ? clamp(PB.rL, -2.5, 2.5) : T.dirS * 1.8;
      aim.x = p.x + p.nx * laneKeep; aim.z = p.z + p.nz * laneKeep; mode = 'road';
      // speed the bends ahead allow: each bend caps the speed there, and the car may be going faster now if it can still brake in time
      const aCorner = 0.85 * aGrip * (dist > 110 ? 1.12 : 1), bBrake = 0.55 * aGrip;
      for (let k = 0, n = 30 + (u * u) / (2 * bBrake); k <= n; k += 9) { const q = roadAt(r.s + T.dirS * k); vCorner = Math.min(vCorner, Math.sqrt(aCorner / Math.max(Math.abs(q.k), 1e-4) + 2 * bBrake * k)); }
    } else {
      const tl = clamp(dist / Math.max(u, 12), 0, 1.1);
      aim.x = car.px + car.vx * tl * 0.8; aim.z = car.pz + car.vz * tl * 0.8;
    }
    let hd = Math.atan2(-(aim.x - A.px), -(aim.z - A.pz)), vT = vMax, blocked = false;
    if (mode === 'direct') {
      // pick the heading closest to the wanted one that has room (trees, houses, poles)
      const pd = clamp(8 + Math.abs(u) * 0.9, 10, 40);
      let found = false;
      for (const c of cand) { if (open(A.px, A.pz, hd + c, pd)) { hd += c; found = true; break; } }
      if (!found) { blocked = true; vT = Math.min(vT, 5); } else if (Math.abs(hd - Math.atan2(-(aim.x - A.px), -(aim.z - A.pz))) > 0.2) vT = Math.min(vT, 15);
      if (!r) vT = Math.min(vT, 22 - 10 * clamp(world.forestAt(A.px - Math.sin(hd) * 14, A.pz - Math.cos(hd) * 14) * 1.2, 0, 1)); // cross-country: gently in the trees
    }
    let bias = 0;

    // ----- other cars in the way -----
    for (const X of live) {
      if (X === T || X.player || !X.A) continue;
      const ox = X.A.px - A.px, oz = X.A.pz - A.pz, lx = ox * fx + oz * fz, ly = ox * rx + oz * rz;
      if (lx < 1 || lx > 10 + Math.abs(u) * 1.1 || Math.abs(ly) > 2.3) continue;
      const vo = X.A.vx * fx + X.A.vz * fz;
      bias += -Math.sign(ly || 1) * clamp((2.3 - Math.abs(ly)) / 2.3, 0, 1) * 0.5 * (1 + 6 / Math.max(lx, 3));
      if (Math.abs(ly) < 1.9) vT = Math.min(vT, Math.max(vo, 0) + Math.sqrt(2 * 6 * Math.max(0, lx - 6)));
    }

    // ----- the final approach: press on, ram, or stop alongside -----
    let arrive = false;
    if (!T.retire && dist < 70) {
      if (pSpeed < 4) { vT = Math.min(vT, Math.sqrt(2 * 5 * Math.max(0, dist - 6))); arrive = dist < 12; }
      else vT = Math.min(vT, pSpeed + (level >= 3 ? 10 : 6));
    }
    let e = angDiff(hd, A.yaw) + bias;
    // corners and U-turns
    if (mode === 'road') vT = Math.min(vT, vCorner);
    vT = Math.min(vT, 9 + (vT - 9) * clamp(1.15 - Math.abs(e) / 1.25, 0.12, 1));
    if (!arrive && !blocked && !T.retire && vT < 3.5 && dist > 14 && Math.abs(e) > 0.6) vT = 3.5; // keep rolling so it can turn round

    // ----- stuck: back out for a moment -----
    if (T.rev > 0) { T.rev -= dt; vT = -4.5; }
    else if (Math.abs(u) < 0.9 && vT > 2.5 && !arrive) {
      T.stuck = (T.stuck || 0) + dt;
      if (T.stuck > 1.8) { T.rev = 1.4; T.stuck = 0; T.stuckN = (T.stuckN || 0) + 1; }
    } else T.stuck = Math.max(0, (T.stuck || 0) - dt);

    // ----- drive (sub-stepped) -----
    const kg = 4.5 + 7 * clamp(sg.mu / 1.15, 0.3, 1.2);        // how hard the tyres pull the sideways slip back
    let ax = 0;
    for (let i = 0; i < sub; i++) {
      // longitudinal
      const accMax = Math.min(6.4, 200 / Math.max(u, 10), 0.85 * aGrip);
      const want = clamp((vT - u) * 1.6, -Math.min(9.5, 0.95 * aGrip), accMax);
      const drag = 0.0006 * u * Math.abs(u) + sg.crr * G * clamp(u / 2, -1, 1);
      ax = want - drag;
      // steering: pure pursuit curvature -> yaw rate, limited by what the tyres can hold
      const Ld = Math.max(6, Math.hypot(aim.x - A.px, aim.z - A.pz));
      let rT;
      if (T.rev > 0) rT = clamp(1.6 * e, -0.9, 0.9) * clamp(Math.abs(u) / 1.5, 0, 1);
      else rT = Math.abs(u) * clamp((2 * Math.sin(clamp(e, -1.57, 1.57))) / Ld, -0.23, 0.23) * (u >= 0 ? 1 : -1);
      const aLatMax = Math.sqrt(Math.max(0.05, aGrip * aGrip - ax * ax));
      if (T.rev <= 0) rT = clamp(rT, -0.95 * aLatMax / Math.max(Math.abs(u), 2.5), 0.95 * aLatMax / Math.max(Math.abs(u), 2.5));
      A.yawRate += (rT - A.yawRate) * (1 - Math.exp(-h * 8));
      A.yaw += A.yawRate * h;
      // body-frame dynamics with a friction-circle tyre force
      const ay = clamp(-kg * w, -aLatMax, aLatMax);
      const u2 = u + (ax - w * A.yawRate) * h, w2 = w + (ay + u * A.yawRate) * h;
      u = u2; w = w2;
      fx = -Math.sin(A.yaw); fz = -Math.cos(A.yaw); rx = Math.cos(A.yaw); rz = -Math.sin(A.yaw);
      A.vx = u * fx + w * rx; A.vz = u * fz + w * rz;
      A.px += A.vx * h; A.pz += A.vz * h;
      e = angDiff(hd, A.yaw) + bias;
    }
    A.speed = Math.hypot(A.vx, A.vz);
    T.brkT = ax < -2.5 ? 0.25 : Math.max(0, (T.brkT || 0) - dt);
    collideWorld(T);
    // re-read after a bounce
    A.speed = Math.hypot(A.vx, A.vz);
  }

  // ---------- flashing lights ----------
  // the roof bar: blue, left block double-flashes then the right block; the colour is HDR so it blooms
  function lights(T, t) {
    const S = T.mesh && T.mesh.siren;
    if (!S) return 0;
    if (!T.siren) { S.l.color.setRGB(0.02, 0.03, 0.07); S.r.color.setRGB(0.02, 0.03, 0.07); return 0; }
    const ph = (t * 2.7 + (T.phase || 0)) % 1;
    const on = (a, b) => ph >= a && ph < b;
    const Lf = on(0, 0.1) || on(0.17, 0.27), Rf = on(0.5, 0.6) || on(0.67, 0.77);
    S.l.color.setRGB(Lf ? 0.45 : 0.02, Lf ? 1.3 : 0.03, Lf ? 14 : 0.07);
    S.r.color.setRGB(Rf ? 0.45 : 0.02, Rf ? 1.3 : 0.03, Rf ? 14 : 0.07);
    return Lf || Rf ? 1 : 0;
  }

  return { step, lights };
}

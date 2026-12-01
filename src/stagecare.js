// (step 36, rally game) Two things that look after the player's car on a stage, both outside the driving physics (car.js / tire.js are
// not touched; main.js calls these around every 1/240 s physics step):
//
// AFTER THE FLYING FINISH the car stops by itself, safely: it steers along the road (pure pursuit towards a point on the centre line
// ahead) and brakes gently (brake pulses for about 3 m/s2; harder only for a bend ahead or the end of the road); a steering key of the
// driver's still wins. Nothing that happens after the line counts as damage: the car's damage is put back as it was at the line after
// every physics step (and no part flies off).
//
// STONES: the roadside and forest-floor boulders carry their size (world.js addCollider, foliage.js). After a physics step with a crash
// into stones only, the new damage is scaled by the size: a small stone (under 0.6 m) does no mechanical damage at all (suspension,
// wheels, engine, steering pull and drag stay as they were: the car drives the same), only a dent and bodywork to fix at the service
// park (`car.bodyCos`, rally.js repairItems), and a pebble under 0.45 m not even that; from 0.6 m it grows to the full damage of a big
// boulder at 1.15 m and up. How hard it was hit is already in the damage itself (car.js: it grows with the speed squared). Anything else
// hit in the same step (a tree, a post, a rail, a wall, a house) = the full damage as before.
//
// (step 37) PUNCTURES: every crash is also offered to tyres.js, which may cut that one tyre (see after()).
//
// (step 38) TREES by trunk size (world.js logs the trunk radius as drawn): a THIN one (under 0.13 m radius, a young birch, a poplar, a
// sapling, a bush) does 10-20 % of a big trunk's damage, snaps (world.onTreeBreak: foliage.js lays it down, a stump stays) and takes only
// 10-22 % of the car's speed instead of stopping it; 0.13-0.2 m does 50-100 %, from 0.2 m the full damage as before.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const ZONES = ['front', 'rear', 'left', 'right'];
export const ROCK = { none: 0.45, small: 0.6, full: 1.15, bodyK: 0.7 }; // (sizes in metres; bodyK = the share of a small stone's hit that becomes bodywork)
export const TREE = { thin: 0.13, full: 0.2, thinF: [0.1, 0.2], midF: 0.5, keep: [0.9, 0.78], body: 0.4 }; // (radii in m; thinF / midF: share of the damage; keep: speed kept, thinnest..thickest thin)
export const STOP = { decel: 4.2, maxDecel: 7, maxBrake: 0.65, latG: 0.55, endGap: 15 }; // (the gentle stop: m/s2, the most it may brake, bend speed in g, metres short of the road's end)

export function createStageCare(car, world, tyres) { // (tyres: tyres.js, step 37; optional)
  const P = car.P;
  car.bodyCos = car.bodyCos || { front: 0, rear: 0, left: 0, right: 0 };
  const auto = { up: false, down: false, left: false, right: false, hand: false };
  let fin = null;
  const snap = { dmg: { front: 0, rear: 0, left: 0, right: 0 }, w: [0, 0, 0, 0], eh: 1, pull: 1, parts: {} };
  const hitLog = [], treeHits = [], v0 = { vx: 0, vz: 0, yr: 0 };
  const copyParts = (to, from) => { for (const k in to) delete to[k]; Object.assign(to, from); };
  function takeSnap() {
    for (const z of ZONES) snap.dmg[z] = car.dmg[z];
    for (let k = 0; k < 4; k++) snap.w[k] = car.wheels[k].dmg;
    snap.eh = car.engineHealth; snap.pull = car.pullSign; copyParts(snap.parts, car.parts);
  }
  // once a frame: `done` = the stage clock has stopped (past the finish)
  function frame(done) {
    if (done && !fin) fin = { dmg: Object.assign({}, car.dmg), eh: car.engineHealth, pull: car.pullSign, w: car.wheels.map((w) => w.dmg), parts: Object.assign({}, car.parts), dents: car.dents.slice() };
    else if (!done) fin = null;
    takeSnap();
  }
  function before() { hitLog.length = 0; treeHits.length = 0; world.hitLog = hitLog; world.treeHits = treeHits; v0.vx = car.vx; v0.vz = car.vz; v0.yr = car.yawRate; return car.events.length; }
  const treeF = (r) => (r < TREE.thin ? TREE.thinF[0] + (TREE.thinF[1] - TREE.thinF[0]) * clamp((r - 0.03) / (TREE.thin - 0.03), 0, 1) : r < TREE.full ? TREE.midF + (1 - TREE.midF) * (r - TREE.thin) / (TREE.full - TREE.thin) : 1);
  function after(n0) {
    world.hitLog = null; world.treeHits = null;
    const ev = car.events;
    let hits = 0; for (let i = n0; i < ev.length; i++) if (ev[i].type === 'impact') hits++;
    if (!hits) return;
    const dropParts = () => { for (let i = ev.length - 1; i >= n0; i--) if (ev[i].type === 'part') ev.splice(i, 1); };
    if (fin) { // past the finish: everything back as it was at the line
      Object.assign(car.dmg, fin.dmg); car.engineHealth = fin.eh; car.pullSign = fin.pull; for (let k = 0; k < 4; k++) car.wheels[k].dmg = fin.w[k];
      copyParts(car.parts, fin.parts); car.dents.length = 0; for (const d of fin.dents) car.dents.push(d);
      for (let i = n0; i < ev.length; i++) if (ev[i].type === 'impact') ev[i].free = true;
      dropParts(); return;
    }
    let rock = 0, other = false, tf = 0, thinR = 0;
    for (let i = 0; i < hitLog.length; i += 2) {
      const k = hitLog[i], v = hitLog[i + 1];
      if (k === 2 && v > 0) rock = Math.max(rock, v);
      else if (k === 1 && v > 0) { tf = Math.max(tf, treeF(v)); if (v < TREE.thin) thinR = Math.max(thinR, v); }
      else other = true;
    }
    const stones = !other && !tf && rock > 0, trees = !other && tf > 0;
    let f = stones ? smooth((rock - ROCK.small) / (ROCK.full - ROCK.small)) : 1, body = stones ? (rock < ROCK.none ? 0 : 1 - f) : 0;
    if (trees) { f = Math.max(tf, rock > 0 ? smooth((rock - ROCK.small) / (ROCK.full - ROCK.small)) : 0); body = (1 - f) * TREE.body; }
    // a thin tree snaps: it is not solid any more, and the car keeps most of its speed (the crash took it all: put most of it back)
    const broke = trees && thinR > 0 && tf < TREE.midF;
    if (broke) {
      for (const t of treeHits) if (t && !t.broken && t.tr < TREE.thin) { t.broken = true; if (world.onTreeBreak) world.onTreeBreak(t, v0.vx, v0.vz); }
      const keep = TREE.keep[0] + (TREE.keep[1] - TREE.keep[0]) * clamp((thinR - 0.03) / (TREE.thin - 0.03), 0, 1);
      car.vx = v0.vx * keep; car.vz = v0.vz * keep; car.yawRate = v0.yr + (car.yawRate - v0.yr) * 0.3;
    }
    // (step 37) a hit AT A WHEEL from the side or at an angle may cut or burst that one tyre (tyres.js impact). Unless it was a big crash
    // (severity 0.45 and up), that is then the damage: the rest of this hit is mostly taken back (a quarter stays, plus a little bodywork).
    if (tyres) {
      let wheel = -1, sev = 0;
      for (let i = n0; i < ev.length; i++) if (ev[i].type === 'impact') { sev = Math.max(sev, ev[i].sev); const k = broke ? -1 : tyres.impact(ev[i], ev[i].kind, stones ? rock : 0); if (k >= 0) { wheel = k; ev[i].tyre = k; } }
      if (wheel >= 0 && sev < 0.45) { body += f * 0.3; f *= 0.25; }
    }
    if (f < 1 || body > 0) {
      for (const z of ZONES) { const d = car.dmg[z] - snap.dmg[z]; car.dmg[z] = snap.dmg[z] + d * f; car.bodyCos[z] = Math.min(1, car.bodyCos[z] + d * body * ROCK.bodyK); }
      for (let k = 0; k < 4; k++) car.wheels[k].dmg = snap.w[k] + (car.wheels[k].dmg - snap.w[k]) * f;
      car.engineHealth = snap.eh + (car.engineHealth - snap.eh) * f;
      if (f < 0.5) { car.pullSign = snap.pull; copyParts(car.parts, snap.parts); dropParts(); }
      const nNew = Math.min(hits, car.dents.length); // (car.js adds one dent per impact: the last ones are this step's)
      if (stones && rock < ROCK.none) car.dents.length -= nNew; // (a pebble: not even a dent)
      else for (let i = car.dents.length - nNew; i < car.dents.length; i++) car.dents[i].depth *= 0.45 + 0.55 * f;
    }
    for (let i = n0; i < ev.length; i++) if (ev[i].type === 'impact') { ev[i].rock = stones ? rock : 0; ev[i].mech = f; if (broke) ev[i].snap = thinR; }
    takeSnap();
  }
  // the keys for one physics step after the finish. The keys are on / off, so the steering and the brake are held by watching the car's
  // own smoothed values (car.str, car.brk): press while under the wanted value, let go above it.
  let lastV = -1, aLP = 0, bI = 0, ri = -1;
  function autoStop(keys) {
    const v = car.speed, dt = 1 / 240;
    auto.up = auto.down = auto.left = auto.right = false; auto.hand = false;
    if (lastV < 0) { lastV = v; aLP = 0; bI = 0; ri = -1; }
    aLP += ((lastV - v) / dt - aLP) * 0.03; lastV = v; // (the braking now, m/s2, smoothed)
    if (v < 1.2) { auto.hand = true; lastV = -1; ri = -1; return auto; }
    const R = world.road, M = R.rx.length, DS = world.DS;
    // where on the road: followed from sample to sample (world.nearestRoad only looks in its grid cells and can jump 20 m on and back)
    if (ri < 0) { const q = world.nearestRoad(car.px, car.pz, 80); ri = q ? q.idx : -2; }
    else if (ri >= 0) { let best = 1e18; const a = Math.max(0, ri - 4), e = Math.min(M - 1, ri + 16); for (let k = a; k <= e; k++) { const d = (R.rx[k] - car.px) ** 2 + (R.rz[k] - car.pz) ** 2; if (d < best) { best = d; ri = k; } } if (best > 80 * 80) ri = -2; }
    let aWant = STOP.decel, want = 0;
    if (ri >= 0) {
      const i0 = ri;
      const L = clamp(7 + 0.55 * v, 9, 28), j = Math.min(M - 1, i0 + Math.max(2, Math.round(L / DS)));
      // pure pursuit, measured from the way the car is MOVING (in a slide that is not where its nose points), plus the slip angle: so in a
      // slide the front wheels point along the path the car is on (counter-steer) and then round to the target
      const beta = Math.atan2(car.w, Math.max(2, Math.abs(car.u))), sV = Math.sin(car.yaw - beta), cV = Math.cos(car.yaw - beta);
      const dx = R.rx[j] - car.px, dz = R.rz[j] - car.pz, lat = dx * cV - dz * sV, fwd = -dx * sV - dz * cV;
      const delta = (fwd > 0.5 ? Math.atan((2 * P.wheelbase * lat) / Math.max(25, dx * dx + dz * dz)) : Math.sign(lat) * 0.5) + beta;
      const sp = Math.abs(car.u), dmax = P.steerMinAngle + (P.steerMaxAngle - P.steerMinAngle) * Math.exp(-((sp / P.steerSpeedRef) ** 2));
      want = clamp(delta / dmax, -1, 1);
      if (!keys.left && !keys.right) { auto.right = car.str < want - 0.004; auto.left = car.str > want + 0.004; } else { auto.left = keys.left; auto.right = keys.right; }
      // how hard: gently, unless the road ends or a bend comes before the car would be slow enough for it
      const left = (M - 1 - i0) * DS - STOP.endGap;
      aWant = Math.max(aWant, (v * v) / (2 * Math.max(4, left)));
      for (let k = i0 + 1, e = Math.min(M, i0 + 70); k < e; k++) { const c = Math.abs(R.curv[k]); if (c > 1e-4) { const vc2 = (STOP.latG * 9.81) / c; if (v * v > vc2) aWant = Math.max(aWant, (v * v - vc2) / (2 * Math.max(3, (k - i0) * DS - 4))); } }
      aWant = Math.min(aWant, STOP.maxDecel);
    } else { auto.left = keys.left; auto.right = keys.right; }
    bI = clamp(bI + (aWant - aLP) * 0.0006, -0.3, 0.4);
    // and never so hard that the tyres give up: less brake while steering, less or none while the car slides (it gets its grip back first)
    const slide = Math.abs(Math.atan2(car.w, Math.max(2, Math.abs(car.u))));
    const bWant = clamp(((aWant - 0.8) / 9.5 + bI) * (1 - 0.6 * Math.abs(want)), 0.05, STOP.maxBrake) * clamp(1 - (slide - 0.05) / 0.1, 0, 1);
    if (car.brk < bWant) auto.up = auto.down = true; // (throttle + brake together = brake only in car.js, never reverse)
    return auto;
  }
  return { frame, before, after, autoStop, get finished() { return !!fin; }, hitLog };
}

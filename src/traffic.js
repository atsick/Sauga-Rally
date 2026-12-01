// Traffic on the loop road. Cars are light kinematic bodies (no tyre physics): they follow the road in their lane,
// keep a gap, steer around the player and anything stuck on the road, and switch on lights at night.
// A crash gives BOTH cars real damage (same model as the player's car: every traffic car carries a car.js state
// object that is never stepped) and hands the traffic car over to a simple slide-to-a-stop mode.
// Damaged cars are removed once they are far away and out of view; undamaged ones are recycled further along.
// Swapping (Stage 2c): the player can take over a civilian car close by; it keeps that car's paint, dirt and damage, and the car he leaves
// (with his damage) goes on in traffic in its place.
// Police cars live in the same pool (flag `cop`): they patrol the loop like traffic (mode 'path'), and police.js turns them
// into chasers (mode 'chase', driven by chase.js); a wrecked one is an ordinary wreck (mode 'free').
import * as THREE from 'three';
import { createCar } from './car.js';
import { createChase } from './chase.js';
import { FLAGS, MIRROR_LAYER, MIRROR_MASK } from './flags.js';
import { clusterGeometry, joinGeometries } from './mesher.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export const TRAFFIC = {
  count: 8,                       // driving cars kept around the player
  perBody: 1,                     // meshes built per body type (was 2 with six bodies; one each now that there are eleven, so loading and memory stay about the same); a wreck keeps its slot until it is removed
  spawnMin: 380, spawnMax: 620,   // metres from the player where new cars appear (out of sight in haze and forest)
  despawn: 720,                   // undamaged cars farther than this are recycled
  goneDist: 230,                  // a damaged car is removed at this distance when out of view (twice as far otherwise)
  lane: 1.8, maxOff: 2.5,         // lane centre, and the widest swing from the road centre line (the road is 7.2 m)
  cops: ['sedan', 'sedan', 'sedan', 'suv', 'suv'], // police cars built (the most that can chase at once)
  patrols: 1,                     // police cars cruising the loop when nobody is wanted
  copSpawnMin: 260, copSpawnMax: 420, // metres from the player where a dispatched car appears
  swapRange: 10,                  // metres (centre to centre) within which a car can be taken over
  swapRel: 18,                    // m/s: the most the two cars may be moving relative to each other (about 65 km/h)
  swapShow: 32,                   // metres: the nearest car is marked on screen from this far
};
// [spawn weight, mass kg] per body
const BODY = { rally: [0.5, 1100], muscle: [1, 1500], sedan: [1.6, 1400], hatch: [1.5, 1050], suv: [1.1, 1850], van: [0.9, 1900], estate: [1.3, 1350], pickup: [1.0, 1600], coupe: [0.6, 1450], mini: [1.4, 900], lada: [1.5, 1050], niva: [1.4, 1200], jeep: [0.9, 1650], loaf: [1.0, 1800], truck: [0.9, 2100] };
const PAINT = [0x8f2a24, 0x25405e, 0x31503d, 0x9a9b97, 0x1b1c1f, 0xd9d5c9, 0xb6a26b, 0x5a4636, 0x6c7b87, 0x7b6a2f, 0xc9c3a8, 0x3a3f46];
// the older cars come in the colours of their time
const BODY_PAINT = {
  estate: [0x2f4a6b, 0xb9ad8c, 0x6e1f1f, 0x2f4a38, 0xd9d5c9, 0x5a4636, 0x8a8f94],
  pickup: [0xc9c2ac, 0x86301f, 0x35506b, 0x4b5d3a, 0xb8922e, 0x7d8388],
  coupe: [0x6c1f2a, 0xa9adb2, 0x1b1c1f, 0xb6a26b, 0x1f3d2e, 0x24344f],
  mini: [0xd1a51e, 0xb0281f, 0xe2ddd0, 0x8fb58a, 0x2f5f9a, 0xc2571a, 0x3a3f46],
  lada: [0xc9b98a, 0xc2571a, 0xe2ddd0, 0x7fa3bd, 0x4f6b4a, 0x9c2b22, 0xb8922e, 0x6b4a32],
  niva: [0x8a2f24, 0xd8d2bf, 0x3f5a3a, 0x2c4a6a, 0xb8922e, 0x6b4a32, 0x7d8388],
  jeep: [0x566041, 0x4a5238, 0x6a6a4a, 0x5d6b6e, 0x3d4a3a],
  loaf: [0x6f7a66, 0x8a8f82, 0xd8d2bf, 0x4f6b78, 0x5d6648, 0x9a6a2a],
  truck: [0x3f6a86, 0x4f6b4a, 0x8a2f24, 0x6b6f66, 0xb8922e],
};
const CIRC = [1.35, 0, -1.35], BR = 0.9;  // body = three circles, same as the player's collision shape
const WB = 2.6, TRK = 1.5, WR = 0.311, RIDE = 0.557; // wheelbase, track, tyre radius, centre-of-gravity height at rest
const HIT_SPEED = 1.2;   // closing speed (m/s) above which a touch is a crash: damage, and the car leaves its path
const C_IN = 2.3;        // lateral centre distance that counts as "in my way" (a car width plus half a metre of room)
const C_OK = 2.1;        // the least room a way round must leave

export function createTraffic(o) {
  const { world, scene, fx } = o;
  const cfg = Object.assign({}, TRAFFIC, o.cfg);
  const R = world.road, L = world.L, M = world.M, DS = world.DS;
  const wrap = (s) => ((s % L) + L) % L;
  const wd = (a, b) => (((b - a) % L) + L * 1.5) % L - L / 2; // signed shortest distance a -> b along the loop

  // road frame: n = (-tz, tx) points to the right of the direction of increasing s (drive on the right)
  const rp = { x: 0, z: 0, y: 0, tx: 1, tz: 0, nx: 0, nz: 1, k: 0 };
  function roadAt(s) {
    s = wrap(s);
    const i = Math.min(M - 1, Math.floor(s / DS)), t = s / DS - i, j = i + 1 === M ? 0 : i + 1;
    rp.x = R.rx[i] + (R.rx[j] - R.rx[i]) * t; rp.z = R.rz[i] + (R.rz[j] - R.rz[i]) * t; rp.y = R.ry[i] + (R.ry[j] - R.ry[i]) * t;
    const tx = R.tx[i] + (R.tx[j] - R.tx[i]) * t, tz = R.tz[i] + (R.tz[j] - R.tz[i]) * t, l = Math.hypot(tx, tz) || 1;
    rp.tx = tx / l; rp.tz = tz / l; rp.nx = -rp.tz; rp.nz = rp.tx; rp.k = R.curv[i];
    return rp;
  }

  // ---------- pool of cars (built once; recycled) ----------
  const pool = [];
  const MIRROR_BIG = 0.2; // parts from this radius up are in the rear-view mirror (as welded stand-ins), smaller ones are not
  let glowMat = null;
  function glow() {
    if (glowMat) return glowMat;
    const cv = document.createElement('canvas'); cv.width = cv.height = 32;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: new THREE.Color(1.2, 3, 20), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: false, transparent: true });
    return glowMat;
  }
  function setVisible(T, v) { T.mesh.root.visible = v; for (const w of T.mesh.wheels) w.group.visible = v; }
  function addCar(name, cop) {
    const mesh = o.makeMesh(name, cop ? { police: true } : undefined);
    // headlight beams come from a small shared set of lights below: a spot light per car would slow every surface down
    const lamps = []; mesh.body.traverse((n) => { if (n.isSpotLight) lamps.push(n); });
    for (const l of lamps) { if (l.target && l.target.parent) l.target.parent.remove(l.target); if (l.parent) l.parent.remove(l); }
    const A = createCar(world), info = BODY[name] || [1, 1300];
    A.P.mass = info[1]; A.P.inertiaYaw = info[1] * 1.65;
    const T = { name, mesh, A, cop: !!cop, siren: false, retire: false, phase: Math.random(), active: false, mode: 'path', dir: 1, s: 0, off: 0, offRate: 0, v: 0, vDes: 15, brkT: 0, holdX: null, holdSide: 1, dirty: false, smokeAcc: 0, rs: 0, rL: 0, rvs: 0, rok: false, paint0: mesh.paintMat.color.getHex(), pitch: 0, roll: 0 };
    scene.add(mesh.root); for (const w of mesh.wheels) scene.add(w.group);
    // the rear-view mirror shows traffic too (small parts by size, below)
    // The rear-view mirror shows traffic too, but a car is 85 000 triangles in about 80 pieces: far too much for a picture a few hundred
    // pixels wide. So the mirror gets stand-ins: every part from 20 cm up, welded on a 12 cm grid (a small fraction of the triangles),
    // parts with the same parent and material joined into one mesh, same material as the real part, hung on the same parent so it opens,
    // falls off and turns with it. Smaller parts are left out of the mirror (lamps and glass are drawn by the body's own shader).
    // The main view never draws a stand-in, and the mirror never draws a real part that has one.
    T.standIn = 0; T.standInMeshes = 0;
    {
      const sets = new Map(), ident = (m) => m.position.lengthSq() < 1e-12 && Math.abs(m.quaternion.w) > 1 - 1e-9 && Math.abs(m.scale.x - 1) + Math.abs(m.scale.y - 1) + Math.abs(m.scale.z - 1) < 1e-9;
      const find = (n) => {
        if (!n.isMesh || Array.isArray(n.material) || !n.parent) return;
        if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere();
        if (n.geometry.boundingSphere.radius < MIRROR_BIG) return;
        const k = n.parent.id + '|' + n.material.uuid + '|' + Object.keys(n.geometry.attributes).sort().join() + '|' + (n.geometry.index ? 'i' : 'n') + (ident(n) ? '' : '|' + n.id);
        if (!sets.has(k)) sets.set(k, []); sets.get(k).push(n);
      };
      mesh.root.traverse(find); for (const w of mesh.wheels) w.group.traverse(find);
      for (const list of sets.values()) {
        const g = clusterGeometry(list.length > 1 ? joinGeometries(list.map((m) => m.geometry)) : list[0].geometry, 0.12, 0);
        if (!g) { for (const m of list) m.layers.enable(MIRROR_LAYER); continue; } // (nothing to gain: the mirror draws the real part)
        const m0 = list[0], p = new THREE.Mesh(g, m0.material); p.position.copy(m0.position); p.quaternion.copy(m0.quaternion); p.scale.copy(m0.scale);
        p.layers.set(MIRROR_LAYER); p.userData.mirrorOnly = true; m0.parent.add(p);
        T.standIn += g.index.count / 3; T.standInMeshes++;
      }
    }
    // a police car's roof lights are a pixel or two in the mirror: a small glow that only the mirror draws stands in for the bloom of the main view
    if (cop && mesh.siren && typeof document !== 'undefined') { T.glow = new THREE.Sprite(glow()); T.glow.position.set(0, mesh.siren.roofY + 0.12, mesh.siren.z); T.glow.scale.setScalar(0.1); T.glow.layers.set(MIRROR_LAYER); T.glow.visible = false; mesh.body.add(T.glow); }
    // small parts (handles, lamps, mirrors, wheel details) are left out once they are smaller than a couple of pixels: a car has ~50
    // separate meshes, and far down the road most of them cannot be seen. Nothing is removed from a car that is near.
    T.detail = [];
    if (FLAGS.carlod) {
      const note = (n) => { if (!n.isMesh || n.userData.mirrorOnly) return; if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere(); const r = n.geometry.boundingSphere.radius; if (r < 0.45) T.detail.push({ m: n, r, on: true, mir: n.layers.mask & MIRROR_MASK }); if (r < 0.1) n.castShadow = false; };
      mesh.root.traverse(note); for (const w of mesh.wheels) w.group.traverse(note);
    }
    setVisible(T, false);
    pool.push(T);
  }
  for (const name of o.bodyNames) for (let k = 0; k < cfg.perBody; k++) addCar(name, false);
  if (cfg.cops) for (const name of cfg.cops) addCar(name, true);
  const PB = { A: o.car, mode: 'player', player: true, active: true, rs: 0, rL: 0, rvs: 0, rok: false }; // the player, as seen by the traffic
  const live = [];
  const hooks = {}; // set by police.js: onCrash(a, b, closing), level()
  const chase = createChase({ world, PB, live, roadAt, wd, collideWorld, playerS: () => ps, level: () => (hooks.level ? hooks.level() : 0) });

  // night headlights: four shared spot lights are given to the nearest cars (constant light count = no shader rebuilds)
  const beams = [];
  for (let i = 0; i < 4; i++) { const l = new THREE.SpotLight(0xfff4cc, 0, 90, 0.5, 0.5, 1.2); l.target = new THREE.Object3D(); scene.add(l, l.target); beams.push(l); }
  // police: two shared blue point lights flash on the nearest sirens (constant light count, like the beams)
  const sirenLights = [];
  for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0x4f80ff, 0, 55, 1.4); scene.add(l); sirenLights.push(l); }
  let tNow = 0;
  function updateSirenLights(cam) {
    const cand = [];
    for (const T of pool) if (T.cop && T.active && T.siren) { const d = Math.hypot(T.A.px - cam.x, T.A.pz - cam.z); if (d < 140) cand.push({ T, d }); }
    cand.sort((a, b) => a.d - b.d);
    for (let k = 0; k < 2; k++) {
      const l = sirenLights[k], c = cand[k];
      if (!c) { l.intensity = 0; continue; }
      const A = c.T.A, flash = c.T.flash || 0;
      l.position.set(A.px, A.y + 1.7, A.pz);
      l.intensity = flash ? 650 : 25;
    }
  }
  const camDir = new THREE.Vector3();
  function updateBeams(cam, night) {
    const cand = [];
    if (night > 0.35) {
      for (const T of pool) {
        if (!T.active) continue;
        const A = T.A, dx = A.px - cam.x, dz = A.pz - cam.z, d = Math.hypot(dx, dz);
        if (d > 160) continue;
        cand.push({ T, sc: d + ((-Math.sin(A.yaw) * dx - Math.cos(A.yaw) * dz) > 0 ? 80 : 0) }); // beams pointing away from us matter less
      }
      cand.sort((a, b) => a.sc - b.sc);
    }
    for (let k = 0; k < 2; k++) {
      const c = cand[k];
      for (let sx = 0; sx < 2; sx++) {
        const l = beams[k * 2 + sx];
        if (!c) { l.intensity = 0; continue; }
        const A = c.T.A, fx_ = -Math.sin(A.yaw), fz_ = -Math.cos(A.yaw), side = sx ? 0.6 : -0.6;
        const x = A.px + fx_ * 1.9 + Math.cos(A.yaw) * side, z = A.pz + fz_ * 1.9 - Math.sin(A.yaw) * side;
        l.position.set(x, A.y + 0.05, z);
        l.target.position.set(x + fx_ * 30, A.y - 0.25, z + fz_ * 30); l.target.updateMatrixWorld();
        l.intensity = (sx ? A.parts.lightR : A.parts.lightL) ? 0 : 220;
      }
    }
  }

  // ---------- where things are on the road ----------
  let ps = 0, psT = 0;
  function findPlayerS(dt) {
    const c = o.car, r = world.nearestRoad(c.px, c.pz, 60);
    if (r) { ps = r.s; psT = 0.5; return; }
    psT -= dt; if (psT > 0) return;
    psT = 0.5; let bd = 1e18, bi = 0;
    for (let i = 0; i < M; i += 2) { const d = (R.rx[i] - c.px) ** 2 + (R.rz[i] - c.pz) ** 2; if (d < bd) { bd = d; bi = i; } }
    ps = bi * DS;
  }
  function roadCoords(X) {
    const A = X.A;
    if (X.mode === 'path') { X.rs = X.s; X.rL = X.off; X.rvs = X.dir * X.v; X.rok = true; return; }
    const r = world.nearestRoad(A.px, A.pz, 7);
    if (!r) { X.rok = false; return; }
    X.rs = r.s; X.rL = r.side * r.d; X.rvs = A.vx * R.tx[r.idx] + A.vz * R.tz[r.idx]; X.rok = true;
  }

  // ---------- crashes: two-body contact between any pair that includes the player or a car that left its path ----------
  function collide(a, b) {
    if ((a.grace > 0 && b.player) || (b.grace > 0 && a.player)) return false; // the car the player has just left cannot hit him for a moment
    const A = a.A, B = b.A;
    const ddx = A.px - B.px, ddz = A.pz - B.pz;
    if (ddx * ddx + ddz * ddz > 42) return false; // farther than two body lengths apart
    const fax = -Math.sin(A.yaw), faz = -Math.cos(A.yaw), fbx = -Math.sin(B.yaw), fbz = -Math.cos(B.yaw);
    let pen = 0, nx = 0, nz = 0, cx = 0, cz = 0;
    for (const la of CIRC) {
      const ax = A.px + la * fax, az = A.pz + la * faz;
      for (const lb of CIRC) {
        const bx = B.px + lb * fbx, bz = B.pz + lb * fbz, dx = ax - bx, dz = az - bz, d2 = dx * dx + dz * dz;
        if (d2 >= 4 * BR * BR) continue;
        const d = Math.sqrt(d2) || 1e-3, p = 2 * BR - d;
        if (p > pen) { pen = p; nx = dx / d; nz = dz / d; cx = bx + nx * (BR - p / 2); cz = bz + nz * (BR - p / 2); }
      }
    }
    if (pen <= 0) return false;
    // n points from b to a. Velocities at the contact point (same sign conventions as car.js)
    const rax = cx - A.px, raz = cz - A.pz, rbx = cx - B.px, rbz = cz - B.pz;
    const vx = (A.vx + A.yawRate * raz) - (B.vx + B.yawRate * rbz), vz = (A.vz - A.yawRate * rax) - (B.vz - B.yawRate * rbz);
    const vn = vx * nx + vz * nz, closing = -vn, crash = closing > HIT_SPEED;
    const mA = A.P.mass, mB = B.P.mass, IA = A.P.inertiaYaw, IB = B.P.inertiaYaw;
    // a car still on its path is a wall for gentle touches; a real crash frees it
    if (crash) { if (a.mode === 'path') a.mode = 'free'; if (b.mode === 'path') b.mode = 'free'; }
    const iMA = a.mode === 'path' ? 0 : 1 / mA, iMB = b.mode === 'path' ? 0 : 1 / mB, iIA = a.mode === 'path' ? 0 : 1 / IA, iIB = b.mode === 'path' ? 0 : 1 / IB;
    if (vn < 0) {
      const rna = raz * nx - rax * nz, rnb = rbz * nx - rbx * nz;
      const j = (-(1 + 0.22) * vn) / (iMA + iMB + rna * rna * iIA + rnb * rnb * iIB);
      A.vx += j * nx * iMA; A.vz += j * nz * iMA; A.yawRate += rna * j * iIA;
      B.vx -= j * nx * iMB; B.vz -= j * nz * iMB; B.yawRate -= rnb * j * iIB;
      // scrubbing friction along the contact
      const tx = -nz, tz = nx;
      const vt = ((A.vx + A.yawRate * raz) - (B.vx + B.yawRate * rbz)) * tx + ((A.vz - A.yawRate * rax) - (B.vz - B.yawRate * rbz)) * tz;
      const rta = raz * tx - rax * tz, rtb = rbz * tx - rbx * tz;
      const jt = clamp(-vt / (iMA + iMB + rta * rta * iIA + rtb * rtb * iIB), -0.35 * j, 0.35 * j);
      A.vx += jt * tx * iMA; A.vz += jt * tz * iMA; A.yawRate += rta * jt * iIA;
      B.vx -= jt * tx * iMB; B.vz -= jt * tz * iMB; B.yawRate -= rtb * jt * iIB;
    }
    // push the cars apart (a car on its path never moves; the other one takes all of it)
    const wA = iMA / ((iMA + iMB) || 1), wB = 1 - wA, push = pen * 0.9;
    A.px += nx * push * wA; A.pz += nz * push * wA; B.px -= nx * push * wB; B.pz -= nz * push * wB;
    if (!crash || vn >= 0) return true;
    if (hooks.onCrash) hooks.onCrash(a, b, closing);
    // damage on both cars, shared by mass: the lighter car takes more
    const mu = 1 / (1 / mA + 1 / mB), E = 0.5 * mu * closing * closing;
    for (const [X, sgn, mine, theirs] of [[A, -1, mA, mB], [B, 1, mB, mA]]) {
      const fx_ = -Math.sin(X.yaw), fz_ = -Math.cos(X.yaw), rx_ = Math.cos(X.yaw), rz_ = -Math.sin(X.yaw);
      const px = cx - X.px, pz = cz - X.pz, dx = nx * sgn, dz = nz * sgn; // dx,dz: from this car towards the other
      const lon = px * fx_ + pz * fz_, lat = clamp(px * rx_ + pz * rz_, -0.95, 0.95);
      const sev = clamp((E * 2 * theirs / (mine + theirs)) / X.P.impactEnergyFull, 0, 1);
      X.applyDamage(sev, lon, lat, dx * fx_ + dz * fz_, dx * rx_ + dz * rz_, closing);
      X.lastImpact = closing;
      X.vy += Math.min(2.5, closing * 0.05);
      if (X === o.car) X.events.push({ type: 'impact', speed: closing, lon, lat, kind: 4, sev });
    }
    return true;
  }

  // ---------- a car that left its path: slides to a stop, bounces off trees, poles and houses ----------
  function stepFree(T, dt) {
    const A = T.A, P = A.P;
    const fx_ = -Math.sin(A.yaw), fz_ = -Math.cos(A.yaw), rx_ = Math.cos(A.yaw), rz_ = -Math.sin(A.yaw);
    let u = A.vx * fx_ + A.vz * fz_, w = A.vx * rx_ + A.vz * rz_;
    w *= Math.exp(-dt * 5.5);                                   // the tyres hold the sideways slide
    const dec = 4.5 * dt; u = Math.abs(u) <= dec ? 0 : u - Math.sign(u) * dec; // rolling and a bit of braking
    A.vx = u * fx_ + w * rx_; A.vz = u * fz_ + w * rz_;
    const sp = Math.hypot(u, w);
    A.yawRate *= Math.exp(-dt * (1.2 + 5 * (1 - clamp(sp / 6, 0, 1))));
    A.px += A.vx * dt; A.pz += A.vz * dt; A.yaw += A.yawRate * dt;
    collideWorld(T);
    A.speed = Math.hypot(A.vx, A.vz);
    T.brkT = 0;
  }
  // trees, poles and houses: bounce off them, and take damage from a hard knock (shared by wrecks and police cars)
  function collideWorld(T) {
    const A = T.A, P = A.P, fx_ = -Math.sin(A.yaw), fz_ = -Math.cos(A.yaw), rx_ = Math.cos(A.yaw), rz_ = -Math.sin(A.yaw);
    for (const lc of CIRC) {
      const cx = A.px + lc * fx_, cz = A.pz + lc * fz_, hit = world.collideCircle(cx, cz, BR);
      if (!hit) continue;
      const nx = hit.nx, nz = hit.nz, kind = hit.kind;
      A.px += nx * hit.pen * 0.95; A.pz += nz * hit.pen * 0.95;
      const relx = cx - nx * BR - A.px, relz = cz - nz * BR - A.pz;
      const vcx = A.vx + A.yawRate * relz, vcz = A.vz - A.yawRate * relx, vn = vcx * nx + vcz * nz;
      if (vn >= 0) continue;
      const rn = relz * nx - relx * nz, j = (-(1 + (kind === 1 ? 0.1 : 0.25)) * vn) / (1 / P.mass + (rn * rn) / P.inertiaYaw);
      A.vx += (j * nx) / P.mass; A.vz += (j * nz) / P.mass; A.yawRate += (rn * j) / P.inertiaYaw;
      if (-vn > HIT_SPEED) {
        const lonN = -nx * fx_ - nz * fz_, latN = -nx * rx_ - nz * rz_;
        A.applyDamage(clamp((0.5 * P.mass * vn * vn) / P.impactEnergyFull, 0, 1), lc + BR * lonN, clamp(BR * latN, -0.95, 0.95), lonN, latN, -vn);
      }
    }
  }

  // ---------- a car on its path ----------
  // may I swing out to `target` (across the centre line) now? Only if nothing can come at me in the time I will be out there
  const crossOK = (T, target, except, along0) => {
    const exposure = (along0 + 8) / Math.max(T.v, 3) + 1.5;
    for (const X of live) {
      if (X === T || X === except || !X.rok || Math.abs(X.rL - target) >= C_IN - 0.25) continue;
      const ax = T.dir * wd(T.s, X.rs);
      if (ax < -14) continue;
      if (ax < Math.max(0, T.v - T.dir * X.rvs) * exposure + 25) return false;
    }
    return true;
  };
  function stepPath(T, dt) {
    const A = T.A, d = T.dir, v = T.v;
    // speed the curves ahead allow
    let vLim = T.vDes;
    for (let k = 0, n = 18 + (v * v) / 6; k <= n; k += 14) { roadAt(T.s + d * k); vLim = Math.min(vLim, Math.sqrt(2.4 / Math.max(Math.abs(rp.k), 1e-4))); }
    // obstacles ahead: other cars, wrecks, the player
    const laneOff = d * cfg.lane;
    let offT = laneOff, vSafe = 1e9, near = null, nearAlong = 1e9;
    for (const X of live) {
      if (X === T || !X.rok) continue;
      const along = d * wd(T.s, X.rs), vo = d * X.rvs;
      const held = X === T.holdX && along > -6; // something I am passing stays in view until it is a car length behind
      if ((along < -1 && !held) || along > 22 + 2.6 * v + 1.6 * Math.max(0, v - vo)) continue;
      const dLat = X.rL - T.off;
      if (Math.abs(dLat) >= C_IN && !held) continue;
      const gap = along - 4.6, dodgeable = X.mode !== 'path' || vo < 0.35 * T.vDes;
      if (along < nearAlong) { nearAlong = along; near = X; }
      if (!dodgeable) { vSafe = Math.min(vSafe, vo + Math.sqrt(2 * 4.5 * Math.max(0, gap - 3))); continue; }
      if (along > 0 && Math.abs(dLat) < C_OK && gap < 1.6 * v + 8) vSafe = Math.min(vSafe, Math.max(0, vo) + Math.sqrt(2 * 6 * Math.max(0, gap - 2))); // not clear yet: keep the speed down
    }
    // steer round the nearest thing in the way if there is room (the oncoming lane only when it is empty)
    if (near && nearAlong < 16 + 2 * v && (near.mode !== 'path' || d * near.rvs < 0.35 * T.vDes)) { // (the swerve starts late, so the time spent in the other lane stays short)
      const X = near, along = nearAlong, gap = along - 4.6, vo = d * X.rvs;
      let best = null, bd = 1e9;
      const ok = (side) => {
        const t = clamp(X.rL + side * C_IN, -cfg.maxOff, cfg.maxOff);
        if (Math.abs(t - X.rL) < C_OK) return null;
        if (d * t - BR < 0.05 && !(T.holdX === X && side === T.holdSide) && !crossOK(T, t, X, along)) return null; // would straddle the centre line (once out there, I finish passing)
        return { t, side };
      };
      if (T.holdX === X) best = ok(T.holdSide); // keep to the side already chosen
      if (!best) for (const side of [-1, 1]) { const c = ok(side); if (c && Math.abs(c.t - laneOff) < bd) { bd = Math.abs(c.t - laneOff); best = c; } }
      if (best) { offT = best.t; T.holdX = X; T.holdSide = best.side; }
      else { T.holdX = null; vSafe = Math.min(vSafe, Math.max(0, vo) + Math.sqrt(2 * 4.5 * Math.max(0, gap - 3))); } // no way round: stop behind it
    } else T.holdX = null;
    // speed and lateral position
    const vWant = Math.max(0, Math.min(T.vDes, vLim, vSafe));
    if (vWant < T.v - 0.4 || (vWant < 0.3 && vSafe < 1)) T.brkT = 0.35; else T.brkT = Math.max(0, T.brkT - dt); // brake lights stay on while waiting
    T.v += clamp(vWant - T.v, -9 * dt, 2 * dt);
    if (T.v < 0.02 && vWant === 0) T.v = 0;
    T.offRate = clamp((offT - T.off) * 2.2, -2.4, 2.4);
    T.off += T.offRate * dt;
    T.s = wrap(T.s + d * T.v * dt);
    // pose on the road
    roadAt(T.s);
    const x = rp.x + rp.nx * T.off, z = rp.z + rp.nz * T.off, vx = d * rp.tx * T.v + rp.nx * T.offRate, vz = d * rp.tz * T.v + rp.nz * T.offRate;
    A.px = x; A.pz = z; A.vx = vx; A.vz = vz; A.speed = Math.hypot(vx, vz);
    if (A.speed > 0.8) { const yaw0 = A.yaw; A.yaw += angDiff(Math.atan2(-vx, -vz), A.yaw) * (1 - Math.exp(-dt * 10)); A.yawRate = dt > 0 ? angDiff(A.yaw, yaw0) / dt : 0; } else A.yawRate = 0;
  }

  // ---------- put the body on the ground: wheels follow the terrain, body pitch and roll follow the wheels ----------
  const hs = [0, 0, 0, 0];
  function pose(T, dt) {
    const A = T.A, fx_ = -Math.sin(A.yaw), fz_ = -Math.cos(A.yaw), rx_ = Math.cos(A.yaw), rz_ = -Math.sin(A.yaw);
    const u = A.vx * fx_ + A.vz * fz_;
    for (let i = 0; i < 4; i++) {
      const W = A.wheels[i], x = A.px + W.lon * fx_ + W.lat * rx_, z = A.pz + W.lon * fz_ + W.lat * rz_, h = world.heightAt(x, z);
      W.x = x; W.z = z; W.h = h; W.y = h + WR; hs[i] = h;
      W.spin += (u / WR) * dt;
      W.steer = W.front ? clamp(-Math.atan((WB * A.yawRate) / Math.max(Math.abs(u), 2)), -0.5, 0.5) : 0;
    }
    const hF = (hs[0] + hs[1]) / 2, hR = (hs[2] + hs[3]) / 2, k = 1 - Math.exp(-dt * 12);
    T.pitch += (Math.atan2(hF - hR, WB) - T.pitch) * (dt > 0 ? k : 1);
    T.roll += (Math.atan2((hs[1] + hs[3]) / 2 - (hs[0] + hs[2]) / 2, TRK) - T.roll) * (dt > 0 ? k : 1);
    A.pitch = T.pitch; A.roll = T.roll;
    A.y = hR + (hF - hR) * (1.5 / WB) + RIDE;
    A.brk = T.brkT > 0 ? 1 : 0;
  }

  // ---------- life cycle ----------
  const hurt = (T) => { if (T.A.dents.length) return true; for (const k in T.A.parts) return true; return false; };
  function hide(T) { T.active = false; setVisible(T, false); const i = live.indexOf(T); if (i >= 0) live.splice(i, 1); }
  function launch(T, s, dir, v) {
    const A = T.A, damaged = T.dirty || hurt(T);
    A.repair(); A.events.length = 0;
    if (damaged) T.mesh.reset();
    T.dirty = false;
    T.mode = 'path'; T.dir = dir; T.s = wrap(s); T.off = dir * cfg.lane; T.offRate = 0; T.vDes = T.cop ? 16 + Math.random() * 5 : 12 + Math.random() * 8; T.v = v === undefined ? T.vDes * (0.85 + 0.15 * Math.random()) : v;
    T.brkT = 0; T.holdX = null; T.smokeAcc = 0;
    T.grace = 0; T.siren = false; T.retire = false; T.flash = 0; T.dirS = 0; T.dirHold = 0; T.rev = 0; T.stuck = 0; T.stuckN = 0; T.disabled = false; T.seen = 0;
    roadAt(T.s);
    A.px = rp.x + rp.nx * T.off; A.pz = rp.z + rp.nz * T.off; A.yaw = Math.atan2(-dir * rp.tx, -dir * rp.tz); A.yawRate = 0;
    A.vx = dir * rp.tx * T.v; A.vz = dir * rp.tz * T.v; A.speed = T.v; A.vy = 0; A.lastImpact = 0;
    T.mesh.paintMat.color.setHex(T.cop ? 0xeceeee : T.name === 'rally' ? T.paint0 : (BODY_PAINT[T.name] || PAINT)[Math.floor(Math.random() * (BODY_PAINT[T.name] || PAINT).length)]);
    T.dirt = T.cop ? 0.05 + Math.random() * 0.25 : 0.08 + Math.random() * 0.55; T.mesh.setDirt(T.dirt);
    for (const W of A.wheels) { W.spin = Math.random() * 6; W.dmg = 0; }
    T.pitch = T.roll = 0;
    pose(T, 0); T.pitch = A.pitch; T.roll = A.roll;
    T.mesh.sync(A); T.mesh.update(A, 0, night);
    T.active = true; setVisible(T, true); live.push(T);
    return T;
  }
  let night = 0, spawnT = 0;
  function spawn(initial) {
    let free = pool.filter((t) => !t.active && !t.cop);
    if (!free.length) return null;
    let sum = 0; for (const t of free) sum += (BODY[t.name] || [1])[0];
    let r = Math.random() * sum, T = free[0];
    for (const t of free) { r -= (BODY[t.name] || [1])[0]; if (r <= 0) { T = t; break; } }
    const c = o.car, lo = initial ? 140 : cfg.spawnMin, hi = cfg.spawnMax;
    for (let tries = 0; tries < 14; tries++) {
      const dir = Math.random() < 0.5 ? 1 : -1, s = wrap(ps + (Math.random() < 0.5 ? 1 : -1) * (lo + Math.random() * (hi - lo)));
      roadAt(s);
      const x = rp.x + rp.nx * dir * cfg.lane, z = rp.z + rp.nz * dir * cfg.lane;
      if (Math.hypot(x - c.px, z - c.pz) < (initial ? 110 : 300)) continue;
      let clear = true;
      for (const X of live) if (!X.player && Math.hypot(X.A.px - x, X.A.pz - z) < 60) { clear = false; break; }
      if (clear) return launch(T, s, dir);
    }
    return null;
  }
  function manage(dt, cam) {
    const c = o.car;
    let driving = 0, patrolling = 0;
    for (const T of pool) {
      if (!T.active) continue;
      const A = T.A, dx = A.px - c.px, dz = A.pz - c.pz, d = Math.hypot(dx, dz);
      if (T.cop) { // police: patrols cruise like traffic; chasers are police.js's business; a wreck goes like any other
        if (T.mode === 'path') { patrolling++; if (d > cfg.despawn) { hide(T); patrolling--; } }
        else if (T.mode === 'free' && T.block) { if (d > 700) hide(T); }   // a roadblock stays until police.js lets it go
        else if (T.mode === 'free') {
          const rx = A.px - cam.pos.x, rz = A.pz - cam.pos.z, rd = Math.hypot(rx, rz) || 1;
          if (d > cfg.goneDist * 2 || (d > cfg.goneDist && (rx * cam.fwd.x + rz * cam.fwd.z) / rd <= 0.4)) { T.dirty = true; hide(T); }
        } else if (d > 1100) hide(T);
        continue;
      }
      if (T.mode === 'path') driving++;
      const damaged = T.mode !== 'path' || hurt(T);
      if (damaged) {
        // a wreck is removed once it is far away and out of view
        const rx = A.px - cam.pos.x, rz = A.pz - cam.pos.z, rd = Math.hypot(rx, rz) || 1;
        const seen = (rx * cam.fwd.x + rz * cam.fwd.z) / rd > 0.4;
        if (d > cfg.goneDist * 2 || (d > cfg.goneDist && !seen)) { T.dirty = true; hide(T); if (T.mode === 'path') driving--; }
      } else if (d > cfg.despawn) { hide(T); driving--; }
    }
    spawnT -= dt;
    if (driving < cfg.count && spawnT <= 0) { spawn(false); spawnT = 0.4; }
    patrolT -= dt;
    if (patrolling < api.patrolsWanted && patrolT <= 0) { spawnCop({ mode: 'path' }); patrolT = 4; }
  }
  let patrolT = 6;
  // a police car on the road at a distance from the player: mode 'path' (patrol) or 'chase'
  function spawnCop(opt) {
    const free = pool.filter((t) => t.cop && !t.active);
    if (!free.length) return null;
    const T = opt.body ? free.find((t) => t.name === opt.body) || free[0] : free[Math.floor(Math.random() * free.length)];
    const c = o.car;
    for (let tries = 0; tries < 16; tries++) {
      let dir, s;
      if (opt.s !== undefined) { s = opt.s; dir = opt.dir || 1; }
      else {
        dir = opt.dir || (Math.random() < 0.5 ? 1 : -1);
        const dist = cfg.copSpawnMin + Math.random() * (cfg.copSpawnMax - cfg.copSpawnMin);
        // 'behind' = against the direction the cop will drive, so it comes up the road towards the player
        s = wrap(ps - dir * dist);
      }
      roadAt(s);
      const x = rp.x + rp.nx * dir * cfg.lane, z = rp.z + rp.nz * dir * cfg.lane;
      if (opt.s === undefined && Math.hypot(x - c.px, z - c.pz) < 200) continue;
      let clear = true;
      for (const X of live) if (!X.player && Math.hypot(X.A.px - x, X.A.pz - z) < 40) { clear = false; break; }
      if (!clear && opt.s === undefined) continue;
      launch(T, s, dir, opt.v);
      if (opt.mode === 'chase') { T.mode = 'chase'; T.siren = true; }
      return T;
    }
    return null;
  }


  // ---------- swapping cars (Stage 2c) ----------
  // damage is copied as plain data: dents, broken parts, the four zone totals, engine, wheels
  const snap = (A) => ({ dmg: Object.assign({}, A.dmg), parts: Object.assign({}, A.parts), dents: A.dents.map((d) => Object.assign({}, d)), engineHealth: A.engineHealth, pullSign: A.pullSign, smoke: { amount: A.smoke.amount, dark: A.smoke.dark }, wdmg: A.wheels.map((w) => w.dmg) });
  function load(A, S) {
    Object.assign(A.dmg, S.dmg); A.parts = Object.assign({}, S.parts);
    A.dents.length = 0; for (const d of S.dents) A.dents.push(Object.assign({}, d));
    A.engineHealth = S.engineHealth; A.pullSign = S.pullSign; A.smoke.amount = S.smoke.amount; A.smoke.dark = S.smoke.dark;
    A.wheels.forEach((w, i) => { w.dmg = S.wdmg[i]; });
  }
  // the nearest civilian car (police cars cannot be taken), and whether it is within reach right now
  function swapTarget() {
    const c = o.car; let best = null, bd = 1e9;
    for (const T of pool) {
      if (!T.active || T.cop) continue;
      const d = Math.hypot(T.A.px - c.px, T.A.pz - c.pz);
      if (d < bd) { bd = d; best = T; }
    }
    if (!best || bd > cfg.swapShow) return null;
    const rel = Math.hypot(best.A.vx - c.vx, best.A.vz - c.vz);
    return { T: best, d: bd, rel, ok: bd <= cfg.swapRange && rel <= cfg.swapRel };
  }
  // the car the player has just left: same body, paint, dirt and damage, where he left it. On the road and pointing along it, it drives on like
  // any traffic car (someone else got in); off the road, sideways or badly hurt it is left standing / rolls to a stop.
  function leaveCar(L) {
    const S = L.S, D = S.dmg;
    let T = pool.find((t) => !t.cop && !t.active && t.name === L.name);
    if (!T) { // every car of that body is out on the road: borrow the farthest one that is well out of the way
      let bd = 120;
      for (const t of pool) if (!t.cop && t.active && t.mode === 'path' && t.name === L.name) { const d = Math.hypot(t.A.px - L.px, t.A.pz - L.pz); if (d > bd) { bd = d; T = t; } }
      if (!T) return null;
      hide(T);
    }
    let dir = 0, off = 0, rs = ps;
    const r = world.nearestRoad(L.px, L.pz, 8);
    if (r) { // (the road query returns one shared object: read it now)
      rs = r.s; off = r.side * r.d;
      const dot = -Math.sin(L.yaw) * R.tx[r.idx] - Math.cos(L.yaw) * R.tz[r.idx];
      if (Math.abs(dot) > 0.8) dir = dot > 0 ? 1 : -1;
    }
    const tg = roadAt(rs), along = dir ? Math.max(0, dir * (L.vx * tg.tx + L.vz * tg.tz)) : 0;
    const wreck = D.front > 0.8 || D.front + D.rear + D.left + D.right > 1.8;
    launch(T, rs, dir || 1, Math.min(along, 22));
    const A = T.A;
    load(A, S);
    T.mesh.paintMat.color.setHex(L.color); T.dirt = L.dirt; T.mesh.setDirt(L.dirt);
    A.px = L.px; A.pz = L.pz; A.yaw = L.yaw; A.vx = L.vx; A.vz = L.vz; A.yawRate = L.yawRate; A.speed = Math.hypot(L.vx, L.vz);
    if (dir && !wreck) { T.off = off; T.vDes = clamp(along, 11, 19); }
    else { T.mode = 'free'; T.dirty = true; }
    T.grace = 2.5;
    T.mesh.reset(); pose(T, 0); T.mesh.sync(A); T.mesh.debris.length = 0; T.mesh.update(A, 0, night); // (parts that are already off must not fly off again)
    return T;
  }
  // the player takes over T. `old` = { name, color, dirt } of the car he is in. Returns what the new car looks like and where it is;
  // the caller (main.js) puts the player's mesh and physics state there. The damage is exchanged here.
  function swap(T, old) {
    const c = o.car, A = T.A;
    const left = { name: old.name, color: old.color, dirt: old.dirt, S: snap(c), px: c.px, pz: c.pz, yaw: c.yaw, vx: c.vx, vz: c.vz, yawRate: c.yawRate };
    const take = { name: T.name, color: T.mesh.paintMat.color.getHex(), dirt: T.dirt || 0, px: A.px, pz: A.pz, yaw: A.yaw, vx: A.vx, vz: A.vz, yawRate: A.yawRate };
    load(c, snap(A));
    hide(T); T.dirty = true;
    take.left = leaveCar(left);
    return take;
  }

  // ---------- per frame ----------
  const camPos = { x: 0, y: 0, z: 0 }, camFwd = { x: 0, z: -1 };
  function update(dt, ctx) {
    night = ctx.night || 0;
    if (ctx.camera) {
      camPos.x = ctx.camera.position.x; camPos.y = ctx.camera.position.y; camPos.z = ctx.camera.position.z;
      ctx.camera.getWorldDirection(camDir); camFwd.x = camDir.x; camFwd.z = camDir.z;
    }
    findPlayerS(dt);
    live.length = 0; live.push(PB); for (const T of pool) if (T.active) live.push(T);
    for (const X of live) roadCoords(X);
    manage(dt, { pos: camPos, fwd: camFwd });
    tNow += dt;
    for (const T of live) { if (T.player) continue; if (T.grace > 0) T.grace -= dt; if (T.mode === 'path') stepPath(T, dt); else if (T.mode === 'chase') chase.step(T, dt); else stepFree(T, dt); }
    for (let i = 1; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (live[i].mode !== 'path' || live[j].mode !== 'path') collide(live[i], live[j]);
    for (const T of live) {
      if (T.player) continue;
      const A = T.A;
      pose(T, dt);
      if (T.cop) T.flash = chase.lights(T, tNow);
      T.mesh.sync(A); T.mesh.update(A, dt, night);
      if (T.detail.length) { const lim = (Math.hypot(A.px - camPos.x, A.pz - camPos.z) + 0.01) * 0.0016; for (const e of T.detail) { const on = e.r > lim; if (on !== e.on) { e.on = on; e.m.layers.mask = (on ? 1 : 2) | e.mir; } } }
      if (T.glow) T.glow.visible = !!(T.siren && T.flash);
      if (A.events.length) { T.dirty = true; A.events.length = 0; }
      for (const dbr of T.mesh.debris) o.spawnDebris(dbr.mesh, A.vx * 0.7 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3, A.vz * 0.7 + (Math.random() - 0.5) * 4);
      T.mesh.debris.length = 0;
      // a damaged engine bay smokes, like the player's
      const df = A.dmg.front, amt = df > 0.4 ? Math.min(1, (df - 0.4) * 2.2) : 0;
      if (amt > 0 && fx && Math.hypot(A.px - camPos.x, A.pz - camPos.z) < 110) {
        T.smokeAcc += (6 + 22 * amt) * dt;
        const dk = df > 0.75 ? Math.min(1, (df - 0.75) * 4) : 0, col = dk > 0.2 ? [0.12, 0.12, 0.12] : [0.9, 0.9, 0.92];
        while (T.smokeAcc >= 1) { T.smokeAcc -= 1; fx.smoke(A.px - Math.sin(A.yaw) * 1.35, A.y + 0.45, A.pz - Math.cos(A.yaw) * 1.35, col, 0.9 + dk, 2.2, 0.4 + 0.3 * dk, 1.8); }
      }
    }
    updateBeams(camPos, night);
    updateSirenLights(camPos);
  }

  const api = {
    pool, cfg, update, hooks, spawnCop, hide, patrolsWanted: cfg.patrols,
    // the player's physics steps call this: contact with any traffic car (damage on both cars, the player bounces off)
    swapTarget, swap,
    collidePlayer() { for (const T of pool) if (T.active) collide(PB, T); },
    populate(n) { findPlayerS(1); live.length = 0; live.push(PB); for (const T of pool) if (T.active) live.push(T); for (let i = pool.filter((t) => t.active && t.mode === 'path' && !t.cop).length; i < (n === undefined ? cfg.count : n); i++) if (!spawn(true)) break; },
    clear() { for (const T of pool.slice()) if (T.active) { if (hurt(T)) T.dirty = true; hide(T); } },
    // put a car on the road at a given place (tests and debugging)
    place(name, s, dir, v) { const T = pool.find((t) => !t.active && !t.cop && (!name || t.name === name)); if (!T) return null; return launch(T, s, dir, v); },
    // compile every body's shaders now, while the loading screen is still up
    warm(renderer, camera, extra) {
      for (const T of pool) { setVisible(T, true); if (T.glow) T.glow.visible = true; }
      try { renderer.compile(scene, camera); } catch (e) { /* the first frame compiles instead */ }
      if (extra) extra(); // (the rear-view mirror draws once here, so its shaders are ready too)
      for (const T of pool) { if (!T.active) setVisible(T, false); if (T.glow) T.glow.visible = false; }
    },
    get active() { return pool.filter((t) => t.active); },
    get cops() { return pool.filter((t) => t.cop && t.active); },
    playerS() { return ps; },
    playerRoad() { return PB; },
    roadAt, wd,
  };
  return api;
}

// (step 30) People: spectators, marshals, the crew in the car and the crews on the podium. Built from smooth tubes and ellipsoids (not
// boxes): tapered legs and arms with knees and elbows, a torso with chest, waist and hips, a neck, an egg-shaped head, hair or a hat,
// hands and shoes. Every person is different: height (children too), build, shoulders and hips, clothes, hair, pose. About 350-450
// triangles each, written into a Mesher (opt.anim) so a whole crowd is one mesh. The arms and the body carry animation data (aPiv,
// aAn) that animateHumans() reads in the vertex shader: the crowd cheers as the car comes past (arms up, a bounce), the crews on the
// podium cheer (uCheer), and everyone sways a little.

import * as THREE from 'three';

const SKIN = [0xf1c8a8, 0xe8b896, 0xdcae8c, 0xf5d2b8, 0xc99878, 0xe2b392];
const HAIR = [0xd8c08a, 0xc4a468, 0x8a6a44, 0x5a4030, 0x2e2420, 0x1c1814, 0x9a9690, 0xcfc8bc, 0xa8642e];
const JACKET = [0x1e2a3a, 0x16181c, 0x3e4a30, 0x5a5e62, 0x8a2a24, 0x2a4a7a, 0xb8a888, 0x6a3a5a, 0x2f6b3a, 0xc8c4b8, 0x8a5a2a, 0x3a3e44, 0xd8d020, 0x1a3a5a, 0x9a2a2a];
const TROUSERS = [0x2a3a5a, 0x22304a, 0x1c1c20, 0x3a3a3e, 0x5a5040, 0x4a4a3a, 0x30405a];
const SHOES = [0x1a1a1c, 0x3a2a1e, 0x5a5a5e, 0xe8e6e0, 0x2a2a30];
const SCARF = [0xc8102e, 0x1f5fb0, 0xf2c14e, 0x2f6b3a, 0xe8e6de, 0x6a3a5a], PACK = [0x1a1a1c, 0x2a4a7a, 0x3e4a30, 0x8a2a24], SHIRT = [0xe8e4da, 0x9ab4d0, 0x30333a, 0xc8b89a, 0x8a2a24];
const HAT = [0x1a1a1c, 0xc8102e, 0x1f5fb0, 0x2f6b3a, 0xe8e6de, 0xf2c14e, 0x5a5e62];

const V3 = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// a tube through `pts` (world points) with radii [[ru, rw], ...] per point, n sides; `side` = a vector the first ring's u axis lies
// along (the rest follow without twisting); caps: round off the ends with a fan to a point just beyond them
// (step 68) DQ: the detail while one person is built (human's o.hq: the crew close up in the replay's onboard shot): more sides, rounder heads
let DQ = 1;
function tube(m, pts, rad, n, col, side, capA, capB) {
  n = Math.round(n * DQ);
  const rings = [];
  let e1 = null;
  for (let k = 0; k < pts.length; k++) {
    const d = nrm(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
    let a = e1 ? sub(e1, mul(d, e1[0] * d[0] + e1[1] * d[1] + e1[2] * d[2])) : sub(side, mul(d, side[0] * d[0] + side[1] * d[1] + side[2] * d[2]));
    if (Math.hypot(a[0], a[1], a[2]) < 1e-4) a = cross(d, [0, 0, 1]);
    e1 = nrm(a); const e2 = cross(d, e1), [ru, rw] = rad[k], R = [];
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); R.push({ p: add(pts[k], add(mul(e1, ru * c), mul(e2, rw * s))), n: nrm(add(mul(e1, c / Math.max(ru, 1e-4)), mul(e2, s / Math.max(rw, 1e-4)))) }); }
    rings.push({ R, d });
  }
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
    const a = rings[k].R[i], b = rings[k].R[(i + 1) % n], c = rings[k + 1].R[(i + 1) % n], d = rings[k + 1].R[i];
    m.triN(a.p, c.p, d.p, a.n, c.n, d.n, col); m.triN(a.p, b.p, c.p, a.n, b.n, c.n, col);
  }
  const cap = (k, dir, len) => { const r = rings[k], tip = add(pts[k], mul(r.d, dir * len)), tn = mul(r.d, dir); for (let i = 0; i < n; i++) { const a = r.R[i], b = r.R[(i + 1) % n]; if (dir > 0) m.triN(a.p, b.p, tip, a.n, b.n, tn, col); else m.triN(b.p, a.p, tip, b.n, a.n, tn, col); } };
  if (capA) cap(0, -1, capA); if (capB) cap(rings.length - 1, 1, capB);
}
// an ellipsoid (head, hands, hair): centre c, radii along right / up / forward, n sides, `upper` = only the top part (0..1 of the height)
function blob(m, c, R, F, rx, ry, rz, n, col, from) {
  const pts = [], rad = [], rings = DQ > 1 ? 11 : 4, f0 = from === undefined ? 0 : from;
  for (let k = 0; k <= rings; k++) { const th = Math.PI * (f0 + (1 - f0) * (k / rings)), y = -Math.cos(th) * ry, r = Math.max(0.12, Math.sin(th)); if (k === 0 && f0 === 0) continue; if (k === rings) continue; pts.push(add(c, [0, y, 0])); rad.push([rx * r, rz * r]); }
  tube(m, pts, rad, n, col, R, f0 === 0 ? ry * 0.2 : 0, ry * 0.2);
}

// one person. o: x y z (feet on the ground) face (radians: 0 = looking +z), H height, b build (0.8 slim .. 1.3 heavy), sh shoulders,
// hp hips, fem, kid, pose ('down' 'pockets' 'crossed' 'phone' 'hips' 'wave' 'seated-drive' 'seated-notes'), cols {jacket, trousers,
// skin, hair, shoes, hat}, hair ('short' 'long' 'bald' 'cap' 'beanie' 'hood' 'helmet'), medal (colour), ph (animation phase), anim
// (false = no animation data, e.g. the crew in the car: they get kind 1 only), still (no cheering)
export function human(m, o) {
  DQ = o.hq ? 2.5 : 1;
  try { humanAt(m, o); } finally { DQ = 1; }
}
function humanAt(m, o) {
  const H = o.H, b = o.b || 1, sh = o.sh || 1, hp = o.hp || 1, f = o.face || 0;
  const F = [Math.sin(f), 0, Math.cos(f)], R = [Math.cos(f), 0, -Math.sin(f)];
  const base = [o.x, o.y, o.z], L = (u, y, w) => add(base, add(add(mul(R, u), [0, y, 0]), mul(F, w)));
  const C = o.cols, seated = (o.pose || '').startsWith('seated');
  // (step 32) more human: the weight on one leg (that knee straight, the other a little bent and forward), the head turned a little,
  // fuller limbs, jackets and coats with a hem, an open front or a zip, a collar, a scarf or a backpack, a face (nose, eyes, ears),
  // rounded shoes; smoother tubes (7 sides on limbs, 9 on the body)
  const wl = seated ? 0 : (o.wl || 0), turn = o.turn || 0, SL = 6, SB = 9;
  const kidK = o.kid ? 1.18 : 1, headR = 0.045 * H * kidK, still = o.still ? 1 : 0;
  const setA = (kind, piv) => { if (m.an) m.anim = [piv[0], piv[1], piv[2], kind, o.ph || 0, f + still * 100]; };
  setA(1, base);
  // legs
  const hipY = seated ? 0 : 0.5 * H, kneeY = seated ? 0 : 0.27 * H, st = (0.05 + (o.stance || 0)) * H;
  for (const s of [-1, 1]) {
    const rest = s === Math.sign(wl) ? Math.abs(wl) : 0; // (the resting leg: knee bent and forward, the hip a little lower)
    const hipP = L(s * 0.054 * H * hp, hipY - rest * 0.02 * H, 0);
    // (step 32) seated = a rally seat: low, the legs forward to the pedals (the knees a little up), so the feet stay on the car's floor
    const knee = seated ? L(s * 0.07 * H, 0.075 * H, 0.27 * H) : L(s * st * 0.9 - s * rest * 0.012 * H, kneeY - rest * 0.008 * H, 0.012 * H + rest * 0.05 * H);
    const ank = seated ? L(s * 0.075 * H, -0.075 * H, 0.47 * H) : L(s * st + s * rest * 0.02 * H, 0.05 * H + rest * 0.012 * H, rest * 0.03 * H);
    const shorts = o.shorts && !seated;
    tube(m, [hipP, knee], [[0.055 * H * b, 0.057 * H * b], [0.035 * H, 0.037 * H]], SL, C.trousers, R, 0, 0);
    tube(m, [knee, mid(knee, ank), ank], [[0.035 * H, 0.037 * H], [0.035 * H * Math.sqrt(b), 0.038 * H], [0.022 * H, 0.023 * H]], SL, shorts ? C.skin : C.trousers, R, 0, 0);
    const foot = add(ank, [0, -0.032 * H, 0]), fs = add(foot, mul(F, 0.035 * H)); blob(m, fs, R, F, 0.03 * H, 0.024 * H, 0.072 * H, 6, C.shoes); // (a rounded shoe)
  }
  // pelvis and torso (jacket), neck
  const tb = seated ? 0 : 0.47 * H, lean = seated ? -0.06 * H : 0, belly = Math.max(0, b - 1) * 0.04 * H;
  const rc = seated ? (o.recline || 0) : 0; // (step 32) a reclined seat under a low roof: the torso tilted back, the head lower
  const T = (y, w) => add(L(0, tb + y * H * Math.cos(rc), (y - 0.03) / 0.37 * lean - y * H * Math.sin(rc) + (w || 0)), mul(R, -wl * 0.012 * H * Math.max(0, 0.4 - y))); // (the hips shift over the standing leg)
  tube(m, [T(0.01), T(0.07)], [[0.088 * H * hp * (o.fem ? 1.08 : 1), 0.058 * H * b], [0.084 * H * hp * b, 0.06 * H * b]], SB, C.trousers, R, 0.03 * H, 0);
  tube(m, [T(0.06), T(0.12, belly * 0.4), T(0.17, belly * 0.5), T(0.25), T(0.31), T(0.345), T(0.365)],
    [[0.086 * H * hp * b, 0.06 * H * b], [0.083 * H * b, 0.062 * H * b + belly], [(o.fem ? 0.072 : 0.08) * H * b, 0.058 * H * b + belly * 0.8], [0.092 * H * sh, (o.fem ? 0.066 : 0.06) * H], [0.1 * H * sh, 0.055 * H], [0.092 * H * sh, 0.045 * H], [0.04 * H, 0.035 * H]], SB, C.jacket, R, 0, 0);
  if (!seated && o.coat) { // the jacket's hem over the hips (1) or a coat to mid-thigh (2), flaring a little
    const lo = o.coat > 1 ? -0.2 : -0.03, hr = Math.max(0.094 * H * hp * b, 0.088 * H * hp * (o.fem ? 1.08 : 1) * 1.07, (0.054 * hp + 0.055 * b) * H * 1.06); // (wider than the hips under it)
    tube(m, [T(0.075), T(0.02), T(lo)], [[Math.max(0.09 * H * hp * b, hr * 0.97), 0.065 * H * b], [hr, Math.max(0.07 * H * b, 0.066 * H)], [hr * (o.coat > 1 ? 1.12 : 1.02), Math.max(0.075 * H * b, 0.068 * H)]], SB, C.jacket, R, 0, 0);
  }
  if (!seated && o.front) { const a = add(T(0.07), mul(F, 0.062 * H * b + belly * 0.5)), c2 = add(T(0.32), mul(F, 0.052 * H)); const md = mul(add(a, c2), 0.5); m.box(md[0], md[1], md[2], o.front === 1 ? 0.05 * H : 0.008 * H, Math.abs(c2[1] - a[1]), 0.006 * H, f, o.front === 1 ? (o.cols.shirt || 0xe8e4da) : 0x18181a); } // an open front (the shirt) or a zip
  const nb = T(0.36), ht = add(T(0.455), [0, 0, 0]);
  tube(m, [nb, add(nb, [0, 0.045 * H, 0])], [[0.025 * H, 0.026 * H], [0.023 * H, 0.025 * H]], 6, C.skin, R, 0, 0);
  if (!seated) tube(m, [add(nb, [0, -0.008 * H, 0]), add(nb, [0, 0.016 * H, 0])], [[0.04 * H, 0.038 * H], [0.034 * H, 0.033 * H]], SB, o.scarf || C.jacket, R, 0, 0); // the collar (or a scarf)
  if (!seated && o.pack) { const p = add(T(0.24), mul(F, -0.085 * H * b)); blob(m, p, R, F, 0.075 * H, 0.1 * H, 0.04 * H, 6, o.pack); } // a backpack
  // head and hair / hat / helmet
  const fh = f + turn, tc = Math.cos(turn), ts = Math.sin(turn), Fh = nrm(add(mul(F, tc), mul(R, ts))), Rh = nrm(add(mul(R, tc), mul(F, -ts))); // (the head turned)
  const hc = add(T(0.455 - (kidK - 1) * 0.1), mul(Fh, 0.008 * H));
  if (o.hair === 'helmet') {
    blob(m, add(hc, [0, 0.008 * H, 0]), Rh, Fh, headR * 1.32, 0.064 * H * 1.25, headR * 1.38, 9, C.hat);
    const vz = add(hc, mul(Fh, headR * 1.12));
    if (o.hq) { blob(m, add(hc, add(mul(Fh, headR * 0.5), [0, 0.006 * H, 0])), Rh, Fh, headR * 1.12, 0.024 * H, headR * 1.0, 10, 0x15181c); tube(m, [add(hc, [0, -0.022 * H, 0]), add(hc, [0, -0.012 * H, 0])], [[headR * 1.36, headR * 1.42], [headR * 1.38, headR * 1.44]], 10, o.band || C.hat, Rh, 0, 0); } // (the visor wrapped round the front, the helmet's colour band)
    else m.box(vz[0], vz[1] + 0.004 * H, vz[2], headR * 1.9, 0.034 * H, 0.03 * H, fh, 0x15181c); // the visor
  } else {
    blob(m, hc, Rh, Fh, headR, 0.064 * H * (o.kid ? 1.05 : 1), headR * 1.14, 9, C.skin);
    const hz = add(hc, mul(Fh, -0.006 * H));
    { // the face: a nose, the eyes (dark)
      const fz = add(hc, mul(Fh, headR * 1.06)); blob(m, add(fz, [0, -0.004 * H, 0]), Rh, Fh, 0.007 * H, 0.012 * H, 0.009 * H, 4, C.skin);
      for (const e of [-1, 1]) { const ey = add(add(hc, mul(Fh, headR * 0.98)), add(mul(Rh, e * headR * 0.38), [0, 0.012 * H, 0])); m.box(ey[0], ey[1], ey[2], 0.011 * H, 0.004 * H, 0.004 * H, fh, 0x2a2420);}
    }
    if (o.hair === 'short' || o.hair === 'long') { blob(m, add(hz, [0, 0.005 * H, 0]), Rh, Fh, headR * 1.1, 0.067 * H, headR * 1.2, 7, C.hair, 0.38); blob(m, add(hz, [0, -0.012 * H, -headR * 0.35]), Rh, Fh, headR * 1.02, 0.05 * H, headR * 0.85, 6, C.hair, 0.15); }
    if (o.hair === 'long') tube(m, [add(hz, [0, 0.01 * H, -headR * 0.5]), add(hz, [0, -0.07 * H, -headR * 0.75]), add(hz, [0, -0.13 * H, -headR * 0.7])], [[headR * 0.95, headR * 0.5], [headR * 0.9, headR * 0.45], [headR * 0.7, headR * 0.3]], 5, C.hair, R, 0, 0.01 * H);
    if (o.hair === 'beanie' || o.hair === 'hood') blob(m, add(hz, [0, 0.01 * H, 0]), Rh, Fh, headR * 1.16, 0.07 * H, headR * 1.26, 7, o.hair === 'hood' ? C.jacket : C.hat, 0.4);
    if (o.hair === 'cap') { blob(m, add(hz, [0, 0.012 * H, 0]), Rh, Fh, headR * 1.1, 0.064 * H, headR * 1.2, 7, C.hat, 0.55); const v = add(hc, add(mul(Fh, headR * 1.25), [0, 0.035 * H, 0])); m.box(v[0], v[1], v[2], headR * 1.5, 0.008 * H, headR * 1.1, f, C.hat); }
  }
  // arms: shoulder, elbow, wrist, hand; each its own pivot so the shader can lift it
  const ua = 0.17 * H, fa = 0.15 * H;
  for (const s of [-1, 1]) {
    const S = add(T(0.335), mul(R, s * 0.088 * H * sh));
    let E, W;
    const pose = o.pose === 'phone' && s > 0 ? 'phone' : o.pose === 'phone' ? 'down' : o.pose;
    if (pose === 'pockets') { E = add(S, L0(s * 0.055 * H, -ua * 0.95, -0.03 * H)); W = add(E, L0(-s * 0.035 * H, -fa * 0.55, 0.075 * H)); }
    else if (pose === 'crossed') { E = add(S, L0(s * 0.045 * H, -ua * 0.9, 0.05 * H)); W = add(E, L0(-s * 0.13 * H, 0.03 * H, 0.06 * H)); }
    else if (pose === 'hips') { E = add(S, L0(s * 0.12 * H, -ua * 0.7, -0.03 * H)); W = add(E, L0(-s * 0.07 * H, -fa * 0.7, 0.03 * H)); }
    else if (pose === 'phone') { E = add(S, L0(s * 0.03 * H, -ua * 0.45, 0.12 * H)); W = add(E, L0(-s * 0.03 * H, 0.07 * H, 0.12 * H)); }
    else if (pose === 'wave') { E = add(S, L0(s * 0.12 * H, ua * 0.55, 0)); W = add(E, L0(s * 0.02 * H, fa * 0.95, 0.02 * H)); }
    else if (pose === 'seated-drive') { E = add(S, L0(s * 0.05 * H, -ua * 0.55, ua * 0.75)); W = add(E, L0(-s * 0.04 * H, 0.06 * H, fa * 0.9)); }
    else if (pose === 'seated-notes') { E = add(S, L0(s * 0.04 * H, -ua * 0.8, ua * 0.5)); W = add(E, L0(-s * 0.06 * H, -0.02 * H, fa * 0.85)); }
    else { E = add(S, L0(s * 0.03 * H, -ua, 0.006 * H)); W = add(E, L0(s * 0.008 * H, -fa, 0.03 * H)); }
    setA(o.anim === false ? 1 : s < 0 ? 2 : 3, S);
    tube(m, [S, E], [[0.042 * H * b, 0.044 * H * b], [0.031 * H, 0.032 * H]], SL, C.jacket, F, 0.022 * H, 0);
    tube(m, [E, W], [[0.031 * H, 0.032 * H], [0.021 * H, 0.022 * H]], SL, (o.sleeves === false) ? C.skin : C.jacket, F, 0, 0);
    const hdir = nrm(sub(W, E)); blob(m, add(W, mul(hdir, 0.03 * H)), R, F, 0.017 * H, 0.03 * H, 0.012 * H, 5, o.gloves || C.skin);
    if (pose === 'phone') { const p = add(W, mul(hdir, 0.05 * H)); m.box(p[0], p[1] + 0.02 * H, p[2], 0.04 * H, 0.08 * H, 0.008 * H, f, 0x111114); }
    if (pose === 'seated-notes' && s > 0) { const p = add(W, add(mul(R, -0.06 * H), [0, 0.01 * H, 0])); m.box(p[0], p[1], p[2], 0.12 * H, 0.012 * H, 0.09 * H, f, 0xf2f0e8); }
    setA(1, base);
  }
  if (o.medal) { const p = add(T(0.29), mul(F, 0.07 * H)); m.box(p[0], p[1], p[2], 0.05 * H, 0.05 * H, 0.012 * H, f, o.medal); const r = add(T(0.33), mul(F, 0.058 * H)); m.box(r[0], r[1], r[2], 0.012 * H, 0.07 * H, 0.008 * H, f, 0x1f5fb0); }
  if (m.an) m.anim = [0, 0, 0, 0, 0, 0];
  function L0(u, y, w) { return add(add(mul(R, u), [0, y, 0]), mul(F, w)); }
  function mid(a, c) { return add(mul(add(a, c), 0.5), mul(F, 0.015 * H)); }
}

// a random spectator (rnd = a seeded random function): who they are and how they stand
export function randomLook(rnd, opt) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], kid = rnd() < 0.09, fem = rnd() < 0.42;
  const H = kid ? 1.05 + rnd() * 0.4 : fem ? 1.58 + rnd() * 0.18 : 1.68 + rnd() * 0.24;
  const hairR = rnd(), hat = rnd();
  const look = {
    H, kid, fem, b: kid ? 0.9 : 0.82 + rnd() * (rnd() < 0.25 ? 0.5 : 0.28), sh: fem ? 0.86 + rnd() * 0.08 : 0.95 + rnd() * 0.12, hp: fem ? 1.05 + rnd() * 0.1 : 0.94 + rnd() * 0.08,
    hair: hat < 0.16 ? 'cap' : hat < 0.3 ? 'beanie' : hat < 0.36 ? 'hood' : fem ? (hairR < 0.75 ? 'long' : 'short') : hairR < 0.08 ? 'bald' : 'short',
    pose: opt && opt.pose ? opt.pose : pick(['down', 'down', 'pockets', 'pockets', 'crossed', 'phone', 'phone', 'hips']),
    stance: rnd() * 0.04, shorts: !kid && rnd() < 0.05, ph: rnd() * 6.28,
    wl: rnd() < 0.7 ? (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5) : 0, turn: (rnd() - 0.5) * 0.9, // (step 32: the standing leg, the head turned)
    coat: rnd() < 0.25 ? 2 : rnd() < 0.75 ? 1 : 0, front: rnd() < 0.3 ? 1 : rnd() < 0.5 ? 2 : 0, scarf: rnd() < 0.14 ? pick(SCARF) : 0, pack: !kid && rnd() < 0.1 ? pick(PACK) : 0,
    cols: { jacket: opt && opt.jacket ? opt.jacket : pick(JACKET), trousers: pick(TROUSERS), skin: pick(SKIN), hair: pick(HAIR), shoes: pick(SHOES), hat: pick(HAT), shirt: pick(SHIRT) },
  };
  return look;
}

// the vertex animation of people meshes: arms swing up round the shoulder (about the person's forward axis), the body bounces, all of
// it when the car is near (uCar, within 70 m, strongest under 15 m) or when uCheer is up; a slow idle sway otherwise
export function animateHumans(mat, uni) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aPiv; attribute vec2 aAn; uniform vec3 uCar, uCarV; uniform float uTime, uCheer;
vec3 rotAx(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
// (3 Dec, step 58, Ats: 'when the car comes at them, they run away') a car heading at a person (within about 1.6 s ahead, its line passing
// within 5 m) makes them jump aside, away from its line, up to 3.2 m; they come back once it has gone. Returns how far (0-1); off = the shift
float fleeFrom(vec2 at, out vec3 off, out vec2 dir) {
  off = vec3(0.0); dir = vec2(0.0, 1.0);
  float sp = length(uCarV.xz); if (sp < 3.0) return 0.0;
  vec2 vd = uCarV.xz / sp, nd = vec2(-vd.y, vd.x), rel = at - uCar.xz;
  float al = dot(rel, vd), la = dot(rel, nd), reach = clamp(sp * 1.6, 9.0, 40.0);
  float k = smoothstep(reach, reach * 0.4, al) * smoothstep(-14.0, -4.0, al) * (1.0 - smoothstep(3.0, 5.5, abs(la))) * smoothstep(3.0, 7.0, sp);
  float sd = la >= 0.0 ? 1.0 : -1.0; dir = nd * sd;
  off = vec3(dir.x, 0.0, dir.y) * k * 3.2;
  return k;
}`)
      // (step 33) kinds 4 / 5 = the model-pack figures (figures.js): they turn about their feet to follow the car (4 a marshal, up to
      // 0.8 rad; 5 a photographer or cameraman, up to 1.4), back to their own facing once it has passed behind them; normals turn too
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float hYaw = 0.0, fleeK = 0.0; vec3 fleeOff = vec3(0.0);
if (aPiv.w > 3.5) {
  vec2 dc = uCar.xz - aPiv.xz; float dl = atan(dc.x, dc.y) - aAn.y; dl = mod(dl + 3.14159265, 6.2831853) - 3.14159265;
  float lim = aPiv.w > 4.5 ? 1.4 : 0.8;
  hYaw = clamp(dl, -lim, lim) * smoothstep(120.0, 35.0, length(dc)) * (1.0 - smoothstep(lim + 0.4, lim + 1.3, abs(dl))) + 0.06 * sin(uTime * 0.37 + aAn.x);
  // (step 58) running away from the car, turned the way they run (the model figures turn about their feet)
  vec2 fdir; fleeK = fleeFrom(aPiv.xz, fleeOff, fdir);
  float run = atan(fdir.x, fdir.y) - aAn.y; run = mod(run + 3.14159265, 6.2831853) - 3.14159265;
  hYaw = mix(hYaw, run, smoothstep(0.15, 0.5, fleeK));
} else if (aPiv.w > 0.5) { // (the drawn people: the arms' pivot is the shoulder, so the feet are found from it and the facing)
  float fc = aAn.y - step(50.0, aAn.y) * 100.0; vec2 rr = vec2(cos(fc), -sin(fc));
  vec2 at = aPiv.w > 1.5 ? aPiv.xz - rr * (aPiv.w > 2.5 ? 1.0 : -1.0) * 0.16 : aPiv.xz; vec2 fdir;
  fleeK = fleeFrom(at, fleeOff, fdir);
}
if (aPiv.w > 3.5) objectNormal = vec3(objectNormal.x * cos(hYaw) + objectNormal.z * sin(hYaw), objectNormal.y, -objectNormal.x * sin(hYaw) + objectNormal.z * cos(hYaw));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (aPiv.w > 3.5) {
  vec3 r = transformed - aPiv.xyz;
  transformed = aPiv.xyz + vec3(r.x * cos(hYaw) + r.z * sin(hYaw), r.y, -r.x * sin(hYaw) + r.z * cos(hYaw)) + fleeOff;
  transformed.y += fleeK * 0.1 * abs(sin(uTime * 12.0 + aAn.x)); // (running)
} else if (aPiv.w > 0.5) {
  float still = step(50.0, aAn.y), face = aAn.y - still * 100.0, ph = aAn.x;
  float near = (1.0 - still) * max(uCheer, smoothstep(75.0, 18.0, distance(aPiv.xz, uCar.xz)));
  vec3 fw = vec3(sin(face), 0.0, cos(face));
  if (aPiv.w > 1.5) { // an arm: up and waving when cheering, a little swing otherwise
    float sd = aPiv.w > 2.5 ? -1.0 : 1.0;
    float a = near * (2.3 + 0.35 * sin(uTime * 9.0 + ph)) + (1.0 - still) * 0.05 * sin(uTime * 1.3 + ph);
    transformed = aPiv.xyz + rotAx(transformed - aPiv.xyz, fw, sd * a);
  }
  transformed.y += near * 0.09 * abs(sin(uTime * 6.5 + ph)); // the bounce
  transformed += fleeOff; transformed.y += fleeK * 0.1 * abs(sin(uTime * 12.0 + ph)); // (step 58: out of the way)
}`);
  };
  mat.customProgramCacheKey = () => 'humans3' + (prev ? 'p' : '');
}
export const humanUniforms = () => ({ uCar: { value: new THREE.Vector3(1e5, 0, 1e5) }, uCarV: { value: new THREE.Vector3(0, 0, 0) }, uTime: { value: 0 }, uCheer: { value: 0 } });
export { JACKET, HAT };

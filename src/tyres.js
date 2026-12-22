// (step 37, rally game) THE TYRES AND WHEELS of the player's car, like a real rally: wear over a stage, punctures (sudden or slow), driving
// on a flat or on the rim, the spare wheels carried (0, 1 or 2: weight) and changing a wheel at the roadside. Pure logic (node-testable);
// it drives the car only through the hook he OK'd in car.js: per wheel `gk` (grip), `rr` (extra rolling resistance), `sag` (how far a soft
// tyre lets the corner down) and `P.extraMass` (the spares). A fresh set and no spares = gk 1, rr 0, sag 0, extraMass 0 = the old handling.
//
// Per wheel: wear (0 fresh .. about 1 after a long hard stage), air (1 full .. 0 flat), leak (air lost per second: a slow puncture),
// state 'ok' | 'slow' | 'flat' | 'rim', flatM (metres driven flat: after RIM_AFTER the tyre comes off and the car runs on the rim).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const TYRE = {
  spareKg: 40, // one spare wheel with its carrier, the jack and the brace. In this physics weight only slows acceleration (0-150 km/h +0.4 s
  // per spare): about 1 s over a stage, NOT the 5-10 s asked for, which would need 250+ kg a spare (a heavy-feeling car): see NOTES step 37
  wearPerKm: [0.07, 0.105, 0.125, 0.15, 0.14], // by surface (tarmac, gravel, dirt, grass, mud): one km of that ground at a steady pace
  slipWear: 0.9, // more when the tyre slides (slip above its peak)
  wearGrip: 0.11, // grip lost at wear 1 (11 %); worn further it keeps going down slowly
  wearMax: 1.6,
  flatGrip: 0.6, flatRR: 0.05, flatSag: 0.05, // a flat tyre: 60 % grip, drags, the corner 5 cm down
  rimGrip: 0.38, rimRR: 0.1, rimSag: 0.085, // on the rim (the tyre has come off)
  rimAfter: [1800, 3800], // metres on a flat before the tyre comes off the rim
  slowLeak: [1 / 110, 1 / 35], // air per second of a slow puncture (gone in 35-110 s)
  changeSec: [32, 44], // a wheel change at the roadside, stage seconds
  changeSpeed: 4, // the change is shown at 4x: the stage clock runs on at the real rate
  offRoadPuncture: 0.0025, // per second off the road (grass, dirt, mud) above 50 km/h, per car
};
export const WHEEL_NAMES = ['front left', 'front right', 'rear left', 'rear right'];
export const WHEEL_SHORT = ['FL', 'FR', 'RL', 'RR'];

export function createTyres(car, opts = {}) {
  const rnd = opts.rnd || Math.random;
  const W = car.wheels, P = car.P;
  const T = W.map(() => ({ wear: 0, air: 1, leak: 0, state: 'ok', flatM: 0, rimAt: 0 }));
  let spares = 0, used = 0, change = null;
  const events = []; // { type: 'puncture' | 'flat' | 'rim' | 'changed', k, slow }
  function apply() { // tyre state -> the car.js hook
    for (let k = 0; k < 4; k++) {
      const t = T[k], w = W[k];
      const wearK = 1 - TYRE.wearGrip * Math.min(t.wear, 1) - TYRE.wearGrip * 0.5 * Math.max(0, t.wear - 1);
      if (t.state === 'rim') { w.gk = TYRE.rimGrip * wearK; w.rr = TYRE.rimRR; w.sag = TYRE.rimSag; continue; }
      const pf = 1 - t.air; // how soft (0 full .. 1 flat)
      w.gk = (1 - (1 - TYRE.flatGrip) * Math.pow(pf, 1.5)) * wearK;
      w.rr = TYRE.flatRR * pf * pf;
      w.sag = TYRE.flatSag * pf * pf;
    }
    P.extraMass = (spares - used) * TYRE.spareKg;
  }
  function fresh(k) { Object.assign(T[k], { wear: 0, air: 1, leak: 0, state: 'ok', flatM: 0, rimAt: 0 }); }
  function newSet() { for (let k = 0; k < 4; k++) fresh(k); apply(); }
  // per physics step during a stage. Off the road above 50 km/h a tyre may be cut (rare).
  function step(dt, active) {
    if (change) return;
    if (!active) { apply(); return; }
    const v = car.speed;
    for (let k = 0; k < 4; k++) {
      const t = T[k], w = W[k], d = v * dt;
      if (w.grounded) t.wear = Math.min(TYRE.wearMax, t.wear + (d / 1000) * TYRE.wearPerKm[w.surf] * (opts.wearK ? opts.wearK(w.surf) : 1) * (1 + TYRE.slipWear * Math.max(0, (w.slip || 0) - 0.6)));
      if (t.leak > 0 && t.air > 0) { t.air = Math.max(0, t.air - t.leak * dt); if (t.air === 0) { t.state = 'flat'; t.leak = 0; events.push({ type: 'flat', k }); } }
      if (t.state === 'flat') { t.flatM += d * (0.5 + 0.5 * Math.min(1, v / 25)); if (t.flatM > t.rimAt) { t.state = 'rim'; t.wear = TYRE.wearMax; events.push({ type: 'rim', k }); } }
    }
    if (v > 14) {
      let off = 0; for (const w of W) if (w.grounded && w.surf >= 2) off++;
      if (off >= 2 && rnd() < TYRE.offRoadPuncture * dt) puncture(Math.floor(rnd() * 4), v, 'off');
    }
    apply();
  }
  function puncture(k, speed, why) {
    const t = T[k]; if (t.state !== 'ok') return false;
    t.rimAt = TYRE.rimAfter[0] + rnd() * (TYRE.rimAfter[1] - TYRE.rimAfter[0]);
    const sudden = rnd() < clamp(0.2 + speed / 30, 0.25, 0.75);
    if (sudden) { t.air = 0; t.state = 'flat'; } else { t.state = 'slow'; t.leak = TYRE.slowLeak[0] + rnd() * (TYRE.slowLeak[1] - TYRE.slowLeak[0]); }
    events.push({ type: 'puncture', k, slow: !sudden, why });
    apply(); return true;
  }
  // A crash (car.js impact event: lon / lat of the contact on the body, its speed and severity; kind 1 tree, 2 post / stone / rail, 3 house;
  // rock = stone size or 0). A hit AT A WHEEL, from the side or at an angle, may cut or burst that ONE tyre: stones most often (sharp
  // edges), trees and posts less, houses never. Returns the wheel index or -1.
  function impact(e, kind, rock) {
    if (kind === 3 || e.speed < 3) return -1;
    let best = -1, bd = 9;
    for (let k = 0; k < 4; k++) { const d = Math.hypot(W[k].lon - e.lon, W[k].lat - e.lat); if (d < bd) { bd = d; best = k; } }
    if (bd > 0.8) return -1;
    const near = 1 - bd / 0.8, side = Math.abs(e.lat) > 0.45 ? 1 : 0.45; // (at the wheel, from the side or at an angle)
    const base = rock > 0 ? (rock < 0.45 ? 0.3 : 0.55) : kind === 1 ? 0.3 : 0.25;
    const p = base * (0.35 + 0.65 * near) * side * clamp((e.speed - 3) / 8, 0, 1);
    return rnd() < p && puncture(best, e.speed, rock > 0 ? 'stone' : kind === 1 ? 'tree' : 'post') ? best : -1;
  }
  // the wheel a change would fix first: on the rim, then flat, then the softest
  function worst() {
    let b = -1, bs = 0;
    for (let k = 0; k < 4; k++) { const t = T[k], s = t.state === 'rim' ? 3 : t.state === 'flat' ? 2 : t.state === 'slow' ? 1 + (1 - t.air) : 0; if (s > bs) { bs = s; b = k; } }
    return b;
  }
  const sparesLeft = () => spares - used;
  // the roadside wheel change: stopped, a damaged tyre, a spare. dur = stage seconds; progress by step(dtStage)
  function startChange() {
    const k = worst(); if (k < 0 || sparesLeft() <= 0 || car.speed > 0.8 || change) return null;
    change = { k, t: 0, dur: TYRE.changeSec[0] + rnd() * (TYRE.changeSec[1] - TYRE.changeSec[0]) + (T[k].state === 'rim' ? 4 : 0) };
    return change;
  }
  function changeStep(dt) { // dt = stage seconds passed
    if (!change) return null;
    change.t += dt;
    if (change.t >= change.dur) { const k = change.k; fresh(k); used++; events.push({ type: 'changed', k, dur: change.dur }); change = null; apply(); return null; }
    return change;
  }
  function setSpares(n) { spares = clamp(Math.round(n), 0, 2); used = 0; apply(); }
  // the state as plain data (a rally carries it from stage to stage) and back
  const get = () => ({ t: T.map((t) => Object.assign({}, t)), spares, used });
  function set(D) { if (!D || !D.t) { newSet(); return; } D.t.forEach((t, k) => Object.assign(T[k], t)); apply(); }
  const gripNow = () => W.reduce((a, w) => a + w.gk, 0) / 4;
  const avgWear = () => T.reduce((a, t) => a + t.wear, 0) / 4;
  apply();
  return { T, step, impact, puncture, startChange, changeStep, get change() { return change; }, cancelChange() { change = null; }, worst, get spares() { return spares; }, get sparesLeft() { return sparesLeft(); }, setSpares, newSet, fresh, get, set, events, apply, gripNow, avgWear };
}

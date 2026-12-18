// (step 90) ROLLOVERS, measured in node with the rally car (his setup, the classic handling). Two parts:
//  drive: a scripted driver at and over the limit along every stage (PUSH = how far over the grip it brakes for bends): how often the body
//         reaches its roll / pitch stop and how hard (the energy over what it takes to tip: 1 = goes over with rollOver 1), and rollovers.
//  crash: set-piece crashes (sideways off the road into the verge / ditch, sideways into a boulder, off a jump twisted, straight off at speed).
// usage: node tools/roll90.mjs [drive|crash|all]   env: K (P.rollOver, default from main.js), AIR (P.rollAirW), SECS (drive time per stage)
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar, HANDLING_CLASSIC } from '../src/car.js';
import { SURF_PARAMS, SURF_C_OLD } from '../src/tire.js';
const ATS_SETUP = { grip: 1.35, steerAssist: 0.7, steerMaxAngle: 0.55, steerMinAngle: 0.2, steerSpeedRef: 27, steerRate: 2.2, steerRateHigh: 1, yawDamp: 1.4, hsGrip: 0.32,
  engineScale: 1.08, awdFront: 0.4, diffLock: 55, brakeTorque: 4800, brakeBias: 0.62, lfree: 0.34, kF: 34500, kR: 34500, arbF: 18500, arbR: 26000, rollDamp: 1600, rideF: -0.01, rideR: -0.01, cBump: 2400, cReb: 3600, damageScale: 1, abs: true };
const ATS_MU = [1.6, 0.86, 0.79, 0.76, 0.85];
const mode = process.argv[2] || 'all', Kf = Number(process.env.K || 1.6), AIR = Number(process.env.AIR || 1.6), SECS = Number(process.env.SECS || 120);
function rallyCar(W) {
  const car = createCar(W); Object.assign(car.P, HANDLING_CLASSIC, ATS_SETUP, { rollOver: Kf, rollAirW: AIR });
  SURF_PARAMS.forEach((sp, i) => { sp.mu = ATS_MU[i]; sp.C = SURF_C_OLD[i]; }); return car;
}
const ratio = (P, axis, om) => { const m = P.mass, h = P.cgHeight, e = axis === 'roll' ? P.track / 2 : om > 0 ? P.wheelbase - P.cgToFront : P.cgToFront, r = Math.hypot(e, h), phi = Math.atan2(h, e);
  return (0.5 * ((axis === 'roll' ? P.inertiaRoll : P.inertiaPitch) + m * r * r) * om * om) / (m * 9.81 * r * (1 - Math.sin(phi + 0.6))); };
const worlds = {}; const W = (i) => worlds[i] || (worlds[i] = createWorld(11, { stage: STAGES[i] }));
function run(car, secs, keysFn, onStep) {
  const st = { rolls: 0, rest: '', stopHits: 0, maxR: 0, maxP: 0, air: 0, dmg: 0 }, dt = 1 / 240;
  for (let k = 0; k < secs * 240; k++) {
    const pr = car.rollRate, pp = car.pitchRate, wasT = !!car.tumble, roll0 = car.roll, pitch0 = car.pitch, air = car.airborne;
    car.step(dt, keysFn(k));
    if (!wasT && !car.tumble) {
      if (Math.abs(car.roll) >= 0.6 && Math.abs(roll0) < 0.6) { st.stopHits++; const x = ratio(car.P, 'roll', pr); if (air) st.air = Math.max(st.air, Math.abs(pr)); else st.maxR = Math.max(st.maxR, x); }
      if (Math.abs(car.pitch) >= 0.6 && Math.abs(pitch0) < 0.6) { st.stopHits++; const x = ratio(car.P, 'pitch', pp); if (!air) st.maxP = Math.max(st.maxP, x); }
    }
    if (!wasT && car.tumble && process.env.WHY) { const r = car.world.nearestRoad(car.px, car.pz, 60); console.error('ROLL', JSON.stringify({ t: +(k / 240).toFixed(1), kmh: Math.round(Math.hypot(car.vx, car.vz) * 3.6), air, roll: +roll0.toFixed(2), rr: +pr.toFixed(2), pr: +pp.toFixed(2), Rr: +ratio(car.P, 'roll', pr).toFixed(2), Rp: +ratio(car.P, 'pitch', pp).toFixed(2), off: r ? +(r.d - car.world.halfW).toFixed(1) : 99, imp: car.events.filter((e) => e.type === 'impact').map((e) => e.kind + ':' + e.speed.toFixed(1) + (e.rock ? 'r' + e.rock : '') + (e.land ? 'L' : '') + (e.bank ? 'B' : '')).join(','), recent: run.recent })); }
    for (const e of car.events) if (e.type === 'impact') run.recent = (k / 240).toFixed(1) + ' ' + e.kind + ':' + e.speed.toFixed(1) + (e.land ? 'L' : '') + (e.bank ? 'B' : '') + (e.rock ? 'r' : '');
    for (const e of car.events) { if (e.type === 'rollover') st.rolls++; if (e.type === 'rolled') st.rest = e.how; if (e.type === 'rollend') st.rest = e.wheels ? 'wheels' : 'pushed'; }
    car.events.length = 0;
    if (onStep && onStep(k)) break;
  }
  st.dmg = +(car.dmg.front + car.dmg.rear + car.dmg.left + car.dmg.right).toFixed(2);
  return st;
}
if (mode === 'drive' || mode === 'all') {
  for (const push of [1, 1.35, 1.8]) for (let s = 0; s < 6; s++) {
    const w = W(s), R = w.road, M = R.rx.length, DS = w.DS, car = rallyCar(w), i0 = 20;
    car.reset(R.rx[i0], R.rz[i0], Math.atan2(-R.tx[i0], -R.tz[i0]));
    let idx = i0, steer = 0, resets = 0;
    const curv = (i) => { const a = Math.max(1, Math.min(M - 2, i)); return Math.abs(R.tx[a - 1] * R.tz[a + 1] - R.tz[a - 1] * R.tx[a + 1]) / (2 * DS); };
    const st = run(car, SECS, (k) => {
      let best = 1e9; for (let j = Math.max(0, idx - 5); j < Math.min(M, idx + 40); j++) { const d = (R.rx[j] - car.px) ** 2 + (R.rz[j] - car.pz) ** 2; if (d < best) { best = d; idx = j; } }
      if (car.tumble && car.tumble.rest || (k % 2400 === 0 && best > 400)) { car.reset(R.rx[idx], R.rz[idx], Math.atan2(-R.tx[idx], -R.tz[idx])); resets++; }
      const v = Math.hypot(car.vx, car.vz), la = Math.min(M - 1, idx + Math.round((6 + 0.45 * v) / DS));
      const dx = R.rx[la] - car.px, dz = R.rz[la] - car.pz, fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw), e = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz);
      if (k % 6 === 0) steer = e > 0.03 ? 1 : e < -0.03 ? -1 : 0;
      let kmax = 0; for (let j = idx; j < Math.min(M - 1, idx + Math.round((20 + v * 2.2) / DS)); j++) kmax = Math.max(kmax, curv(j));
      const mu = w.surfaceAt(car.px, car.pz) === 0 ? 1.05 : 0.78, vt = Math.min(55, Math.sqrt((mu * 9.81 * push) / Math.max(kmax, 1e-4)));
      return { up: v < vt, down: v > vt + 2.5, left: steer < 0, right: steer > 0 };
    }, () => idx >= M - 60);
    console.log(JSON.stringify({ push, stage: s, km: +(idx * DS / 1000).toFixed(1), ...st, maxR: +st.maxR.toFixed(2), maxP: +st.maxP.toFixed(2), airW: +st.air.toFixed(2), resets }));
  }
}
if (mode === 'crash' || mode === 'all') {
  const w = W(0), R = w.road, DS = w.DS;
  const at = (s) => { const i = Math.round(s / DS); return { x: R.rx[i], z: R.rz[i], tx: R.tx[i], tz: R.tz[i] }; };
  const out = (name, st) => console.log(JSON.stringify({ case: name, rolls: st.rolls, rest: st.rest, maxR: +st.maxR.toFixed(2), maxP: +st.maxP.toFixed(2), airW: +st.air.toFixed(2), dmg: st.dmg }));
  const none = () => ({});
  // 1) sliding sideways off the road, broadside, across the verge and the ditch (the car faces along the road, moves across it)
  for (const s of [900, 2600, 4100]) for (const kmh of [30, 45, 60, 75, 90]) for (const side of [1, -1]) {
    const p = at(s), car = rallyCar(w), nx = -p.tz * side, nz = p.tx * side, v = kmh / 3.6;
    car.reset(p.x - nx * 1, p.z - nz * 1, Math.atan2(-p.tx, -p.tz)); car.vx = nx * v + p.tx * v * 0.3; car.vz = nz * v + p.tz * v * 0.3;
    out(`sideways off s${s} ${side > 0 ? 'L' : 'R'} ${kmh}`, run(car, 8, none));
  }
  // 2) straight off the road at an angle into the field / forest
  for (const s of [900, 2600, 4100]) for (const kmh of [60, 100, 140]) {
    const p = at(s), car = rallyCar(w), nx = -p.tz, nz = p.tx, v = kmh / 3.6, ux = p.tx * 0.8 + nx * 0.6, uz = p.tz * 0.8 + nz * 0.6;
    car.reset(p.x, p.z, Math.atan2(-ux, -uz)); car.vx = ux * v; car.vz = uz * v; for (const wl of car.wheels) wl.omega = v / 0.31; car.gear = 4;
    out(`off at 37deg s${s} ${kmh}`, run(car, 8, () => ({ up: true })));
  }
  // 3) sideways into a boulder (size 0.5 / 0.9) sliding at 25-60 km/h
  for (const size of [0.5, 0.9]) for (const kmh of [25, 40, 60]) {
    const p = at(3000 + size * 1000 + kmh * 7), car = rallyCar(w), nx = -p.tz, nz = p.tx, v = kmh / 3.6;
    w.addCollider(p.x + nx * 1.6, p.z + nz * 1.6, size * 1.02, size);
    car.reset(p.x - nx * 2, p.z - nz * 2, Math.atan2(-p.tx, -p.tz)); car.vx = nx * v; car.vz = nz * v;
    out(`sideways into boulder ${size} ${kmh}`, run(car, 6, none));
    w.addCollider(p.x + nx * 1.6, p.z + nz * 1.6, 0.0001, 0);
  }
  // 4) launched off a crest twisted: up 0.6 / 1.2 rad/s of roll spin in the air at 80 / 120 km/h
  for (const om of [0.8, 1.4, 2.5]) for (const kmh of [80, 120]) {
    const p = at(5000), car = rallyCar(w), v = kmh / 3.6;
    car.reset(p.x, p.z, Math.atan2(-p.tx, -p.tz)); car.y += 1.5; car.vy = 4; car.vx = p.tx * v; car.vz = p.tz * v; car.rollRate = om; car.roll = 0.3;
    for (const wl of car.wheels) wl.omega = v / 0.31;
    out(`air twisted ${om} rad/s ${kmh}`, run(car, 8, none));
  }
  // 5) a big drop nose first (a jump landing): 0 / 1.5 rad/s nose down
  for (const om of [0, -1.5, -3]) {
    const p = at(5600), car = rallyCar(w), v = 25;
    car.reset(p.x, p.z, Math.atan2(-p.tx, -p.tz)); car.y += 5; car.vy = 0; car.vx = p.tx * v; car.vz = p.tz * v; car.pitchRate = om; car.pitch = -0.3;
    out(`drop 5 m nose ${om}`, run(car, 8, none));
  }
}

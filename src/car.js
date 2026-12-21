// Heavy rally-style car physics.
//  - planar rigid body (position, yaw) driven by four tyre forces
//  - heave / pitch / roll from four spring-dampers sampling the terrain, so load
//    transfer, squat, dive, body roll and jumps come out of the same model
//  - engine, gearbox, open or locking differentials, brakes, handbrake, ABS option
//  - impact damage that dents the body, breaks parts and changes how it drives
// Conventions: forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw),
// yaw increases anticlockwise from above, pitch + = nose up, roll + = right side up.
import { tipsOver, startTumble, stepTumble, rightUp, groundTilt } from './rollover.js';
import { SURF_PARAMS, tireForce, tireOut } from './tire.js';

const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// (2 Dec, step 52b) the car up to step 38 ('classic', Ats: 'the turning is excellent'): these values switch off everything steps 39-47
// added, so the car drives exactly as the step-38 car.js (with the tyre curve shapes SURF_C_OLD; test/handling38.test.mjs checks it)
export const HANDLING_CLASSIC = { brakeValve: 0, rollDampBody: 0, awdFront: 0.4, awdFrontFast: null, arbF: 33000, arbR: 23500, abs: false, absCorner: 0, slideDamp: 0 };
export const DEFAULTS = {
  // body
  mass: 1150, wheelbase: 2.6, cgToFront: 1.1, track: 1.5, cgHeight: 0.55, wheelR: 0.31,
  inertiaYaw: 1900, inertiaPitch: 1900, inertiaRoll: 520, bodyR: 0.9, bodyReach: 1.35,
  // suspension
  kF: 30000, kR: 27000, cBump: 2400, cReb: 3600,
  // (28 Nov, step 27, asked for by Ats: 'in a fast bend it stays more grounded') anti-roll bars stiffer (were 9000 / 5000): the roll stiffness
  // is doubled with the same front / rear share, so the body leans half as much and the balance between the axles stays the same; rollDamp =
  // a damper across each axle (N s/m on the difference of the two wheels' compression speeds), so the body settles instead of rocking
  // (2 Dec, step 46) 33000 / 23500 -> 28000 / 30000: the same total roll stiffness (the step-27 lean kept), shared more evenly front / rear,
  // so the front tyres carry less of the load shift in a bend: +3 % cornering grip on tarmac and less pushing wide at speed
  arbF: 28000, arbR: 30000, rollDamp: 1600, rollDampBody: 1, // (rollDampBody: step 39, see the suspension code; 0 = as in step 27)
  lfree: 0.34, bumpStart: 0.2, kBump: 120000,
  rideF: 0, rideR: 0, // (28 Nov, step 27) front / rear ride height on top of lfree (m): + raises that end; 0 / 0 = as before
  // tyres
  grip: 1.0, // global grip multiplier
  surf: SURF_PARAMS,
  // drivetrain
  drive: 'AWD', awdFront: 0.5, // (2 Dec, step 40, Ats: 'front wheels 50 % instead of 40 %': 40 % before; the power slide out of a gravel hairpin 41 -> 7 deg)
  awdFrontFast: 0.45, awdFast: [12, 20], // (step 46: the active centre diff, see drivenFront; the open world sets awdFrontFast null)
  engineScale: 0.9, idle: 850, launchRpm: 3200, redline: 6900,
  gears: [3.62, 2.19, 1.52, 1.14, 0.9], reverseRatio: 3.4, finalDrive: 4.1, driveEff: 0.9,
  engineBrake: 38, engineI: 0.12, wheelI: 1.4, shiftTime: 0.22,
  diffLock: 55, diffLockMax: 650,
  // brakes
  brakeTorque: 4300, brakeBias: 0.62, handbrakeTorque: 4200,
  slideDamp: 4, slideFrom: 0.22, // (step 47: see the yaw code; slideDamp 0 = off; slideFrom = the slide angle (rad, 12.6 deg) where it starts)
  absCorner: 2, // (step 47: the ABS also leaves a turning tyre its side grip; see the brakes code; 0 = the old ABS)
  abs: true, // (2 Dec, step 45: on by default; was false. With on / off keys a full brake locked the front wheels and the car went straight on in a hairpin)
  brakeValve: 1, // (2 Dec, step 39) the rear brakes ease off as the rear wheels lose load under braking (see the brakes code); 0 = as before
  // aerodynamics
  cdA: 0.68, rho: 1.2,
  // controls
  steerMaxAngle: 0.55, steerMinAngle: 0.2, steerSpeedRef: 22, steerRate: 2.8, steerReturn: 4.2,
  steerAssist: 0.3, thrRise: 3.2, thrFall: 7, brkRise: 4.5, brkFall: 7,
  // high-speed helpers for the T menu. The defaults change nothing; they fade in with speed (same curve as the steering lock)
  steerRateHigh: 1, // multiplies the steering key speed at high speed (below 1 = calmer)
  yawDamp: 0,       // extra yaw damping at high speed (1/s): stops snap rotation, like a stability system
  hsGrip: 0,        // extra tyre grip at high speed (0.2 = 20 % more)
  // how much of the wheel-lifting cornering moment the body may feel (see the roll code in step); 99 = no cap, as before 15 Nov
  rollCap: 0.65, // (0.8 from 15 Nov to 28 Nov: lower = the inner wheels keep more of their load in a fast bend)
  // damage
  damageScale: 1, impactEnergyFull: 300000,
  // (19 Dec, step 90, Ats asked) ROLLOVERS (rollover.js): 0 = off (the open world, the tests: the car exactly as before); in the rally
  // the margin over the energy physics asks for to tip over the wheels, and the spin (rad/s) that turns a car in the air over
  rollOver: 0, rollAirW: 1.6, rollMinV: 12.5, // (rollMinV: m/s, 45 km/h: the speed it must have had a moment before)
};

const TORQUE = [[600, 40], [1000, 130], [2000, 190], [3000, 225], [4000, 250], [5000, 250], [6000, 235], [6800, 205], [7300, 100]];
function torqueCurve(rpm) {
  if (rpm <= TORQUE[0][0]) return TORQUE[0][1];
  for (let i = 1; i < TORQUE.length; i++) {
    if (rpm <= TORQUE[i][0]) {
      const a = TORQUE[i - 1], b = TORQUE[i];
      return a[1] + ((b[1] - a[1]) * (rpm - a[0])) / (b[0] - a[0]);
    }
  }
  return TORQUE[TORQUE.length - 1][1];
}

export function createCar(world, params) {
  const P = params || JSON.parse(JSON.stringify(DEFAULTS));
  if (!params) P.surf = SURF_PARAMS;
  const a = P.cgToFront, b = P.wheelbase - P.cgToFront, hw = P.track / 2;
  const wheels = [
    { lon: a, lat: -hw, front: true }, { lon: a, lat: hw, front: true },
    { lon: -b, lat: -hw, front: false }, { lon: -b, lat: hw, front: false },
  ].map((w) => Object.assign(w, {
    omega: 0, N: 0, comp: 0, h: 0, hPrev: null, surf: 0, slip: 0, slipLong: 0, slipLat: 0,
    x: 0, y: 0, z: 0, spin: 0, steer: 0, dmg: 0, vcomp: 0, grounded: false, fx: 0, fy: 0,
    gk: 1, rr: 0, sag: 0, // (30 Nov, step 37, Ats OK'd this hook) the tyre: grip factor (wear, air), extra rolling resistance and how far a soft tyre lets the corner sink; 1 / 0 / 0 = a full, fresh tyre = exactly the old handling
  }));

  const car = {
    P, world, wheels,
    px: 0, pz: 0, y: 1, vx: 0, vz: 0, vy: 0,
    yaw: 0, yawRate: 0, pitch: 0, pitchRate: 0, roll: 0, rollRate: 0,
    u: 0, w: 0, speed: 0, thr: 0, brk: 0, str: 0, delta: 0,
    gear: 1, shiftTimer: 0, rpm: 900, rpmW: 0, engineHealth: 1,
    // (2 Dec, step 49) mechanical faults (faults.js sets them in the rally; all 1 / 0 / 9 = no fault, the car exactly as before):
    // power x, brakes x, brake pull (+ = the right front brakes harder), gear-change time x, the highest gear that still works, lights out
    fault: { power: 1, brake: 1, pull: 0, shiftK: 1, topGear: 9, lights: false, list: [] },
    accLong: 0, accLat: 0, airborne: false, groundedCount: 4,
    dmg: { front: 0, rear: 0, left: 0, right: 0 }, pullSign: 1,
    parts: {}, events: [], dents: [], smoke: { amount: 0, dark: 0 },
    odometer: 0, lastImpact: 0,
    tumble: null, // (step 90) rolling over: the free body's state (rollover.js), else null
  };

  function reset(x, z, yaw) {
    car.px = x; car.pz = z; car.yaw = yaw;
    car.vx = car.vz = car.vy = 0; car.yawRate = car.pitchRate = car.rollRate = 0;
    car.pitch = car.roll = 0; car.thr = car.brk = car.str = 0; car.gear = 1; car.shiftTimer = 0;
    car.tumble = null; // (step 90)
    car.airT = 0; car.landT = 0; car.wallCD = 0; // (step 70: time in the air; the settling time after a big landing; a bank hit's cool-down)
    car.y = world.heightAt(x, z) + P.cgHeight + 0.02;
    for (const w of wheels) { w.omega = 0; w.hPrev = null; w.N = 0; }
    car.rpm = P.idle;
  }
  function repair() {
    car.dmg.front = car.dmg.rear = car.dmg.left = car.dmg.right = 0;
    car.engineHealth = 1; car.parts = {}; car.dents.length = 0; car.smoke.amount = 0; car.smoke.dark = 0;
    for (const w of wheels) w.dmg = 0;
    Object.assign(car.fault, { power: 1, brake: 1, pull: 0, shiftK: 1, topGear: 9, lights: false, list: [] }); // (step 49: F fixes the faults too)
    car.events.push({ type: 'repair' });
  }
  car.reset = reset;
  car.rightUp = () => rightUp(car); // (step 90: the spectators push a rolled car back onto its wheels)
  car.repair = repair;
  car.applyDamage = (...args) => applyDamage(...args); // exposed so traffic crashes use the same damage model (physics untouched)

  // ---------- damage ----------
  const PART_RULES = [
    ['lightL', 'front', 0.3], ['lightR', 'front', 0.3], ['glassF', 'front', 0.5], ['bumperF', 'front', 0.45],
    ['hood', 'front', 0.75], ['bumperR', 'rear', 0.45], ['trunk', 'rear', 0.75], ['glassR', 'rear', 0.55],
    ['mirrorL', 'left', 0.35], ['doorL', 'left', 0.65], ['mirrorR', 'right', 0.35], ['doorR', 'right', 0.65],
  ];
  function applyDamage(sev, lon, lat, nxL, nzL, speed) {
    const D = car.dmg, s = sev * P.damageScale;
    const wf = clamp((lon - 0.6) / 1.5, 0, 1), wr = clamp((-lon - 0.6) / 1.5, 0, 1);
    const wl = clamp((-lat - 0.2) / 0.7, 0, 1), wR = clamp((lat - 0.2) / 0.7, 0, 1);
    D.front = Math.min(1, D.front + s * wf);
    D.rear = Math.min(1, D.rear + s * wr);
    D.left = Math.min(1, D.left + s * wl);
    D.right = Math.min(1, D.right + s * wR);
    if (wf > 0.3 && s > 0.05) car.pullSign = lat >= 0 ? 1 : -1;
    for (const w of wheels) {
      const dd = Math.hypot(w.lon - lon, w.lat - lat);
      w.dmg = Math.min(1, w.dmg + s * Math.max(0, 1 - dd / 1.6) * 1.2);
    }
    car.engineHealth = Math.max(0.35, 1 - 0.65 * D.front);
    for (const [name, zone, th] of PART_RULES) {
      const st = car.parts[name] || 0;
      if (st < 2 && D[zone] >= th) {
        car.parts[name] = st + 1 > 1 && D[zone] >= th + 0.25 ? 2 : 1;
        if (car.parts[name] !== st) car.events.push({ type: 'part', name, state: car.parts[name], lon, lat });
      }
    }
    // a dent: where it hit (body space), how deep, and the direction it pushes the metal
    car.dents.push({ lon, lat, y: 0.35 + Math.random() * 0.45, depth: Math.min(0.55, 0.05 + s * 0.9), radius: 0.35 + s * 1.3, nx: nxL, nz: nzL });
    if (car.dents.length > 40) car.dents.shift();
  }

  // ---------- drivetrain helpers ----------
  // (2 Dec, step 46) an ACTIVE CENTRE DIFFERENTIAL, as rally cars have: the front share of the drive is awdFront (0.5) at low speed, where it
  // keeps the back from swinging round out of a hairpin on the throttle, and falls to awdFrontFast (0.45) at speed (awdFast[0] -> [1] m/s),
  // where more drive at the back lets the car turn on the throttle instead of running wide. awdFrontFast undefined = one fixed split, as before.
  const drivenFront = () => {
    if (P.drive === 'FWD') return 1; if (P.drive === 'RWD') return 0;
    if (P.awdFrontFast === undefined || P.awdFrontFast === null) return P.awdFront;
    const a = P.awdFast ? P.awdFast[0] : 12, b = P.awdFast ? P.awdFast[1] : 20, k = clamp((Math.abs(car.u) - a) / (b - a), 0, 1);
    return P.awdFront + (P.awdFrontFast - P.awdFront) * k * k * (3 - 2 * k);
  };

  const hAt = new Float32Array(4);
  let lastN = 0;

  car.step = function step(dt, inp) {
    if (car.tumble) { stepTumble(car, dt, applyDamage); return; } // (step 90: rolling over: a free body until it settles)
    const sinY = Math.sin(car.yaw), cosY = Math.cos(car.yaw);
    const fx_ = -sinY, fz_ = -cosY, rx_ = cosY, rz_ = -sinY;
    const m = P.mass + (P.extraMass || 0); // (step 37: + the spare wheels carried; 0 = exactly as before)
    const u = car.vx * fx_ + car.vz * fz_;
    const w = car.vx * rx_ + car.vz * rz_;
    car.u = u; car.w = w;
    car.speed = Math.hypot(car.vx, car.vz);
    const hsK = 1 - Math.exp(-((Math.abs(u) / P.steerSpeedRef) ** 2)); // 0 standing .. 1 fast

    // ----- pedals -----
    let thrT = 0, brkT = 0, wantRev = false;
    if (inp.up && inp.down) brkT = 1;
    else if (inp.down) { if (u > 1.5) brkT = 1; else { thrT = 1; wantRev = true; } }
    else if (inp.up) { if (u < -1.5) brkT = 1; else thrT = 1; }
    car.thr += clamp(thrT - car.thr, -dt * P.thrFall, dt * P.thrRise);
    car.brk += clamp(brkT - car.brk, -dt * P.brkFall, dt * P.brkRise);
    if (thrT > 0) {
      if (wantRev && car.gear !== -1) car.gear = -1;
      else if (!wantRev && car.gear === -1) { car.gear = 1; car.shiftTimer = 0.15; }
    }
    const steerT = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let rate = steerT === 0 ? P.steerReturn : P.steerRate * (1 + (P.steerRateHigh - 1) * hsK);
    if (steerT !== 0 && car.str !== 0 && Math.sign(steerT) !== Math.sign(car.str)) rate *= 1.7;
    car.str += clamp(steerT - car.str, -dt * rate, dt * rate);

    const sp = Math.abs(u);
    const dmax = P.steerMinAngle + (P.steerMaxAngle - P.steerMinAngle) * Math.exp(-((sp / P.steerSpeedRef) ** 2));
    let delta = car.str * dmax;
    if (P.steerAssist > 0 && u > 4) delta += clamp(Math.atan2(w, u) * P.steerAssist * 1.2, -0.3, 0.3);
    delta += 0.06 * (car.dmg.right - car.dmg.left) + 0.07 * car.dmg.front * car.pullSign;
    car.delta = delta;

    // ----- wheel contact and suspension -----
    let ng = 0, sumN = 0, sumNLon = 0, sumNLat = 0, wallHit = 0; // (step 70: how much faster than 45 deg the ground rose under a front wheel)
    for (let i = 0; i < 4; i++) {
      const W = wheels[i];
      const wx = car.px + W.lon * fx_ + W.lat * rx_;
      const wz = car.pz + W.lon * fz_ + W.lat * rz_;
      const surf = world.surfaceAt(wx, wz);
      const S = P.surf[surf];
      const h = world.heightAt(wx, wz) + S.rough * world.N.n2(wx * 0.9 + 17, wz * 0.9 - 5);
      const zc = car.y + W.lon * car.pitch + W.lat * car.roll;
      const comp = P.lfree + (W.front ? P.rideF || 0 : P.rideR || 0) - (zc - (h + P.wheelR - W.sag));
      if (W.hPrev === null) W.hPrev = h;
      let dh = (h - W.hPrev) / dt;
      // (step 70) THE GROUND RISES AT MOST AS STEEPLY AS 45 DEGREES UNDER A WHEEL: a bank face (a riverbed's far side, a canyon's lip) hit at
      // speed rose 50-80 m/s under the wheels, the dampers turned that into a kick and the car flew 45-90 m up. A ramp or a kicker (up to
      // 45 deg) launches as before; the rest of a steeper face is a hit on the front (wallHit, after the wheels). Gentle ground: untouched.
      const dhMax = Math.max(8, Math.hypot(car.vx, car.vz)); // (8 m/s: creeping over a kerb or a ditch edge is never a launch: untouched)
      if (dh > dhMax) { if (W.front) wallHit = Math.max(wallHit, dh - dhMax); dh = dhMax; }
      W.hPrev = h; W.h = h; W.surf = surf;
      const vcomp = -(car.vy + W.lon * car.pitchRate + W.lat * car.rollRate - dh);
      W.comp = comp; W.vcomp = vcomp; W.zc = zc;
      W.x = wx; W.z = wz;
      let F = 0;
      if (comp > 0) {
        const soft = 1 - 0.5 * W.dmg;
        // (step 70) for a moment after a big landing (car.landT) the dampers hold the rebound back and the bump stop gives back a quarter of
        // what it took (rubber, not a spring): before, a car that fell 20 m bounced 4 m up again. Otherwise exactly as before (x 1).
        const land = car.landT > 0;
        F = (W.front ? P.kF : P.kR) * soft * comp + (vcomp > 0 ? P.cBump * (land ? 1.6 : 1) : P.cReb * (land ? 3.5 : 1)) * soft * vcomp;
        if (comp > P.bumpStart) F += P.kBump * (comp - P.bumpStart) * (land && vcomp < 0 ? 0.25 : 1);
      }
      W.F = F;
    }
    for (const [i, j, k] of [[0, 1, P.arbF], [2, 3, P.arbR]]) {
      const wi = wheels[i], wj = wheels[j];
      if (wi.comp > 0 && wj.comp > 0) {
        // (2 Dec, step 39) rollDampBody 1: the roll damper works on the body's roll only (what it is for: the body settles instead of rocking).
        // At 0 (step 27-38) it also felt the road: every gravel ripple under one wheel pushed the wheel on the other side up off the ground,
        // and at 50-90 km/h on gravel a wheel was in the air 10-20 % of the time (2-13 % before step 27); an unloaded wheel locks under
        // braking or spins under power. Now 3 % at 54 km/h and 13 % at 90, as before step 27, with the step-27 lean kept.
        const dv = P.rollDampBody ? -(wi.lat - wj.lat) * car.rollRate : wi.vcomp - wj.vcomp;
        const t = k * (wi.comp - wj.comp) + (P.rollDamp || 0) * dv;
        wi.F += t; wj.F -= t;
      }
    }
    let slopeF = 0, slopeR = 0;
    for (let i = 0; i < 4; i++) {
      const W = wheels[i];
      W.N = W.comp > 0 && W.F > 0 ? W.F : 0;
      W.grounded = W.N > 0;
      if (W.grounded) ng++;
      sumN += W.N; sumNLon += W.N * W.lon; sumNLat += W.N * W.lat;
      hAt[i] = W.h;
    }
    slopeF = ((hAt[0] + hAt[1]) / 2 - (hAt[2] + hAt[3]) / 2) / P.wheelbase;
    slopeR = ((hAt[1] + hAt[3]) / 2 - (hAt[0] + hAt[2]) / 2) / P.track;
    car.groundedCount = ng;
    car.airborne = ng === 0;
    // (step 70) a bank face too steep to drive up: a hit on the front (once per face): the car loses speed into it and takes the damage
    if (car.wallCD > 0) car.wallCD -= dt;
    if (wallHit > 4 && !(car.wallCD > 0)) {
      const sp = Math.hypot(car.vx, car.vz), vi = Math.min(sp, wallHit * 0.6), sev = clamp((0.5 * m * vi * vi) / P.impactEnergyFull, 0, 1);
      if (sp > 1) { const k = Math.max(0.15, 1 - (vi / sp) * 0.75); car.vx *= k; car.vz *= k; }
      car.wallCD = 0.4;
      if (sev > 0.02) { applyDamage(sev, 2, 0, 0, -1, vi); car.lastImpact = vi; car.events.push({ type: 'impact', speed: vi, lon: 2, lat: 0, kind: 6, bank: true, sev }); }
    }

    // ----- drivetrain -----
    const R = P.wheelR;
    const frontShare = drivenFront();
    const nDriven = P.drive === 'AWD' ? 4 : 2;
    let wMean = 0, wCount = 0;
    for (let i = 0; i < 4; i++) {
      const drivenI = P.drive === 'AWD' || (P.drive === 'FWD' ? wheels[i].front : !wheels[i].front);
      if (drivenI && !(inp.hand && !wheels[i].front && P.drive === 'AWD')) { wMean += Math.abs(wheels[i].omega); wCount++; }
    }
    wMean = wCount ? wMean / wCount : 0;
    const gearRatio = car.gear > 0 ? P.gears[car.gear - 1] : car.gear < 0 ? P.reverseRatio : 0;
    const total = gearRatio * P.finalDrive;
    const rpmW = wMean * total * (30 / Math.PI);
    car.rpmW = rpmW;
    const rpm = Math.max(rpmW, P.idle + (P.launchRpm - P.idle) * car.thr * (1 - Math.min(1, rpmW / P.launchRpm)));
    car.rpm += (rpm - car.rpm) * Math.min(1, dt * 18);
    // automatic gearbox
    if (car.shiftTimer > 0) car.shiftTimer -= dt;
    else if (car.gear > 0) {
      const down = 2100 + 1100 * car.thr;
      if (rpmW > 6300 && car.gear < Math.min(P.gears.length, car.fault.topGear)) { car.gear++; car.shiftTimer = P.shiftTime * car.fault.shiftK; }
      else if ((car.gear > 1 && rpmW < down) || car.gear > car.fault.topGear) { car.gear--; car.shiftTimer = P.shiftTime * 0.6 * car.fault.shiftK; }
    }
    let Te = 0;
    if (car.shiftTimer <= 0 || car.gear < 0) {
      const lim = clamp((P.redline + 200 - rpm) / 200, 0, 1);
      Te = torqueCurve(rpm) * P.engineScale * car.thr * lim * car.engineHealth * car.fault.power;
      Te -= (1 - car.thr) * P.engineBrake * (rpm / P.redline) * Math.min(1, rpmW / 1000);
    }
    const Twheels = Te * total * P.driveEff * (car.gear < 0 ? -1 : 1);
    const tw = [0, 0, 0, 0];
    if (frontShare > 0) { tw[0] = tw[1] = (Twheels * frontShare) / 2; }
    if (frontShare < 1) { tw[2] = tw[3] = (Twheels * (1 - frontShare)) / 2; }
    for (const [i, j, share] of [[0, 1, frontShare], [2, 3, 1 - frontShare]]) {
      if (share <= 0) continue;
      const td = clamp(P.diffLock * (wheels[i].omega - wheels[j].omega), -P.diffLockMax, P.diffLockMax);
      tw[i] -= td; tw[j] += td;
    }
    const drivenInertia = (P.engineI * total * total) / nDriven;

    // ----- tyre forces -----
    const holdBrake = car.speed < 1.0 && car.thr < 0.02 && car.brk < 0.02 && !inp.up && !inp.down;
    // (2 Dec, step 39) a load-sensing brake valve, as old cars like the Volvo 240 had: under braking the weight goes onto the front wheels,
    // so the rear brakes get less pressure in the same proportion as the rear wheels lose load. Without it the rear wheels locked first
    // (62 % front bias, but 75-80 % of the weight on the front at full braking), a locked rear tyre has almost no side grip, and braking in
    // a bend turned the car round on tarmac and sent it sideways on gravel. brakeValve 0 = as before; the handbrake is not affected.
    const rearShare = P.wheelbase > 0 ? P.cgToFront / P.wheelbase : 0.42;
    const valveK = P.brakeValve > 0 && car.brk > 0 && sumN > 0 ? 1 - P.brakeValve * (1 - clamp((wheels[2].N + wheels[3].N) / (sumN * rearShare), 0.2, 1)) : 1;
    let sumFu = 0, sumFw = 0, torqueYaw = 0;
    for (let i = 0; i < 4; i++) {
      const W = wheels[i];
      const S = P.surf[W.surf];
      const uw = u + car.yawRate * W.lat;
      const ww = w - car.yawRate * W.lon;
      const st = W.front ? delta : 0;
      const cs = Math.cos(st), sn = Math.sin(st);
      const vxw = uw * cs + ww * sn, vyw = -uw * sn + ww * cs;
      W.steer = st;
      const isDriven = P.drive === 'AWD' || (P.drive === 'FWD' ? W.front : !W.front);
      const I = P.wheelI + (isDriven ? drivenInertia : 0);
      const grip = P.grip * (1 + P.hsGrip * hsK) * (1 - 0.35 * W.dmg * 0.5) * W.gk;
      let Tb = 0;
      if (car.brk > 0) Tb = P.brakeTorque * car.brk * (W.front ? P.brakeBias / 2 : ((1 - P.brakeBias) / 2) * valveK);
      if (Tb > 0 && (car.fault.brake !== 1 || car.fault.pull)) Tb *= car.fault.brake * (W.front ? 1 + car.fault.pull * (W.lat > 0 ? 1 : -1) : 1); // (step 49: a brake fault)
      if (inp.hand && !W.front) Tb += P.handbrakeTorque / 2;
      if (holdBrake) Tb += 1800; // keeps the car put when nobody is touching the pedals
      if (P.abs && car.brk > 0 && W.N > 0) {
        const kap = (W.omega * R - vxw) / Math.max(Math.abs(vxw), 2);
        // (2 Dec, step 47) CORNERING ABS (absCorner 1): the slip the brake may take is what is left of the tyre once it is turning: a tyre
        // already sliding sideways is let roll, so it keeps its side grip (turning and braking together no longer slides the car); straight
        // on it is the old limit. absCorner 0 = the old ABS (only how fast the wheel turns).
        let ka = S.kp * 1.3;
        if (P.absCorner) { const ny = vyw / Math.max(Math.abs(vxw), 2) / S.ap; ka = S.kp * Math.max(0.15, Math.sqrt(Math.max(0, 1.3 * 1.3 - P.absCorner * ny * ny))); }
        if (kap < -ka) Tb *= clamp(1 - (-kap - ka) / 0.08, 0, 1);
      }
      let omega = W.omega;
      const trr = S.crr * W.N * R * clamp(omega / 1.5, -1, 1) + 0.03 * W.dmg * W.N * R * clamp(omega / 1.5, -1, 1) + W.rr * W.N * R * clamp(omega / 1.5, -1, 1);
      if (W.N > 0) {
        tireForce(S, W.N, vxw, vyw, omega * R, grip);
        const fx0 = tireOut.fx;
        tireForce(S, W.N, vxw, vyw, (omega + 0.6) * R, grip);
        const dFx = (tireOut.fx - fx0) / 0.6;
        const alpha = dt / I;
        omega += (alpha * (tw[i] - R * fx0 - trr)) / (1 + alpha * R * Math.max(0, dFx));
      } else {
        omega += (dt / I) * (tw[i] - trr);
      }
      if (Tb > 0) {
        const dw = (Tb * dt) / I;
        omega = Math.abs(omega) <= dw ? 0 : omega - Math.sign(omega) * dw;
      }
      W.omega = omega;
      W.spin += omega * dt;
      if (W.N > 0) {
        tireForce(S, W.N, vxw, vyw, omega * R, grip);
        const D = Math.max(Math.abs(vxw), 2);
        W.slipLong = (omega * R - vxw) / D; W.slipLat = vyw / D; W.slip = tireOut.s;
        const fxw = tireOut.fx, fyw = tireOut.fy;
        W.fx = fxw; W.fy = fyw;
        const Fu = fxw * cs - fyw * sn, Fw = fxw * sn + fyw * cs;
        sumFu += Fu; sumFw += Fw;
        torqueYaw += -W.lon * Fw + W.lat * Fu;
      } else { W.slip = 0; W.slipLong = 0; W.slipLat = 0; W.fx = W.fy = 0; }
    }

    // ----- body forces -----
    const gfrac = ng / 4;
    const Fu_g = -m * G * slopeF * gfrac, Fw_g = -m * G * slopeR * gfrac;
    const spd = car.speed;
    const dragK = 0.5 * P.rho * P.cdA * spd * (1 + 0.8 * (car.dmg.front + car.dmg.rear) * 0.5);
    const ax = ((sumFu + Fu_g) * fx_ + (sumFw + Fw_g) * rx_ - dragK * car.vx) / m;
    const az = ((sumFu + Fu_g) * fz_ + (sumFw + Fw_g) * rz_ - dragK * car.vz) / m;
    car.accLong = (sumFu + Fu_g) / m; car.accLat = (sumFw + Fw_g) / m;
    car.vx += ax * dt; car.vz += az * dt;
    car.yawRate += (torqueYaw / P.inertiaYaw) * dt;
    car.yawRate *= 1 - (0.15 + P.yawDamp * hsK) * dt; // a little aerodynamic and tyre-scrub damping (more at speed if asked)
    // (2 Dec, step 47) SLIDE CATCH (slideDamp): only when the car is already sideways beyond slideFrom (12.6 deg; a controlled drift below it is left alone) AND still rotating further into the slide,
    // that rotation is damped, like a driver catching it with the throttle and the wheel; grip turning (small slide angles) is not touched
    if (P.slideDamp > 0 && u > 5) { const bt = Math.atan2(w, u); if (bt * car.yawRate > 0) car.yawRate *= 1 - P.slideDamp * clamp((Math.abs(bt) - (P.slideFrom || 0.22)) / 0.35, 0, 1) * dt; }
    car.yaw += car.yawRate * dt;
    car.px += car.vx * dt; car.pz += car.vz * dt;

    // vertical, pitch, roll
    car.vy += ((sumN - m * G) / m) * dt;
    car.y += car.vy * dt;
    // (4 Dec, step 70, Ats: 'after flying high it falls to the ground and bounces back up like on a trampoline, and keeps bouncing, with
    // not much damage') LANDINGS. (1) THE FLOOR: past the suspension's travel (+ 8 cm of tyre) the body is on the ground: it stops there
    // (a 6 % bounce), it is lifted out instead of sinking up to 1.7 m in, and the suspension settles (landT). Before, the springs and the
    // bump stops took the whole fall and gave it back. (2) THE DAMAGE of a landing from the speed it came down at: the suspension takes
    // the first 5 m/s; then like a crash (a 3 m drop a scratch, 20 m about half a wreck, 50 m+ a wreck), at the end that hit first, and the
    // suspension of every wheel. Normal driving and small jumps (under ~1.5 m) are not touched.
    if (ng === 0) car.airT += dt;
    else {
      if (car.airT > 0.3) {
        const uF = car.vx * fx_ + car.vz * fz_, vL = Math.max(0, slopeF * uF - car.vy), sev = // (how fast it comes down onto the ground's slope: a downhill landing is soft, like a ski jump)
          clamp((0.5 * m * Math.max(0, vL - 5) ** 2 * 1.25) / P.impactEnergyFull, 0, 1);
        if (vL > 6.5) car.landT = 0.8; // (from a ~2 m drop up: the small jumps land exactly as before)
        if (sev > 0.02) {
          const lon = car.pitch < -0.12 ? 2 : car.pitch > 0.12 ? -2 : 0;
          if (lon) applyDamage(sev, lon, 0, 0, 0, vL); else { applyDamage(sev * 0.8, 1.9, 0, 0, 0, vL); applyDamage(sev * 0.8, -1.9, 0, 0, 0, vL); }
          for (const w of wheels) w.dmg = Math.min(1, w.dmg + sev * 0.45);
          car.lastImpact = vL;
          car.events.push({ type: 'impact', speed: vL, lon, lat: 0, kind: 5, land: true, sev });
        }
      }
      car.airT = 0;
    }
    if (car.landT > 0) car.landT -= dt;
    { let deep = 0; // (the body is on the ground when BOTH wheels of an axle are past their travel; one wheel on a rock is the bump stop's job)
      for (const [i, j] of [[0, 1], [2, 3]]) { const lim = P.lfree + (i === 0 ? P.rideF || 0 : P.rideR || 0) + 0.08, o = Math.min(wheels[i].comp, wheels[j].comp) - lim; if (o > deep) deep = o; }
      if (deep > 0) { car.y += deep; if (car.vy < 0) car.vy *= -0.06; car.pitchRate *= 0.5; car.rollRate *= 0.5; car.landT = Math.max(car.landT, 0.5); } }
    const pitchAcc = (sumNLon + sumFu * P.cgHeight) / P.inertiaPitch;
    // (15 Nov, asked for by Ats) in a fast bend on a grippy road the car lifted both inner wheels and rode along on the outer two,
    // balanced there. Now the part of the cornering force that tips the body is capped at rollCap (0.8) of what it takes to lift the
    // inner wheels, so they stay on the ground. The forces that move the car along the road are not touched. Below the cap (about
    // 1.1 g sideways with the standard car) every number is the same as before, to the last bit.
    const tipMax = P.rollCap * m * G * hw, tipRaw = sumFw * P.cgHeight, tip = tipRaw > tipMax ? tipMax : tipRaw < -tipMax ? -tipMax : tipRaw;
    const rollAcc = (sumNLat + tip) / P.inertiaRoll;
    car.pitchRate += pitchAcc * dt; car.rollRate += rollAcc * dt;
    if (ng === 0) { car.pitchRate *= 1 - 0.3 * dt; car.rollRate *= 1 - 0.5 * dt; }
    // (28 Nov, step 27) the body's pitch and roll stops are solid: at the stop the speed into it is taken away. Before, it kept building up
    // while the body sat at the stop, so the car stayed pinned there (on two wheels at 34 degrees of lean) until that speed had unwound
    const pn = car.pitch + car.pitchRate * dt, rn = car.roll + car.rollRate * dt;
    if (P.rollOver > 0) car.vRec = Math.max(car.speed, (car.vRec || 0) - 12 * dt); // (step 90: the speed a moment ago, falling 12 m/s a second)
    // (step 90) unless it reaches the stop turning hard enough to go over (rollover.js tipsOver; P.rollOver 0 = never, as before)
    const goes = P.rollOver > 0 && ((Math.abs(rn) > 0.6 && rn * car.rollRate > 0 && tipsOver(P, m, 'roll', car.rollRate, ng === 0, car.vRec, ng === 0 ? undefined : rn - groundTilt(car, 'roll'))) || (Math.abs(pn) > 0.6 && pn * car.pitchRate > 0 && tipsOver(P, m, 'pitch', car.pitchRate, ng === 0, car.vRec, ng === 0 ? undefined : pn - groundTilt(car, 'pitch')))); // (step 99: on the ground, the lean against the ground under it)
    car.pitch = clamp(pn, -0.6, 0.6); if (!goes && pn !== car.pitch && pn * car.pitchRate > 0) car.pitchRate = 0;
    car.roll = clamp(rn, -0.6, 0.6); if (!goes && rn !== car.roll && rn * car.rollRate > 0) car.rollRate = 0;
    car.odometer += spd * dt;

    // wheel render positions
    for (const Wl of wheels) {
      const l = Wl.zc - (Wl.h + R);
      const lfw = P.lfree + (Wl.front ? P.rideF || 0 : P.rideR || 0), hang = Math.min(lfw - Wl.comp, lfw + 0.1);
      Wl.y = Wl.zc - (Wl.comp > 0 ? hang : lfw + 0.1) + (Wl.comp > 0 ? 0 : 0);
      if (l < 0) Wl.y = Wl.h + R;
    }

    // ----- collisions -----
    const bodyR = P.bodyR;
    for (const lc of [P.bodyReach, 0, -P.bodyReach]) {
      const cx = car.px + lc * fx_, cz = car.pz + lc * fz_;
      const hit = world.collideCircle(cx, cz, bodyR, car.y - 0.35); // (step 59: the body's bottom: a car in the air passes over what is lower)
      if (!hit) continue;
      const nx = hit.nx, nz = hit.nz;
      car.px += nx * hit.pen * 0.95; car.pz += nz * hit.pen * 0.95;
      const relx = cx - nx * bodyR - car.px, relz = cz - nz * bodyR - car.pz;
      const vcx = car.vx + car.yawRate * relz, vcz = car.vz - car.yawRate * relx;
      const vn = vcx * nx + vcz * nz;
      if (vn < 0) {
        const e = hit.kind === 1 ? 0.1 : 0.25;
        const rn = relz * nx - relx * nz;
        const j = (-(1 + e) * vn) / (1 / m + (rn * rn) / P.inertiaYaw);
        car.vx += (j * nx) / m; car.vz += (j * nz) / m; car.yawRate += (rn * j) / P.inertiaYaw;
        // (step 90) a boulder lower than the centre of mass hit sideways pushes below it: the body is tripped into a roll (rollover.js
        // decides at the stop whether it goes over). Trees, posts, walls push at about that height: no roll, as before.
        if (P.rollOver > 0 && hit.rock) car.rollRate += (j * (nx * rx_ + nz * rz_) * (P.cgHeight - Math.min(P.cgHeight, 0.7 * hit.rock))) / P.inertiaRoll;
        const tx2 = -nz, tz2 = nx;
        const vt = vcx * tx2 + vcz * tz2;
        const rt = relz * tx2 - relx * tz2;
        const jt = clamp(-vt / (1 / m + (rt * rt) / P.inertiaYaw), -0.35 * j, 0.35 * j);
        car.vx += (jt * tx2) / m; car.vz += (jt * tz2) / m; car.yawRate += (rt * jt) / P.inertiaYaw;
        const speed = -vn;
        if (speed > 1.2) {
          const lonN = -nx * fx_ - nz * fz_, latN = -nx * rx_ - nz * rz_;
          const lon = lc + bodyR * lonN, lat = clamp(bodyR * latN, -0.95, 0.95);
          const sev = clamp((0.5 * m * speed * speed) / P.impactEnergyFull, 0, 1);
          applyDamage(sev, lon, lat, lonN, latN, speed);
          car.lastImpact = speed;
          car.events.push({ type: 'impact', speed, lon, lat, kind: hit.kind, sev });
          car.vy += Math.min(2.5, speed * 0.05);
        }
      }
    }

    if (goes) startTumble(car); // (step 90: from the next step on the car is a free body)

    // smoke from a damaged engine bay
    const df = car.dmg.front;
    car.smoke.amount = df > 0.4 ? Math.min(1, (df - 0.4) * 2.2) : 0;
    car.smoke.dark = df > 0.75 ? Math.min(1, (df - 0.75) * 4) : 0;
  };

  reset(world.spawn.x, world.spawn.z, world.spawn.yaw);
  return car;
}

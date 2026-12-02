// (step 39) a tidy scripted driver on a REAL stage road: pure pursuit that steers along the way the car is moving (counter-steer in a
// slide), speeds from the bends ahead for a chosen sideways budget in g, braking in time. It drives the first `km` of a stage and reports
// whether the car stayed on the road (wheels within the edge + 1 m), the worst slide angle and the time. Raising the budget until it goes
// off = how much grip the car really has on that road.  node test/limit39.mjs [stage 0-3] [km] [carModule]
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { WEATHER } from '../src/tire.js';

export function lap(createCar, W, budget, km, opts = {}) {
  const R = W.road, M = R.rx.length, DS = W.DS, i0 = opts.i0 || 20;
  const car = createCar(W); if (opts.setup) opts.setup(car);
  car.reset(R.rx[i0], R.rz[i0], Math.atan2(-R.tx[i0], -R.tz[i0]));
  const dt = 1 / 240, G = 9.81, end = Math.min(M - 80, i0 + Math.round((km * 1000) / DS));
  const curv = new Float32Array(M);
  const curvS = new Float32Array(M);
  for (let i = 2; i < M - 2; i++) { const a = R.tx[i - 2], b = R.tz[i - 2], c = R.tx[i + 2], d = R.tz[i + 2]; curvS[i] = (a * d - b * c) / (4 * DS); curv[i] = Math.abs(curvS[i]); }
  let cteS = 0, cteN = 0, idx = i0, off = 0, offMax = 0, betaMax = 0, t = 0, betaSum = 0, betaN = 0, gMax = 0;
  for (let k = 0; k < 240 * 600; k++) {
    let best = 1e18; for (let j = Math.max(0, idx - 4); j < Math.min(M, idx + 30); j++) { const dd = (R.rx[j] - car.px) ** 2 + (R.rz[j] - car.pz) ** 2; if (dd < best) { best = dd; idx = j; } }
    if (idx >= end) break;
    const dist = Math.sqrt(best);
    if (dist > W.halfW + 1) { off += dt; offMax = Math.max(offMax, dist - W.halfW); if (dist > W.halfW + 6) break; }
    const v = car.speed, sp = Math.abs(car.u), P = car.P;
    // speed: the slowest allowed over the next 120 m, each bend's speed plus what braking at 0.4 g gives back
    let vt = 45;
    for (let j = idx; j < Math.min(M - 2, idx + Math.round(120 / DS)); j++) {
      const vc = Math.sqrt((budget * G) / Math.max(curv[j], 1e-4)), dd = (j - idx) * DS;
      vt = Math.min(vt, Math.sqrt(vc * vc + 2 * (opts.decel || 0.4) * G * dd));
    }
    // steering (Stanley): the path's heading a little ahead minus the way the car is MOVING (so a slide is caught), the bend itself, and
    // the distance off the centre line
    const ja = Math.min(M - 2, idx + Math.max(1, Math.round((0.12 * v) / DS))), ks = curvS[ja];
    const beta = Math.atan2(car.w, Math.max(2, sp)), mv = car.yaw - beta; // direction of motion as a yaw
    const pathYaw = Math.atan2(-R.tx[ja], -R.tz[ja]);
    let he = pathYaw - mv; he = Math.atan2(Math.sin(he), Math.cos(he));
    const rxv = Math.cos(car.yaw), rzv = -Math.sin(car.yaw); // car's right
    const ex = car.px - R.rx[idx], ez = car.pz - R.rz[idx], nxr = R.tz[idx], nzr = -R.tx[idx]; // (tz, -tx) = right of travel
    const cte = ex * nxr + ez * nzr; // + = right of the centre line
    const S1 = -1, S2 = opts.s2 ?? 1, S3 = 1; cteS += Math.abs(cte); cteN++;
    const delta = S1 * he + S2 * Math.atan(P.wheelbase * ks) + S3 * Math.atan((1.2 * cte) / Math.max(4, v));
    const dmax = P.steerMinAngle + (P.steerMaxAngle - P.steerMinAngle) * Math.exp(-((sp / P.steerSpeedRef) ** 2));
    const want = Math.max(-1, Math.min(1, delta / dmax));
    const keys = { up: v < vt - 0.5, down: v > vt + 1.5, left: car.str > want + 0.02, right: car.str < want - 0.02, hand: false };
    car.step(dt, keys); t += dt;
    if (v > 8) { const b = Math.abs(beta) * 57.3; betaMax = Math.max(betaMax, b); betaSum += b; betaN++; gMax = Math.max(gMax, Math.abs(car.accLat) / G); }
  }
  return { done: idx >= end, km: +(((idx - i0) * DS) / 1000).toFixed(2), time: +t.toFixed(1), offSecs: +off.toFixed(2), offMax: +offMax.toFixed(1), betaMax: +betaMax.toFixed(1), betaMean: +(betaSum / Math.max(1, betaN)).toFixed(2), cteMean: +(cteS / Math.max(1, cteN)).toFixed(2) };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const [st = '0', km = '2', mod = '../src/car.js'] = process.argv.slice(2);
  const { createCar } = await import(mod);
  WEATHER.wet = 0; WEATHER.gk = null;
  const W = createWorld(11, { stage: STAGES[Number(st)] });
  for (const b of [0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8]) console.log('budget ' + b + ' g', JSON.stringify(lap(createCar, W, b, Number(km))));
}

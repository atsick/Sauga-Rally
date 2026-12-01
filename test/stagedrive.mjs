// (28 Nov, step 25) a scripted keyboard driver at the limit along a real stage (no rendering): how often and how long the car runs on two
// wheels, how far it leans, and the stage time. node test/stagedrive.mjs [stage 0-3] [secs] [carModule]
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
const [st = '0', secs = '200', mod = '../src/car.js', push = '1'] = process.argv.slice(2);
const { createCar } = await import(mod);
const W = createWorld(11, { stage: STAGES[Number(st)] }), R = W.road, M = R.rx.length, DS = W.DS;
const car = createCar(W); const i0 = 20;
for (const k of ['arbF', 'arbR', 'rollCap', 'cBump', 'cReb', 'rollRight']) if (process.env[k] !== undefined) car.P[k] = Number(process.env[k]); // (variants to compare)
car.reset(R.rx[i0], R.rz[i0], Math.atan2(-R.tx[i0], -R.tz[i0]));
const dt = 1 / 240, N = Math.round(Number(secs) / dt);
let pinned = 0, pinEp = 0, pinNow = 0, pinMax = 0, idx = i0, two = 0, twoSame = 0, ep = 0, inEp = false, maxRoll = 0, rollHist = [0, 0, 0, 0, 0, 0], fast = 0, steerS = 0, offRoad = 0, maxLiftT = 0, liftT = 0;
const curvAt = (i) => { const a = Math.max(1, Math.min(M - 2, i)); const t1x = R.tx[a - 1], t1z = R.tz[a - 1], t2x = R.tx[a + 1], t2z = R.tz[a + 1]; return Math.abs(t1x * t2z - t1z * t2x) / (2 * DS); };
let steer = 0;
for (let k = 0; k < N; k++) {
  // nearest road sample, searched forward
  let best = 1e9; for (let j = Math.max(0, idx - 5); j < Math.min(M, idx + 40); j++) { const d = (R.rx[j] - car.px) ** 2 + (R.rz[j] - car.pz) ** 2; if (d < best) { best = d; idx = j; } }
  if (idx >= M - 60) break;
  const v = Math.hypot(car.vx, car.vz);
  const la = Math.min(M - 1, idx + Math.round((6 + 0.45 * v) / DS));
  const dx = R.rx[la] - car.px, dz = R.rz[la] - car.pz;
  const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw);
  const cross = fx * dz - fz * dx; // > 0: target to the left?
  const e = Math.atan2(cross, fx * dx + fz * dz);
  if (k % 6 === 0) steer = e > 0.03 ? 1 : e < -0.03 ? -1 : 0;
  let kmax = 0; for (let j = idx; j < Math.min(M - 1, idx + Math.round((20 + v * 2.2) / DS)); j++) kmax = Math.max(kmax, curvAt(j));
  const surf = W.surfaceAt(car.px, car.pz), mu = surf === 0 ? 1.05 : 0.78;
  const vt = Math.min(48, Math.sqrt(mu * 9.81 * Number(push) / Math.max(kmax, 1e-4)));
  const keys = { up: v < vt, down: v > vt + 2.5, left: steer < 0, right: steer > 0 };
  car.step(dt, keys);
  if (best > (W.halfW + 1) ** 2) offRoad++;
  if (Math.abs(car.roll) > 0.59) { pinned++; pinNow += dt; if (pinNow === dt) pinEp++; pinMax = Math.max(pinMax, pinNow); if (process.env.PINLOG && Math.abs(pinNow - 1) < dt / 2) console.error('PIN', JSON.stringify({ s: +(idx * DS).toFixed(0), off: +Math.sqrt(best).toFixed(1), v: +v.toFixed(1), roll: +car.roll.toFixed(2), rr: +car.rollRate.toFixed(2), comp: car.wheels.map((w) => +w.comp.toFixed(2)), h: car.wheels.map((w) => +(w.h - car.y).toFixed(2)), surf: car.wheels.map((w) => w.surf) })); } else pinNow = 0;
  const g = car.wheels.map((w) => w.comp > 0);
  const ng = g.filter(Boolean).length; const r = Math.abs(car.roll) * 57.3; maxRoll = Math.max(maxRoll, r);
  if (v > 15) { fast++; rollHist[Math.min(5, Math.floor(r / 2))]++; }
  const sameSideLift = (!g[0] && !g[2] && g[1] && g[3]) || (!g[1] && !g[3] && g[0] && g[2]);
  if (v > 15 && ng <= 2) { two++; if (sameSideLift) twoSame++; liftT += dt; if (!inEp) { ep++; inEp = true; } } else { if (inEp) { maxLiftT = Math.max(maxLiftT, liftT); } inEp = false; liftT = 0; }
}
console.log(JSON.stringify({ stage: st, reachedKm: +(idx * DS / 1000).toFixed(2), time: +(N * dt).toFixed(0), fastSecs: +(fast * dt).toFixed(1), twoWheelSecs: +(two * dt).toFixed(2), sameSideSecs: +(twoSame * dt).toFixed(2), episodes: ep, longestLift: +maxLiftT.toFixed(2), maxLeanDeg: +maxRoll.toFixed(1), leanHist2deg: rollHist.map((x) => +(x * dt).toFixed(1)), offRoadSecs: +(offRoad * dt).toFixed(1), atRollStopSecs: +(pinned * dt).toFixed(2), rollStopEpisodes: pinEp, longestAtStop: +pinMax.toFixed(2) }));

// (step 37) what the spare wheels cost, and how far the tyres wear, on each stage (node, no rendering). A steady scripted driver follows
// the road (pure pursuit) at a speed profile: 88 % of the ideal run's corner and braking speeds (rivals.js idealProfile), full throttle
// below it. The same drive with 0 / 1 / 2 spares (car.P.extraMass) -> stage time; and the tyre wear at the finish (tyres.js, no punctures).
// node test/sparetime.mjs [stages 0,1,2,3] [pace 0.88]
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { createCar } from '../src/car.js';
import { createTyres, TYRE } from '../src/tyres.js';
import { idealProfile } from '../src/rivals.js';
const [stArg = '0,1,2,3', paceArg = '0.88'] = process.argv.slice(2);
const pace = Number(paceArg), dt = 1 / 240, out = [];
for (const st of stArg.split(',').map(Number)) {
  const W = createWorld(11, { stage: STAGES[st] }), R = W.road, M = R.rx.length, DS = W.DS, S0 = W.stage.startS || 0, F = W.stage.finishS;
  const prof = idealProfile(W, S0, F), vAt = (s) => { const k = Math.max(0, Math.min(prof.n - 2, Math.floor(s / DS - prof.i0))); return DS / Math.max(0.02, prof.cum[k + 1] - prof.cum[k]); };
  const row = { st: STAGES[st].short, km: +((F - S0) / 1000).toFixed(2) };
  for (const n of [0, 1, 2]) {
    const car = createCar(W), ty = createTyres(car, { rnd: () => 0.999999 }); ty.setSpares(n);
    const i0 = Math.round(S0 / DS) + 2; car.reset(R.rx[i0], R.rz[i0], Math.atan2(-R.tx[i0], -R.tz[i0]));
    let ri = i0, t = 0, hits = 0, off = 0;
    for (let k = 0; k < 240 * 900; k++) {
      let best = 1e18; for (let j = Math.max(0, ri - 4); j <= Math.min(M - 1, ri + 16); j++) { const d = (R.rx[j] - car.px) ** 2 + (R.rz[j] - car.pz) ** 2; if (d < best) { best = d; ri = j; } }
      if (ri * DS >= F) break;
      const v = car.speed, L = Math.max(6, Math.min(26, 5 + 0.45 * v)), j = Math.min(M - 1, ri + Math.round(L / DS));
      const beta = Math.atan2(car.w, Math.max(2, Math.abs(car.u))), sV = Math.sin(car.yaw - beta), cV = Math.cos(car.yaw - beta);
      const dx = R.rx[j] - car.px, dz = R.rz[j] - car.pz, lat = dx * cV - dz * sV;
      const P = car.P, dmax = P.steerMinAngle + (P.steerMaxAngle - P.steerMinAngle) * Math.exp(-((Math.abs(car.u) / P.steerSpeedRef) ** 2));
      const want = Math.max(-1, Math.min(1, (Math.atan((2 * P.wheelbase * lat) / Math.max(25, dx * dx + dz * dz)) + beta) / dmax));
      let vt = 1e9; for (let q = 0; q < 40; q++) vt = Math.min(vt, Math.sqrt((pace * vAt(ri * DS + q * DS)) ** 2 + 2 * 4 * q * DS));
      const keys = { left: car.str > want + 0.004, right: car.str < want - 0.004, up: v < vt - 0.3, down: false, hand: false };
      if (v > vt + 1.5) keys.up = keys.down = true;
      car.step(dt, keys); ty.step(dt, true); t += dt;
      for (const e of car.events) if (e.type === 'impact') hits++; car.events.length = 0;
      if (best > (W.halfW + 1) ** 2) off += dt;
    }
    row['t' + n] = +t.toFixed(1); if (n === 0) { row.wear = +ty.avgWear().toFixed(2); row.gripLossPct = +(100 * (1 - ty.gripNow())).toFixed(1); row.hits = hits; row.offRoadS = +off.toFixed(1); }
  }
  row.perSpare = +((row.t2 - row.t0) / 2).toFixed(1);
  out.push(row); console.log(JSON.stringify(row));
}

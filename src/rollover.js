// (19 Dec, step 90, Ats: 'do rollovers, as natural as you can: as with real cars they wouldn't roll over easily, it has to be something
// significant and huge to make it roll') ROLLOVERS. Rally game only (car.P.rollOver > 0; the open world keeps 0 = the car as before).
// The normal car (car.js) keeps its body roll and pitch within +-0.6 rad (34 deg) on its springs. When the body reaches that stop still
// rotating, car.js asks tipsOver(): on the ground the rotation must carry the car's centre of mass up over the edge of its wheels (the
// energy real physics asks for, times P.rollOver as a margin, and only after a speed of P.rollMinV); in the air the car must still be turning fast (P.rollAirW). Steady
// cornering never gets there: car.js caps the tyres' tipping moment (rollCap), so only a trip does it: a wheel dug into a ditch or
// thrown up a bank, a low boulder hit sideways, a crooked landing. Then the car is a free rigid body (startTumble / stepTumble): 16
// contact points on the tyres, bumpers, shoulders and roof, each a stiff spring-damper with friction against the ground, gravity,
// the body's own inertia. It rolls, slides and settles on its wheels (it drives on), its side or its roof (then main.js has the
// spectators push it back: rightUp). Every hard touch of the body on the ground dents it (applyDamage, as a crash).
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// q = [w, x, y, z]; body frame: x right, y up, z back (as the car mesh: forward is -z)
function rot(q, v, out) { // q v q*
  const [w, x, y, z] = q, vx = v[0], vy = v[1], vz = v[2];
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  out[0] = vx + w * tx + y * tz - z * ty; out[1] = vy + w * ty + z * tx - x * tz; out[2] = vz + w * tz + x * ty - y * tx; return out;
}
function rotInv(q, v, out) { return rot([q[0], -q[1], -q[2], -q[3]], v, out); }
function mul(a, b) {
  return [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
}
export function fromEuler(yaw, pitch, roll) { // three.js order 'YXZ' (car.yaw, car.pitch, car.roll)
  return mul(mul([Math.cos(yaw / 2), 0, Math.sin(yaw / 2), 0], [Math.cos(pitch / 2), Math.sin(pitch / 2), 0, 0]), [Math.cos(roll / 2), 0, 0, Math.sin(roll / 2)]);
}
export function toEuler(q, out) { // -> { yaw, pitch, roll } (three.js 'YXZ')
  const [w, x, y, z] = q;
  const m11 = 1 - 2 * (y * y + z * z), m13 = 2 * (x * z + w * y), m21 = 2 * (x * y + w * z), m22 = 1 - 2 * (x * x + z * z), m23 = 2 * (y * z - w * x), m31 = 2 * (x * z - w * y), m33 = 1 - 2 * (x * x + y * y);
  out.pitch = Math.asin(-clamp(m23, -1, 1));
  if (Math.abs(m23) < 0.9999999) { out.yaw = Math.atan2(m13, m33); out.roll = Math.atan2(m21, m22); } else { out.yaw = Math.atan2(-m31, m11); out.roll = 0; }
  return out;
}

// does the body, at its stop (theta = 0.6 rad) and still turning at omega (rad/s), go over? axis 'roll' or 'pitch'
// vRec: the fastest the car went over the last second or so (car.js): creeping into a ditch never rolls it (the springs can kick the body
// hard over a ditch edge at walking pace; a real car needs the speed to carry it over), sliding off at speed can
// (step 99, Ats: 'the flipping and rolling over happens at random times, the car is not even tilted and it already rolls over') ON THE
// GROUND the lean that counts is against the ground under the car, not against level: a car whose right wheels drop into a 1 m ditch at
// the road edge leans 34 deg just by following the ground (its low wheels land on the ditch's bottom and side), and a car hitting an
// earth berm head on has its nose up the berm. Before, both reached the body's 0.6 rad stop and went over (tools/roll99 drive: Uru SS6
// 2.4 km, Tartu SS4 0.9 km). Now on the ground it must also lean at least RELMIN past the ground's own slope (groundTilt below).
export const RELMIN = 0.45;
export function groundTilt(car, axis) { // the slope of the ground under the car, in car.roll / car.pitch's sense (roll < 0: right side low; pitch > 0: nose up)
  const P = car.P, W = car.world, fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw), rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
  if (axis === 'roll') { const hw = P.track / 2, a = W.heightAt(car.px + rx * hw, car.pz + rz * hw), b = W.heightAt(car.px - rx * hw, car.pz - rz * hw); return Math.atan2(a - b, 2 * hw); }
  const a = P.cgToFront, b = P.wheelbase - a, hf = W.heightAt(car.px + fx * a, car.pz + fz * a), hr = W.heightAt(car.px - fx * b, car.pz - fz * b); return Math.atan2(hf - hr, P.wheelbase);
}
export function tipsOver(P, m, axis, omega, air, vRec, rel) {
  if (!(P.rollOver > 0)) return false;
  if (!(vRec >= P.rollMinV)) return false;
  if (air) return Math.abs(omega) > (axis === 'roll' ? P.rollAirW : 2 * P.rollAirW); // (a car flying nose down is normal on a jump: only a wild spin)
  if (rel !== undefined && rel * Math.sign(omega) < RELMIN) return false; // (step 99: leaning with the ground, not over it)
  const theta = 0.6, h = P.cgHeight, e = axis === 'roll' ? P.track / 2 : omega > 0 ? P.wheelbase - P.cgToFront : P.cgToFront; // (the edge it tips over: the wheels on that side / that axle)
  const r = Math.hypot(e, h), phi = Math.atan2(h, e), need = m * G * r * (1 - Math.sin(Math.min(Math.PI / 2, phi + theta)));
  const Ie = (axis === 'roll' ? P.inertiaRoll : P.inertiaPitch) + m * r * r;
  return 0.5 * Ie * omega * omega > need * P.rollOver;
}

const K = 120000, C = 9000, MU_BODY = 0.55, MU_SIDE = 0.9, MU_ROLL = 0.05; // contact spring (N/m), damper (N s/m) per point; friction
function points(P) { // [x, y, z, tyre?] from the centre of mass
  const a = P.cgToFront, b = P.wheelbase - a, hw = P.track / 2, wy = -P.cgHeight + 0.03;
  return [[-hw, wy, -a, 1], [hw, wy, -a, 1], [-hw, wy, b, 1], [hw, wy, b, 1],
    [-0.8, -0.3, -2.1, 0], [0.8, -0.3, -2.1, 0], [-0.8, -0.3, 2.05, 0], [0.8, -0.3, 2.05, 0], // bumpers
    [-0.88, 0.12, -1.9, 0], [0.88, 0.12, -1.9, 0], [-0.88, 0.12, 1.85, 0], [0.88, 0.12, 1.85, 0], // shoulders (the waist line)
    [-0.62, 0.8, -0.45, 0], [0.62, 0.8, -0.45, 0], [-0.62, 0.8, 0.95, 0], [0.62, 0.8, 0.95, 0]]; // roof
}

export function startTumble(car) {
  const q = fromEuler(car.yaw, car.pitch, car.roll), wb = rotInv(q, [0, car.yawRate, 0], [0, 0, 0]);
  wb[0] += car.pitchRate; wb[2] += car.rollRate;
  car.tumble = { q, wb, pts: points(car.P), touch: new Uint8Array(16), cd: new Float32Array(16), t: 0, still: 0, rest: '', hits: 0 };
  car.events.push({ type: 'rollover' });
}

const tmp = [0, 0, 0], r = [0, 0, 0], ww = [0, 0, 0], tb = [0, 0, 0], eul = { yaw: 0, pitch: 0, roll: 0 };
export function stepTumble(car, dt, applyDamage) {
  const T = car.tumble, P = car.P, W = car.world, q = T.q, wb = T.wb, m = P.mass + (P.extraMass || 0);
  const I = [P.inertiaPitch, P.inertiaYaw, P.inertiaRoll];
  T.t += dt;
  rot(q, wb, ww);
  const fw = rot(q, [0, 0, -1], [0, 0, 0]);
  let Fx = 0, Fy = -m * G, Fz = 0, tx = 0, ty = 0, tz = 0, wheelsDown = 0, deep = 0;
  for (let k = 0; k < 16; k++) {
    const b = T.pts[k];
    if (T.cd[k] > 0) T.cd[k] -= dt;
    rot(q, b, r);
    const px = car.px + r[0], py = car.y + r[1], pz = car.pz + r[2], h = W.heightAt(px, pz), pen = h - py;
    if (pen <= 0) { T.touch[k] = 0; continue; }
    if (pen > deep) deep = pen;
    const e = 0.4, gx = (W.heightAt(px + e, pz) - W.heightAt(px - e, pz)) / (2 * e), gz = (W.heightAt(px, pz + e) - W.heightAt(px, pz - e)) / (2 * e), nl = Math.hypot(gx, 1, gz);
    const nx = -gx / nl, ny = 1 / nl, nz = -gz / nl;
    const vx = car.vx + ww[1] * r[2] - ww[2] * r[1], vy = car.vy + ww[2] * r[0] - ww[0] * r[2], vz = car.vz + ww[0] * r[1] - ww[1] * r[0];
    const vn = vx * nx + vy * ny + vz * nz;
    if (!T.touch[k] && !b[3] && vn < -3 && T.cd[k] <= 0) { // a hard touch of the body: a dent, as a crash of that speed (at that corner)
      const sev = clamp((0.5 * m * vn * vn) / P.impactEnergyFull, 0, 1), lon = -b[2], lat = clamp(b[0], -0.95, 0.95);
      rotInv(q, [nx, ny, nz], tb);
      applyDamage(sev, lon, lat, tb[2], -tb[0], -vn); T.cd[k] = 0.3; T.hits++; // (tb: the ground's push in the body frame)
      car.lastImpact = -vn; car.events.push({ type: 'impact', speed: -vn, lon, lat, kind: 5, roll: true, sev });
    }
    T.touch[k] = 1;
    if (b[3]) wheelsDown++;
    const Fn = Math.max(0, K * pen * ny - C * vn);
    let ux = vx - vn * nx, uy = vy - vn * ny, uz = vz - vn * nz, fx = 0, fy = 0, fz = 0;
    if (b[3]) { // a tyre rolls along its own direction and grips across it
      const fd = fw[0] * nx + fw[1] * ny + fw[2] * nz, ax = fw[0] - fd * nx, ay = fw[1] - fd * ny, az = fw[2] - fd * nz, al = Math.hypot(ax, ay, az) || 1;
      const ul = (ux * ax + uy * ay + uz * az) / al, k1 = MU_ROLL * Fn / Math.max(Math.abs(ul), 0.3);
      fx -= k1 * ul * ax / al; fy -= k1 * ul * ay / al; fz -= k1 * ul * az / al;
      ux -= ul * ax / al; uy -= ul * ay / al; uz -= ul * az / al;
    }
    const mu = b[3] ? MU_SIDE : MU_BODY, ut = Math.hypot(ux, uy, uz), k2 = (mu * Fn) / Math.max(ut, 0.12); // (full friction from 12 cm/s: a car on its roof on a bank stays put)
    fx += Fn * nx - k2 * ux; fy += Fn * ny - k2 * uy; fz += Fn * nz - k2 * uz;
    Fx += fx; Fy += fy; Fz += fz;
    tx += r[1] * fz - r[2] * fy; ty += r[2] * fx - r[0] * fz; tz += r[0] * fy - r[1] * fx;
  }
  // linear
  const sp = Math.hypot(car.vx, car.vy, car.vz), drag = 0.5 * P.rho * P.cdA * sp;
  car.vx += ((Fx - drag * car.vx) / m) * dt; car.vy += ((Fy - drag * car.vy) / m) * dt; car.vz += ((Fz - drag * car.vz) / m) * dt;
  car.px += car.vx * dt; car.y += car.vy * dt; car.pz += car.vz * dt;
  if (deep > 0.25) { car.y += deep - 0.25; if (car.vy < 0) car.vy *= 0.5; } // (a very fast fall: never sink through)
  // angular, in the body frame: I dw/dt = tau - w x (I w)
  rotInv(q, [tx, ty, tz], tb);
  const Lx = I[0] * wb[0], Ly = I[1] * wb[1], Lz = I[2] * wb[2];
  wb[0] += ((tb[0] - (wb[1] * Lz - wb[2] * Ly)) / I[0]) * dt;
  wb[1] += ((tb[1] - (wb[2] * Lx - wb[0] * Lz)) / I[1]) * dt;
  wb[2] += ((tb[2] - (wb[0] * Ly - wb[1] * Lx)) / I[2]) * dt;
  const dq = mul(q, [0, wb[0], wb[1], wb[2]]);
  for (let i = 0; i < 4; i++) q[i] += 0.5 * dq[i] * dt;
  const ql = Math.hypot(q[0], q[1], q[2], q[3]); for (let i = 0; i < 4; i++) q[i] /= ql;
  // trees, posts, houses: the body as a circle, pushed out, the speed into it taken away
  { const hx = fw[0], hz = fw[2], hl = Math.hypot(hx, hz) || 1;
    for (const lc of [P.bodyReach, 0, -P.bodyReach]) {
      const cx = car.px + (lc * hx) / hl, cz = car.pz + (lc * hz) / hl, hit = W.collideCircle(cx, cz, P.bodyR, car.y - 0.35);
      if (!hit) continue;
      car.px += hit.nx * hit.pen * 0.95; car.pz += hit.nz * hit.pen * 0.95;
      const vn = car.vx * hit.nx + car.vz * hit.nz;
      if (vn < 0) {
        car.vx -= 1.2 * vn * hit.nx; car.vz -= 1.2 * vn * hit.nz; for (let i = 0; i < 3; i++) wb[i] *= 0.7;
        if (-vn > 1.2) { const sev = clamp((0.5 * m * vn * vn) / P.impactEnergyFull, 0, 1); const ex = hx / hl, ez = hz / hl; applyDamage(sev, lc, 0, -(hit.nx * ex + hit.nz * ez), -(hit.nz * ex - hit.nx * ez), -vn); car.lastImpact = -vn; car.events.push({ type: 'impact', speed: -vn, lon: lc, lat: 0, kind: hit.kind, rock: hit.rock, sev }); }
      }
    }
  }
  // what the rest of the game reads: the pose, the speeds, the wheels hanging from the body
  toEuler(q, eul); car.yaw = eul.yaw; car.pitch = eul.pitch; car.roll = eul.roll;
  rot(q, wb, ww); car.yawRate = ww[1]; car.pitchRate = wb[0]; car.rollRate = wb[2];
  const sY = Math.sin(car.yaw), cY = Math.cos(car.yaw);
  car.u = -car.vx * sY - car.vz * cY; car.w = car.vx * cY - car.vz * sY; car.speed = Math.hypot(car.vx, car.vz);
  car.airborne = wheelsDown === 0 && deep === 0; car.groundedCount = 0; car.accLong = car.accLat = 0;
  car.thr = 0; car.brk = 0; car.rpm += (P.idle - car.rpm) * Math.min(1, dt * 3);
  for (const wl of car.wheels) {
    rot(q, [wl.lat, -P.cgHeight + P.wheelR, -wl.lon], tmp);
    wl.x = car.px + tmp[0]; wl.z = car.pz + tmp[2]; wl.h = W.heightAt(wl.x, wl.z); wl.y = car.y + tmp[1];
    wl.comp = -1; wl.grounded = false; wl.N = 0; wl.slip = 0; wl.slipLong = 0; wl.slipLat = 0; wl.fx = wl.fy = 0; wl.omega *= 1 - dt * 0.6; wl.spin += wl.omega * dt; wl.hPrev = null;
  }
  car.odometer += car.speed * dt;
  // the end: back on its wheels (it drives on), or at rest on its side / roof
  const up = rot(q, [0, 1, 0], tmp), wn = Math.hypot(wb[0], wb[1], wb[2]);
  if (up[1] > 0.8 && wheelsDown >= 3 && wn < 2.5 && T.t > 0.3) { land(car, eul); return; }
  T.still = sp < 1 && wn < 0.8 ? T.still + dt : 0;
  if (!T.rest && (T.still > 0.6 || T.t > 12)) {
    if (up[1] > 0.6) { land(car, eul); return; } // (stopped the right way up, a wheel or two hanging over a ditch: the springs take it from here)
    T.rest = up[1] < -0.4 ? 'roof' : 'side'; car.events.push({ type: 'rolled', how: T.rest });
  }
}
function land(car, e) { // back to the normal car, on its wheels
  car.pitch = clamp(e.pitch, -0.6, 0.6); car.roll = clamp(e.roll, -0.6, 0.6);
  car.tumble = null; car.airT = 0; car.landT = 0.6;
  for (const w of car.wheels) w.hPrev = null;
  car.events.push({ type: 'rollend', wheels: true });
}
// the spectators push it back onto its wheels, where it lies, facing the way it faced
export function rightUp(car) {
  if (!car.tumble) return;
  const f = rot(car.tumble.q, [0, 0, -1], [0, 0, 0]), u = rot(car.tumble.q, [0, 1, 0], [0, 0, 0]);
  const hx = Math.abs(f[1]) < 0.9 ? f[0] : -u[0] * Math.sign(f[1]), hz = Math.abs(f[1]) < 0.9 ? f[2] : -u[2] * Math.sign(f[1]); // (standing on its nose: the roof's way)
  car.yaw = Math.atan2(-hx, -hz); car.pitch = car.roll = 0;
  car.vx = car.vy = car.vz = 0; car.yawRate = car.pitchRate = car.rollRate = 0;
  car.y = car.world.heightAt(car.px, car.pz) + car.P.cgHeight + 0.05;
  car.tumble = null; car.airT = 0; car.landT = 0.3;
  for (const w of car.wheels) { w.hPrev = null; w.omega = 0; }
  car.events.push({ type: 'rollend', wheels: false });
}

// (2 Dec, step 52, rally game, his list item 9) THE REPLAY after a stage, with TV-style roadside cameras.
// During the run the car's pose is recorded 30 times a second (position, speed, the engine, every wheel: what the car mesh, the dust,
// the sound and the camera read). On the result card L (or the button) plays it back: the physics stands still, the recording is written
// into the car (the real state is kept aside and put back after), and the view cuts between cameras standing at the roadside, each one
// placed where it sees the car coming for a good stretch (the trees and the hills are checked), with a TV operator's pan and zoom.
// Where no roadside spot sees far enough, a helicopter shot. The hairpin, the water splash, the hidden crest and the jumps get a camera.
// planCameras is pure (test/replay.test.mjs).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const REPLAY = {
  hz: 30, maxMin: 20, // samples a second; the longest recording (minutes)
  tail: 3, // seconds recorded past the finish (or the wreck)
  look: 150, // the farthest a roadside camera follows the car (m)
  maxShot: 210, // the longest stretch one camera covers (m), then the next one
  minShot: 30, // shorter than this: the helicopter instead
  heli: 130, // the helicopter's stretch (m)
  heroLook: 170, // a hairpin / ford / crest / jump this far ahead gets the next camera
  lat: [0.9, 2.6, 5.5], // camera distance off the road edge (m)
  up: [1.9, 3.6, 6], // camera height over the ground (m)
  ahead: [40, 65, 95], // camera position ahead of the shot's start (m along the path)
  zoom: 5.2, // the half-height of the picture at the car (m): the field of view follows the distance
  fov: [7, 52],
};
// the car fields a sample holds (then 10 for each wheel)
const CF = ['px', 'y', 'pz', 'vx', 'vy', 'vz', 'yaw', 'pitch', 'roll', 'yawRate', 'speed', 'u', 'rpm', 'thr', 'brk', 'str', 'gear', 'airborne'];
const WF = ['x', 'z', 'h', 'comp', 'steer', 'spin', 'slip', 'slipLong', 'surf', 'grounded'];
const ANG = new Set([6, 7, 8]); // yaw (and, step 90, pitch and roll: a rolling car turns past +-180 deg): the short way round
const STEPPED = new Set(['gear', 'airborne', 'surf', 'grounded']);
const HEAD = 5; // per sample: the stage clock, the progress along the stage, the engine smoke (amount, how dark), the dirt on the car
export const STRIDE = HEAD + CF.length + 4 * WF.length;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// write the car into v (at o) / the sample into the car
export function readCar(car, v, o) {
  for (let k = 0; k < CF.length; k++) { const x = car[CF[k]]; v[o + k] = typeof x === 'boolean' ? (x ? 1 : 0) : x || 0; }
  let q = o + CF.length;
  for (const w of car.wheels) for (const f of WF) { const x = w[f]; v[q++] = typeof x === 'boolean' ? (x ? 1 : 0) : x || 0; }
}
export function writeCar(car, v, o) {
  for (let k = 0; k < CF.length; k++) { const f = CF[k]; car[f] = f === 'airborne' ? v[o + k] > 0.5 : v[o + k]; }
  let q = o + CF.length;
  for (const w of car.wheels) for (const f of WF) { w[f] = f === 'grounded' ? v[q++] > 0.5 : v[q++]; }
}
// sample a + (b - a) * f into out (angles the short way, gears and surfaces from the nearer one)
function mix(buf, a, b, f, out) {
  for (let k = 0; k < STRIDE; k++) {
    const x = buf[a + k], y = buf[b + k], c = k - HEAD;
    if (c >= 0 && c < CF.length && ANG.has(c)) out[k] = x + angDiff(y, x) * f;
    else if (c >= 0 && (c < CF.length ? STEPPED.has(CF[c]) : STEPPED.has(WF[(c - CF.length) % WF.length]))) out[k] = f < 0.5 ? x : y;
    else out[k] = x + (y - x) * f;
  }
}

// THE CAMERAS. path = { x, z, y, d } (arrays, d = distance driven); env.heightAt(x, z); env.blocked(x, z, y) = a tree crown there
// above y. heroes = path distances that deserve a camera. Returns [{ d0, d1, kind: 'tv' | 'heli', x, y, z }].
export function planCameras(path, env, heroes = [], R = REPLAY) {
  const n = path.d.length; if (n < 2) return [];
  const D = path.d[n - 1], cams = [];
  const at = (d) => { // the path point at distance d
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.d[m] <= d) lo = m; else hi = m; }
    const f = clamp((d - path.d[lo]) / Math.max(1e-6, path.d[hi] - path.d[lo]), 0, 1);
    const x = path.x[lo] + (path.x[hi] - path.x[lo]) * f, z = path.z[lo] + (path.z[hi] - path.z[lo]) * f, y = path.y[lo] + (path.y[hi] - path.y[lo]) * f;
    let tx = path.x[hi] - path.x[lo], tz = path.z[hi] - path.z[lo]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x, z, y, tx, tz };
  };
  const sees = (cx, cy, cz, p) => { // a clear line from the camera to the car's roof (the last 2.5 m, the car itself, not checked)
    const tx = p.x, ty = p.y + 1.0, tz = p.z, L = Math.hypot(tx - cx, tz - cz), N = Math.max(1, Math.ceil((L - 2.5) / 2));
    for (let i = 1; i <= N; i++) {
      const f = (i * 2) / L; if (f >= 1) break;
      const x = cx + (tx - cx) * f, z = cz + (tz - cz) * f, y = cy + (ty - cy) * f;
      if (env.heightAt(x, z) > y - 0.35) return false;
      if (env.blocked(x, z, y)) return false;
    }
    return true;
  };
  const STEP = 5;
  let d = 0;
  while (d < D - 10) {
    const hero = heroes.find((h) => h > d + 15 && h < d + R.heroLook);
    let best = null;
    const aheads = hero !== undefined ? [hero - d - 8, hero - d + 6, hero - d + 22] : R.ahead;
    for (const ah of aheads) for (const side of [-1, 1]) for (const lat of R.lat) for (const up of R.up) {
      const a = at(d + ah), off = (env.halfW || 3.5) + lat;
      const cx = a.x - a.tz * side * off, cz = a.z + a.tx * side * off; // (the normal of the path, either side)
      const g = env.heightAt(cx, cz), cy = Math.max(g + up, a.y + 1.2);
      if (env.blocked(cx, cz, cy)) continue; // (not inside a tree)
      let end = d, miss = 0;
      for (let e = d; e <= Math.min(D, d + R.maxShot); e += STEP) {
        const p = at(e), dist = Math.hypot(p.x - cx, p.z - cz);
        const behind = (p.x - cx) * a.tx + (p.z - cz) * a.tz > 0; // (past the camera: follow it away only so far)
        if (dist > (behind ? R.look * 0.45 : R.look)) { if (behind) break; if (e === d) { end = -1; break; } miss++; continue; }
        if (!sees(cx, cy, cz, p)) { if (e === d) { end = -1; break; } if (++miss > 1) break; continue; }
        miss = 0; end = e;
      }
      if (end < 0) continue;
      let score = end - d;
      if (hero !== undefined) { const h = at(hero), hd = Math.hypot(h.x - cx, h.z - cz); score += end >= hero ? 120 - hd : -100; }
      score -= lat * 0.6; // (nearer the road: more drama)
      if (!best || score > best.score) best = { score, end, x: cx, y: cy, z: cz };
    }
    if (best && best.end - d >= R.minShot) { cams.push({ d0: d, d1: best.end, kind: 'tv', x: best.x, y: best.y, z: best.z }); d = best.end; }
    else { const e = Math.min(D, d + R.heli); cams.push({ d0: d, d1: e, kind: 'heli' }); d = e; }
  }
  if (cams.length) cams[cams.length - 1].d1 = D + 1e3; // (the last one runs to the end)
  return cams;
}

// (4 Dec, step 66, Ats: 'only one type of camera ... recording the passing car exactly the same way every time, which makes my head hurt
// after a minute ... from the side of the road, from up in the air, an FPV drone like in WRC footage, from inside the car behind the crew')
// THE DIRECTOR: the replay cuts between five kinds of shot, 4-8 s each, never the same kind twice running: ROADSIDE (the planned TV
// cameras above), TRACKING (a camera moving along the verge beside the car), HELI (high, slowly circling), DRONE (an FPV drone low behind the
// car, banking through the turns) and ONBOARD (behind the driver and co-driver, out through the windscreen). A hairpin, ford, crest or jump
// coming up gets the roadside camera placed for it. Seeded by the recording, so rewinding shows the same cut. Pure (test/replay.test.mjs).
//   times: the sample times (s); dist: the car's distance along its path at each sample; cams: planCameras; heroD: hero distances
export const SHOTS = { kinds: ['tv', 'track', 'drone', 'heli', 'onboard'], w: [0.3, 0.2, 0.2, 0.12, 0.18], len: [4, 8], name: { tv: 'ROADSIDE', track: 'TRACKING', drone: 'DRONE', heli: 'HELICOPTER', onboard: 'ONBOARD' } };
export function planShots(times, dist, cams, heroD = [], seed = 1) {
  const n = times.length, T = n ? times[n - 1] : 0, out = [];
  let r = (seed >>> 0) || 1; const rnd = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0) / 4294967296; };
  const at = (t) => { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; } return lo; };
  const camAt = (d) => { if (!cams || !cams.length) return null; let k = 0; while (k + 1 < cams.length && cams[k + 1].d0 <= d) k++; return cams[k]; };
  let t = 0, last = '';
  while (t < T - 0.01) {
    let L = SHOTS.len[0] + rnd() * (SHOTS.len[1] - SHOTS.len[0]);
    const d0 = dist[at(t)], d1 = dist[at(Math.min(T, t + L))];
    const hero = heroD.some((h) => h > d0 - 5 && h < d1 + 30); // (something to see: the camera placed for it)
    const tvOk = (() => { const c = camAt(d0); return !!c && c.kind === 'tv'; })();
    let kind;
    if (hero && tvOk && last !== 'tv') kind = 'tv';
    else {
      let sum = 0; const w = SHOTS.kinds.map((k, i) => { const v = k === last || (k === 'tv' && !tvOk) ? 0 : SHOTS.w[i]; sum += v; return v; });
      let x = rnd() * sum; kind = SHOTS.kinds[SHOTS.kinds.length - 1];
      for (let i = 0; i < w.length; i++) { if (x < w[i]) { kind = SHOTS.kinds[i]; break; } x -= w[i]; }
    }
    if (kind === 'tv') { const c = camAt(d0); if (c) { const k = times[at(t)], tEnd = times[Math.min(n - 1, dist.findIndex((v) => v >= c.d1) < 0 ? n - 1 : dist.findIndex((v) => v >= c.d1))]; L = Math.max(3, Math.min(L + 3, tEnd - k)); } }
    if (T - (t + L) < 2.5) L = T - t; // (no short shot left at the end)
    out.push({ t0: t, t1: t + L, kind }); last = kind; t += L;
  }
  return out;
}

// the tree crowns near the path, on a 2 m grid: the top height in each cell
export function crownGrid(world, path, reach = 60) {
  const G = new Map(), TC = world.TC || 7, seen = new Set(), key = (i, j) => i * 100003 + j;
  for (let k = 0; k < path.d.length; k += 3) {
    const ci = Math.floor(path.x[k] / TC), cj = Math.floor(path.z[k] / TC), r = Math.ceil(reach / TC);
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      const kk = key(i, j); if (seen.has(kk)) continue; seen.add(kk);
      for (const t of world.treesInCell(i, j)) {
        if (!(t.h > 2.5)) continue;
        // (the part of the crown that hides the car: a spruce to the ground, the others from a third of the height; a crown lets light
        // through at its edge, so the solid part is the inner ~2 m)
        const y0 = t.y || 0, top = y0 + t.h * 0.95, rr = clamp(0.5 + t.h * 0.06, 0.9, 2.2), lo = y0 + (t.kind === 0 ? 0.3 : t.h * 0.32);
        for (let x = Math.floor((t.x - rr) / 2); x <= Math.floor((t.x + rr) / 2); x++) for (let z = Math.floor((t.z - rr) / 2); z <= Math.floor((t.z + rr) / 2); z++) {
          if (Math.hypot(x * 2 + 1 - t.x, z * 2 + 1 - t.z) > rr + 0.4) continue;
          const g = key(x, z), c = G.get(g); if (!c) G.set(g, [top, lo]); else { if (c[0] < top) c[0] = top; if (c[1] > lo) c[1] = lo; }
        }
        { // (step 68) and the trunk, from the ground up: a camera stood right behind a birch trunk (his video)
          const g = key(Math.floor(t.x / 2), Math.floor(t.z / 2)), c = G.get(g); if (!c) G.set(g, [top, y0]); else { if (c[0] < top) c[0] = top; if (c[1] > y0) c[1] = y0; } }
      }
    }
  }
  return (x, z, y) => { const c = G.get(key(Math.floor(x / 2), Math.floor(z / 2))); return !!c && y < c[0] && y > c[1]; };
}

const fmtT = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

export function createReplay({ car, world, heroes, onEnd, dirt, redent, knock, cabin, crewHQ }) {
  const cap = Math.ceil(REPLAY.hz * 60 * REPLAY.maxMin);
  let buf = new Float32Array(STRIDE * 2048), n = 0, acc = 0, tail = 0, rec = false, armed = false, done = false, fin = false;
  // (3 Dec, Ats: 'it shows the damage from the start as it was when I finished') THE DAMAGE AS IT CAME: a snapshot each time it changes
  // (the dents, the parts: bumpers, doors, bonnet, lights, glass; the bent wheels), and the crashes themselves (the impact and part events:
  // sparks, the bang, the shake, a part flying off), played again when the replay passes them
  let snaps = [], sig = '', events = [], trees = [], knocks = []; // (step 57: the posts and tape knocked over) // [{ i, dents, parts, w }], [{ i, e }], [{ i, t }] (step 56: the snapped trees)
  let playing = false, paused = false, t = 0, cams = null, camI = 0, tv = true, saved = null, savedDmg = null, snapAt = -1, lastI = -1, dist = null;
  let shots = null, path = null, mode = 'auto', shotI = -1; // (step 66: the director's cut; C picks one kind, or the game's own camera)
  const MODES = ['auto', 'tv', 'track', 'drone', 'heli', 'onboard', 'chase'];
  const cur = new Float32Array(STRIDE), keep = new Float32Array(STRIDE);
  const look = { x: 0, y: 0, z: 0, fov: 30, heli: null, init: false, p: null, side: 1, orb: 0, near: 0, kind: '' };
  // the screen: REPLAY in the corner, the TV caption, the keys
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;display:none;font-family:Barlow,system-ui,Segoe UI,Arial,sans-serif;color:#fff';
  el.innerHTML = `<div style="position:absolute;left:26px;top:22px;font-weight:bold;font-size:22px;letter-spacing:2px;text-shadow:0 2px 6px #000"><span data-dot style="color:#ff3b30">&#9679;</span> REPLAY</div>
    <div style="position:absolute;left:26px;bottom:34px;display:flex;align-items:stretch;box-shadow:0 4px 18px #0008">
      <div style="background:#c8102e;padding:8px 12px;font-weight:bold;font-size:17px;display:flex;align-items:center" data-st></div>
      <div style="background:#111d;padding:6px 14px;min-width:210px"><div style="font-size:13px;opacity:.75" data-name></div><div style="display:flex;gap:16px;align-items:baseline"><b style="font-size:24px;font-variant-numeric:tabular-nums" data-t></b><span style="font-size:15px;opacity:.9;font-variant-numeric:tabular-nums" data-v></span></div></div>
    </div>
    <div style="position:absolute;left:50%;bottom:12px;transform:translateX(-50%);font-size:13px;opacity:.8;text-shadow:0 1px 4px #000;white-space:nowrap" data-keys>Space pause · &larr; &rarr; 10 s · C camera · Enter / Esc / L end</div>
    <div style="position:absolute;right:28px;top:24px;font-size:13px;letter-spacing:2px;font-weight:bold;opacity:.85;text-shadow:0 1px 4px #000;text-align:right" data-cam></div>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);

  function clear() { n = 0; acc = 0; tail = 0; done = false; fin = false; snaps = []; sig = ''; events = []; trees = []; knocks = []; cams = null; dist = null; shots = null; path = null; }
  const dmgNow = () => ({ dents: car.dents.slice(), parts: Object.assign({}, car.parts), w: car.wheels.map((w) => w.dmg || 0) });
  function setDmg(D) {
    car.dents.length = 0; for (const x of D.dents) car.dents.push(x);
    car.parts = Object.assign({}, D.parts); car.wheels.forEach((w, k) => { w.dmg = D.w[k]; });
    if (redent) redent(); // (the mesh redraws the dents: their number alone may not change, 40 at most)
  }
  function push(rally) {
    if (n >= cap) return;
    if ((n + 1) * STRIDE > buf.length) { const b = new Float32Array(buf.length * 2); b.set(buf); buf = b; }
    const o = n * STRIDE; buf[o] = rally.time; buf[o + 1] = rally.progress; buf[o + 2] = car.smoke ? car.smoke.amount : 0; buf[o + 3] = car.smoke ? car.smoke.dark : 0; buf[o + 4] = dirt ? dirt.get() : 0; readCar(car, buf, o + HEAD);
    const dl = car.dents[car.dents.length - 1], g = car.dents.length + ':' + (dl ? dl.lon + ',' + dl.depth : '') + '|' + JSON.stringify(car.parts) + '|' + car.wheels.map((w) => (w.dmg || 0).toFixed(3)).join(',');
    if (g !== sig) { sig = g; snaps.push({ i: n, ...dmgNow() }); }
    n++;
  }
  // every frame, after the physics: record during the run and a little past the finish
  function record(rally, dt) {
    if (playing || !rally) return;
    const st = rally.state;
    if (st === 'count') { if (!armed) { clear(); armed = true; rec = false; } return; }
    armed = false;
    if (st === 'run') { if (!rec) { rec = true; acc = 1; fin = false; } }
    else if (st === 'done' && rec) { fin = true; tail += dt; if (tail > REPLAY.tail) { rec = false; done = n > REPLAY.hz * 2; } }
    else { rec = false; if (st !== 'done' && st !== 'free') { done = false; fin = false; } return; } // (step 55: the free drive keeps the replay of the timed part)
    if (!rec) return;
    for (const e of car.events) if (e.type === 'impact' || e.type === 'part') events.push({ i: n, e: Object.assign({}, e) }); // (every frame: none is missed)
    acc += dt * REPLAY.hz; if (acc < 1) return; acc = Math.min(acc - 1, 1);
    push(rally);
  }
  function plan() {
    const d = new Float32Array(n), x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { const o = i * STRIDE; x[i] = buf[o + HEAD]; y[i] = buf[o + HEAD + 1]; z[i] = buf[o + HEAD + 2]; s[i] = buf[o + 1]; d[i] = i ? d[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]) : 0; }
    dist = d;
    path = { x, z, y, d };
    const H = heroes ? heroes() : [];
    const heroD = H.map((hs) => { for (let i = 0; i < n; i++) if (s[i] >= hs) return d[i]; return -1; }).filter((v) => v > 0).sort((a, b) => a - b);
    const blocked = world.treesInCell ? crownGrid(world, path) : () => false;
    cams = planCameras(path, { heightAt: world.heightAt, blocked, halfW: world.halfW }, heroD);
    const times = new Float32Array(n); for (let i = 0; i < n; i++) times[i] = i / REPLAY.hz;
    shots = planShots(times, d, cams, heroD, (n * 2654435761) ^ Math.round((d[n - 1] || 0) * 10));
  }
  function apply() { // the recording at time t into the car
    const T = t * REPLAY.hz, i = Math.min(n - 2, Math.floor(T)), f = clamp(T - i, 0, 1);
    mix(buf, i * STRIDE, (i + 1) * STRIDE, f, cur);
    writeCar(car, cur, HEAD); if (car.smoke) { car.smoke.amount = cur[2]; car.smoke.dark = cur[3]; } if (dirt) dirt.set(cur[4]);
    // the damage up to here; the crashes passed since the last frame happen again (not when skipping with the arrows)
    let k = 0; while (k + 1 < snaps.length && snaps[k + 1].i <= i) k++;
    if (k !== snapAt && snaps[k]) { snapAt = k; setDmg(snaps[k]); }
    const TR = world.treeReplay;
    if (lastI >= 0 && i > lastI && i - lastI < REPLAY.hz) {
      for (const v of events) if (v.i > lastI && v.i <= i) car.events.push(Object.assign({}, v.e));
      if (TR) for (const v of trees) if (v.i > lastI && v.i <= i) TR.fall(v.t);
      if (knock) for (const v of knocks) if (v.i > lastI && v.i <= i) knock.fall(v.b);
    } else { // (a jump: each tree, post and tape as it was then)
      if (TR) for (const v of trees) { if (v.i <= i) TR.settle(v.t); else TR.stand(v.t); }
      if (knock) for (const v of knocks) { if (v.i <= i) knock.settle(v.b); else knock.stand(v.b); }
    }
    lastI = i;
    const ix = Math.min(n - 1, i + (f > 0.5 ? 1 : 0)); return ix;
  }
  function play(info) {
    if (rec) { rec = false; done = n > REPLAY.hz * 2; } // (the card can come before the tail is in)
    if (!done || playing || n < 2) return false;
    if (!cams) plan();
    if (world.treeReplay) for (const v of trees) world.treeReplay.stand(v.t); // (step 56: up again until the car comes)
    if (knock) for (const v of knocks) knock.stand(v.b);
    saved = new Float32Array(STRIDE); readCar(car, saved, HEAD); if (car.smoke) { saved[2] = car.smoke.amount; saved[3] = car.smoke.dark; } savedDmg = dmgNow(); saved[4] = dirt ? dirt.get() : 0;
    playing = true; paused = false; t = 0; camI = 0; tv = mode !== 'chase'; shotI = -1; snapAt = -1; lastI = -1; look.init = false; look.heli = null; look.p = null;
    q('[data-st]').textContent = (info && info.short) || ''; q('[data-name]').textContent = (info && info.name) || '';
    el.style.display = 'block';
    apply();
    return true;
  }
  function stop() {
    if (!playing) return;
    playing = false; el.style.display = 'none'; if (camRef) plain(camRef);
    if (world.treeReplay) for (const v of trees) world.treeReplay.settle(v.t);
    if (knock) for (const v of knocks) knock.settle(v.b);
    writeCar(car, saved, HEAD); if (car.smoke) { car.smoke.amount = saved[2]; car.smoke.dark = saved[3]; } setDmg(savedDmg); if (dirt) dirt.set(saved[4]); car.events.length = 0;
    if (onEnd) onEnd();
  }
  const len = () => (n - 1) / REPLAY.hz;
  // every frame while playing (instead of the physics)
  function step(dt) {
    if (!playing) return;
    if (!paused) t += dt;
    if (t >= len()) { t = len(); apply(); stop(); return; }
    const i = apply();
    q('[data-t]').textContent = fmtT(buf[i * STRIDE]); q('[data-v]').textContent = Math.round(Math.abs(car.speed) * 3.6) + ' km/h';
    q('[data-dot]').style.opacity = paused ? 0.25 : (t * 1.2) % 1 < 0.6 ? 1 : 0.35;
  }
  // the view: after the game's own camera, so it can be left to it (C)
  // (step 66) the onboard shot tilts the camera with the car and brings the near plane in (the crew are 0.6 m away); put back for the rest
  let camRef = null;
  function plain(cam) { if (crewHQ) crewHQ(false); if (look.near) { cam.near = look.near; look.near = 0; cam.updateProjectionMatrix(); } cam.up.set(0, 1, 0); }
  const V = (x, y, z) => ({ x, y, z });
  function pathAt(T) { // the recorded path at sample time T (fractional), or the car's own place
    if (!path) return V(car.px, car.y, car.pz);
    const i = clamp(Math.floor(T), 0, n - 1), j = Math.min(n - 1, i + 1), f = clamp(T - i, 0, 1);
    return V(path.x[i] + (path.x[j] - path.x[i]) * f, path.y[i] + (path.y[j] - path.y[i]) * f, path.z[i] + (path.z[j] - path.z[i]) * f);
  }
  function camera(cam, dt) {
    camRef = cam;
    if (!playing || !tv || !cams || !cams.length) { if (playing) { plain(cam); q('[data-cam]').textContent = 'CHASE CAM · C'; } return false; }
    const T = t * REPLAY.hz, i = Math.min(n - 1, Math.floor(T)), dd = dist[i];
    // the kind of shot now: the director's (auto) or the one picked with C
    let kind = mode;
    if (mode === 'auto') { let k = Math.max(0, shotI); if (!shots || !shots.length) kind = 'tv'; else { while (k + 1 < shots.length && shots[k + 1].t0 <= t) k++; while (k > 0 && shots[k].t0 > t) k--; if (k !== shotI) { shotI = k; look.init = false; look.p = null; look.heli = null; } kind = shots[k].kind; } }
    let k = camI; while (k + 1 < cams.length && cams[k + 1].d0 <= dd) k++; while (k > 0 && cams[k].d0 > dd) k--;
    if (kind === 'tv' && cams[k].kind !== 'tv') kind = 'heli'; // (no roadside spot sees this stretch)
    if (kind !== look.kind) { look.kind = kind; look.init = false; look.p = null; look.heli = null; }
    const cut = (kind === 'tv' && k !== camI) || !look.init; camI = k; const C = cams[k];
    q('[data-cam]').textContent = SHOTS.name[kind] + (mode === 'auto' ? ' · AUTO' : '') + ' · C';
    const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw), rxv = -fz, rzv = fx; // (forward, right)
    const tx = car.px, ty = car.y + 0.7, tz = car.pz;
    const ease = (a, b, rate) => { const kk = cut ? 1 : 1 - Math.exp(-dt * rate); a[0] += (b[0] - a[0]) * kk; a[1] += (b[1] - a[1]) * kk; a[2] += (b[2] - a[2]) * kk; return a; };
    if (kind === 'onboard') { // behind the driver and co-driver, looking out ahead; the horizon tilts with the car
      const cb = cabin && cabin(); if (!cb) { look.kind = ''; return false; }
      cb.body.updateWorldMatrix(true, false); const E = cb.body.matrixWorld.elements, P = cb.p;
      const W = (x, y, z) => [E[0] * x + E[4] * y + E[8] * z + E[12], E[1] * x + E[5] * y + E[9] * z + E[13], E[2] * x + E[6] * y + E[10] * z + E[14]];
      const buzz = Math.min(1, Math.abs(car.speed) / 30) * 0.004, sh = Math.sin(t * 53) * buzz, sv = Math.cos(t * 41) * buzz;
      const p = W(P[0] + sh, P[1] + sv, P[2]), a = W(P[0], P[1] - 0.35, P[2] - 25);
      if (!look.near) { look.near = cam.near; cam.near = 0.06; cam.updateProjectionMatrix(); }
      if (crewHQ) crewHQ(true); // (step 68: the detailed crew, close up)
      cam.up.set(E[4], E[5], E[6]);
      cam.position.set(p[0], p[1], p[2]); cam.lookAt(a[0], a[1], a[2]);
      if (Math.abs(cam.fov - 54) > 0.01) { cam.fov = 54; cam.updateProjectionMatrix(); } // (step 68: 54 deg: more road, the crew's shoulders at the edges)
      look.init = true; return true;
    }
    plain(cam);
    let px, py, pz, fov = null, upTilt = 0;
    if (kind === 'heli') { // high, a long lens, slowly circling round the car
      look.orb += dt * 0.09;
      const R = 34, ang = Math.atan2(fx, fz) + 2.3 + look.orb, wx = tx + Math.sin(ang) * R, wz = tz + Math.cos(ang) * R;
      const wy = Math.max(ty + 26, world.heightAt(wx, wz) + 20);
      if (cut || !look.heli) look.heli = [wx, wy, wz];
      [px, py, pz] = ease(look.heli, [wx, wy, wz], 1.2);
    } else if (kind === 'drone') { // an FPV drone: low over the road behind the car, along its own line, banking into the turns
      // (step 68) a distance behind the car on its own line, 7-10 m (a time behind left it 20 m back at 170 km/h: the car a dot)
      const back = 7 + Math.min(3, Math.abs(car.speed) / 15); let j = i; while (j > 0 && dist[i] - dist[j] < back && i - j < 3 * REPLAY.hz) j--;
      const lag = Math.max(0.12 * REPLAY.hz, T - j), b = pathAt(T - lag), b2 = pathAt(T - lag - 0.3 * REPLAY.hz);
      const bob = 1.6 + Math.sin(t * 0.9) * 0.6 + Math.min(1.2, Math.abs(car.speed) / 40);
      const want = [b.x, Math.max(b.y + bob, world.heightAt(b.x, b.z) + 1.1), b.z];
      if (!look.p) look.p = want.slice();
      [px, py, pz] = ease(look.p, want, 9);
      // bank: how fast its line turns
      const h1 = Math.atan2(tx - b.x, tz - b.z), h0 = Math.atan2(b.x - b2.x, b.z - b2.z); let dh = h1 - h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      upTilt = clamp(dh * 0.9, -0.35, 0.35); fov = 82;
    } else if (kind === 'track') { // a camera car / rail along the verge, a little behind and beside, low, a long lens
      if (!look.p) { look.side = (Math.floor(t / 5) % 2) ? 1 : -1; }
      const b = pathAt(T - 0.12 * REPLAY.hz), off = (world.halfW || 3) + 2.2;
      const wx = b.x + rxv * look.side * off, wz = b.z + rzv * look.side * off, want = [wx, Math.max(world.heightAt(wx, wz) + 1.0, b.y + 0.6), wz];
      if (!look.p) look.p = want.slice();
      [px, py, pz] = ease(look.p, want, 3.5); fov = 34;
    } else { px = C.x; py = C.y; pz = C.z; }
    // the operator: the pan a little behind the car, the zoom to keep it the same size
    const lk = cut ? 1 : 1 - Math.exp(-dt * (kind === 'drone' ? 9 : 7));
    const ax = kind === 'drone' ? tx + fx * 6 : tx, az = kind === 'drone' ? tz + fz * 6 : tz, ay = kind === 'drone' ? ty - 0.3 : ty;
    look.x += (ax - look.x) * lk; look.y += (ay - look.y) * lk; look.z += (az - look.z) * lk;
    const dis = Math.hypot(tx - px, ty - py, tz - pz), fv = fov || clamp((2 * Math.atan(REPLAY.zoom / dis) * 180) / Math.PI, REPLAY.fov[0], REPLAY.fov[1]);
    look.fov = cut ? fv : look.fov + (fv - look.fov) * (1 - Math.exp(-dt * 3));
    look.init = true;
    const sway = kind === 'tv' ? 0.04 : kind === 'track' ? 0.06 : kind === 'drone' ? 0.02 : 0.15, w = t * 0.7;
    cam.position.set(px, py, pz);
    if (upTilt) { const vx = look.x - px, vz = look.z - pz, l = Math.hypot(vx, vz) || 1; cam.up.set((-vz / l) * Math.sin(upTilt), Math.cos(upTilt), (vx / l) * Math.sin(upTilt)); } // (world up turned about the view line)
    cam.lookAt(look.x + Math.sin(w * 1.3) * sway, look.y + Math.sin(w * 1.7 + 1) * sway, look.z + Math.cos(w) * sway);
    if (Math.abs(cam.fov - look.fov) > 0.01) { cam.fov = look.fov; cam.updateProjectionMatrix(); }
    return true;
  }
  function key(code) {
    if (!playing) return false;
    if (code === 'Space') paused = !paused;
    else if (code === 'ArrowRight') { t = Math.min(len() - 0.05, t + 10); look.init = false; lastI = -1; }
    else if (code === 'ArrowLeft') { t = Math.max(0, t - 10); look.init = false; lastI = -1; }
    else if (code === 'KeyC') { mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length]; tv = mode !== 'chase'; look.init = false; look.p = null; look.heli = null; shotI = -1; }
    else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Escape' || code === 'KeyL' || code === 'Backspace') stop();
    return true; // (no other key works during the replay)
  }
  // (ready is asked on the result card only: the recording may still be taking the last seconds)
  function treeBroke(t) { if (rec && !playing) trees.push({ i: n, t }); }
  function knocked(b) { if (rec && !playing) knocks.push({ i: n, b }); }
  return {
    record, play, treeBroke, knocked, stop, step, camera, key,
    get ready() { return (done || rec) && !playing && n > REPLAY.hz * 2; }, get playing() { return playing; }, get tv() { return tv; },
    get s() { return playing ? cur[1] : 0; }, get length() { return len(); }, get cams() { return cams; }, get shots() { return shots; }, get mode() { return mode; }, get samples() { return n; },
  };
}

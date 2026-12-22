// (4 Dec, rally step 82, Ats picked from the quarry list: '2 bowl laps + a drift score, 3 a hill climb') THE QUARRY'S GAMES, in the free
// drive inside the old quarry (quarry.js GAMES: where the lines and gates are):
//   RINGRADA, the bowl: a lap starts at the chequered line on the bowl's south side; a lap counts when the car comes back over it after one
//   whole turn round the bowl's centre, either way round, without leaving the ring. Best lap kept.
//   DRIFT, in the bowl: sliding (the car pointing 12 degrees or more off the way it goes, over 25 km/h) scores (angle over 10 x km/h) a
//   second; a slide ends after a second of driving straight, below 15 km/h or on leaving the bowl (the score is banked), or in a crash
//   (lost). Best slide kept.
//   MÄKITÕUS, the hill climb: from the start line at the foot of the first haul road, through the five gates in order (the top of each
//   road, the foot of the next: yellow arrows on the benches), to the FINIŠ line on the rim. Best time kept.
//   (step 83) VEEHÜPE, skipping over the lake: from its lip, how far along the buoys the car gets before the water stops it (or 'ACROSS
//   THE LAKE' on the far shore). Best kept. SUUR HÜPE's own distance is the jump meter's (main.js); its boards and lines are quarry.js'.
//   (step 83) TEN HIDDEN THINGS: driving up to one (3.5 m) finds it ('FOUND: the gold elk · 3 / 10'); found ones stay found.
// The best of each is kept in this browser (rally_quarry_v1). A small clock is shown at the top right while one runs.
import { GAMES, Q } from './quarry.js';

const KEY = 'rally_quarry_v1';
const fmt = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(m ? 1 : 2) + (m ? '' : ' s'); };
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function createQuarryGames({ announce, quarry }) {
  let best = {}; try { best = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { best = {}; }
  if (!Array.isArray(best.found)) best.found = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) { /* private mode */ } };
  const el = typeof document !== 'undefined' ? document.createElement('div') : null;
  if (el) { el.style.cssText = 'position:fixed;top:14px;right:16px;z-index:30;pointer-events:none;display:none;text-align:center;font:600 13px/1.25 Barlow,system-ui,Arial,sans-serif;color:#fff;background:rgba(10,12,16,.58);border-radius:10px;padding:6px 16px 7px;text-shadow:0 1px 2px #000;min-width:170px'; document.body.appendChild(el); }
  const B = GAMES.bowl, C = GAMES.climb;
  // ---- state ----
  let t = 0, px = null, pz = null;
  const lap = { on: false, t0: 0, acc: 0, prevA: 0 };
  const drift = { pts: 0, calm: 0, mult: 1, on: false };
  const climb = { on: false, t0: 0, next: 0, prevD: null };
  const skip = { on: false, t0: 0, max: 0, wet: false };
  const Wt = GAMES.water, ITEMS = GAMES.items;
  let lastV = 0, shown = '';
  function reset() { lap.on = false; drift.on = false; drift.pts = 0; climb.on = false; climb.prevD = null; skip.on = false; px = null; show(''); }
  function show(html) { if (!el || html === shown) return; shown = html; el.innerHTML = html; el.style.display = html ? 'block' : 'none'; }
  const polar = (lx, lz) => { const q = Math.hypot(lx / GAMES.AX, lz / GAMES.AZ); return { d: (q - 1) * 200, a: Math.atan2(lz / GAMES.AZ, lx / GAMES.AX) }; };
  // across a haul road at angle ar: how far from its middle line (m)
  const offRoad = (lx, lz, ar) => { const p = polar(lx, lz), q = 1 + p.d / 200, arcR = Math.hypot(GAMES.AX * q * Math.sin(p.a), GAMES.AZ * q * Math.cos(p.a)); return Math.abs(wrap(p.a - ar)) * arcR; };

  function update(dt, car, active) {
    if (!active) { if (px !== null) reset(); return; }
    t += dt;
    const lx = car.px - Q.X0, lz = car.pz - Q.Z0, v = Math.hypot(car.vx, car.vz);
    if (px !== null && Math.hypot(lx - px, lz - pz) > 25) { // (put back at the tunnel: R) everything stops
      if (climb.on) announce('MÄKITÕUS', 'stopped', ''); reset();
    }
    const crash = lastV - v > 5.5; lastV = v; // (a sudden stop: a hit)
    // ---------- the bowl: laps ----------
    const bx = lx - B.x, bz = lz - B.z, br = Math.hypot(bx, bz), ba = Math.atan2(bz, bx), inRing = br > B.rIn && br < B.rOut;
    const LINE = -Math.PI / 2; // (the line: straight south of the centre)
    if (px !== null) {
      const pbx = px - B.x, pbz = pz - B.z, pa = Math.atan2(pbz, pbx), da = wrap(ba - pa);
      if (lap.on) { lap.acc += da; if (!inRing) { lap.on = false; } }
      // crossing the line: the angle passes LINE, within the ring's width there
      const before = wrap(pa - LINE), after = wrap(ba - LINE), onLine = br > B.r0 - 2 && br < B.r1 + 4;
      if (onLine && Math.abs(before) < 0.6 && Math.abs(after) < 0.6 && Math.sign(before) !== Math.sign(after) && before !== 0) {
        if (lap.on && Math.abs(lap.acc) > 2 * Math.PI - 0.35) {
          const lt = t - lap.t0, rec = !best.lap || lt < best.lap; if (rec) { best.lap = lt; save(); }
          announce('LAP ' + fmt(lt), rec ? 'NEW BEST LAP · RINGRADA' : 'best ' + fmt(best.lap), rec ? 'good' : '');
        }
        lap.on = true; lap.t0 = t; lap.acc = 0;
      }
    }
    // ---------- the bowl: drift ----------
    const fwdX = -Math.sin(car.yaw), fwdZ = -Math.cos(car.yaw);
    const slip = v > 1 ? Math.acos(Math.max(-1, Math.min(1, (car.vx * fwdX + car.vz * fwdZ) / v))) * 180 / Math.PI : 0, kmh = v * 3.6;
    const inBowl = br < B.rOut;
    if (inBowl && kmh > 25 && slip > 12 && slip < 100) { drift.on = true; drift.calm = 0; drift.pts += (Math.min(slip, 60) - 10) * kmh * dt * 0.2; }
    else if (drift.on) {
      drift.calm += dt;
      const lost = crash, end = lost || drift.calm > 1 || kmh < 15 || !inBowl;
      if (end) {
        const p = Math.round(drift.pts);
        if (lost) announce('DRIFT LOST', p + ' points gone: a hit', 'bad');
        else if (p >= 50) { const rec = !best.drift || p > best.drift; if (rec) { best.drift = p; save(); } announce('DRIFT ' + p, rec ? 'NEW BEST DRIFT · the bowl' : 'best ' + best.drift, rec ? 'good' : ''); }
        drift.on = false; drift.pts = 0; drift.calm = 0;
      }
    }
    // ---------- the hill climb ----------
    const P = polar(lx, lz), g0 = C.gates[0], gl = C.gates[C.gates.length - 1];
    if (!climb.on) {
      if (climb.prevD !== null && climb.prevD < C.start && P.d >= C.start && offRoad(lx, lz, g0.ar) < 8.5) { climb.on = true; climb.t0 = t; climb.next = 0; announce('MÄKITÕUS', 'GO! up the haul roads to the rim · follow the yellow arrows', 'good'); }
    } else {
      const g = C.gates[climb.next], gp = GAMES.at(g.ar, g.d);
      if (climb.next < C.gates.length - 1 && Math.hypot(lx - gp[0], lz - gp[1]) < 14) climb.next++;
      else if (climb.next === C.gates.length - 1 && climb.prevD !== null && climb.prevD < C.finish && P.d >= C.finish && offRoad(lx, lz, gl.ar) < 8.5) {
        const ct = t - climb.t0, rec = !best.climb || ct < best.climb; if (rec) { best.climb = ct; save(); }
        announce('MÄKITÕUS ' + fmt(ct), rec ? 'NEW BEST · up to the rim' : 'best ' + fmt(best.climb), rec ? 'good' : ''); climb.on = false;
      }
      if (climb.on && t - climb.t0 > 300) { climb.on = false; announce('MÄKITÕUS', 'over 5 minutes: stopped', ''); }
    }
    // ---------- VEEHÜPE: skipping over the lake ----------
    if (!skip.on) {
      if (px !== null && pz < Wt.lip && lz >= Wt.lip && Math.abs(lx - Wt.x) < 5 && car.vz > 8) { skip.on = true; skip.t0 = t; skip.max = 0; skip.wet = false; }
    } else {
      const u = lz - Wt.lip, wet = !!(quarry && quarry.waterAt(car.px, car.pz) > -1e8); if (wet) skip.wet = true; skip.max = Math.max(skip.max, u);
      const across = skip.wet && !wet && u > 60, stop = (skip.wet && v < 1.5) || car.vz < -1 || t - skip.t0 > 15 || Math.abs(lx - Wt.x) > 40;
      if (across || stop) {
        const dm = Math.round(skip.max), rec = !best.water || dm > best.water; if (rec) { best.water = dm; save(); }
        if (skip.wet || across) announce(across ? 'ACROSS THE LAKE' : 'VEEHÜPE ' + dm + ' m', (across ? dm + ' m · ' : '') + (rec ? 'NEW BEST over the water' : 'best ' + best.water + ' m'), rec || across ? 'good' : '');
        skip.on = false;
      }
    }
    // ---------- the hidden things ----------
    for (const it of ITEMS) {
      if (best.found.includes(it.id) || Math.abs(lx - it.x) > 3.5 || Math.abs(lz - it.z) > 3.5 || Math.hypot(lx - it.x, lz - it.z) > 3.5) continue;
      best.found.push(it.id); save(); if (quarry && quarry.hideItem) quarry.hideItem(it.id);
      const n = best.found.length; announce('FOUND: ' + it.name, n + ' / ' + ITEMS.length + ' hidden things in the quarry' + (n === ITEMS.length ? ' · ALL FOUND!' : ''), 'good');
    }
    climb.prevD = P.d; px = lx; pz = lz;
    // ---------- the clock at the top ----------
    let h = '';
    if (climb.on) h = `<div style="font-size:11px;letter-spacing:.08em;opacity:.8">MÄKITÕUS · gate ${Math.min(climb.next + 1, C.gates.length)} / ${C.gates.length}</div><div style="font:700 26px/1.1 Barlow,system-ui,Arial">${fmt(t - climb.t0)}</div>${best.climb ? `<div style="opacity:.75">best ${fmt(best.climb)}</div>` : ''}`;
    else if (lap.on || drift.on) h = `<div style="font-size:11px;letter-spacing:.08em;opacity:.8">RINGRADA</div>${lap.on ? `<div style="font:700 24px/1.1 Barlow,system-ui,Arial">${fmt(t - lap.t0)}</div>` : ''}${drift.on ? `<div style="font:800 18px/1.2 Barlow,system-ui,Arial;color:#ffd84a">DRIFT ${Math.round(drift.pts)}</div>` : ''}<div style="opacity:.75">${best.lap ? 'best lap ' + fmt(best.lap) : ''}${best.lap && best.drift ? ' · ' : ''}${best.drift ? 'best drift ' + best.drift : ''}</div>`;
    show(h);
  }
  return { update, reset, get best() { return best; }, get found() { return best.found; }, get state() { return { lap: { ...lap }, drift: { ...drift }, climb: { ...climb }, t }; } };
}

// (step 76) ROAD EVOLUTION along a rally stage: where the cars drive (the racing line), where they cut the inside of an asphalt corner and
// drag dirt onto it, and where they come off gravel onto asphalt and carry dirt out with them. The shape of it comes from the road alone
// (computed once per stage); how much of it there is comes from your place in the start order (main.js -> scene.setRoadEvo).
// Used by scene.js (a vertex attribute on the stage road ribbon: the road shader draws the ruts, the dirt and the drying line) and by
// main.js (the grip under each wheel), so what you see is what the tyres feel.
import { SURF } from './world.js';

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const TRACK = 0.78; // half the track width (m): the two wheel tracks either side of the line
// how much of a car-wide band around the line (dl = metres from the line's centre): 1 on it, 0 past ~1.6 m
export const bandAt = (dl) => 1 - smooth((Math.abs(dl) - 0.9) / 0.7);
// the two wheel tracks (ruts): 1 in a track, 0 between and outside them (same curve as the shader)
export function trackAt(dl) { const e = (Math.abs(dl) - TRACK) / 0.3; return Math.exp(-e * e); }

export function roadEvo(world) {
  if (world.evo !== undefined) return world.evo;
  if (!world.stage || !world.road) return (world.evo = null);
  const { curv } = world.road, M = world.M, DS = world.DS, hw = world.halfW;
  const box = (a, w) => { const o = new Float32Array(M); let s = 0, n = 0; for (let i = -w; i <= w; i++) if (i >= 0 && i < M) { s += a[i]; n++; } for (let i = 0; i < M; i++) { o[i] = s / n; const j0 = i - w, j1 = i + w + 1; if (j0 >= 0) { s -= a[j0]; n--; } if (j1 < M) { s += a[j1]; n++; } } return o; };
  // the line: the middle of the road on the straights (a narrow rally road), swinging to the inside of a bend by how tight it is
  const k1 = box(curv, Math.round(21 / DS)), lim = Math.max(0, hw - 1.05), raw = new Float32Array(M);
  for (let i = 0; i < M; i++) raw[i] = lim * Math.tanh(k1[i] * 110);
  const line = box(raw, Math.round(9 / DS));
  // asphalt corners cut on the inside (signed: + = the inside is on the +lateral side), and the dirt carried out of gravel onto asphalt
  const surf = new Uint8Array(M); for (let i = 0; i < M; i++) surf[i] = world.roadSurfAt(i * DS);
  const cutR = new Float32Array(M), carry = new Float32Array(M);
  for (let i = 0; i < M; i++) if (surf[i] === SURF.TARMAC) cutR[i] = Math.sign(k1[i]) * smooth((Math.abs(k1[i]) - 1 / 450) / (1 / 90 - 1 / 450));
  const cut = box(cutR, Math.round(12 / DS));
  for (let i = 0; i < M; i++) if (surf[i] !== SURF.TARMAC) cut[i] = 0;
  let from = -1e9; // the last sample of a loose road before this asphalt
  for (let i = 0; i < M; i++) {
    if (surf[i] !== SURF.TARMAC) { from = i; continue; }
    const d = (i - from) * DS; if (d < 320) carry[i] = Math.exp(-d / 85);
  }
  const lerp = (a, idx, t) => a[idx] + (a[Math.min(M - 1, idx + 1)] - a[idx]) * t;
  const E = {
    line, cut, carry,
    lineAt: (idx, t) => lerp(line, idx, t),
    // dirt on the asphalt at (idx, t), lat metres from the centre (+ = the +lateral side): 0..1 before the start order scales it
    dirtAt(idx, t, lat) {
      const c = lerp(cut, idx, t), cr = lerp(carry, idx, t); if (!c && !cr) return 0;
      const ei = hw - lat * Math.sign(c || 1); // metres in from the inside edge
      const cm = Math.abs(c) * (1 - smooth((ei - 0.2) / 1.6));
      const dl = lat - lerp(line, idx, t), tw = Math.exp(-(((Math.abs(dl) - TRACK) / 0.45) ** 2));
      return Math.min(1, cm + cr * (0.35 + 0.65 * tw));
    },
  };
  return (world.evo = E);
}

// how much the road has evolved for a car starting `pos` (1 = first on the road) of n: ruts / dirt / the drying line
// ruts: the loose surface swept into two packed tracks (dry) or cut into ruts (wet); dirt: gravel and mud on the asphalt; dry: how much of a
// wet road's line the cars ahead have dried (none while it pours: the rain keeps it wet)
export function evoLevels(pos, rainNow) {
  const ahead = Math.max(0, (pos || 1) - 1);
  return {
    ruts: Math.min(1, ahead / 7),
    dirt: Math.min(1, ahead / 9),
    dry: Math.min(0.8, 0.1 * ahead) * (1 - 0.75 * Math.min(1, Math.max(0, rainNow))),
  };
}

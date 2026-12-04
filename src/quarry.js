// (3 Dec, step 62, Ats: 'the Estonian one, as little cost as possible so the game is not slowed down; large enough to spend time there
// besides the game; signs how to get out; add whatever is cool, and one or two jumps for the records') THE OLD QUARRY (Vana karjäär):
// a flooded limestone quarry in the spirit of Rummu, reached through an old tunnel at the end of a dirt path on every stage (world.js
// quarryGate), open in the free drive. It is built only when the car first drives in (a moment's fade), far away from the stage (40 km), so
// the stage never draws it and it never draws the stage (the camera sees 875 m). Inside it costs about the same as nothing: the ground is
// one mesh, everything built is ONE merged mesh (props, ruins, machines, ramps, signs: one atlas), the water one, the trees two instanced
// meshes. About 900 x 800 m:
//   - THE PIT: a floor with a shallow turquoise lake and the drowned prison's walls and watchtower standing in it, two benches (8 m and
//     16 m) and the rim (24 m), joined by three haul roads; limestone walls with their layers.
//   - SUUR HÜPE: a wooden kicker on the floor with a long landing hill (records: 50 m+). VEEHÜPE: a kicker off the shore over the lake.
//   - THE BOWL: a banked ring on the floor's east end. THE ASH HILL: a big grey spoil heap on the rim, north. Forest around the rim.
//   - Rusty machines (an excavator, a dumper, a conveyor), oil barrels and fences that the car knocks over (breakables.js).
//   - VÄLJAPÄÄS signs at every turn of the way out; the tunnel on the floor's west end takes you back to the stage path.
// The car drives on heightAt / surfaceAt / collideCircle given here (main.js swaps them in while inside).
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { SURF } from './world.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const Q = { X0: 40000, Z0: 40000, AX: 230, AZ: 170, waterY: 0.12 };
const AX = Q.AX, AZ = Q.AZ;
// the terraces: (d = metres outside the floor's edge) floor 0, bench 1 at 8 m (d 6-40), bench 2 at 16 m (d 46-80), the rim at 24 m from 86,
// the edge of the world from 190
function terr(d) {
  if (d < 0) return 0;
  if (d < 4) return 8 * smooth(d / 4);
  if (d < 40) return 8;
  if (d < 44) return 8 + 8 * smooth((d - 40) / 4);
  if (d < 80) return 16;
  if (d < 84) return 16 + 8 * smooth((d - 80) / 4);
  if (d < 190) return 24;
  return 24 + 26 * smooth((d - 190) / 18);
}
const flatW = (d) => (d < -2 ? 1 : d > 8 && d < 38 ? 1 : d > 48 && d < 78 ? 1 : d > 88 && d < 188 ? 1 : 0);
// the haul roads: straight up across a wall, at angle ar round the pit, from d0 (height y0) to d1 (y1), half width hw
const RAMPS = [{ ar: -2.5, d0: -45, d1: 20, y0: 0, y1: 8, hw: 6 }, { ar: 2.3, d0: 12, d1: 72, y0: 8, y1: 16, hw: 6 }, { ar: 0.35, d0: 52, d1: 112, y0: 16, y1: 24, hw: 6 }];
const LAKE = { x: 40, z: 20, rx: 110, rz: 65 };
const BOWL = { x: 172, z: 6 };
const HILL = { x: 0, z: 312, r: 92, h: 19 };
const J1 = { z: -105, lip: 0, run: -130 }; // SUUR HÜPE: along +x
const J2 = { x: 110, lip: -36 }; // VEEHÜPE: along +z
const at = (a, d) => { const q = 1 + d / 200; return [AX * q * Math.cos(a), AZ * q * Math.sin(a)]; };
const EXC = { x: -150, z: -40, rot: 0.7 }, STONES = 18;
const radial = (a) => { const x = AX * Math.cos(a), z = AZ * Math.sin(a), l = Math.hypot(x, z); return [x / l, z / l]; }; // (d grows this way)
// (4 Dec, step 82, Ats picked from the list: bowl laps + a drift score, and a hill climb) THE GAMES, timed by quarrygames.js (local frame):
//   bowl: the lap line across the ring on the bowl's south side (r0-r1 from its centre);
//   climb: up the three haul roads to the rim: start across the first at d = start, gates in order (the foot and the top of each road),
//   the finish across the last at d = finish; the yellow arrows on the benches point to the next road's foot
export const GAMES = {
  bowl: { x: BOWL.x, z: BOWL.z, r0: 24, r1: 46, rIn: 20, rOut: 56 },
  climb: { start: -36, finish: 108, gates: [{ ar: RAMPS[0].ar, d: 16 }, { ar: RAMPS[1].ar, d: 16 }, { ar: RAMPS[1].ar, d: 68 }, { ar: RAMPS[2].ar, d: 56 }, { ar: RAMPS[2].ar, d: 108 }],
    arrows: [[RAMPS[0].ar - 0.12, 24, -1], [-3.25, 24, -1], [RAMPS[1].ar - 0.1, 62, -1], [1.3, 62, -1]] }, // [angle, d, the way along the bench (-1: angle down)]
  // (step 83) SUUR HÜPE's distance boards (metres from the lip, both sides of the landing) and painted lines across the landing;
  // VEEHÜPE's skipping game: the buoys and boards over the lake, from its lip along +z (the far shore about 100 m on)
  jump1: { lip: J1.lip, z: J1.z, marks: [20, 30, 40, 50, 60, 70] },
  water: { x: J2.x, lip: J2.lip, marks: [20, 40, 60, 80, 100] },
  // (step 83) TEN HIDDEN THINGS round the quarry (found by driving up to them, kept in this browser): local x, z
  items: [
    { id: 'elk', name: 'the gold elk', x: HILL.x + 3, z: HILL.z - 2 },
    { id: 'helmet', name: 'an old rally helmet', x: 8, z: -2 },
    { id: 'wheel', name: 'a spare wheel', x: 0, z: 0, at: [2.7, 12, 4] },
    { id: 'oil', name: 'a can of oil', x: 157, z: -129 },
    { id: 'gnome', name: 'a garden gnome', x: 0, z: 0, at: [-0.5, 66, 0] },
    { id: 'sign', name: 'the Tohvri road sign', x: 0, z: 0, at: [2.0, 140, 0] },
    { id: 'hubcap', name: 'a lost hubcap', x: J1.lip + 96, z: J1.z + 11 },
    { id: 'crate', name: 'a Sauga Saun crate', x: -67, z: -147 },
    { id: 'antler', name: 'a moose antler', x: 0, z: 0, at: [1.6, 30, 0] },
    { id: 'radio', name: 'an old radio', x: 0, z: 0, at: [-1.6, 70, 0] },
  ],
  at, radial, AX, AZ,
};
for (const it of GAMES.items) if (it.at) { const [x, z] = at(it.at[0], it.at[1]), r = radial(it.at[0]); it.x = x - r[1] * it.at[2]; it.z = z + r[0] * it.at[2]; } // (beside a spot: across the radial)

export function createQuarry({ scene, world, breakables, noise }) {
  const N = noise || world.N, X0 = Q.X0, Z0 = Q.Z0;
  const polar = (lx, lz) => { const q = Math.hypot(lx / AX, lz / AZ); return { q, d: (q - 1) * 200, a: Math.atan2(lz / AZ, lx / AX) }; };
  function rampAt(lx, lz, P) {
    let best = null;
    for (const R of RAMPS) {
      let da = P.a - R.ar; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const arcR = Math.hypot(AX * P.q * Math.sin(P.a), AZ * P.q * Math.cos(P.a)), lat = Math.abs(da) * arcR;
      if (lat > R.hw + 5 || P.d < R.d0 - 4 || P.d > R.d1 + 4) continue;
      const t = clamp((P.d - R.d0) / (R.d1 - R.d0), 0, 1), w = (1 - smooth((lat - R.hw) / 5)) * smooth((P.d - R.d0 + 4) / 4) * smooth((R.d1 + 4 - P.d) / 4);
      if (!best || w > best.w) best = { y: R.y0 + (R.y1 - R.y0) * t, w };
    }
    return best;
  }
  function lakeE(lx, lz) { return Math.hypot((lx - LAKE.x) / LAKE.rx, (lz - LAKE.z) / LAKE.rz); }
  // the ground, in the quarry's own frame
  function H(lx, lz) {
    const P = polar(lx, lz);
    let y = terr(P.d);
    const fw = flatW(P.d);
    if (fw) y += (P.d > 86 ? 1.1 : P.d < 0 ? 0.18 : 0.3) * N.n2(lx * 0.03 + 11, lz * 0.03 - 7);
    const R = rampAt(lx, lz, P); if (R) y = y + (R.y - y) * R.w;
    // the lake: a shallow bed (0.75 m under the floor)
    const e = lakeE(lx, lz); if (e < 1.12) y -= 0.75 * smooth((1.12 - e) / 0.28);
    // the ash hill
    const hr = Math.hypot(lx - HILL.x, lz - HILL.z); if (hr < HILL.r) y += HILL.h * (0.5 + 0.5 * Math.cos(Math.PI * hr / HILL.r));
    // the bowl: a banked ring (inner flat to 26 m, the bank up to 6 m at 40 m, the back down to 52 m)
    const br = Math.hypot(lx - BOWL.x, lz - BOWL.z);
    if (br < 54) { const b = br < 26 ? 0 : br < 40 ? 6 * ((br - 26) / 14) ** 1.6 : 6 * (1 - smooth((br - 40) / 12)); y = Math.max(y, b); }
    // SUUR HÜPE: the kicker (3.4 m over 18 m, steepest at the lip), the gap, the landing hill (up at 30-40 m, down to 90 m)
    { const lw = Math.abs(lz - J1.z); if (lw < 9 && lx > J1.lip - 20 && lx < J1.lip + 92) {
      const u = lx - J1.lip, side = 1 - smooth((lw - 5) / 4);
      const p = u <= 0 ? 3.4 * ((u + 18) / 18) ** 2 * (u > -18 ? 1 : 0) : u < 1.6 ? 3.4 * (1 - smooth(u / 1.6)) : u < 30 ? 0 : u < 40 ? 3.2 * smooth((u - 30) / 10) : 3.2 * (1 - smooth((u - 40) / 50));
      y = Math.max(y, p * side); } }
    // VEEHÜPE: off the shore, over the lake (2.6 m over 14 m)
    { const lw = Math.abs(lx - J2.x); if (lw < 7 && lz > J2.lip - 15 && lz < J2.lip + 2) {
      const u = lz - J2.lip, side = 1 - smooth((lw - 4) / 3), p = u <= 0 ? 2.6 * ((u + 14) / 14) ** 2 : 2.6 * (1 - smooth(u / 1.6));
      y = Math.max(y, p * side); } }
    return y;
  }
  function S(lx, lz) {
    const P = polar(lx, lz);
    if (Math.abs(lz - J1.z) < 5 && lx > J1.lip - 18 && lx < J1.lip) return SURF.TARMAC; // (the planks)
    if (Math.abs(lx - J2.x) < 4 && lz > J2.lip - 14 && lz < J2.lip) return SURF.TARMAC;
    if (lakeE(lx, lz) < 1.15) return SURF.MUD;
    if (Math.hypot(lx - BOWL.x, lz - BOWL.z) < 52) return SURF.DIRT;
    if (rampAt(lx, lz, P)) return SURF.GRAVEL;
    if (Math.hypot(lx - HILL.x, lz - HILL.z) < HILL.r * 0.9) return SURF.GRAVEL;
    return P.d > 88 ? SURF.GRASS : SURF.GRAVEL;
  }
  // ---- the solid things: circles (x, z, r, top) on a 16 m grid; the edge of the world ----
  const CG = 16, cells = new Map(), key = (i, j) => i * 73856093 + j;
  function solid(lx, lz, r, top) { const o = { x: lx, z: lz, r, top }; for (let i = Math.floor((lx - r) / CG); i <= Math.floor((lx + r) / CG); i++) for (let j = Math.floor((lz - r) / CG); j <= Math.floor((lz + r) / CG); j++) { const k = key(i, j); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(o); } return o; }
  const hit = { nx: 0, nz: 0, pen: 0, kind: 2, rock: 0 };
  function collide(x, z, r, y) {
    const lx = x - X0, lz = z - Z0; let best = 0;
    const c = cells.get(key(Math.floor(lx / CG), Math.floor(lz / CG)));
    if (c) for (const o of c) {
      if (y !== undefined && y > o.top) continue;
      const dx = lx - o.x, dz = lz - o.z, rr = r + o.r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-3, pen = rr - d; if (pen > best) { best = pen; hit.nx = dx / d; hit.nz = dz / d; hit.kind = o.tree ? 1 : 2; hit.rock = 0; } }
    }
    if (movers && (y === undefined || y < dump.top)) { const dx = lx - dump.x, dz = lz - dump.z, rr = r + dump.r, d2 = dx * dx + dz * dz; // (step 84: the dumper, where it is now)
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-3, pen = rr - d; if (pen > best) { best = pen; hit.nx = dx / d; hit.nz = dz / d; hit.kind = 2; hit.rock = 0; } } }
    const P = polar(lx, lz); // (the edge of the world: a wall nobody gets over)
    if (P.d > 200) { const gx = lx / (AX * AX), gz = lz / (AZ * AZ), l = Math.hypot(gx, gz) || 1, pen = (P.d - 200) * 0.6 + r; if (pen > best) { best = pen; hit.nx = -gx / l; hit.nz = -gz / l; hit.kind = 2; } }
    if (best <= 0) return null; hit.pen = best; return hit;
  }
  // ---- (step 84) the moving machines: the dumper's round (a closed path on the first haul road), the conveyor's line ----
  const DPATH = (() => { const R0 = RAMPS[0], P = [], rd = radial(R0.ar), tg = [-rd[1], rd[0]], L = 3.2, d0 = -62, d1 = 30;
    const pt = (d, off) => { const [x, z] = at(R0.ar, d); return [x + tg[0] * off, z + tg[1] * off]; };
    for (let d = d0; d <= d1; d += 2) P.push(pt(d, -L)); // up the left lane
    for (let a = 0; a <= Math.PI; a += Math.PI / 10) { const [x, z] = at(R0.ar, d1); P.push([x + (-Math.cos(a) * tg[0] + Math.sin(a) * rd[0]) * L, z + (-Math.cos(a) * tg[1] + Math.sin(a) * rd[1]) * L]); } // round on the bench
    for (let d = d1; d >= d0; d -= 2) P.push(pt(d, L)); // down
    for (let a = 0; a <= Math.PI; a += Math.PI / 10) { const [x, z] = at(R0.ar, d0); P.push([x + (Math.cos(a) * tg[0] - Math.sin(a) * rd[0]) * L, z + (Math.cos(a) * tg[1] - Math.sin(a) * rd[1]) * L]); } // round on the floor
    const S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    return { P, S, L: S[S.length - 1] }; })();
  const dumpAt = (s) => { s = ((s % DPATH.L) + DPATH.L) % DPATH.L; let k = 1; while (k < DPATH.S.length - 1 && DPATH.S[k] < s) k++; const a = DPATH.P[k - 1], b = DPATH.P[k], t = (s - DPATH.S[k - 1]) / ((DPATH.S[k] - DPATH.S[k - 1]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const CONV = (() => { const a = 2.7, [ax, az] = at(a, -6), [bx, bz] = at(a, 44); return { ax, az, bx, bz, ya: H(ax, az) + 1 + 0.3, yb: 17.5 + 0.3 }; })();
  let movers = null, mt = 0; const dump = { x: 0, z: 0, r: 3.2, top: 4 };
  const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _e = new THREE.Euler();
  function place(P, M) { const t = P.t, src = t.pos, sn = t.nrm, o = P.o * 3; _n.getNormalMatrix(M); const e = M.elements, ne = _n.elements;
    for (let i = 0; i < src.length; i += 3) { const x = src[i], y = src[i + 1], z = src[i + 2];
      movers.pos[o + i] = e[0] * x + e[4] * y + e[8] * z + e[12]; movers.pos[o + i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; movers.pos[o + i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const a = sn[i], b = sn[i + 1], c = sn[i + 2]; movers.nrm[o + i] = ne[0] * a + ne[3] * b + ne[6] * c; movers.nrm[o + i + 1] = ne[1] * a + ne[4] * b + ne[7] * c; movers.nrm[o + i + 2] = ne[2] * a + ne[5] * b + ne[8] * c; } }
  function updateMovers(dt) {
    if (!movers) return; mt += dt;
    // the excavator: 16 s: dig (arm down, 0-3 s), lift and swing 1.7 rad (3-7), dump (7-9), swing back and lower (9-14), rest
    const c = mt % 16, sm = (u) => u * u * (3 - 2 * u), seg = (a, b) => sm(Math.max(0, Math.min(1, (c - a) / (b - a))));
    const swing = 1.7 * (seg(3, 7) - seg(9, 13)), lift = 0.5 * seg(2.5, 5) - 0.5 * seg(10, 14) - 0.22 * (seg(0, 1.5) - seg(1.5, 3)), y0 = H(EXC.x, EXC.z);
    _m.makeRotationY(EXC.rot + swing).setPosition(EXC.x, y0, EXC.z);
    for (const P of movers.parts) {
      if (P.k === 'house') place(P, _m);
      else if (P.k === 'arm') { _p.makeTranslation(0.4, 2.2, 1.6).multiply(new THREE.Matrix4().makeRotationX(-lift)).multiply(new THREE.Matrix4().makeTranslation(-0.4, -2.2, -1.6)); place(P, _p.premultiply(_m)); }
      else if (P.k === 'dumper') {
        const s = mt * 5, [x, z] = dumpAt(s), [x2, z2] = dumpAt(s + 2), [x0, z0] = dumpAt(s - 2), yaw = Math.atan2(x2 - x0, z2 - z0), y = H(x, z), pitch = Math.atan2(H(x2, z2) - H(x0, z0), 4);
        _e.set(-pitch, yaw, 0, 'YXZ'); _p.makeRotationFromEuler(_e).setPosition(x, y, z); place(P, _p); dump.x = x; dump.z = z;
      } else { // a stone on the belt
        const u = ((mt * 1.3 / Math.hypot(CONV.bx - CONV.ax, CONV.bz - CONV.az)) + P.n / STONES) % 1;
        _p.makeRotationY(P.n * 1.7).setPosition(CONV.ax + (CONV.bx - CONV.ax) * u, CONV.ya + (CONV.yb - CONV.ya) * u, CONV.az + (CONV.bz - CONV.az) * u); place(P, _p);
      }
    }
    movers.g.attributes.position.needsUpdate = true; movers.g.attributes.normal.needsUpdate = true;
  }
  const EXIT = { x: -229, z: 0 }; // the tunnel's mouth (west end of the floor), facing east
  const api = {
    heightAt: (x, z) => H(x - X0, z - Z0), surfaceAt: (x, z) => S(x - X0, z - Z0), collideCircle: collide,
    waterAt: (x, z) => (lakeE(x - X0, z - Z0) < 1.05 ? Q.waterY : -1e9), waterY: Q.waterY,
    spawn: { x: X0 - 214, z: Z0, yaw: -Math.PI / 2 }, // (out of the tunnel, east)
    atExit: (x, z) => x - X0 < EXIT.x + 2.5 && Math.abs(z - Z0 - EXIT.z) < 4.5,
    get built() { return !!group; }, build, show, group: null, X0, Z0,
    update: (dt) => { if (group && group.visible) updateMovers(dt); }, // (step 84: the machines move)
    get dumper() { return { x: dump.x + X0, z: dump.z + Z0 }; },
  };
  // ================= the pictures =================
  let group = null;
  function show(v) { if (group) group.visible = v; }
  function build() {
    if (group) { show(true); return; }
    group = new THREE.Group(); api.group = group;
    const atlas = signAtlas(8), WHITE = whiteUV(8);
    // ---- the ground: one grid, 4 m, coloured by what it is (limestone layers on the walls, gravel, grass, ash, the lake bed) ----
    const G = 3.5, x0 = -441, x1 = 441, z0 = -399, z1 = 399, nx = Math.round((x1 - x0) / G) + 1, nz = Math.round((z1 - z0) / G) + 1;
    const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
    const LIME = C(0xcfcac0), LIME2 = C(0xb9b4aa), GRAV = C(0xa89f90), GRASS = C(0x5f7a3a), ASH = C(0x8e8f8c), BED = C(0x6f8a84), DIRT = C(0x7a6548), PLANK = C(0x8a6a44);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const lx = x0 + i * G, lz = z0 + j * G, y = H(lx, lz), k = j * nx + i;
      pos[k * 3] = lx; pos[k * 3 + 1] = y; pos[k * 3 + 2] = lz; uv[k * 2] = lx / 7; uv[k * 2 + 1] = lz / 7;
      const s = Math.max(Math.abs(H(lx + 1.5, lz) - H(lx - 1.5, lz)), Math.abs(H(lx, lz + 1.5) - H(lx, lz - 1.5))) / 3, sf = S(lx, lz);
      let c;
      if (s > 0.55 && !rampAt(lx, lz, polar(lx, lz))) { const band = Math.floor(y / 1.3) % 3; c = band === 0 ? LIME : band === 1 ? LIME2 : [LIME[0] * 0.93, LIME[1] * 0.92, LIME[2] * 0.9]; } // (the layers)
      else if (sf === SURF.GRASS) { const n = N.n2(lx * 0.05, lz * 0.05) * 0.12; c = [GRASS[0] * (1 + n), GRASS[1] * (1 + n), GRASS[2]]; }
      else if (sf === SURF.MUD) c = y < Q.waterY ? BED : [0.42, 0.38, 0.31];
      else if (sf === SURF.DIRT) c = DIRT;
      else if (sf === SURF.TARMAC) c = PLANK;
      else if (Math.hypot(lx - HILL.x, lz - HILL.z) < HILL.r) c = ASH;
      else { const n = N.n2(lx * 0.08 + 3, lz * 0.08) * 0.1 + N.n2(lx * 0.015 - 9, lz * 0.015 + 4) * 0.16; c = [GRAV[0] * (1 + n), GRAV[1] * (1 + n * 1.05), GRAV[2] * (1 + n * 1.1)]; }
      col.set(c, k * 3);
    }
    let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); gg.setIndex(new THREE.BufferAttribute(idx, 1)); gg.computeVertexNormals();
    const gm = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, map: grainTex(), roughness: 0.95, metalness: 0 }));
    gm.receiveShadow = true; group.add(gm);
    // ---- the water: turquoise, glassy ----
    const wg = new THREE.CircleGeometry(1, 48); wg.rotateX(-Math.PI / 2); wg.scale(LAKE.rx * 1.06, 1, LAKE.rz * 1.06); wg.translate(LAKE.x, Q.waterY, LAKE.z);
    const wm = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x2fa7a0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.78 }));
    wm.receiveShadow = true; group.add(wm);
    // ---- everything built: one mesh ----
    const m = new Mesher({ uv: WHITE });
    const gy = (lx, lz) => H(lx, lz);
    const box = (lx, lz, y, sx, sy, sz, rot, c) => m.box(lx, y + sy / 2, lz, sx, sy, sz, rot, c);
    // the tunnel mouth (west wall): a concrete portal, dark inside, limestone blocks round it
    portal(m, EXIT.x - 1, gy(EXIT.x + 3, 0), 0, Math.PI / 2);
    for (let k = -1; k <= 1; k += 2) solid(EXIT.x - 1, k * 5.4, 1.2, 99);
    // the drowned prison: walls in the lake (windows as gaps), a watchtower, a guard house; graffiti stripes
    const PR = { x: 30, z: 22 };
    const wall = (ax, az, bx, bz, h, holes) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4)), rot = Math.atan2(bx - ax, bz - az);
      for (let k = 0; k < n; k++) {
        if (holes && k % 3 === 1) { const t = (k + 0.5) / n, cx = ax + (bx - ax) * t, cz = az + (bz - az) * t; m.box(cx, -0.5 + 0.6, cz, 0.6, 1.2, L / n, rot, 0xbdb7ab); m.box(cx, h - 0.6, cz, 0.6, 1.2, L / n, rot, 0xbdb7ab); continue; }
        const t = (k + 0.5) / n, cx = ax + (bx - ax) * t, cz = az + (bz - az) * t, hh = h * (0.55 + 0.45 * ((k * 37) % 7) / 6);
        m.box(cx, -0.6 + hh / 2, cz, 0.6, hh, L / n + 0.02, rot, k % 4 === 0 ? 0xc9c2b4 : 0xb3ad9f);
        if (k % 5 === 2) m.box(cx + Math.cos(rot) * 0.31, 1.2, cz - Math.sin(rot) * 0.31, 0.02, 0.9, L / n * 0.8, rot, [0xd8452f, 0x2f6fd8, 0xe0c020, 0x30a050][k % 4]);
        solid(cx, cz, Math.max(0.6, L / n / 2), hh - 0.6);
      }
    };
    wall(PR.x - 40, PR.z - 18, PR.x + 30, PR.z - 18, 5.5, true); wall(PR.x - 40, PR.z + 16, PR.x + 22, PR.z + 16, 6.5, true);
    wall(PR.x - 40, PR.z - 18, PR.x - 40, PR.z + 16, 5, false); wall(PR.x - 10, PR.z - 18, PR.x - 10, PR.z + 4, 4.5, true);
    { const tx = PR.x + 30, tz = PR.z + 16; box(tx, tz, -0.6, 3.4, 9, 3.4, 0.2, 0xb9b2a4); box(tx, tz, 8.4, 4.4, 0.3, 4.4, 0.2, 0x5a5048); box(tx, tz, 8.7, 4, 1.4, 0.2, 0.2, 0x6a5f55); m.gable(tx, 10.1, tz, 4.6, 4.6, 1.6, 0.2, 0x3f3a36); solid(tx, tz, 2.4, 10.5); }
    // SUUR HÜPE: the kicker's planks and posts, the landing hill's edge boards, its board
    kicker(m, (u) => [J1.lip + u, J1.z], [0, 1], 18, 3.4, 4.9, gy);
    sign(m, J1.run + 6, J1.z + 9, gy(J1.run + 6, J1.z + 9), [-1, 0], 3, 'big', 8);
    // VEEHÜPE
    kicker(m, (u) => [J2.x, J2.lip + u], [1, 0], 14, 2.6, 3.9, gy);
    sign(m, J2.x + 8, J2.lip - 40, gy(J2.x + 8, J2.lip - 40), [0, -1], 4, 'big', 8);
    // machines: an excavator (by the floor's south-west), a dumper truck, a conveyor up the north-west wall, a container, a crusher
    excavator(m, EXC.x, EXC.z, gy(EXC.x, EXC.z), EXC.rot); solid(EXC.x, EXC.z, 3.6, 7);
    { const a = 2.7, [ax, az] = at(a, -6), [bx, bz] = at(a, 44), L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bx - ax, bz - az), ya = gy(ax, az) + 1, yb = 17.5; const n = Math.round(L / 3);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ya + (yb - ya) * t; m.box(x, y, z, 1.6, 0.25, L / n + 0.05, rot, 0x6b4a32); if (k % 3 === 0) { box(x, z, gy(x, z), 0.3, Math.max(0.5, y - gy(x, z)), 0.3, rot, 0x5a3c2a); solid(x, z, 0.5, y); } } }
    box(-60, -140, gy(-60, -140), 2.5, 2.6, 6.1, 1.2, 0x2f5f7a); solid(-60, -140, 3, 2.6);
    box(150, -120, gy(150, -120), 5, 4, 5, 0.3, 0x7a3c22); box(150, -120, gy(150, -120) + 4, 3, 2.5, 3, 0.3, 0x5c3a26); solid(150, -120, 3.4, 6.5);
    // oil barrels and fences: knocked over (breakables)
    const brk = [];
    const barrel = (lx, lz, c) => { const y = gy(lx, lz); m.cone(lx, y, lz, 0.32, 0.32, 0.9, 10, c); brk.push({ x: lx, z: lz, r: 0.32, kind: 'post', boxes: [[lx, y + 0.45, lz, 0.68, 0.92, 0.68, 0, c]] }); };
    for (let k = 0; k < 14; k++) barrel(58 + (k % 4) * 0.75, -82 + Math.floor(k / 4) * 0.75, k % 3 ? 0x2a5a9a : 0x9a3a2a);
    for (let k = 0; k < 10; k++) barrel(150 + (k % 5) * 0.8, 62 + Math.floor(k / 5) * 0.8, k % 2 ? 0x3a7a3a : 0x2a5a9a);
    for (let k = 0; k < 9; k++) barrel(-180 + k * 0.8, -20, k % 2 ? 0x9a3a2a : 0xb08a2a);
    const fence = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 3); let prev = null;
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, y = gy(x, z); m.box(x, y + 0.6, z, 0.12, 1.2, 0.12, 0, 0x6a5038);
        if (prev) { const mx = (x + prev[0]) / 2, mz = (z + prev[1]) / 2, my = (y + prev[2]) / 2 + 0.85, len = Math.hypot(x - prev[0], z - prev[1]), rot = Math.atan2(x - prev[0], z - prev[1]); m.box(mx, my, mz, 0.06, 0.16, len, rot, 0x8a6a48); m.box(mx, my - 0.4, mz, 0.06, 0.16, len, rot, 0x8a6a48);
          brk.push({ x: mx, z: mz, r: len * 0.4, kind: 'tape', boxes: [[x, y + 0.6, z, 0.12, 1.2, 0.12, 0, 0x6a5038], [mx, my, mz, 0.06, 0.16, len, rot, 0x8a6a48], [mx, my - 0.4, mz, 0.06, 0.16, len, rot, 0x8a6a48]] }); }
        prev = [x, z, y]; } };
    fence(-40, -60, 20, -62); fence(80, 120, 140, 110); fence(-200, 60, -170, 110);
    // rocks: limestone blocks here and there (solid)
    for (let k = 0; k < 40; k++) { const a = k * 2.399, d = k % 2 ? 22 + (k % 5) * 3 : 60 + (k % 7) * 3, [lx, lz] = at(a, d); if (rampAt(lx, lz, polar(lx, lz))) continue; const s = 0.8 + (k % 4) * 0.35, y = gy(lx, lz); rock(m, lx, y, lz, s * 1.2, s * 0.8, s, k % 2 ? 0xc4bfb3 : 0xb2ada2, k); solid(lx, lz, s * 0.9, y + s); }
    // the way out: VÄLJAPÄÄS signs (the arrow towards the next step of the way: the floor's west end, the haul roads down)
    const R = RAMPS.map((r) => ({ lo: at(r.ar, r.d0 + 6), hi: at(r.ar, r.d1 - 4) }));
    const W0 = [-205, 0];
    const exitSign = (p, to) => { const dx = to[0] - p[0], dz = to[1] - p[1], l = Math.hypot(dx, dz); sign(m, p[0], p[1], gy(p[0], p[1]), [dx / l, dz / l], 0, 'exit', 8); };
    exitSign([150, -60], W0); exitSign([120, 60], W0); exitSign([-60, -40], W0); exitSign([-60, 70], W0); exitSign([60, -130], W0);
    exitSign(at(-2.5 + 0.075, 24), R[0].lo); exitSign(at(-2.0, 22), R[0].hi); exitSign(at(-3.0, 22), R[0].hi); exitSign(at(2.3 + 0.07, 74), R[1].lo); exitSign(at(1.6, 22), R[0].hi); exitSign(at(2.8, 22), R[0].hi);
    exitSign(at(2.9, 62), R[1].hi); exitSign(at(0.35 + 0.06, 116), R[2].lo); exitSign(at(0.9, 62), R[1].hi); exitSign(at(-0.3, 62), R[1].hi);
    exitSign(at(1.4, 120), R[2].hi); exitSign(at(-0.7, 120), R[2].hi); exitSign([HILL.x + 10, HILL.z - 10], R[2].hi);
    sign(m, -198, 10, gy(-198, 10), [-1, -0.45], 2, 'board', 8); // (the welcome board by the tunnel)
    // (step 82) THE GAMES (quarrygames.js times them): the bowl's chequered line across the ring on its south side and the RINGRADA board;
    // the hill climb's start line at the foot of the first haul road with the MÄKITÕUS board, yellow arrows along the benches to the next
    // haul road, the FINIŠ line at the top of the last one, on the rim
    const CHK = tileUV(11, 8);
    const line = (P, A, B, wd) => { // a chequered strip on the ground from A to B (local), wd wide
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L)), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, px = uz * wd / 2, pz = -ux * wd / 2; // (wound to face up)
      for (let k = 0; k < n; k++) { const a0 = [A[0] + ux * L * k / n, A[1] + uz * L * k / n], a1 = [A[0] + ux * L * (k + 1) / n, A[1] + uz * L * (k + 1) / n], y = (x, z) => gy(x, z) + 0.14; // (over the ground grid's straight pieces)
        m.texQuad([a0[0] - px, y(a0[0] - px, a0[1] - pz), a0[1] - pz], [a1[0] - px, y(a1[0] - px, a1[1] - pz), a1[1] - pz], [a1[0] + px, y(a1[0] + px, a1[1] + pz), a1[1] + pz], [a0[0] + px, y(a0[0] + px, a0[1] + pz), a0[1] + pz], CHK); } };
    { const G2 = GAMES.bowl; line(null, [BOWL.x, BOWL.z - G2.r0], [BOWL.x, BOWL.z - G2.r1], 1.6); sign(m, BOWL.x + 9, BOWL.z - 54, gy(BOWL.x + 9, BOWL.z - 54), [0, 1], 8, 'big', 8); }
    { const C = GAMES.climb, rd = (r) => radial(r.ar), tg = (r) => { const v = radial(r.ar); return [-v[1], v[0]]; };
      for (const [g, d, hw] of [[C.gates[0], C.start, 6.5], [C.gates[C.gates.length - 1], C.finish, 6.5]]) { const p = at(g.ar, d), t = tg(g); line(null, [p[0] - t[0] * hw, p[1] - t[1] * hw], [p[0] + t[0] * hw, p[1] + t[1] * hw], 1.4); }
      { const r = C.gates[0], p = at(r.ar, C.start - 4), t = tg(r), v = rd(r); sign(m, p[0] + t[0] * 9.5, p[1] + t[1] * 9.5, gy(p[0] + t[0] * 9.5, p[1] + t[1] * 9.5), [-v[0], -v[1]], 9, 'big', 8); }
      { const r = C.gates[C.gates.length - 1], p = at(r.ar, C.finish + 3), t = tg(r), v = rd(r); sign(m, p[0] + t[0] * 9.5, p[1] + t[1] * 9.5, gy(p[0] + t[0] * 9.5, p[1] + t[1] * 9.5), [-v[0], -v[1]], 10, 'big', 8); }
      for (const [a, d, sg] of C.arrows) { const p = at(a, d), q = at(a + sg * 0.1, d), dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); sign(m, p[0], p[1], gy(p[0], p[1]), [dx / l, dz / l], 12, 'exit', 8, 13); }
    }
    // (step 83) the distance boards: a number on a post (both faces), n = the distance in metres
    const numUV = (n) => { const L = [20, 30, 40, 50, 60, 70, 80, 100], k = L.indexOf(n), r = tileUV(14 + (k >> 2), 8), q = k & 3, du = (r[2] - r[0]) / 2, dv = (r[3] - r[1]) / 2;
      return [r[0] + (q % 2) * du, r[3] - (Math.floor(q / 2) + 1) * dv, r[0] + (q % 2 + 1) * du, r[3] - Math.floor(q / 2) * dv]; };
    const numBoard = (x, z, y, fx, fz, n, post) => { const rx = fz, rz = -fx, w = 1.4, h = 0.7, top = post || 1.5;
      m.box(x, y + top / 2, z, 0.1, top, 0.1, 0, 0x5a5a56);
      const V = (u, v, o) => [x + rx * u + fx * o, y + top - h + v, z + rz * u + fz * o];
      m.texQuad(V(-w / 2, 0, 0.06), V(w / 2, 0, 0.06), V(w / 2, h, 0.06), V(-w / 2, h, 0.06), numUV(n)); m.texQuad(V(w / 2, 0, -0.06), V(-w / 2, 0, -0.06), V(-w / 2, h, -0.06), V(w / 2, h, -0.06), numUV(n)); };
    const stripe = (A, B, wd, col) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L)), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, px = uz * wd / 2, pz = -ux * wd / 2, y = (x, z) => gy(x, z) + 0.13;
      for (let k = 0; k < n; k++) { const a0 = [A[0] + ux * L * k / n, A[1] + uz * L * k / n], a1 = [A[0] + ux * L * (k + 1) / n, A[1] + uz * L * (k + 1) / n];
        m.quad([a0[0] - px, y(a0[0] - px, a0[1] - pz), a0[1] - pz], [a1[0] - px, y(a1[0] - px, a1[1] - pz), a1[1] - pz], [a1[0] + px, y(a1[0] + px, a1[1] + pz), a1[1] + pz], [a0[0] + px, y(a0[0] + px, a0[1] + pz), a0[1] + pz], col); } };
    { const J = GAMES.jump1; for (const u of J.marks) { const x = J.lip + u, col = u >= 60 ? 0xd8452f : u >= 40 ? 0xf2c400 : 0xf0f0ea; stripe([x, J.z - 8], [x, J.z + 8], 0.35, col);
      for (const sd of [-1, 1]) numBoard(x, J.z + sd * 10.5, gy(x, J.z + sd * 10.5), -1, 0, u); } }
    { const Wt = GAMES.water; for (let u = 10; u <= 100; u += 10) for (const sd of [-1, 1]) { const x = Wt.x + sd * 7, z = Wt.lip + u; m.cone(x, Q.waterY - 0.25, z, 0.32, 0.06, 0.8, 8, 0xff6a1a); m.cone(x, Q.waterY + 0.42, z, 0.1, 0.02, 0.25, 6, 0xf4f4f0); }
      for (const u of Wt.marks) numBoard(Wt.x + 9, Wt.lip + u, Q.waterY - 0.3, 0, -1, u, 2.0); }
    // (step 84) THE MOVING MACHINES, one mesh whose corners are moved every frame from their templates (one draw call): the excavator's
    // house turning and its arm digging (a 16 s round: dig, swing round, dump, swing back); the dumper driving up and down the first
    // haul road (up its left lane, round on the bench, down the other, round on the floor; 5 m/s; it is solid where it is); stones going
    // up the conveyor's belt
    { const tpl = (fn) => { const t = new Mesher({ uv: WHITE }); fn(t); return t; };
      const parts = [{ t: tpl(excavatorHouse), k: 'house' }, { t: tpl(excavatorArm), k: 'arm' }, { t: tpl((t) => dumper(t, 0, 0, 0, 0)), k: 'dumper' }];
      const stone = tpl((t) => rock(t, 0, 0, 0, 0.32, 0.22, 0.28, 0x9a958a, 5));
      for (let k = 0; k < STONES; k++) parts.push({ t: stone, k: 'stone', n: k });
      let nv = 0; for (const P of parts) { P.o = nv; nv += P.t.pos.length / 3; }
      const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2);
      for (const P of parts) { col.set(P.t.col, P.o * 3); uvs.set(P.t.uv, P.o * 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-150, 10, -10), 160); // (everything that moves stays inside it)
      const mm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.75, metalness: 0.1 })); mm.castShadow = true; mm.receiveShadow = true; group.add(mm);
      movers = { parts, g, pos, nrm }; updateMovers(0); }
    // (step 83) the hidden things: their own small mesh, one range of it each (a found one is folded to a point; one draw call)
    const im = new Mesher({ uv: WHITE }), itemRange = {};
    for (const it of GAMES.items) {
      const y = gy(it.x, it.z), x = it.x, z = it.z, s0 = im.pos.length;
      if (it.id === 'elk') { im.box(x, y + 0.4, z, 1.4, 0.8, 1.4, 0, 0x8a8478); const G2 = 0xd4af37; im.box(x, y + 1.55, z, 1.2, 0.5, 0.42, 0.5, G2); for (const [a, b] of [[-0.42, -0.14], [-0.42, 0.14], [0.42, -0.14], [0.42, 0.14]]) im.box(x + a * Math.cos(0.5) + b * Math.sin(0.5), y + 1.05, z - a * Math.sin(0.5) + b * Math.cos(0.5), 0.1, 0.55, 0.1, 0.5, G2);
        const hx = x + 0.66 * Math.cos(0.5), hz = z - 0.66 * Math.sin(0.5); im.box(hx, y + 1.82, hz, 0.3, 0.42, 0.26, 0.5, G2); im.box(hx + 0.2 * Math.cos(0.5), y + 1.9, hz - 0.2 * Math.sin(0.5), 0.5, 0.2, 0.2, 0.5, G2); im.box(x - 0.1 * Math.cos(0.5), y + 1.86, z + 0.1 * Math.sin(0.5), 0.5, 0.18, 0.4, 0.5, G2); // (the neck short and thick, the long head, the hump)
        for (const sd of [-1, 1]) { im.box(hx + sd * 0.2 * Math.sin(0.5), y + 2.12, hz + sd * 0.2 * Math.cos(0.5), 0.06, 0.22, 0.06, 0.5, G2); im.box(hx + sd * 0.42 * Math.sin(0.5), y + 2.24, hz + sd * 0.42 * Math.cos(0.5), 0.36, 0.06, 0.46, 0.5, G2); } } // (the broad flat antlers)
      else if (it.id === 'helmet') { im.cone(x, Q.waterY - 0.05, z, 0.16, 0.13, 0.12, 10, 0xf2f2ee); im.cone(x, Q.waterY + 0.07, z, 0.16, 0.04, 0.14, 10, 0xc8102e); im.box(x + 0.12, Q.waterY + 0.06, z, 0.06, 0.07, 0.2, 0, 0x22262c); }
      else if (it.id === 'wheel') { im.cone(x, y, z, 0.31, 0.31, 0.2, 14, 0x1a1a1a); im.cone(x, y + 0.2, z, 0.19, 0.19, 0.01, 10, 0xb8bcc2); }
      else if (it.id === 'oil') { im.cone(x, y, z, 0.14, 0.14, 0.34, 10, 0xc8202a); im.box(x + 0.08, y + 0.4, z, 0.04, 0.1, 0.04, 0, 0xd8c020); im.box(x, y + 0.36, z, 0.2, 0.03, 0.03, 0, 0x2a2a2a); }
      else if (it.id === 'gnome') { im.cone(x, y, z, 0.16, 0.12, 0.3, 8, 0x2a5ab8); im.cone(x, y + 0.3, z, 0.1, 0.09, 0.12, 8, 0xf0d2b0); im.cone(x + 0.04, y + 0.24, z, 0.09, 0.02, 0.14, 8, 0xf4f4f0); im.cone(x, y + 0.42, z, 0.11, 0.0, 0.3, 8, 0xc8202a); }
      else if (it.id === 'sign') { im.box(x, y + 1.0, z, 0.08, 2.0, 0.08, 0, 0x8a8a8a); im.box(x, y + 1.75, z, 0.06, 0.45, 1.3, 0.3, 0x1f4fb4); im.box(x + 0.035, y + 1.75, z, 0.02, 0.36, 1.18, 0.3, 0xf4f4f0); }
      else if (it.id === 'hubcap') { im.cone(x, y + 0.01, z, 0.2, 0.17, 0.04, 14, 0xd8dce2); im.cone(x, y + 0.05, z, 0.06, 0.03, 0.02, 8, 0x9aa0a8); }
      else if (it.id === 'crate') { im.box(x, y + 0.3, z, 0.8, 0.6, 0.6, 0.4, 0x9a7244); im.box(x, y + 0.3, z, 0.82, 0.14, 0.62, 0.4, 0x6a4a2a); }
      else if (it.id === 'antler') { im.box(x, y + 0.1, z, 0.9, 0.06, 0.4, 0.8, 0xd8ccb0); for (let k = 0; k < 5; k++) im.box(x + (k - 2) * 0.16 * Math.cos(0.8), y + 0.25, z - (k - 2) * 0.16 * Math.sin(0.8), 0.05, 0.3, 0.05, 0, 0xd8ccb0); }
      else if (it.id === 'radio') { im.box(x, y + 0.18, z, 0.6, 0.36, 0.22, 1.1, 0x5a3a24); im.box(x + 0.12 * Math.sin(1.1), y + 0.2, z + 0.12 * Math.cos(1.1), 0.36, 0.2, 0.02, 1.1, 0xd8c890); im.box(x, y + 0.5, z, 0.02, 0.3, 0.02, 0, 0xb8bcc2); }
      itemRange[it.id] = [s0, im.pos.length];
    }
    const itemMesh = new THREE.Mesh(im.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.6, metalness: 0.15 }));
    itemMesh.castShadow = true; group.add(itemMesh);
    api.hideItem = (id) => { const r = itemRange[id], p = itemMesh.geometry.attributes.position; if (!r) return; const a = p.array; for (let k = r[0]; k < r[1]; k += 3) { a[k] = a[r[0]]; a[k + 1] = a[r[0] + 1]; a[k + 2] = a[r[0] + 2]; } p.needsUpdate = true; };
    for (const id of api.found || []) api.hideItem(id);
    const pm = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.82, metalness: 0.05 }));
    pm.castShadow = true; pm.receiveShadow = true; group.add(pm);
    // ---- the forest round the rim, and birches on the benches (two instanced meshes) ----
    const sp = new Mesher(); sp.cone(0, 0, 0, 0.18, 0.12, 2, 6, 0x4a3a2a); for (let k = 0; k < 4; k++) sp.cone(0, 1.6 + k * 1.9, 0, 2.3 - k * 0.48, 0.15, 2.8, 8, k % 2 ? 0x22402a : 0x1f3a26);
    const bi = new Mesher(); bi.cone(0, 0, 0, 0.16, 0.1, 6, 6, 0xd8d4c8); bi.cone(0, 3.5, 0, 1.6, 0.6, 3.5, 7, 0x6a8a3a); bi.cone(0, 6.4, 0, 1.2, 0.1, 2.2, 7, 0x5f7f34);
    const tmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const spruce = [], birch = [];
    for (let k = 0; k < 1400 && spruce.length + birch.length < 520; k++) {
      const lx = -430 + ((k * 0.618034) % 1) * 860, lz = -390 + ((k * 0.7548777) % 1) * 780, P = polar(lx, lz);
      const inPlateau = P.d > 95 && P.d < 186, onBench = (P.d > 12 && P.d < 36) || (P.d > 52 && P.d < 76);
      if (!(inPlateau || (onBench && k % 4 === 0))) continue;
      if (rampAt(lx, lz, P) || Math.hypot(lx - HILL.x, lz - HILL.z) < HILL.r + 6) continue;
      const y = H(lx, lz), s = 0.8 + ((k * 7) % 9) / 12, isB = onBench || k % 5 === 0;
      (isB ? birch : spruce).push([lx, y, lz, s, k * 1.7]); solid(lx, lz, 0.35 * s, y + (isB ? 7.5 : 9.5) * s).tree = true;
    }
    for (const [L, geo] of [[spruce, sp], [birch, bi]]) {
      const im = new THREE.InstancedMesh(geo.build(), tmat, L.length), M4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), V = new THREE.Vector3();
      L.forEach(([lx, y, lz, s, r], i) => { M4.compose(V.set(lx, y - 0.1, lz), qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, M4); });
      im.castShadow = true; im.receiveShadow = true; group.add(im);
    }
    group.position.set(X0, 0, Z0); scene.add(group); group.updateMatrixWorld(true);
    // breakables: in world coordinates (the merged mesh is moved by the group: breakables.js folds in its own frame)
    for (const b of brk) breakables.add({ ...b, x: b.x + X0, z: b.z + Z0, boxes: b.boxes.map((B) => [B[0] + X0, B[1], B[2] + Z0, B[3], B[4], B[5], B[6], B[7]]), frame: group });
    breakables.reset();
  }
  return api;
}

// ---------- the pictures' pieces ----------
// a wooden kicker over the ground's own kicker shape: planks (slanted quads, a little light / dark), the side boards, the posts under it;
// P(u) = the centre line's point at u (-L..0), side = the across direction, hw = half width
function kicker(m, P, side, L, h, hw, gy) {
  const prof = (u) => h * ((u + L) / L) ** 2 + 0.03;
  for (let u = -L, k = 0; u < 0; u += 0.75, k++) {
    const u1 = Math.min(0, u + 0.75), [ax, az] = P(u), [bx, bz] = P(u1), ya = prof(u), yb = prof(u1), c = k % 3 === 0 ? 0x7a5c3a : k % 3 === 1 ? 0x8e6c46 : 0x846440;
    const A = (x, z, y, s) => [x + side[0] * s, y, z + side[1] * s];
    m.quad(A(ax, az, ya, hw), A(bx, bz, yb, hw), A(bx, bz, yb, -hw), A(ax, az, ya, -hw), c);
    for (const s of [-1, 1]) { const g0 = gy(ax + side[0] * s * hw, az + side[1] * s * hw); m.quad(A(ax, az, Math.min(g0, ya) - 0.3, s * hw), A(bx, bz, Math.min(g0, yb) - 0.3, s * hw), A(bx, bz, yb + 0.12, s * hw), A(ax, az, ya + 0.12, s * hw), 0x5f4a32); m.quad(A(bx, bz, Math.min(g0, yb) - 0.3, s * hw), A(ax, az, Math.min(g0, ya) - 0.3, s * hw), A(ax, az, ya + 0.12, s * hw), A(bx, bz, yb + 0.12, s * hw), 0x5f4a32); }
  }
  // the lip's front
  { const [x, z] = P(0); m.quad([x + side[0] * hw, 0, z + side[1] * hw], [x - side[0] * hw, 0, z - side[1] * hw], [x - side[0] * hw, h, z - side[1] * hw], [x + side[0] * hw, h, z + side[1] * hw], 0x4a3a28); m.quad([x - side[0] * hw, 0, z - side[1] * hw], [x + side[0] * hw, 0, z + side[1] * hw], [x + side[0] * hw, h, z + side[1] * hw], [x - side[0] * hw, h, z - side[1] * hw], 0x4a3a28); }
}
// a rough rock: an icosahedron, pulled about (seeded), flat-shaded
const _ico = new THREE.IcosahedronGeometry(1, 1);
function rock(m, x, y, z, sx, sy, sz, color, seed) {
  const p = _ico.attributes.position, ix = _ico.index, V = [];
  for (let k = 0; k < p.count; k++) { const h = Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453, j = 0.78 + 0.4 * (h - Math.floor(h)); V.push([x + p.getX(k) * sx * j, y + Math.max(-0.3, p.getY(k)) * sy * j, z + p.getZ(k) * sz * j]); }
  const tri = (a, b, c) => m.tri(V[a], V[b], V[c], color, 0.12);
  if (ix) for (let k = 0; k < ix.count; k += 3) tri(ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)); else for (let k = 0; k < p.count; k += 3) tri(k, k + 1, k + 2);
}
function portal(m, x, y, z, rot) { // a concrete portal 8 m wide, dark inside, limestone blocks round it; facing (sin rot, cos rot)
  const c = Math.cos(rot), s = Math.sin(rot), P = (u, w) => [x + u * c + w * s, z - u * s + w * c]; // (u across, w out of it)
  for (const u of [-4.6, 4.6]) { const [px, pz] = P(u, 0); m.box(px, y + 3, pz, 1.2, 6, 1.4, rot + Math.PI / 2, 0x9a958c); }
  { const [px, pz] = P(0, 0); m.box(px, y + 6.6, pz, 10.4, 1.3, 1.5, rot + Math.PI / 2, 0x8f8a80); }
  { const [px, pz] = P(0, -3); m.box(px, y + 3, pz, 8, 6, 5, rot + Math.PI / 2, 0x0b0b0c); } // (the dark)
  for (let k = 0; k < 9; k++) { const u = -8 + (k % 5) * 4, w = -2.5 - Math.floor(k / 5) * 3.5, [px, pz] = P(u, w), sz = 2.2 + (k % 3) * 0.7; rock(m, px, y + (k < 5 ? 7.4 : 5.5), pz, sz * 1.2, sz * 0.7, sz, k % 2 ? 0xbeb9ae : 0xa9a498, k + 3); }
}
function excavator(m, x, z, y, rot) { // (step 84: the tracks only; the house turns and the arm digs: excavatorHouse / excavatorArm)
  const c = Math.cos(rot), s = Math.sin(rot), P = (u, w) => [x + u * c + w * s, z - u * s + w * c];
  for (const u of [-1.5, 1.5]) { const [px, pz] = P(u, 0); m.box(px, y + 0.5, pz, 0.9, 1, 5, rot, 0x2a2622); for (let k = -2; k <= 2; k++) { const [qx, qz] = P(u, k * 1.05); m.box(qx, y + 1.02, qz, 0.95, 0.06, 0.3, rot, 0x1c1a18); } }
  { const [px, pz] = P(0, 0); m.box(px, y + 1.05, pz, 1.4, 0.3, 1.4, rot, 0x2a2622); } // (the slewing ring)
}
// (step 84) the excavator's turning house (body, cab with its window, counterweight) and its arm (boom, stick, bucket), in their own frame
function excavatorHouse(m) {
  m.box(0, 1.6, 0, 3.4, 1.4, 4, 0, 0xc8961e); m.box(-0.6, 2.95, 0.6, 1.8, 1.3, 1.9, 0, 0xb8861a); m.box(-0.6, 3.05, 1.56, 1.5, 0.8, 0.04, 0, 0x2a3440);
  m.box(0, 1.8, -2.15, 3.2, 1.1, 0.5, 0, 0x8a6a1a); m.box(1.1, 2.5, -1.2, 0.18, 0.7, 0.18, 0, 0x2a2a2a);
}
function excavatorArm(m) { // (the boom from its pivot at (0.4, 2.2, 1.6): along +z and up; then the stick down; the bucket)
  m.box(0.4, 3.3, 3.4, 0.6, 0.6, 4.2, 0, 0xc8961e); m.box(0.4, 2.6, 2.3, 0.25, 1.4, 0.25, 0, 0x6a6a6a); m.box(0.4, 2.2, 5.6, 0.5, 2.8, 0.5, 0, 0xc8961e);
  m.box(0.4, 0.7, 5.9, 1.6, 1.0, 1.2, 0, 0x3a3530); for (let k = -2; k <= 2; k++) m.box(0.4 + k * 0.32, 0.18, 6.45, 0.1, 0.16, 0.18, 0, 0x777777);
}
function dumper(m, x, z, y, rot) { // (step 84: built in its own frame, x = z = y = rot = 0, and driven: quarry.js movers)
  const c = Math.cos(rot), s = Math.sin(rot), P = (u, w) => [x + u * c + w * s, z - u * s + w * c];
  { const [px, pz] = P(0, 2.4); m.box(px, y + 1.9, pz, 2.6, 1.8, 1.8, rot, 0x9a4a22); }
  { const [px, pz] = P(0, -0.8); m.box(px, y + 2.2, pz, 2.9, 1.6, 4.2, rot, 0x7a3a1e); }
  // the wheels: a tyre and its hub, standing up (a cone made upright, then laid on its side about the axle)
  const wheel = new Mesher({ uv: m.uvW }); wheel.cone(0, -0.28, 0, 0.62, 0.62, 0.56, 12, 0x1a1a1a); wheel.cone(0, 0.29, 0, 0.32, 0.26, 0.04, 8, 0x8a5a2a); wheel.cone(0, -0.33, 0, 0.32, 0.26, 0.04, 8, 0x8a5a2a);
  for (const [u, w] of [[-1.4, 2.2], [1.4, 2.2], [-1.4, -1.4], [1.4, -1.4]]) { const [px, pz] = P(u, w), sg = u < 0 ? -1 : 1;
    for (let i = 0; i < wheel.pos.length; i += 3) { const x0 = wheel.pos[i], y0 = wheel.pos[i + 1], z0 = wheel.pos[i + 2], n0 = wheel.nrm[i], n1 = wheel.nrm[i + 1], n2 = wheel.nrm[i + 2];
      m.pos.push(px + y0 * sg, y + 0.62 - sg * x0, pz + z0); m.nrm.push(n1 * sg, -sg * n0, n2); } // (a turn, not a mirror: the faces stay outward)
    m.col.push(...wheel.col); if (m.uv) m.uv.push(...wheel.uv); }
}
// a sign on two posts; dir = the way its arrow points (exit) / the way it faces (big, board); tile = the atlas picture
function sign(m, x, z, y, dir, tile, kind, rows = 4, back) {
  const T = (i) => tileUV(i, rows);
  { const l = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] / l, dir[1] / l]; }
  const big = kind !== 'exit', w = big ? 4.4 : 2.4, h = w / 2, top = big ? 3.4 : 2.6;
  // exit: the board stands along dir (its front's right = dir: the arrow points the way); big: it faces dir
  const fx = kind === 'exit' ? -dir[1] : dir[0], fz = kind === 'exit' ? dir[0] : dir[1], rx = fz, rz = -fx;
  for (const s of [-1, 1]) m.box(x + rx * s * (w / 2 - 0.15), y + top / 2, z + rz * s * (w / 2 - 0.15), 0.12, top, 0.12, 0, 0x5a5a56);
  const V = (u, v, o) => [x + rx * u + fx * o, y + top - h + v, z + rz * u + fz * o];
  m.box(x, y + top - h / 2, z, 0.05, h, w, Math.atan2(rx, rz), 0x3a3a38); // (the board's back: along r)
  m.texQuad(V(-w / 2, 0, 0.04), V(w / 2, 0, 0.04), V(w / 2, h, 0.04), V(-w / 2, h, 0.04), T(tile));
  m.texQuad(V(w / 2, 0, -0.04), V(-w / 2, 0, -0.04), V(-w / 2, h, -0.04), V(w / 2, h, -0.04), T(back !== undefined ? back : kind === 'exit' ? 1 : tile));
}
// the atlas of the signs (1024 x 1024, 2 x 4 pictures of 512 x 256): 0 exit ->, 1 exit <-, 2 welcome, 3 SUUR HÜPE, 4 VEEHÜPE,
// 5 the stage's small sign (VANA KARJÄÄR ->), 6 SULETUD, 7 white (for the plain colours)
// (step 82) inside the quarry the atlas has 8 rows (16 pictures; the stage's gate keeps the small 4-row one): 8 RINGRADA, 9 MÄKITÕUS,
// 10 FINIŠ, 11 the chequered line, 12 MÄKITÕUS -> , 13 <- MÄKITÕUS, 14-15 the distance numbers (a quarter each, step 83)
export const tileUV = (i, rows = 4) => { const cx = (i % 2) * 512, cy = Math.floor(i / 2) * 256, H = rows * 256; return [cx / 1024, 1 - (cy + 256) / H, (cx + 512) / 1024, 1 - cy / H]; };
export const whiteUV = (rows = 4) => [0.75, 1 - 896 / (rows * 256)];
const ATLASES = {};
export function signAtlas(rows = 4) {
  if (ATLASES[rows]) return ATLASES[rows];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = rows * 128; const g = cv.getContext('2d'); g.scale(0.5, 0.5); // (drawn at 1024, kept at 512: 1 MB a 4 rows)
  const tile = (i, bg, fn) => { const cx = (i % 2) * 512, cy = Math.floor(i / 2) * 256; g.save(); g.translate(cx, cy); g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246); fn(); g.restore(); };
  const arrow = (dir, col) => { g.fillStyle = col; g.save(); g.translate(dir > 0 ? 400 : 112, 128); g.scale(dir, 1); g.beginPath(); g.moveTo(70, 0); g.lineTo(0, -62); g.lineTo(0, -28); g.lineTo(-70, -28); g.lineTo(-70, 28); g.lineTo(0, 28); g.lineTo(0, 62); g.closePath(); g.fill(); g.restore(); };
  const txt = (t, x, y, size, col, align) => { g.fillStyle = col; g.font = `bold ${size}px Arial, sans-serif`; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  tile(0, '#1f6b3a', () => { txt('VÄLJAPÄÄS', 190, 128, 54, '#fff'); arrow(1, '#fff'); });
  tile(1, '#1f6b3a', () => { txt('VÄLJAPÄÄS', 322, 128, 54, '#fff'); arrow(-1, '#fff'); });
  tile(2, '#e9e4d6', () => { txt('VANA KARJÄÄR', 256, 52, 58, '#222'); txt('Secret quarry · free roam', 256, 108, 30, '#333'); txt('SUUR HÜPE · VEEHÜPE · RINGRADA · MÄKITÕUS', 256, 152, 24, '#5a3a1a'); txt('Exit: the tunnel (VÄLJAPÄÄS)', 256, 204, 30, '#1f6b3a'); });
  tile(3, '#f2c400', () => { txt('SUUR HÜPE', 256, 96, 80, '#111'); txt('the big jump · record', 256, 182, 34, '#111'); });
  tile(4, '#2fa7a0', () => { txt('VEEHÜPE', 256, 96, 84, '#fff'); txt('the water jump · record', 256, 182, 34, '#fff'); });
  tile(5, '#7a5a3a', () => { txt('VANA KARJÄÄR', 210, 128, 50, '#f0e6d0'); arrow(1, '#f0e6d0'); });
  tile(6, '#b02020', () => { txt('SULETUD', 256, 90, 76, '#fff'); txt('open in the free drive', 256, 176, 32, '#fff'); });
  tile(7, '#ffffff', () => {});
  if (rows > 4) {
    tile(8, '#1d3f8f', () => { txt('RINGRADA', 256, 88, 80, '#fff'); txt('the bowl · best lap · drift score', 256, 168, 32, '#fff'); txt('the lap starts at the chequered line', 256, 214, 24, '#d8e0f0'); });
    tile(9, '#c8102e', () => { txt('MÄKITÕUS', 256, 84, 80, '#fff'); txt('hill climb · START', 256, 160, 38, '#fff'); txt('up the haul roads to the rim', 256, 210, 26, '#ffe0e0'); });
    const chk = (x0, y0, w, h, n, m) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f0'; g.fillRect(x0 + i * w / n, y0 + j * h / m, w / n + 0.5, h / m + 0.5); } };
    tile(10, '#f4f4f0', () => { chk(0, 0, 512, 40, 16, 2); chk(0, 216, 512, 40, 16, 2); txt('FINIŠ', 256, 116, 92, '#111'); txt('MÄKITÕUS', 256, 180, 28, '#333'); });
    tile(11, '#fff', () => { chk(0, 0, 512, 256, 8, 4); });
    tile(12, '#f2c400', () => { txt('MÄKITÕUS', 190, 128, 54, '#111'); arrow(1, '#111'); });
    tile(13, '#f2c400', () => { txt('MÄKITÕUS', 322, 128, 54, '#111'); arrow(-1, '#111'); });
    // (step 83) the distance numbers: a quarter of a picture each (256 x 128): 14 = 20 / 30 / 40 / 50 m, 15 = 60 / 70 / 80 / 100 m
    for (const [ti, list] of [[14, [20, 30, 40, 50]], [15, [60, 70, 80, 100]]]) tile(ti, '#111', () => list.forEach((n, q) => { const x = (q % 2) * 256, y = Math.floor(q / 2) * 128;
      g.fillStyle = n >= 60 ? '#d8452f' : n >= 40 ? '#f2c400' : '#f4f4f0'; g.fillRect(x + 6, y + 6, 244, 116); txt(n + ' m', x + 128, y + 66, 72, '#111'); }));
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ATLASES[rows] = t; return t;
}
let GRAIN = null;
function grainTex() { // a soft grey grain, so the ground is not flat colour
  if (GRAIN) return GRAIN;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), im = g.createImageData(256, 256);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 256 * 256; k++) { const v = 200 + rnd() * 55; im.data[k * 4] = v; im.data[k * 4 + 1] = v; im.data[k * 4 + 2] = v; im.data[k * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); g.filter = 'blur(1px)'; g.drawImage(cv, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; GRAIN = t; return t;
}
// the stage side: the tunnel mouth at the end of the dirt path (world.quarryGate), its barrier (closed but in the free drive) and the small
// rusty sign by the road. One small mesh (only drawn when it is in view) and the barrier.
export function buildGate(scene, world) {
  const G = world.quarryGate; if (!G) return null;
  const m = new Mesher({ uv: [0.75, 0.125] }), rot = Math.atan2(-G.ux, -G.uz), y = world.heightAt(G.x, G.z);
  portal(m, G.x + G.ux * 1.5, y, G.z + G.uz * 1.5, rot);
  // a mound of limestone over it
  // a mound of limestone and earth over it (behind and beside the mouth only), moss on it
  for (let k = 0; k < 16; k++) {
    const a = -Math.PI * 0.62 + (k / 15) * Math.PI * 1.24, rr = 4 + (k % 3) * 2.2, fwd = Math.cos(a) * rr + 6.5, sd = Math.sin(a) * rr; // (a = 0: straight behind)
    const x = G.x + G.ux * fwd + G.uz * sd, z = G.z + G.uz * fwd - G.ux * sd, s = 2.6 + (k % 4) * 0.9;
    rock(m, x, world.heightAt(x, z) - 0.3, z, s * 1.3, s * (1.2 + (k % 3) * 0.25), s, k % 3 === 0 ? 0x6f7a4a : k % 2 ? 0xb9b4a8 : 0xa39e92, k);
  }
  rock(m, G.x + G.ux * 8, y - 0.5, G.z + G.uz * 8, 7, 7.5, 7, 0x8b8a72, 40); // (the top)
  // (step 67) the small rusty sign: no longer at the stage road (it stood in it), but 30 m up the path beside it, where only someone
  // already on the path sees it
  { const sx = G.rx + G.ux * 30 + G.uz * 3, sz = G.rz + G.uz * 30 - G.ux * 3; sign(m, sx, sz, world.heightAt(sx, sz), [G.ux, G.uz], 5, 'exit'); }
  sign(m, G.x - G.ux * 4 + G.uz * 4.8, G.z - G.uz * 4 - G.ux * 4.8, world.heightAt(G.x - G.ux * 4 + G.uz * 4.8, G.z - G.uz * 4 - G.ux * 4.8), [-G.ux, -G.uz], 6, 'board');
  const bx = G.x - G.ux * 1 - G.uz * 3.2, bz = G.z - G.uz * 1 + G.ux * 3.2; m.box(bx, world.heightAt(bx, bz) + 0.6, bz, 0.25, 1.2, 0.25, 0, 0x555555); // (the barrier's post)
  const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: signAtlas(), roughness: 0.85 }));
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  if (world.addCollider) world.addCollider(G.x + G.ux * 8, G.z + G.uz * 8, 6.5, 0, 9); // (the mound; the mouth is in front of it)
  // the barrier: a red and white pole across the path
  const bm = new Mesher(); bm.box(0, 0, 0, 0.18, 0.18, 6.4, 0, 0xd02020); for (let k = -2; k <= 2; k += 2) bm.box(0, 0, k, 0.19, 0.19, 0.8, 0, 0xffffff);
  const bar = new THREE.Mesh(bm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  const piv = new THREE.Group(); piv.position.set(bx, world.heightAt(bx, bz) + 1.1, bz); piv.rotation.y = rot + Math.PI / 2;
  bar.position.set(0, 0, -3.2); piv.rotation.order = 'YXZ'; piv.add(bar); scene.add(piv);
  let open = false;
  return {
    mouth: { x: G.x, z: G.z }, G,
    setOpen(v) { if (v === open) return; open = v; piv.rotation.x = v ? 1.35 : 0; },
    // closed: the pole is solid (the car stops at it)
    blocks: (x, z, r) => { if (open) return null; const across = (x - bx) * -G.uz + (z - bz) * G.ux, along = (x - bx) * G.ux + (z - bz) * G.uz; if (across < -6.6 || across > 0.2 || Math.abs(along) > r + 0.15) return null; const pen = r + 0.15 - Math.abs(along), sg = along >= 0 ? 1 : -1; return { nx: G.ux * sg, nz: G.uz * sg, pen, kind: 2, rock: 0 }; },
    at: (x, z) => Math.hypot(x - (G.x - G.ux * 1), z - (G.z - G.uz * 1)) < 3.6,
  };
}

// (step 120) what the game really builds for a stage, in map coordinates (L-EST97), for verify.py: the road as driven, every building
// with its drawn walls and ridge, every tree within 60 m, the ground beside the road, signs, poles.
// usage: node tools/stagegeo/worlddump.mjs <out dir> [stage id ...]
import { writeFileSync } from 'fs';
import { STAGES } from '../../src/stages.js';
import { STAGE_OBJECTS } from '../../src/geo/objects.js';
import { createWorld } from '../../src/world.js';
import { geoDecode } from '../../src/stagegeo.js';
const [dir, ...want] = process.argv.slice(2), r2 = (v) => +v.toFixed(2);
const LINES = {};
for (const S of STAGES) {
  if (want.length && !want.includes(S.id)) continue;
  const W = createWorld(11, { stage: S }), R = W.road, D = geoDecode(S.geo), st = W.stage, EN = (x, z) => D.enOf(x, z).map(r2);
  LINES[S.id] = { EN: Array.from({ length: S.geo.rxz.length / 2 }, (_, k) => EN(S.geo.rxz[2 * k], S.geo.rxz[2 * k + 1])) };
  const road = [], step = Math.round(5 / W.DS);
  for (let i = 0; i < W.M; i += step) {
    const row = [r2(i * W.DS), ...EN(R.rx[i], R.rz[i]), r2(R.ry[i])];
    for (const o of [-60, -40, -30, -20, -12, -8, 8, 12, 20, 30, 40, 60]) row.push(r2(W.heightAt(R.rx[i] - R.tz[i] * o, R.rz[i] + R.tx[i] * o)));
    road.push(row);
  }
  const trees = [], seen = new Set(), TC = W.TREE_CELL || W.TC;
  if (W.treesInCell && TC) for (let i = 0; i < W.M; i += 16) {
    const a0 = Math.floor((R.rx[i] - 60) / TC), a1 = Math.floor((R.rx[i] + 60) / TC), b0 = Math.floor((R.rz[i] - 60) / TC), b1 = Math.floor((R.rz[i] + 60) / TC);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = a + ',' + b; if (seen.has(k)) continue; seen.add(k); for (const t of W.treesInCell(a, b)) trees.push([...EN(t.x, t.z), r2(t.h), t.kind]); }
  }
  const houses = W.houses.map((h) => { const [E, N] = EN(h.x, h.z), [E2, N2] = D.enOf(h.x + Math.cos(h.rot) * 10, h.z - Math.sin(h.rot) * 10); return { E, N, ang: r2(Math.atan2(N2 - N, E2 - E)), w: h.w, d: h.d, h: r2(h.h), kind: h.kind, floors: h.floors, roof: h.roof, lib: h.lib && h.lib.m, rk: h.rk, rh: h.rh }; });
  writeFileSync(dir + '/' + S.id + '.json', JSON.stringify({ id: S.id, name: S.name, halfW: W.halfW, startS: st.startS, finishS: st.finishS, L: W.L, surfaces: st.surfaces || S.surfaces, road, houses, trees, tc: TC || 0, river: S.river || null, objects: STAGE_OBJECTS[S.id] || null, geo: { ponds: S.geo.ponds.length, lakes: S.geo.lakes.map((l) => l.name), walls: S.geo.walls.length, poles: S.geo.poles.length, side: S.geo.side.length } }));
  console.log(S.id, 'road', road.length, 'houses', houses.length, 'trees', trees.length);
}
if (!want.length) writeFileSync(dir + '/../stages.json', JSON.stringify(LINES));

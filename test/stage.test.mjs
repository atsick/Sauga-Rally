// Rally stage world: built from the GPX route in stages.js (no rendering).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, SURF } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { geoDecode } from '../src/stagegeo.js';

const W = createWorld(11, { stage: STAGES[0] }), R = W.road;
const OLD = STAGES[0].sOld; // the stage notes are in the 13-14 Nov video distances; sOld maps them (28 Nov: to the real places on the ETAK road)
test('stage 1 is an open road of about 7.1 km plus a run-out on road 92, with splits in order before the finish', () => {
  assert.equal(W.closed, false);
  assert.ok(Math.abs(W.stage.finishS - 7120) < 5 && Math.abs(STAGES[0].km - W.stage.finishS / 1000) < 0.01, 'finish at ' + W.stage.finishS); // (28 Nov: 185 m before the real junction with road 92)
  assert.ok(W.L - W.stage.finishS > 300 && W.L - W.stage.finishS < 420, 'the road runs ' + (W.L - W.stage.finishS) + ' m on past the line (onto road 92, his GPX)');
  { const T = W.tracks.find((t) => t.name === 'Tartu - Viljandi - Kilingi-Nõmme tee'); assert.ok(T && T.surf === SURF.TARMAC, 'road 92 (ETAK) is there as a side road, tarmac'); }
  assert.ok(W.stage.splits[0] < W.stage.splits[1] && W.stage.splits[1] < W.stage.finishS);
  assert.ok(Math.hypot(R.rx[0] - R.rx[W.M - 1], R.rz[0] - R.rz[W.M - 1]) > 3000, 'the ends are far apart');
});
test('no corner tighter than a car can take, and heights follow the GPX (river valley low point, climb to the finish)', () => {
  let minR = 1e9; for (let i = 2; i < W.M - 2; i++) minR = Math.min(minR, 1 / Math.max(1e-6, Math.abs(R.curv[i])));
  assert.ok(minR > 5.5, 'tightest radius ' + minR.toFixed(1));
  const lo = Math.min(...R.ry), hi = Math.max(...R.ry);
  assert.ok(lo > 26 && lo < 30 && hi > 63 && hi < 68, lo + ' ' + hi);
  for (let i = 0; i < W.M; i += 7) assert.ok(Math.abs(W.heightAt(R.rx[i], R.rz[i]) - R.ry[i] - (W.crownA ? W.crownA[i] : 0)) < 0.05);
});
test('gravel to Tohvri, asphalt through the village and the farm complex, gravel again after; the river runs under the bridge below the deck', () => {
  assert.equal(W.roadSurfAt(1000), SURF.GRAVEL); assert.equal(W.roadSurfAt(OLD(1750)), SURF.TARMAC); assert.equal(W.roadSurfAt(OLD(2300)), SURF.TARMAC); assert.equal(W.roadSurfAt(OLD(2700)), SURF.GRAVEL); assert.equal(W.roadSurfAt(OLD(3300)), SURF.GRAVEL); assert.equal(W.roadSurfAt(4500), SURF.GRAVEL);
  const rv = W.rivers[0]; assert.ok(rv && Math.abs(rv.s - 945) < 220);
  assert.ok(R.ry[rv.idx] - rv.waterY > 2);
  const mid = rv.pts[rv.mid]; assert.ok(Math.hypot(mid[0] - R.rx[rv.idx], mid[1] - R.rz[rv.idx]) < 1);
  const far = rv.pts[10]; assert.ok(W.heightAt(far[0], far[1]) < rv.waterY, 'channel below the water upstream');
});
test('the start house (his photo), the Tohvri brick blocks and the long farm building are there, clear of the road; forest and fields from the LiDAR', () => {
  const sOfPt = (x, z) => { let bi = 0, bd = 1e18; for (let i = 0; i < W.M; i++) { const d = (R.rx[i] - x) ** 2 + (R.rz[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return bi * W.DS; };
  const st = W.houses.filter((h) => h.kind === 'start'); assert.ok(st.length === 1 && Math.hypot(st[0].x - R.rx[0], st[0].z - R.rz[0]) < 20, 'the start house by the start (ETAK, 12 m)');
  const fl = W.houses.filter((h) => h.kind === 'flats'); assert.ok(fl.length >= 7 && fl.every((h) => { const s = sOfPt(h.x, h.z); return s > 1700 && s < 1870; }), 'the Tohvri brick blocks (ETAK): ' + fl.length);
  { const lb = W.houses.find((h) => h.w >= 60 && h.kind === 'barn'); assert.ok(lb, 'the long farm building'); const sl = sOfPt(lb.x, lb.z); assert.ok(sl > W.stage.tower.s && sl < 2400, 'long building right after the water tower: ' + sl); }
  for (const h of W.houses) {
    const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < W.M; i += 2) { const dx = R.rx[i] - h.x, dz = R.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > W.halfW, h.kind + ' on the road at s ' + i * W.DS); }
  }
  assert.equal(W.villages[0].name, 'Tohvri');
  const side = (s, o) => { const i = Math.round(s / W.DS); return W.forestAt(R.rx[i] + R.tz[i] * o, R.rz[i] - R.tx[i] * o); }; // o > 0: left of travel
  assert.ok(side(600, 30) > 0.6 && side(600, -30) > 0.6, 'forest at 0.6 km');
  assert.ok(side(30, 60) > 0.4, 'start: the forest behind the house');
  assert.ok(side(6400, 40) < 0.1 && side(6400, -40) < 0.1, 'fields at 6.4 km');
  assert.ok(W.inCorridor(R.rx[100], R.rz[100]) && !W.inCorridor(R.rx[100] + 900, R.rz[100]), 'land only along the road');
});

// ---- 14 Nov: solid fences / rails / stones (world.addCollider, world.addWall) and the second stage ----
test('extra colliders: a round stone and a straight wall stop a circle, also across a 40 m cell border', () => {
  const i0 = Math.round(OLD(5760) / W.DS), x = R.rx[i0] + R.tz[i0] * 50, z = R.rz[i0] - R.tx[i0] * 50; // out in the open field left of the road at 5.76 km
  const free = (px, pz) => { const h = W.collideCircle(px, pz, 0.9); return !h || h.kind === 1; }; // (a tree may stand anywhere)
  W.addCollider(x, z, 0.7);
  const h1 = W.collideCircle(x + 1.2, z, 0.9);
  assert.ok(h1 && h1.kind === 2 && Math.abs(h1.pen - 0.4) < 1e-6 && h1.nx > 0.99, 'stone pushes the circle straight back out');
  assert.ok(free(x + 3, z), 'clear of the stone');
  const wx = Math.floor(x / 40) * 40 + 39.5, wz = z + 20; // a wall that crosses a cell border
  W.addWall(wx - 6, wz, wx + 6, wz, 0.1);
  for (const px of [wx - 5, wx - 0.4, wx + 0.6, wx + 5]) { const h = W.collideCircle(px, wz + 0.6, 0.9); assert.ok(h && h.kind === 2 && h.nz > 0.99 && Math.abs(h.pen - 0.4) < 1e-6, 'wall hit at ' + (px - wx)); }
  assert.ok(free(wx, wz + 1.2) && free(wx + 7.2, wz), 'clear beside and past the end of the wall');
  assert.ok(W.extraColliders >= 2);
});

test('stage 2 (SS2 Kõidama; 28 Nov: from open map data): the ETAK route, LiDAR heights carried over the viaduct, the junction turns, all asphalt, the real railway and level crossing, every building off the road, the measured trees', () => {
  const W2 = createWorld(11, { stage: STAGES[1] }), R2 = W2.road, S2 = STAGES[1];
  assert.equal(S2.id, 'sauga2'); assert.equal(W2.closed, false); assert.ok(S2.geo && S2.pts.length === 315, 'the ETAK centre line (315 points) and the map data');
  assert.ok(Math.abs(W2.stage.finishS - 11495) < 15 && W2.L - W2.stage.finishS > 200 && W2.L - W2.stage.finishS < 320, 'finish and run-out: road ends ' + (W2.L - W2.stage.finishS) + ' m after the line');
  assert.ok(Math.abs(S2.km - W2.stage.finishS / 1000) < 0.01, 'km on the cards = the finish');
  assert.ok(W2.stage.splits.length === 2 && W2.stage.splits.every((s, k) => s > (k ? W2.stage.splits[k - 1] : 0) && s < W2.stage.finishS));
  let worst = 0; for (let i = 0; i < W2.M - 20; i++) { const d = Math.abs(Math.atan2(R2.tx[i] * R2.tz[i + 20] - R2.tz[i] * R2.tx[i + 20], R2.tx[i] * R2.tx[i + 20] + R2.tz[i] * R2.tz[i + 20])); if (d > worst) worst = d; }
  assert.ok(worst < 150 * Math.PI / 180, 'no lap of the roundabout: sharpest 60 m turn ' + (worst * 57.3).toFixed(0) + ' deg');
  let k = 0; for (let i = 5; i < W2.M - 5; i++) k = Math.max(k, Math.abs(R2.curv[i]));
  assert.ok(1 / k > 8, 'tightest corner ' + (1 / k).toFixed(1) + ' m (the hairpin)');
  // the corners at the REAL junctions (ETAK): the roundabout, right onto road 115, the hairpin onto road 112, right at the manor
  const turn = (s0, s1) => { const a = Math.round(s0 / W2.DS), b = Math.round(s1 / W2.DS); return Math.atan2(R2.tx[a] * R2.tz[b] - R2.tz[a] * R2.tx[b], R2.tx[a] * R2.tx[b] + R2.tz[a] * R2.tz[b]) * 57.3; }; // > 0 = right
  for (const [s, dir, min] of [[973, 1, 80], [1890, 1, 55], [6990, 1, 115], [10365, 1, 80]]) { const t = turn(s - 45, s + 45); assert.ok(Math.sign(t) === dir && Math.abs(t) > min, 'turn at ' + s + ': ' + t.toFixed(0) + ' deg'); }
  for (let i = 0; i < W2.M; i += 4) for (let j = i + 100; j < W2.M; j += 2) assert.ok(Math.hypot(R2.rx[i] - R2.rx[j], R2.rz[i] - R2.rz[j]) > 100, 'road near itself at ' + i * 3 + ' / ' + j * 3);
  // heights: the LiDAR profile (80.6 m at Kõidama, 56-85 m), driveable grades, the viaduct deck carried level over the railway
  assert.ok(Math.abs(R2.ry[0] - 80.6) < 0.3, 'start height ' + R2.ry[0].toFixed(2));
  let g = 0; for (let i = 10; i < W2.M - 10; i++) g = Math.max(g, Math.abs(R2.ry[i + 10] - R2.ry[i - 10]) / 60);
  assert.ok(g < 0.08, 'steepest grade over 60 m ' + (g * 100).toFixed(1) + ' %');
  assert.ok(Math.min(...R2.ry) > 55.8 && Math.max(...R2.ry) < 85.5, 'heights 56-85 m');
  for (let s = 0; s < W2.L; s += 150) assert.equal(W2.roadSurfAt(s), SURF.TARMAC);
  const rv = W2.rivers[0]; assert.ok(rv && rv.rail && Math.abs(rv.s - 9136) < 4 && R2.ry[rv.idx] - rv.waterY > 4.5, 'the ETAK railway under the deck at 9.14 km');
  assert.ok(W2.bridges.length === 1 && W2.bridges[0].s0 < 9136 && W2.bridges[0].s1 > 9136);
  assert.ok(Math.abs(W2.stage.railx - 11569) < 2 && W2.stage.railx - W2.stage.finishS > 60, 'the level crossing where ETAK has it, after the finish');
  // water: the road never in a lake
  for (const LK of W2.lakes) for (let i = 0; i < W2.M; i += 3) assert.ok(LK.sd(R2.rx[i], R2.rz[i]) > W2.halfW, 'road out of ' + LK.name + ' at ' + i * W2.DS);
  // every building near the road, all clear of it and out of the water
  assert.ok(W2.houses.length > 600, 'buildings ' + W2.houses.length);
  for (const h of W2.houses) {
    const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < W2.M; i += 2) { const dx = R2.rx[i] - h.x, dz = R2.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > W2.halfW, h.kind + ' on the road at s ' + i * W2.DS); }
    for (const LK of W2.lakes) assert.ok(LK.sd(h.x, h.z) > -2, 'no house in ' + LK.name);
  }
  assert.deepEqual(W2.villages.map((v) => v.name), ['Kõidama', 'Reegoldi', 'Olustvere']);
  // the trees the LiDAR shows within ~35 m; forest cover (open fields at 3 km, forest right at 5 km, the Olustvere alley left at 10 km)
  const seen = new Set(); let nt = 0;
  for (let i = 0; i < W2.M; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = Math.floor(R2.rx[i] / W2.TC) + a, cz = Math.floor(R2.rz[i] / W2.TC) + b, key = cx + ',' + cz; if (seen.has(key)) continue; seen.add(key); nt += W2.treesInCell(cx, cz).length; }
  assert.ok(nt > 2000, 'trees within ~35 m: ' + nt);
  const side = (s, sd, off) => { const i = Math.round(s / W2.DS); return W2.forestAt(R2.rx[i] + R2.tz[i] * sd * off, R2.rz[i] - R2.tx[i] * sd * off); };
  assert.ok(side(3000, 1, 40) < 0.15 && side(3000, -1, 40) < 0.15, 'fields at 3 km'); assert.ok(side(5000, -1, 40) > 0.5, 'forest at 5 km'); assert.ok(side(10000, 1, 30) > 0.5, 'trees at 10 km');
  assert.ok(W2.tracks.length > 100, 'side roads ' + W2.tracks.length);
});

test('SS1 from open map data (28 Nov): the ETAK route along his new GPX, the notes moved to the real places, LiDAR heights, Tohvri bridge, the landmarks where ETAK has them', () => {
  const S = STAGES[0];
  assert.ok(S.geo && S.pts.length === 307, 'the ETAK centre line (307 points)');
  assert.ok(OLD(0) === 0 && Math.abs(OLD(945) - 1011) < 5 && Math.abs(OLD(1475) - 1664) < 5 && Math.abs(OLD(4880) - 4871) < 5 && Math.abs(OLD(7300) - 7301) < 5, 'old pins -> the real junctions');
  for (let k = 1; k < S.zones.length; k++) assert.ok(S.zones[k][0] === S.zones[k - 1][1], 'zones still join up at ' + S.zones[k][0]);
  assert.ok(Math.abs(R.ry[0] - 39.6) < 0.3, 'start height ' + R.ry[0].toFixed(2));
  let g = 0; for (let i = 10; i < W.M - 10; i++) g = Math.max(g, Math.abs(R.ry[i + 10] - R.ry[i - 10]) / 60);
  assert.ok(g < 0.08, 'steepest grade over 60 m ' + (g * 100).toFixed(1) + ' %');
  const rv = W.rivers[0]; assert.ok(rv && Math.abs(rv.s - 1013) < 4 && W.bridges[0].s0 < 1013 && W.bridges[0].s1 > 1013, 'Tohvri bridge over the Raudna where ETAK crosses it');
  assert.ok(Math.abs(W.stage.gate - 66) < 3, 'the gate at the end of the drive');
  assert.ok(W.stage.tower.off === 32 && Math.abs(W.stage.tower.s - 2083) < 3 && W.stage.chimney.off === 23, 'water tower and chimney where ETAK has them');
  let worst = 0; for (let i = 0; i < W.M - 20; i++) { const d = Math.abs(Math.atan2(R.tx[i] * R.tz[i + 20] - R.tz[i] * R.tx[i + 20], R.tx[i] * R.tx[i + 20] + R.tz[i] * R.tz[i + 20])); if (d > worst) worst = d; }
  assert.ok(worst < 140 * Math.PI / 180, 'no turn-back: sharpest 60 m turn ' + (worst * 57.3).toFixed(0));
  const seen = new Set(); let nt = 0;
  for (let i = 0; i < W.M; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = Math.floor(R.rx[i] / W.TC) + a, cz = Math.floor(R.rz[i] / W.TC) + b, key = cx + ',' + cz; if (seen.has(key)) continue; seen.add(key); nt += W.treesInCell(cx, cz).length; }
  assert.ok(nt > 3000, 'trees within ~35 m: ' + nt);
  assert.ok(W.tracks.length > 40, 'side roads ' + W.tracks.length);
});

test('stage 3 (SS3 Suure-Jaani; 27 Nov: from open map data): the ETAK route along Lõhavere allee, LiDAR heights, the junction turns, gravel / asphalt by the notes, the lakes, every building off the road, the measured trees', () => {
  const W3 = createWorld(11, { stage: STAGES[2] }), R3 = W3.road, S3 = STAGES[2];
  assert.equal(S3.id, 'sauga3'); assert.equal(W3.closed, false); assert.ok(S3.geo && S3.pts.length === 201, 'the ETAK centre line (201 points) and the map data');
  assert.ok(Math.abs(W3.stage.finishS - 5360) < 15 && W3.L - W3.stage.finishS > 100 && W3.L - W3.stage.finishS < 160, 'finish and run-out: road ends ' + (W3.L - W3.stage.finishS) + ' m after the line');
  assert.ok(Math.abs(S3.km - W3.stage.finishS / 1000) < 0.02, 'km on the cards = the finish');
  assert.ok(W3.stage.splits.every((s, k) => s > (k ? W3.stage.splits[k - 1] : 0) && s < W3.stage.finishS));
  let worst = 0; for (let i = 0; i < W3.M - 20; i++) { const d = Math.abs(Math.atan2(R3.tx[i] * R3.tz[i + 20] - R3.tz[i] * R3.tx[i + 20], R3.tx[i] * R3.tx[i + 20] + R3.tz[i] * R3.tz[i + 20])); if (d > worst) worst = d; }
  assert.ok(worst < 150 * Math.PI / 180, 'sharpest 60 m turn ' + (worst * 57.3).toFixed(0) + ' deg');
  let k = 0; for (let i = 5; i < W3.M - 5; i++) k = Math.max(k, Math.abs(R3.curv[i]));
  assert.ok(1 / k > 8, 'tightest corner ' + (1 / k).toFixed(1) + ' m');
  // the junction corners: right onto Lõhavere tee, left at the park corner onto the allee, right onto road 57, left onto road 124,
  // left onto Tiigilohu tn, right onto Kalda, left onto Nuutre tee, left onto Ilmatari tn (old distances, the road moved by <= 8 m)
  const turn = (s0, s1) => { const a = Math.round(s0 / W3.DS), b = Math.round(s1 / W3.DS); return Math.atan2(R3.tx[a] * R3.tz[b] - R3.tz[a] * R3.tx[b], R3.tx[a] * R3.tx[b] + R3.tz[a] * R3.tz[b]) * 57.3; }; // > 0 = right (x east, z south)
  for (const [s, dir, min] of [[267, 1, 90], [1490, -1, 50], [2115, 1, 70], [2193, -1, 90], [4155, -1, 65], [4434, 1, 55], [4809, -1, 90], [5268, -1, 60]]) {
    const t = turn(s - 45, s + 45); assert.ok(Math.sign(t) === dir && Math.abs(t) > min, 'turn at ' + s + ': ' + t.toFixed(0) + ' deg');
  }
  { let w = 0; for (let i = Math.round(1560 / 3); i < Math.round(2040 / 3); i++) w = Math.max(w, Math.abs(R3.curv[i])); assert.ok(w < 1 / 300, 'the allee is straight: tightest radius ' + (1 / w).toFixed(0)); }
  for (let i = 0; i < W3.M; i += 4) for (let j = i + 100; j < W3.M; j += 2) assert.ok(Math.hypot(R3.rx[i] - R3.rx[j], R3.rz[i] - R3.rz[j]) > 90 || j - i < 100, 'road near itself at ' + i * 3 + ' / ' + j * 3);
  // heights: the LiDAR profile (80.4 m at Kõidama down to 67.3 m by the lakes), driveable grades
  assert.ok(Math.abs(R3.ry[0] - 80.4) < 0.3, 'start height ' + R3.ry[0].toFixed(2));
  let g = 0; for (let i = 10; i < W3.M - 10; i++) g = Math.max(g, Math.abs(R3.ry[i + 10] - R3.ry[i - 10]) / 60);
  assert.ok(g < 0.07, 'steepest grade over 60 m ' + (g * 100).toFixed(1) + ' %');
  assert.ok(Math.min(...R3.ry) > 67 && Math.max(...R3.ry) < 80.6, 'heights 67-80 m');
  // surfaces: asphalt start, gravel lanes, town asphalt, gravel lanes, asphalt streets at the end (his Street View)
  for (const [s, n] of [[100, 'TARMAC'], [800, 'GRAVEL'], [1500, 'GRAVEL'], [1900, 'TARMAC'], [2200, 'TARMAC'], [3400, 'TARMAC'], [4222, 'GRAVEL'], [4922, 'GRAVEL'], [5322, 'TARMAC']]) assert.equal(W3.roadSurfAt(s), SURF[n], 'surface at ' + s);
  // water: Suure-Jaani järv and Kõpu järv from the map data, the road never in them but along them on Kalda
  assert.ok(['Suure-Jaani järv', 'Kõpu järv'].every((nm) => W3.lakes.some((l) => l.name === nm)), 'the lakes');
  for (const LK of W3.lakes) for (let i = 0; i < W3.M; i += 3) assert.ok(LK.sd(R3.rx[i], R3.rz[i]) > W3.halfW, 'road out of ' + LK.name + ' at ' + i * W3.DS);
  { const i = Math.round(4500 / W3.DS); assert.ok(Math.min(...W3.lakes.map((l) => l.sd(R3.rx[i], R3.rz[i]))) < 20, 'Kalda runs along the water'); }
  // every building near the road, all clear of it and out of the water
  assert.ok(W3.houses.length > 900, 'buildings ' + W3.houses.length);
  for (const h of W3.houses) {
    const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < W3.M; i += 2) { const dx = R3.rx[i] - h.x, dz = R3.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > W3.halfW, h.kind + ' on the road at s ' + i * W3.DS); }
    for (const LK of W3.lakes) assert.ok(LK.sd(h.x, h.z) > -2, 'no house in ' + LK.name);
  }
  assert.deepEqual(W3.villages.map((v) => v.name), ['Kõidama', 'Lõhavere', 'Suure-Jaani']);
  assert.ok(W3.stage.spire && W3.stage.spire.off === 186 && W3.stage.chimney && W3.stage.houseCell === 512, 'the church spire and chimney where ETAK has them, the bigger building pieces');
  // the trees the LiDAR shows within ~35 m of the road; forest cover: fields at 1.0 km, the park corner, Nuutre tee, the spruce by Kalda
  const seen = new Set(); let nt = 0;
  for (let i = 0; i < W3.M; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = Math.floor(R3.rx[i] / W3.TC) + a, cz = Math.floor(R3.rz[i] / W3.TC) + b, key = cx + ',' + cz; if (seen.has(key)) continue; seen.add(key); nt += W3.treesInCell(cx, cz).length; }
  assert.ok(nt > 1200, 'trees within ~35 m: ' + nt);
  const side = (s, sd, off) => { const i = Math.round(s / W3.DS); return W3.forestAt(R3.rx[i] + R3.tz[i] * sd * off, R3.rz[i] - R3.tx[i] * sd * off); };
  assert.ok(side(1000, 1, 50) < 0.15 && side(1000, -1, 50) < 0.15, 'fields at 1.0 km');
  assert.ok([1490, 1520].every((s) => side(s, 1, 12) > 0.6 && side(s, -1, 12) > 0.6), 'Lõhavere park corner');
  assert.ok(side(4900, -1, 60) < 0.15 && side(4900, 1, 30) > 0.5, 'Nuutre tee: field right, forest left');
  assert.ok(side(4520, -1, 30) > 0.5, 'spruce forest right of Kalda');
  assert.ok(W3.tracks.length > 80, 'side roads ' + W3.tracks.length);
});

test('stage 4 (SS4 Vastemõisa; 27 Nov: from open map data): the ETAK route, LiDAR heights and ditches, the town corners, gravel then asphalt, the Lemmjõgi bridge, every building off the road, the measured trees', () => {
  const W4 = createWorld(11, { stage: STAGES[3] }), R4 = W4.road, S4 = STAGES[3];
  assert.equal(S4.id, 'sauga4'); assert.equal(W4.closed, false); assert.ok(S4.geo && S4.pts.length === 323, 'the ETAK centre line (323 points) and the map data');
  assert.ok(Math.abs(W4.stage.finishS - 11100) < 15 && W4.L - W4.stage.finishS > 200 && W4.L - W4.stage.finishS < 300, 'finish and run-out: road ends ' + (W4.L - W4.stage.finishS) + ' m after the line');
  assert.ok(Math.abs(S4.km - W4.stage.finishS / 1000) < 0.01, 'km on the cards = the finish');
  assert.ok(S4.splits.length === 2 && S4.splits.every((s, k) => s > (k ? S4.splits[k - 1] : 0) && s < S4.finishS));
  let k = 0; for (let i = 5; i < W4.M - 5; i++) k = Math.max(k, Math.abs(R4.curv[i]));
  assert.ok(1 / k > 6.0, 'tightest corner ' + (1 / k).toFixed(1) + ' m');
  let worst = 0; for (let i = 0; i < W4.M - 20; i++) { const d = Math.abs(Math.atan2(R4.tx[i] * R4.tz[i + 20] - R4.tz[i] * R4.tx[i + 20], R4.tx[i] * R4.tx[i + 20] + R4.tz[i] * R4.tz[i + 20])); if (d > worst) worst = d; }
  assert.ok(worst < 155 * Math.PI / 180, 'no turn-back: sharpest 60 m turn ' + (worst * 57.3).toFixed(0) + ' deg (the hairpin onto J. Kõleri tn)');
  const turn = (s0, s1) => { const a = Math.round(s0 / W4.DS), b = Math.round(s1 / W4.DS); return Math.atan2(R4.tx[a] * R4.tz[b] - R4.tz[a] * R4.tx[b], R4.tx[a] * R4.tx[b] + R4.tz[a] * R4.tz[b]) * 57.3; };
  for (const [s, dir, min] of [[150, 1, 80], [260, -1, 90], [530, 1, 70], [595, 1, 70], [800, -1, 130]]) {
    const t = turn(s - 45, s + 45); assert.ok(Math.sign(t) === dir && Math.abs(t) > min, 'turn at ' + s + ': ' + t.toFixed(0) + ' deg');
  }
  for (let i = 0; i < W4.M; i += 4) for (let j = i + 100; j < W4.M; j += 2) assert.ok(Math.hypot(R4.rx[i] - R4.rx[j], R4.rz[i] - R4.rz[j]) > (i * W4.DS < 800 ? 60 : 150), 'road near itself at ' + i * 3 + ' / ' + j * 3);
  // heights: the LiDAR profile (73.4 m at the church, 68-89 m, the low point at the bridge), driveable grades, no invented crests
  assert.ok(Math.abs(R4.ry[0] - 73.4) < 0.3, 'start height ' + R4.ry[0].toFixed(2));
  let g = 0; for (let i = 10; i < W4.M - 10; i++) g = Math.max(g, Math.abs(R4.ry[i + 10] - R4.ry[i - 10]) / 60);
  assert.ok(g < 0.08, 'steepest grade over 60 m ' + (g * 100).toFixed(1) + ' %');
  assert.ok(Math.min(...R4.ry) > 67.5 && Math.max(...R4.ry) < 89.5, 'heights 68-89 m');
  // the ground beside the road is the measured one: real ditches along much of the main road, none invented
  let ditch = 0, n = 0; for (let i = 0; i < W4.M; i += 3) for (const sd of [1, -1]) { n++; const x = R4.rx[i] + R4.tz[i] * sd * 6.5, z = R4.rz[i] - R4.tx[i] * sd * 6.5; if (R4.ry[i] - W4.heightAt(x, z) > 0.5) ditch++; }
  assert.ok(ditch > n * 0.25 && ditch < n * 0.75, 'ditches (0.5 m+ at 6.5 m out) at ' + (100 * ditch / n).toFixed(0) + ' % of the road sides');
  for (const [s, nm] of [[100, 'GRAVEL'], [400, 'GRAVEL'], [700, 'GRAVEL'], [830, 'TARMAC'], [5000, 'TARMAC'], [11050, 'TARMAC']]) assert.equal(W4.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  // the Lemmjõgi under a bridge at 8.6 km (where the ETAK river crosses), the water below the deck
  assert.ok(W4.bridges.length === 1 && W4.bridges[0].s0 < 8598 && W4.bridges[0].s1 > 8598, 'the bridge');
  { const i = Math.round(8598 / W4.DS), rv = W4.rivers[0]; assert.ok(rv.waterY < R4.ry[i] - 1.5, 'water below the deck'); }
  // water: the lakes of the map data, the road never in one
  assert.ok(W4.lakes.length >= 4 && W4.lakes.some((l) => l.name === 'Tammeveski järv') && W4.lakes.some((l) => l.name === 'Suure-Jaani järv'), 'the lakes');
  for (const LK of W4.lakes) for (let i = 0; i < W4.M; i += 3) assert.ok(LK.sd(R4.rx[i], R4.rz[i]) > W4.halfW, 'road out of ' + LK.name + ' at ' + i * W4.DS);
  // every building near the road, all clear of it and out of the water
  assert.ok(W4.houses.length > 600, 'buildings ' + W4.houses.length);
  for (const h of W4.houses) {
    const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < W4.M; i += 2) { const dx = R4.rx[i] - h.x, dz = R4.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > W4.halfW, h.kind + ' on the road at s ' + i * W4.DS); }
    for (const LK of W4.lakes) assert.ok(LK.sd(h.x, h.z) > -2, 'no house in ' + LK.name);
  }
  assert.deepEqual(W4.villages.map((v) => v.name), ['Suure-Jaani', 'Kobruvere', 'Vastemõisa']);
  assert.ok(W4.stage.spire && W4.stage.spire.s < 40, 'the church spire at the start reaches the scene');
  // the trees the LiDAR shows within ~35 m of the road; forest cover from the LiDAR (the cemetery left of Kingu tn, the forest at 6.2 km, the open field at 3.7 km)
  const seen = new Set(); let nt = 0;
  for (let i = 0; i < W4.M; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = Math.floor(R4.rx[i] / W4.TC) + a, cz = Math.floor(R4.rz[i] / W4.TC) + b, key = cx + ',' + cz; if (seen.has(key)) continue; seen.add(key); nt += W4.treesInCell(cx, cz).length; }
  assert.ok(nt > 1500, 'trees within ~35 m: ' + nt);
  const side = (s, sd, off) => { const i = Math.round(s / W4.DS); return W4.forestAt(R4.rx[i] + R4.tz[i] * sd * off, R4.rz[i] - R4.tx[i] * sd * off); };
  assert.ok(side(400, 1, 15) > 0.6, 'the cemetery'); assert.ok(side(3700, 1, 40) < 0.15, 'the field at 3.7 km'); assert.ok(side(4600, -1, 20) > 0.6, 'forest right in the S-bend');
  // the side roads (streets, farm roads) are there as tracks
  assert.ok(W4.tracks.length > 100, 'side roads ' + W4.tracks.length);
});

test('stage 5 (SS5 Metsküla-Kildu; 4 Dec: from open map data, a night stage): the ETAK route from SS4\'s finish to SS1\'s start house, LiDAR heights, tarmac then gravel, the finish before the gate, every building off the road, the measured trees', () => {
  const S5 = STAGES[4], W5 = createWorld(11, { stage: S5 }), R5 = W5.road;
  assert.equal(S5.id, 'sauga5'); assert.equal(W5.closed, false); assert.ok(S5.geo && S5.pts.length === 217, 'the ETAK centre line (216 points; the drive as SS1: 217) and the map data');
  assert.ok(S5.lamps && S5.hour > 22, 'night, headlights on');
  // it starts where SS4 finishes and ends at SS1's start house (the same spot within 1.5 m)
  const S4 = STAGES[3], S1 = STAGES[0], m = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 58400);
  assert.ok(m(S5.pts[0], S4.pts[S4.pts.length - 1]) < 400 && m(S5.pts[S5.pts.length - 1], S1.pts[0]) < 3, 'joins SS4 and SS1');
  // the finish 18 m before SS1's gate, the gate 66 m from the house (as in SS1), the car stops in the drive
  assert.ok(W5.stage.gate - W5.stage.finishS > 12 && W5.stage.gate - W5.stage.finishS < 25 && Math.abs(W5.L - S5.runout - W5.stage.gate - 66) < 6, 'finish ' + W5.stage.finishS + ', gate ' + W5.stage.gate + ', road ' + W5.L.toFixed(0));
  assert.ok(Math.abs(S5.km - W5.stage.finishS / 1000) < 0.01, 'km on the cards = the finish');
  assert.ok(S5.splits.length === 2 && S5.splits.every((s, k) => s > (k ? S5.splits[k - 1] : 0) && s < S5.finishS));
  let k = 0; for (let i = 5; i < W5.M - 5; i++) k = Math.max(k, Math.abs(R5.curv[i]));
  assert.ok(1 / k > 6.0, 'tightest corner ' + (1 / k).toFixed(1) + ' m');
  // heights: 85.4 m at the Vastemõisa junction (SS4's finish height), down to 35-40 m at the Raudna valley and the house
  assert.ok(Math.abs(R5.ry[0] - 85.4) < 0.5 && Math.abs(R5.ry[W5.M - 1] - S1.pts[0][2]) < 0.6, 'start ' + R5.ry[0].toFixed(2) + ', end ' + R5.ry[W5.M - 1].toFixed(2));
  let g = 0; for (let i = 10; i < W5.M - 10; i++) g = Math.max(g, Math.abs(R5.ry[i + 10] - R5.ry[i - 10]) / 60);
  assert.ok(g < 0.08, 'steepest grade over 60 m ' + (g * 100).toFixed(1) + ' %');
  for (const [s, nm] of [[100, 'TARMAC'], [3000, 'TARMAC'], [3400, 'GRAVEL'], [9000, 'GRAVEL'], [11300, 'GRAVEL']]) assert.equal(W5.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  // every building near the road clear of it, none in the water
  assert.ok(W5.houses.length > 150, 'buildings ' + W5.houses.length);
  for (const h of W5.houses) {
    const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < W5.M; i += 2) { const dx = R5.rx[i] - h.x, dz = R5.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > W5.halfW, h.kind + ' on the road at s ' + i * W5.DS); }
    for (const LK of W5.lakes) assert.ok(LK.sd(h.x, h.z) > -2, 'no house in ' + LK.name);
  }
  for (const LK of W5.lakes) for (let i = 0; i < W5.M; i += 3) assert.ok(LK.sd(R5.rx[i], R5.rz[i]) > W5.halfW, 'road out of ' + LK.name + ' at ' + i * W5.DS);
  assert.deepEqual(W5.villages.map((v) => v.name), ['Vastemõisa', 'Lemmakõnnu', 'Ivaski', 'Metsküla']);
  // the LiDAR trees near the road; the forest at the end (Tohvri silla tee) both sides, the open fields at Ivaski
  const seen = new Set(); let nt = 0;
  for (let i = 0; i < W5.M; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = Math.floor(R5.rx[i] / W5.TC) + a, cz = Math.floor(R5.rz[i] / W5.TC) + b, key = cx + ',' + cz; if (seen.has(key)) continue; seen.add(key); nt += W5.treesInCell(cx, cz).length; }
  assert.ok(nt > 1500, 'trees within ~35 m: ' + nt);
  const side = (s, sd, off) => { const i = Math.round(s / W5.DS); return W5.forestAt(R5.rx[i] + R5.tz[i] * sd * off, R5.rz[i] - R5.tx[i] * sd * off); };
  assert.ok(side(10200, 1, 40) > 0.4 && side(10200, -1, 40) > 0.4, 'forest both sides at 10.2 km');
  assert.ok(side(5300, 1, 60) < 0.3 && side(5300, -1, 60) < 0.3, 'open fields at 5.3 km');
});

test('stage 6 (SS6 the final, Kildu-Suure-Jaani; 4 Dec: from open map data, 28 km): from SS1\'s start house through its gate to Suure-Jaani, LiDAR heights, gravel then asphalt with lines, three splits, every building off the road, the measured trees', () => {
  const S6 = STAGES[5], W6 = createWorld(11, { stage: S6 }), R6 = W6.road, S1 = STAGES[0], S4 = STAGES[3];
  assert.equal(S6.id, 'sauga6'); assert.equal(W6.closed, false); assert.ok(S6.geo && S6.pts.length === 569, 'the ETAK centre line (569 points; the drive as SS1) and the map data');
  const m = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 58400);
  assert.ok(m(S6.pts[0], S1.pts[0]) < 3 && m(S6.pts[S6.pts.length - 1], S4.pts[0]) < 300, 'starts at SS1\'s house, ends by SS4\'s start in Suure-Jaani');
  { const g = W6.stage.gateXZ, W1 = createWorld(11, { stage: S1 }), i = Math.round(66 / W1.DS), [E1, N1] = geoDecode(S1.geo).enOf(W1.road.rx[i], W1.road.rz[i]), [E6, N6] = geoDecode(S6.geo).enOf(g.x, g.z); assert.ok(g && Math.hypot(E1 - E6, N1 - N6) < 0.5, 'SS1\'s gate, at the same spot ' + Math.hypot(E1 - E6, N1 - N6).toFixed(2) + ' m'); }
  assert.ok(W6.stage.finishS > 27900 && W6.L - W6.stage.finishS > 150, 'finish ' + W6.stage.finishS + ', road ' + W6.L.toFixed(0));
  assert.ok(Math.abs(S6.km - W6.stage.finishS / 1000) < 0.01, 'km on the cards = the finish');
  assert.ok(S6.splits.length === 3 && S6.splits.every((s, k) => s > (k ? S6.splits[k - 1] : 0) && s < S6.finishS));
  let k = 0; for (let i = 5; i < W6.M - 5; i++) k = Math.max(k, Math.abs(R6.curv[i]));
  assert.ok(1 / k > 6.0, 'tightest corner ' + (1 / k).toFixed(1) + ' m');
  assert.ok(Math.abs(R6.ry[0] - S1.pts[0][2]) < 0.6, 'start height ' + R6.ry[0].toFixed(2));
  let g = 0; for (let i = 10; i < W6.M - 10; i++) g = Math.max(g, Math.abs(R6.ry[i + 10] - R6.ry[i - 10]) / 60);
  assert.ok(g < 0.09, 'steepest grade over 60 m ' + (g * 100).toFixed(1) + ' % (Savimäe, 9.55 km)');
  for (const [s, nm] of [[100, 'GRAVEL'], [5000, 'GRAVEL'], [10300, 'GRAVEL'], [10500, 'TARMAC'], [20000, 'TARMAC'], [28000, 'TARMAC']]) assert.equal(W6.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  assert.ok(W6.houses.length > 400, 'buildings ' + W6.houses.length);
  for (const h of W6.houses) {
    const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < W6.M; i += 2) { const dx = R6.rx[i] - h.x, dz = R6.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > W6.halfW, h.kind + ' on the road at s ' + i * W6.DS); }
    for (const LK of W6.lakes) assert.ok(LK.sd(h.x, h.z) > -2, 'no house in ' + LK.name);
  }
  for (const LK of W6.lakes) for (let i = 0; i < W6.M; i += 3) assert.ok(LK.sd(R6.rx[i], R6.rz[i]) > W6.halfW, 'road out of ' + LK.name + ' at ' + i * W6.DS);
  assert.deepEqual(W6.villages.map((v) => v.name), ['Metsküla', 'Ivaski', 'Lemmakõnnu', 'Ilbaku', 'Kildu', 'Võlli', 'Arjadi', 'Ängi', 'Suure-Jaani']);
  const seen = new Set(); let nt = 0;
  for (let i = 0; i < W6.M; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = Math.floor(R6.rx[i] / W6.TC) + a, cz = Math.floor(R6.rz[i] / W6.TC) + b, key = cx + ',' + cz; if (seen.has(key)) continue; seen.add(key); nt += W6.treesInCell(cx, cz).length; }
  assert.ok(nt > 3000, 'trees within ~35 m: ' + nt);
});

test('Rally Tartu SS1 Raadi (step 92, from open map data): from his Raadi pin across the airfield to ERM, the runway concrete drives as tarmac with no road ribbon over it, ERM in place and solid, every building off the road', () => {
  const S = STAGES.find((q) => q.id === 'tartu1'), WT = createWorld(11, { stage: S }), RT = WT.road;
  assert.equal(S.id, 'tartu1'); assert.equal(WT.closed, false);
  assert.ok(Math.hypot((S.pts[0][0] - 58.4076111) * 111320, (S.pts[0][1] - 26.7536667) * 58400) < 60, 'starts at his Raadi pin');
  assert.ok(Math.abs(S.km - WT.stage.finishS / 1000) < 0.01 && WT.L - WT.stage.finishS > 200, 'finish ' + WT.stage.finishS + ', road ' + WT.L.toFixed(0) + ' (the stop on the old runway, before ERM)');
  assert.ok(S.splits.length === 2 && S.splits.every((s, k) => s > (k ? S.splits[k - 1] : 0) && s < S.finishS));
  // the runway: paved either side of the road, tarmac to drive on well off the road (40 m out)
  let onRunway = 0;
  for (let i = Math.round(1360 / WT.DS); i < Math.round(2160 / WT.DS); i += 10) { const nx = -RT.tz[i], nz = RT.tx[i];
    for (const off of [8, 25, 45]) { // (driven down the north lane: the runway is to the right, its heaps are gravel)
      const x = RT.rx[i] + nx * off, z = RT.rz[i] + nz * off, p = WT.pavedAt(x, z), h = WT.sandAt(x, z); assert.ok(p || h, 'runway ' + off + ' m right of the road at ' + i * WT.DS); if (!WT.nearestTrack(x, z, WT.TW)) assert.equal(WT.surfaceAt(x, z), p ? SURF.TARMAC : SURF.GRAVEL); onRunway += p ? 1 : 0; } }
  assert.ok(onRunway > 10);
  assert.ok(!WT.pavedAt(RT.rx[Math.round(200 / WT.DS)] + 30, RT.rz[Math.round(200 / WT.DS)]), 'no concrete in the Raadi streets');
  for (const [s, nm] of [[100, 'TARMAC'], [1700, 'TARMAC'], [4060, 'GRAVEL'], [4860, 'TARMAC']]) assert.equal(WT.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  // ERM: from the map, its low end by the old runway; solid
  const E = WT.stage.erm; assert.ok(E && E.w === 71 && E.h === 15);
  const [lE, lN] = geoDecode(S.geo).enOf(E.lx, E.lz); assert.ok(Math.hypot(lE - 660711.5, lN - 6476181) < 0.5);
  for (const h of WT.houses) { const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < WT.M; i += 2) { const dx = RT.rx[i] - h.x, dz = RT.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > WT.halfW, h.kind + ' on the road at s ' + i * WT.DS); } }
  // (step 100) the course never comes back beside itself (it used to turn round at the runway's west end, two lanes a few metres apart)
  for (let i = 0; i < WT.M; i += 5) for (let j = i + Math.round(60 / WT.DS); j < WT.M; j += 5) assert.ok(Math.hypot(RT.rx[i] - RT.rx[j], RT.rz[i] - RT.rz[j]) > 25, 'lanes beside each other at ' + i * WT.DS + ' / ' + j * WT.DS);
  let g = 0; for (let i = 10; i < WT.M - 10; i++) g = Math.max(g, Math.abs(RT.ry[i + 10] - RT.ry[i - 10]) / 60);
  assert.ok(g < 0.08, 'steepest grade ' + (g * 100).toFixed(1) + ' %');
});
test('Rally Tartu SS2 Vahi (step 93): from his Vahi pin to Kõrveküla school, tarmac - gravel - tarmac, the 4-storey blocks are library models with their colliders, the map signs, every building off the road', () => {
  const S = STAGES.find((q) => q.id === 'tartu2'), WT = createWorld(11, { stage: S }), RT = WT.road;
  assert.equal(WT.closed, false);
  assert.ok(Math.hypot((S.pts[0][0] - 58.41365) * 111320, (S.pts[0][1] - 26.701577) * 58400) < 60, 'starts at his Vahi pin');
  const L = S.pts[S.pts.length - 1]; assert.ok(Math.hypot((L[0] - 58.4240093) * 111320, (L[1] - 26.7634715) * 58400) < 120, 'ends at Kõrveküla school');
  assert.ok(Math.abs(S.km - WT.stage.finishS / 1000) < 0.01 && WT.L - WT.stage.finishS > 150, 'finish ' + WT.stage.finishS + ', road ' + WT.L.toFixed(0));
  for (const [s, nm] of [[600, 'TARMAC'], [3000, 'GRAVEL'], [7000, 'GRAVEL'], [8600, 'TARMAC']]) assert.equal(WT.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  const lib = WT.houses.filter((h) => h.lib); assert.ok(lib.length >= 2 && lib.length <= 12, lib.length + ' library blocks');
  for (const h of lib) { assert.ok(h.lib.L >= 30 && h.lib.D <= 16 && h.lib.Ht >= 11); assert.ok(WT.collideCircle(h.x, h.z, 1.0), 'block solid'); }
  assert.ok(WT.stage.shelters && WT.stage.signs.some((g) => g[2] === 'asula' && g[3] === 'Kõrveküla'), 'Kõrveküla town sign'); // (the school's bus stop lies past the finish)
  for (const h of WT.houses) { const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < WT.M; i += 2) { const dx = RT.rx[i] - h.x, dz = RT.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > WT.halfW, h.kind + ' on the road at s ' + i * WT.DS); } }
  let g = 0; for (let i = 10; i < WT.M - 10; i++) g = Math.max(g, Math.abs(RT.ry[i + 10] - RT.ry[i - 10]) / 60);
  assert.ok(g < 0.1, 'steepest grade ' + (g * 100).toFixed(1) + ' %');
});
test('Rally Tartu SS3 Kärkna (step 94): Kõrveküla school to Lähte, tarmac - gravel - tarmac, the Vasula blocks are library models, bus shelters, every building off the road', () => {
  const S = STAGES.find((q) => q.id === 'tartu3'), WT = createWorld(11, { stage: S }), RT = WT.road;
  assert.equal(WT.closed, false);
  assert.ok(Math.hypot((S.pts[0][0] - 58.4240093) * 111320, (S.pts[0][1] - 26.7634715) * 58400) < 120, 'starts at Kõrveküla school');
  const L = S.pts[S.pts.length - 1]; assert.ok(Math.hypot((L[0] - 58.4941993) * 111320, (L[1] - 26.6849579) * 58400) < 150, 'ends at Lähte school');
  assert.ok(Math.abs(S.km - (WT.stage.finishS - WT.stage.startS) / 1000) < 0.02 && WT.L - WT.stage.finishS > 300, 'finish ' + WT.stage.finishS + ', road ' + WT.L.toFixed(0));
  for (const [s, nm] of [[1000, 'TARMAC'], [4000, 'GRAVEL'], [7000, 'TARMAC'], [11000, 'TARMAC']]) assert.equal(WT.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  const lib = WT.houses.filter((h) => h.lib); assert.ok(lib.length >= 2 && lib.length <= 12, lib.length + ' library blocks');
  for (const h of lib) assert.ok(WT.collideCircle(h.x, h.z, 1.0), 'block solid');
  assert.ok(WT.stage.shelters && WT.stage.signs.filter((g) => g[2] === 'bus').length >= 8, 'bus stops');
  for (const h of WT.houses) { const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < WT.M; i += 2) { const dx = RT.rx[i] - h.x, dz = RT.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > WT.halfW, h.kind + ' on the road at s ' + i * WT.DS); } }
  let g = 0; for (let i = 10; i < WT.M - 10; i++) g = Math.max(g, Math.abs(RT.ry[i + 10] - RT.ry[i - 10]) / 60);
  assert.ok(g < 0.1, 'steepest grade ' + (g * 100).toFixed(1) + ' %');
});
test('Rally Tartu SS4 Lähte (step 95): from his Lähte pin round the orchards and fields, gravel and tarmac stretches, the Lähte blocks are library models, every building off the road', () => {
  const S = STAGES.find((q) => q.id === 'tartu4'), WT = createWorld(11, { stage: S }), RT = WT.road;
  assert.equal(WT.closed, false);
  assert.ok(Math.hypot((S.pts[0][0] - 58.493902) * 111320, (S.pts[0][1] - 26.680366) * 58400) < 60, 'starts at his Lähte pin');
  assert.ok(Math.abs(S.km - (WT.stage.finishS - WT.stage.startS) / 1000) < 0.02 && WT.L - WT.stage.finishS > 150, 'finish ' + WT.stage.finishS + ', road ' + WT.L.toFixed(0));
  for (const [s, nm] of [[50, 'GRAVEL'], [300, 'TARMAC'], [700, 'GRAVEL'], [1100, 'TARMAC'], [2000, 'GRAVEL'], [2800, 'TARMAC'], [4500, 'GRAVEL']]) assert.equal(WT.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  const lib = WT.houses.filter((h) => h.lib); assert.ok(lib.length >= 1 && lib.length <= 8, lib.length + ' library blocks');
  for (const h of lib) assert.ok(WT.collideCircle(h.x, h.z, 1.0), 'block solid');
  for (const h of WT.houses) { const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < WT.M; i += 2) { const dx = RT.rx[i] - h.x, dz = RT.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > WT.halfW, h.kind + ' on the road at s ' + i * WT.DS); } }
  let g = 0; for (let i = 10; i < WT.M - 10; i++) g = Math.max(g, Math.abs(RT.ry[i + 10] - RT.ry[i - 10]) / 60);
  assert.ok(g < 0.1, 'steepest grade ' + (g * 100).toFixed(1) + ' %');
});
test('Rally Tartu SS5 Tõravere (step 96): Vellavere to the Tartu Observatory, the observatory wing and its five domes are library models with colliders, gravel and tarmac stretches, every building off the road', () => {
  const S = STAGES.find((q) => q.id === 'tartu5'), WT = createWorld(11, { stage: S }), RT = WT.road;
  assert.equal(WT.closed, false);
  assert.ok(Math.abs(S.km - (WT.stage.finishS - WT.stage.startS) / 1000) < 0.02 && WT.L - WT.stage.finishS > 150, 'finish ' + WT.stage.finishS + ', road ' + WT.L.toFixed(0));
  for (const [s, nm] of [[50, 'GRAVEL'], [500, 'TARMAC'], [1500, 'GRAVEL'], [3200, 'TARMAC'], [6000, 'GRAVEL'], [11000, 'TARMAC']]) assert.equal(WT.roadSurfAt(s), SURF[nm], 'surface at ' + s);
  const ob = WT.houses.filter((h) => h.lib && h.lib.m === 'observatory'), dm = WT.houses.filter((h) => h.lib && h.lib.m === 'dome');
  assert.equal(ob.length, 1); assert.equal(dm.length, 5);
  for (const h of ob.concat(dm)) assert.ok(WT.collideCircle(h.x, h.z, 1.0), 'solid');
  const fi = Math.round(WT.stage.finishS / WT.DS); assert.ok(Math.hypot(RT.rx[fi] - ob[0].x, RT.rz[fi] - ob[0].z) < 200, 'the finish in sight of the observatory (177 m: past Torni tn only footpaths)');
  for (const h of WT.houses) { const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < WT.M; i += 2) { const dx = RT.rx[i] - h.x, dz = RT.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > WT.halfW, h.kind + ' on the road at s ' + i * WT.DS); } }
  let g = 0; for (let i = 10; i < WT.M - 10; i++) g = Math.max(g, Math.abs(RT.ry[i + 10] - RT.ry[i - 10]) / 60);
  assert.ok(g < 0.11, 'steepest grade ' + (g * 100).toFixed(1) + ' %'); // (10.7 %: the smooth descent into the Elva valley at 5.8 km, real; the old bridge at 4.0 km is lifted, the bank at 4.2 km eased (cfg bridges / ease))
});
test('Rally Tartu SS6 Tartu (step 97): Maaülikool through Toome and Raekoja plats to Karlova, tarmac, street lamps and town bus shelters with colliders, every building off the road', () => {
  const S = STAGES.find((q) => q.id === 'tartu6'), WT = createWorld(11, { stage: S }), RT = WT.road;
  assert.equal(WT.closed, false);
  assert.ok(Math.abs(S.km - (WT.stage.finishS - WT.stage.startS) / 1000) < 0.02 && WT.L - WT.stage.finishS > 150, 'finish ' + WT.stage.finishS + ', road ' + WT.L.toFixed(0));
  const near = (la, lo, m) => S.pts.some((p) => Math.hypot((p[0] - la) * 111320, (p[1] - lo) * 58400) < m);
  assert.ok(near(58.3803, 26.7223, 80), 'through Raekoja plats'); assert.ok(near(58.3889, 26.6930, 250), 'from Maaülikool');
  for (const s of [500, 2600, 3100, 4500]) assert.equal(WT.roadSurfAt(s), SURF.TARMAC, 'surface at ' + s);
  assert.equal(WT.stage.shelters, 'busmodern'); assert.ok(WT.stage.streetLamps > 0 && WT.stage.signs.filter((g) => g[2] === 'bus').length >= 10);
  for (const h of WT.houses) { const c = Math.cos(h.rot), sn = Math.sin(h.rot);
    for (let i = 0; i < WT.M; i += 2) { const dx = RT.rx[i] - h.x, dz = RT.rz[i] - h.z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      assert.ok(Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) > WT.halfW, h.kind + ' on the road at s ' + i * WT.DS); } }
  let g = 0; for (let i = 10; i < WT.M - 10; i++) g = Math.max(g, Math.abs(RT.ry[i + 10] - RT.ry[i - 10]) / 60);
  assert.ok(g < 0.12, 'steepest grade ' + (g * 100).toFixed(1) + ' %'); // (11.2 %: Baeri tänav down into the Kassitoome hollow at 1.9 km, smooth and real; Lossi off Toome 9.8 %)
});

test('step 100: no bridge pits and no ditch faces past 45 deg right beside the road (bridges and the SS3 lake shore apart)', () => {
  const W6 = createWorld(11, { stage: STAGES.find((q) => q.id === 'sauga6') }), R = W6.road, n = Math.round(20 / W6.DS);
  for (let s = 17780; s < 17890; s += 3) { const i = Math.round(s / W6.DS); assert.ok(Math.abs(R.ry[i] - (R.ry[i - n] + R.ry[i + n]) / 2) < 0.8, 'pit at ' + s); }
  for (const S of STAGES) assert.ok(S.geo.vergeMax <= 0.8, S.id);
});

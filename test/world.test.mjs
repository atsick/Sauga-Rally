import { createWorld, SURF, SURF_NAMES } from '../src/world.js';
const t0 = performance.now();
const w = createWorld(11);
console.log('build ms', (performance.now() - t0).toFixed(0));
console.log('lap length m', w.L.toFixed(0), 'samples', w.M, 'houses', w.houses.length, 'poles', w.poles.length);

// corner radius distribution
const c = Array.from(w.road.curv).map(k => Math.abs(k));
const radii = c.map(k => 1 / Math.max(k, 1e-6));
const sorted = [...radii].sort((a, b) => a - b);
console.log('min radius', sorted[0].toFixed(0), 'p1', sorted[Math.floor(sorted.length * 0.01)].toFixed(0), 'p10', sorted[Math.floor(sorted.length * 0.1)].toFixed(0), 'median', sorted[Math.floor(sorted.length / 2)].toFixed(0));

// grade along road
let maxG = 0, minY = 1e9, maxY = -1e9;
for (let i = 0; i < w.M; i++) {
  const j = (i + 1) % w.M;
  maxG = Math.max(maxG, Math.abs(w.road.ry[j] - w.road.ry[i]) / w.DS);
  minY = Math.min(minY, w.road.ry[i]); maxY = Math.max(maxY, w.road.ry[i]);
}
console.log('max grade %', (maxG * 100).toFixed(1), 'road height range', minY.toFixed(1), maxY.toFixed(1));

// self-intersection / closeness: distance between road points far apart in s
let minGap = 1e9;
for (let i = 0; i < w.M; i += 3) for (let j = i + 150; j < w.M; j += 3) {
  if (Math.min(j - i, w.M - (j - i)) < 150) continue;
  const d = Math.hypot(w.road.rx[i] - w.road.rx[j], w.road.rz[i] - w.road.rz[j]);
  if (d < minGap) minGap = d;
}
console.log('closest approach of non-adjacent road parts m', minGap.toFixed(0));

// surfaces
const cnt = [0, 0, 0, 0, 0];
for (let i = 0; i < w.M; i++) cnt[w.roadSurfAt(i * w.DS)]++;
console.log('road surface share', cnt.map((n, k) => SURF_NAMES[k] + ' ' + (100 * n / w.M).toFixed(0) + '%').join(', '));

// height continuity across the road and on/off road query speed
const s = w.spawn;
console.log('spawn', s.x.toFixed(1), s.z.toFixed(1), 'yaw', s.yaw.toFixed(2), 'h', w.heightAt(s.x, s.z).toFixed(2), 'surf', SURF_NAMES[w.surfaceAt(s.x, s.z)]);
const t1 = performance.now();
let acc = 0;
for (let i = 0; i < 200000; i++) acc += w.heightAt(s.x + (i % 400) * 3, s.z + (i % 397) * 3);
console.log('200k heightAt ms', (performance.now() - t1).toFixed(0), acc > -1e12);

// trees near spawn
let trees = 0, near = 0;
for (let cx = -60; cx < 60; cx++) for (let cz = -60; cz < 60; cz++) {
  const l = w.treesInCell(Math.floor(s.x / 10) + cx, Math.floor(s.z / 10) + cz);
  trees += l.length;
}
console.log('trees in 1.2km square around spawn', trees);

// collision sanity: a pole and a house
const p = w.poles[3];
const h1 = w.collideCircle(p.x + 0.3, p.z, 0.8);
console.log('pole hit', h1 && { kind: h1.kind, pen: +h1.pen.toFixed(2), nx: +h1.nx.toFixed(2) });
const hs = w.houses[0];
const h2 = w.collideCircle(hs.x, hs.z, 0.8);
console.log('inside house hit', h2 && { kind: h2.kind, pen: +h2.pen.toFixed(2) });
const miss = w.collideCircle(s.x, s.z, 1);
console.log('no hit on road at spawn', miss === null);

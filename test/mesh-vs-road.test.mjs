import { createWorld } from '../src/world.js';
const w = createWorld(11);
const step = 4;
const H = (x, z) => w.heightAt(x, z);
// height of the LOD0 terrain mesh at (x, z): triangles (a,c,b) and (b,c,d) on a 4 m grid
function meshY(x, z) {
  const i = Math.floor(x / step), j = Math.floor(z / step);
  const fx = (x - i * step) / step, fz = (z - j * step) / step;
  const ya = H(i * step, j * step), yb = H((i + 1) * step, j * step), yc = H(i * step, (j + 1) * step), yd = H((i + 1) * step, (j + 1) * step);
  // diagonal from b (fx=1,fz=0) to c (fx=0,fz=1): fx+fz<=1 is triangle a,b,c
  if (fx + fz <= 1) return ya + (yb - ya) * fx + (yc - ya) * fz;
  return yd + (yc - yd) * (1 - fx) + (yb - yd) * (1 - fz);
}
let worst = -1e9, where = null, count = 0, total = 0;
const rd = w.road;
for (let i = 0; i < w.M; i += 1) {
  const nx = -rd.tz[i], nz = rd.tx[i];
  for (let d = -w.halfW; d <= w.halfW; d += 0.45) {
    const x = rd.rx[i] + nx * d, z = rd.rz[i] + nz * d;
    const diff = meshY(x, z) - (rd.ry[i] + 0.06);
    total++;
    if (diff > 0) count++;
    if (diff > worst) { worst = diff; where = { i, d, frac: i / w.M }; }
  }
}
console.log('points where 4 m terrain mesh is above the road ribbon:', count, 'of', total, '; worst excess (m):', worst.toFixed(3), JSON.stringify(where));

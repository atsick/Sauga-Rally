import { createWorld } from '../src/world.js';
const w = createWorld(11);
const rd = w.road;
for (const step of [8, 16, 32]) {
  const H = (x, z) => {
    let y = w.heightAt(x, z);
    const reach = step * 1.6;
    const r = w.nearestRoad(x, z, reach + w.halfW);
    if (r) {
      y -= (0.25 + 0.04 * step) * (1 - Math.max(0, r.d - w.halfW) / reach);
      if (step >= 16 && r.d < step * 1.1 + w.halfW) y = Math.min(y, w.roadYAt(r.idx, r.t) - 0.4);
    }
    return y;
  };
  const meshY = (x, z) => {
    const i = Math.floor(x / step), j = Math.floor(z / step);
    const fx = (x - i * step) / step, fz = (z - j * step) / step;
    const ya = H(i * step, j * step), yb = H((i + 1) * step, j * step), yc = H(i * step, (j + 1) * step), yd = H((i + 1) * step, (j + 1) * step);
    return fx + fz <= 1 ? ya + (yb - ya) * fx + (yc - ya) * fz : yd + (yc - yd) * (1 - fx) + (yb - yd) * (1 - fz);
  };
  let worst = -1e9, count = 0, total = 0;
  for (let i = 0; i < w.M; i += 2) {
    const nx = -rd.tz[i], nz = rd.tx[i];
    for (let d = -w.halfW; d <= w.halfW; d += 0.9) {
      const diff = meshY(rd.rx[i] + nx * d, rd.rz[i] + nz * d) - (rd.ry[i] + 0.06);
      total++; if (diff > 0) count++; worst = Math.max(worst, diff);
    }
  }
  console.log(`grid ${step} m: ribbon covered at ${count}/${total} points, worst excess ${worst.toFixed(2)} m`);
}

// node test/topdown.mjs [s0] [s1] [out.ppm] [metres per pixel]: top-down picture of the stage map from the world data (no browser): forest density, trees, buildings, water, road by surface, a tick every 100 m (big every 500). Convert with: ffmpeg -i out.ppm out.png
import { createWorld, SURF } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { writeFileSync } from 'node:fs';
const [s0 = 0, s1 = 7400, out = '/tmp/top.ppm', scale = 1] = process.argv.slice(2).map((v, k) => k === 2 ? v : Number(v));
const W = createWorld(11, { stage: STAGES[Number(process.env.STAGE) || 0] }), R = W.road, DS = W.DS; // STAGE=1 node test/topdown.mjs ... = the second stage
const i0 = Math.round(s0 / DS), i1 = Math.min(W.M - 1, Math.round(s1 / DS));
let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
for (let i = i0; i <= i1; i++) { x0 = Math.min(x0, R.rx[i]); x1 = Math.max(x1, R.rx[i]); z0 = Math.min(z0, R.rz[i]); z1 = Math.max(z1, R.rz[i]); }
const pad = 160; x0 -= pad; x1 += pad; z0 -= pad; z1 += pad;
const Wp = Math.round((x1 - x0) / scale), Hp = Math.round((z1 - z0) / scale), img = new Uint8Array(Wp * Hp * 3);
const put = (px, pz, r, g, b) => { if (px < 0 || pz < 0 || px >= Wp || pz >= Hp) return; const k = (pz * Wp + px) * 3; img[k] = r; img[k + 1] = g; img[k + 2] = b; };
for (let pz = 0; pz < Hp; pz++) for (let px = 0; px < Wp; px++) {
  const x = x0 + px * scale, z = z0 + pz * scale, f = W.inCorridor && !W.inCorridor(x, z) ? -1 : W.forestAt(x, z);
  if (f < 0) put(px, pz, 30, 30, 30); else put(px, pz, 200 - 150 * f, 215 - 95 * f, 150 - 105 * f);
}
// trees actually placed (dots)
for (let cx = Math.floor(x0 / W.TC); cx <= x1 / W.TC; cx++) for (let cz = Math.floor(z0 / W.TC); cz <= z1 / W.TC; cz++) for (const t of W.treesInCell(cx, cz)) { const c = t.kind === 2 ? [150, 200, 60] : t.kind === 1 ? [40, 90, 70] : [15, 60, 25]; put(Math.round((t.x - x0) / scale), Math.round((t.z - z0) / scale), ...c); }
for (const rv of W.rivers) for (const p of rv.pts) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) put(Math.round((p[0] - x0) / scale) + a, Math.round((p[1] - z0) / scale) + b, 60, 110, 220);
if (W.lake) for (let pz = 0; pz < Hp; pz++) for (let px = 0; px < Wp; px++) if (W.lake.sd(x0 + px * scale, z0 + pz * scale) < 0) put(px, pz, 60, 110, 220); // (20 Nov: a traced lake)
for (const p of W.ponds) for (let a = -p.r; a <= p.r; a++) for (let b = -p.r; b <= p.r; b++) if (a * a + b * b < p.r * p.r) put(Math.round((p.x + a - x0) / scale), Math.round((p.z + b - z0) / scale), 60, 110, 220);
for (const h of W.houses) { const c = Math.cos(h.rot), s = Math.sin(h.rot); const col = h.kind === 'flats' ? [200, 60, 40] : h.kind === 'start' ? [255, 220, 0] : h.barn ? [120, 120, 130] : [170, 90, 60];
  for (let a = -h.w / 2; a <= h.w / 2; a += 0.5) for (let b = -h.d / 2; b <= h.d / 2; b += 0.5) put(Math.round((h.x + a * c + b * s - x0) / scale), Math.round((h.z - a * s + b * c - z0) / scale), ...col); }
for (let i = Math.max(0, i0 - 60); i <= Math.min(W.M - 1, i1 + 60); i++) for (let t = 0; t < 1; t += 0.25) { const j = Math.min(W.M - 1, i + 1), x = R.rx[i] + (R.rx[j] - R.rx[i]) * t, z = R.rz[i] + (R.rz[j] - R.rz[i]) * t, tar = W.roadSurfAt(i * DS) === SURF.TARMAC;
  for (let o = -3; o <= 3; o++) put(Math.round((x - R.tz[i] * o - x0) / scale), Math.round((z + R.tx[i] * o - z0) / scale), tar ? 70 : 235, tar ? 70 : 215, tar ? 80 : 170); }
for (let s = Math.ceil(s0 / 100) * 100; s <= s1; s += 100) { const i = Math.round(s / DS), big = s % 500 === 0; for (let o = -(big ? 16 : 8); o <= (big ? 16 : 8); o++) put(Math.round((R.rx[i] - R.tz[i] * o - x0) / scale), Math.round((R.rz[i] + R.tx[i] * o - z0) / scale), 255, 0, big ? 255 : 0); }
writeFileSync(out, Buffer.concat([Buffer.from(`P6 ${Wp} ${Hp} 255\n`), Buffer.from(img)]));
console.log(Wp, Hp);

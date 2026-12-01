// (28 Nov, step 26) renders the menu music offline: node test/musicrender.mjs out.wav [sampleRate]; prints how long it took, the level and
// how the sound is spread over the bands (no ears in the sandbox: numbers only)
import { renderSong } from '../src/music.js';
import { writeFileSync } from 'node:fs';
const [out = '/tmp/music.wav', srA = '32000'] = process.argv.slice(2);
const t0 = performance.now(); const S = renderSong(Number(srA)); const ms = performance.now() - t0;
const n = S.L.length, sr = S.sr; let pk = 0, sq = 0, side = 0, mid = 0, nan = 0;
for (let i = 0; i < n; i++) { const l = S.L[i], r = S.R[i]; if (!Number.isFinite(l) || !Number.isFinite(r)) nan++; pk = Math.max(pk, Math.abs(l), Math.abs(r)); sq += l * l + r * r; side += ((l - r) / 2) ** 2; mid += ((l + r) / 2) ** 2; }
// band energies by simple FFT-free method: one-pole splits
const bands = [[0, 120], [120, 500], [500, 2000], [2000, 6000], [6000, 16000]]; const e = bands.map(() => 0);
for (const [k, [lo, hi]] of bands.entries()) { const aL = 1 - Math.exp(-2 * Math.PI * lo / sr), aH = 1 - Math.exp(-2 * Math.PI * hi / sr); let l1 = 0, l2 = 0; for (let i = 0; i < n; i++) { const x = (S.L[i] + S.R[i]) / 2; l1 += aH * (x - l1); l2 += aL * (x - l2); const b = l1 - (lo ? l2 : 0); e[k] += b * b; } }
const tot = e.reduce((a, b) => a + b, 0);
// the loop seam: the jump between the last and the first sample against the typical step
let step = 0; for (let i = 1; i < n; i++) step += Math.abs(S.L[i] - S.L[i - 1]); step /= n;
console.log(JSON.stringify({ renderMs: Math.round(ms), seconds: +S.seconds.toFixed(2), sr, peak: +pk.toFixed(3), rmsDb: +(10 * Math.log10(sq / (2 * n))).toFixed(1), stereoSidePct: +(100 * side / (side + mid)).toFixed(1), nonFinite: nan,
  bandsPct: Object.fromEntries(bands.map(([lo, hi], k) => [`${lo}-${hi}`, +(100 * e[k] / tot).toFixed(1)])), seamJump: +Math.abs(S.L[0] - S.L[n - 1]).toFixed(4), meanStep: +step.toFixed(4) }));
const b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, S.L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, S.R[i])) * 32767), 46 + i * 4); }
writeFileSync(out, b);

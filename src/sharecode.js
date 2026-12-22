// (step 117, 23 Dec) A TIME AND ITS GHOST AS A CODE: text to copy into a message, or a small file. One computer makes it from a run, another
// races it: the same stage in the same weather, the ghost beside you. "SAUGA1." + base64url of a deflated block: the run (JSON) and
// the drive, 5 times a second, as second differences (about 2 kB a minute). A checksum tells a cut or mistyped code from a good one.
import { deflateSync, inflateSync } from 'fflate';

const HEAD = 'SAUGA1.', HZ = 5, SRC = 10, QP = 25, QA = 200; // (steps of 4 cm and 0.3 degrees; the recording is 10 a second)
const sum = (b) => { let h = 2166136261; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return h >>> 0; };
const b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

// run: { stage (id), t, name, car, date, w (start weather), rk (how hard it rains), splits }; pos, ang: 3 x n samples at 10 Hz (ghost.js)
export function encodeRun(run, pos, ang, n) {
  const st = SRC / HZ, m = Math.floor((n - 1) / st) + 1, out = [];
  const put = (v) => { let u = v < 0 ? -2 * v - 1 : 2 * v; while (u > 127) { out.push((u & 127) | 128); u = Math.floor(u / 128); } out.push(u); };
  for (let c = 0; c < 6; c++) { // one channel after another: they pack better
    const A = c < 3 ? pos : ang, k = c % 3, q = c < 3 ? QP : QA; let p1 = 0, d1 = 0, turn = 0, last = 0;
    for (let i = 0; i < m; i++) { let a = A[i * st * 3 + k]; if (c >= 3) { if (i) { const d = a + turn - last; turn -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; } a += turn; last = a; } const v = Math.round(a * q), d = v - p1; put(d - d1); p1 = v; d1 = d; }
  }
  const js = new TextEncoder().encode(JSON.stringify({ ...run, n: m })), body = new Uint8Array(2 + js.length + out.length); body[0] = js.length & 255; body[1] = js.length >> 8; body.set(js, 2); body.set(out, 2 + js.length);
  const z = deflateSync(body, { level: 9 }), all = new Uint8Array(4 + z.length), h = sum(z); all.set([h & 255, (h >> 8) & 255, (h >> 16) & 255, h >>> 24]); all.set(z, 4);
  return HEAD + b64(all);
}

// -> { run, pos, ang, n } at 10 Hz again, or { error }
export function decodeRun(text) {
  const s = String(text || '').replace(/\s+/g, ''), at = s.indexOf(HEAD); if (at < 0) return { error: 'This is not a Sauga Rally code. It starts with SAUGA1.' };
  try {
    const raw = (/^[A-Za-z0-9_-]*/.exec(s.slice(at + HEAD.length)))[0], bin = atob(raw.replace(/-/g, '+').replace(/_/g, '/')), all = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) all[i] = bin.charCodeAt(i);
    const z = all.subarray(4); if (all.length < 40 || sum(z) !== ((all[0] | (all[1] << 8) | (all[2] << 16) | (all[3] << 24)) >>> 0)) throw 0;
    const body = inflateSync(z), jl = body[0] | (body[1] << 8), run = JSON.parse(new TextDecoder().decode(body.subarray(2, 2 + jl))), m = run.n; let p = 2 + jl;
    if (!(run.t > 0) || !(m > 5 && m < 40000) || typeof run.stage !== 'string') throw 0;
    const get = () => { let u = 0, k = 1, b; do { b = body[p++]; if (b === undefined) throw 0; u += (b & 127) * k; k *= 128; } while (b & 128); return u % 2 ? -(u + 1) / 2 : u / 2; };
    const st = SRC / HZ, n = (m - 1) * st + 1, pos = new Float32Array(n * 3), ang = new Float32Array(n * 3);
    for (let c = 0; c < 6; c++) { const A = c < 3 ? pos : ang, k = c % 3, q = c < 3 ? QP : QA, V = new Float64Array(m); let v = 0, d = 0; for (let i = 0; i < m; i++) { d += get(); v += d; V[i] = v / q; }
      const g = (i) => (i < 0 ? 2 * V[0] - V[1] : i > m - 1 ? 2 * V[m - 1] - V[m - 2] : V[i]); for (let i = 0; i < n; i++) { const b = Math.floor(i / st), f = i / st - b; const p0 = g(b - 1), p1 = g(b), p2 = g(b + 1), p3 = g(b + 2); A[i * 3 + k] = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); } }
    return { run: { stage: run.stage, t: +run.t, name: String(run.name || 'Driver').slice(0, 16), car: String(run.car || ''), date: String(run.date || '').slice(0, 12), w: String(run.w || 'sun'), rk: +run.rk || 0, splits: Array.isArray(run.splits) ? run.splits.map(Number) : [] }, pos, ang, n };
  } catch (e) { return { error: 'The code is not whole: a part is missing or changed. Copy all of it and try again.' }; }
}

// (rally step 93) node tools/meshsimp.mjs <in.bin> <out.bin> <target tris>: meshoptimizer's simplifyWithAttributes for tools/glblib.py.
// in: uint32 nv, uint32 ni, float32 pos[nv*3], float32 uv[nv*2], uint32 idx[ni]; out: uint32 ni2, uint32 idx2[ni2] (same vertices)
import fs from 'node:fs'; import { MeshoptSimplifier as S } from 'meshoptimizer';
const [inp, out, target] = process.argv.slice(2); const b = fs.readFileSync(inp), dv = new DataView(b.buffer, b.byteOffset);
const nv = dv.getUint32(0, true), ni = dv.getUint32(4, true); let o = 8;
const pos = new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + nv * 12)); o += nv * 12;
const uv = new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + nv * 8)); o += nv * 8;
const idx = new Uint32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + ni * 4));
await S.ready;
let [res, err] = S.simplifyWithAttributes(idx, pos, 3, uv, 2, [0.6, 0.6], null, Math.floor(+target) * 3, 0.05, []);
if (res.length > +target * 3 * 1.3 && !process.env.NOPERM) [res, err] = S.simplifyWithAttributes(idx, pos, 3, uv, 2, [0.3, 0.3], null, Math.floor(+target) * 3, 0.2, ['Permissive']);
const ob = Buffer.alloc(4 + res.length * 4); ob.writeUInt32LE(res.length, 0); Buffer.from(res.buffer, res.byteOffset, res.length * 4).copy(ob, 4); fs.writeFileSync(out, ob);
console.log('meshopt', ni / 3, '->', res.length / 3, 'error', err.toFixed(4));

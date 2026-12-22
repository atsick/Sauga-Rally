// (step 117) a run as a code: there and back, the line within 10 cm; a cut or changed code is refused
import test from 'node:test'; import assert from 'node:assert/strict'; import { encodeRun, decodeRun } from '../src/sharecode.js';
const n = 3001, pos = new Float32Array(n * 3), ang = new Float32Array(n * 3); { let x = 0, z = 0, y = 0; for (let i = 0; i < n; i++) { y = Math.sin(i / 70) * 2.6 + i / 300; x -= Math.sin(y) * 2.8; z -= Math.cos(y) * 2.8; pos.set([x, 40 + Math.sin(i / 40), z], i * 3); ang.set([((y + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, Math.sin(i / 9) * 0.05, Math.sin(i / 7) * 0.06], i * 3); } }
const run = { stage: 'sauga2', t: 300.123, name: 'Känak', car: 'cubN', date: '23.12.2026', w: 'rain', rk: 0.7, splits: [100.5, 200.25] };
test('there and back', () => {
  const c = encodeRun(run, pos, ang, n); assert.ok(c.length < 16000, 'length ' + c.length); const d = decodeRun('Try this:\n' + c.replace(/(.{76})/g, '$1\n') + '\n');
  assert.deepEqual(d.run, run); assert.equal(d.n, n); let m = 0, a = 0; for (let i = 0; i < n * 3; i++) m = Math.max(m, Math.abs(d.pos[i] - pos[i])); for (let i = 0; i < n * 3; i++) { let e = Math.abs(d.ang[i] - ang[i]) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e; a = Math.max(a, e); } assert.ok(m < 0.1, 'off by ' + m); assert.ok(a < 0.03, 'angle ' + a);
});
test('bad codes', () => { const c = encodeRun(run, pos, ang, n); assert.ok(decodeRun('hello').error); assert.ok(decodeRun(c.slice(0, -40)).error); const k = 500; assert.ok(decodeRun(c.slice(0, k) + (c[k] === 'A' ? 'B' : 'A') + c.slice(k + 1)).error); });

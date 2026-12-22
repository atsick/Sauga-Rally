// (step 115, 23 Dec) TARTU'S OWN LANDMARKS on Rally Tartu SS6, made by hand (vertex colours + one small picture atlas, one mesh each):
// Raekoda (1789: rose walls, white pilasters, the pediment, the red hipped roof, the clock tower) with the fountain of the Kissing Students in front;
// the university's main building (1809: six white columns, the pediment); Inglisild and Kuradisild over Lossi tänav (you drive under both);
// the ruins of Toomkirik on the hill. They stand on their real ETAK footprints (stage notes `libAt`, `toome`), the houses' colliders stay.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mesher } from './mesher.js';

const S = 1024, UV = (x, y, w, h) => [(x + 3) / S, 1 - (y + h - 3) / S, (x + w - 3) / S, 1 - (y + 3) / S];
const T = { win: UV(0, 0, 160, 256), arch: UV(160, 0, 160, 256), door: UV(320, 0, 192, 256), clock: UV(512, 0, 256, 256), lancet: UV(768, 0, 128, 256), sq: UV(896, 0, 128, 128), brick: UV(0, 256, 256, 256), stone: UV(256, 256, 256, 256), medal: UV(512, 256, 256, 256), otium: UV(0, 512, 640, 96), y1913: UV(0, 608, 512, 96) };
function atlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const glass = (x, y, w, h) => { const q = g.createLinearGradient(x, y, x + w * 0.4, y + h); q.addColorStop(0, '#8fa3b4'); q.addColorStop(0.45, '#46525e'); q.addColorStop(1, '#262d35'); g.fillStyle = q; g.fillRect(x, y, w, h); };
  const bars = (x, y, w, h, nx, ny, t) => { g.fillStyle = '#efece4'; for (let i = 1; i < nx; i++) g.fillRect(x + w * i / nx - t / 2, y, t, h); for (let j = 1; j < ny; j++) g.fillRect(x, y + h * j / ny - t / 2, w, t); };
  // a sash window: white surround, sill, 2 x 4 panes
  g.fillStyle = '#f4f1e9'; g.fillRect(0, 0, 160, 256); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(16, 16, 128, 8); g.fillStyle = '#cfcabd'; g.fillRect(0, 236, 160, 20); glass(20, 24, 120, 208); bars(20, 24, 120, 208, 2, 4, 7); g.strokeStyle = '#efece4'; g.lineWidth = 8; g.strokeRect(20, 24, 120, 208);
  // the same with a round head (cut out)
  const arch = (x, w, m) => { g.beginPath(); g.moveTo(x + m, 256); g.lineTo(x + m, w / 2); g.arc(x + w / 2, w / 2, w / 2 - m, Math.PI, 0); g.lineTo(x + w - m, 256); g.closePath(); };
  arch(160, 160, 3); g.fillStyle = '#f4f1e9'; g.fill(); g.save(); arch(160, 160, 20); g.clip(); glass(176, 16, 128, 240); bars(176, 16, 128, 240, 2, 4, 7); g.restore();
  // a double door with a round light over it
  arch(320, 192, 3); g.fillStyle = '#f4f1e9'; g.fill(); g.save(); arch(320, 192, 20); g.clip(); g.fillStyle = '#4a3322'; g.fillRect(320, 0, 192, 256); glass(330, 10, 172, 84); g.strokeStyle = '#efece4'; g.lineWidth = 5; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(416, 94); g.lineTo(416 - Math.cos(k * Math.PI / 6) * 90, 94 - Math.sin(k * Math.PI / 6) * 90); g.stroke(); } g.fillStyle = '#2c1d12'; g.fillRect(413, 96, 6, 160); for (const x of [346, 428]) for (const y of [108, 184]) { g.strokeStyle = '#2c1d12'; g.lineWidth = 4; g.strokeRect(x, y, 58, 62); } g.restore();
  // the clock: black face, gold numbers and hands (a quarter past three)
  g.fillStyle = '#d6b45a'; g.beginPath(); g.arc(640, 128, 124, 0, 7); g.fill(); g.fillStyle = '#15171b'; g.beginPath(); g.arc(640, 128, 112, 0, 7); g.fill(); g.fillStyle = '#e2c36c'; g.font = '700 30px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, k) => { const a = k / 12 * 6.283 - 1.571; g.fillText(t, 640 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); });
  g.strokeStyle = '#e2c36c'; g.lineCap = 'round'; for (const [a, l, w] of [[1.7, 50, 10], [1.571, 78, 7]]) { g.lineWidth = w; g.beginPath(); g.moveTo(640, 128); g.lineTo(640 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); } g.lineCap = 'butt';
  // a gothic opening: a pointed arch, dark inside (cut out)
  { const p = (m) => { g.beginPath(); g.moveTo(768 + m, 256); g.lineTo(768 + m, 100); g.quadraticCurveTo(772 + m, 40, 832, 3 + m); g.quadraticCurveTo(892 - m, 40, 896 - m, 100); g.lineTo(896 - m, 256); g.closePath(); }; p(3); g.fillStyle = '#7d4433'; g.fill(); p(18); g.fillStyle = '#1b1714'; g.fill(); }
  g.fillStyle = '#f4f1e9'; g.fillRect(896, 0, 128, 128); glass(908, 12, 104, 104); bars(908, 12, 104, 104, 2, 2, 7);
  // old red brick, patched and weathered
  g.fillStyle = '#8f8578'; g.fillRect(0, 256, 256, 256); for (let j = 0; j < 32; j++) for (let i = -1; i < 13; i++) { const x = i * 21 + (j % 2) * 10, l = 70 + rnd() * 45; g.fillStyle = `rgb(${l + 52},${l * 0.62 + 8},${l * 0.48})`; const x0 = Math.max(0, x), x1 = Math.min(256, x + 19); if (x1 > x0) g.fillRect(x0, 256 + j * 8, x1 - x0, 6.6); } for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '40,30,26' : '190,170,150'},.14)`; g.beginPath(); g.ellipse(rnd() * 200 + 28, 284 + rnd() * 200, 6 + rnd() * 24, 5 + rnd() * 20, 0, 0, 7); g.fill(); }
  // cut stone blocks
  g.fillStyle = '#8d8a82'; g.fillRect(256, 256, 256, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const l = 148 + rnd() * 46, x = 256 + i * 64 + (j % 2) * 32, x0 = Math.max(256, x + 1), x1 = Math.min(512, x + 62); g.fillStyle = `rgb(${l},${l * 0.965},${l * 0.89})`; if (x1 > x0) g.fillRect(x0, 257 + j * 32, x1 - x0, 29); }
  // Parrot's relief on Inglisild: a white round medallion, a head in profile
  g.fillStyle = '#e8d9a0'; g.fillRect(512, 256, 256, 256); g.fillStyle = '#f3f0e6'; g.beginPath(); g.arc(640, 384, 116, 0, 7); g.fill(); g.strokeStyle = '#b9b19a'; g.lineWidth = 8; g.beginPath(); g.arc(640, 384, 108, 0, 7); g.stroke(); g.fillStyle = '#c9c2ad'; g.beginPath(); g.ellipse(646, 366, 40, 50, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(610, 352); g.lineTo(592, 378); g.lineTo(612, 384); g.fill(); g.beginPath(); g.ellipse(652, 456, 58, 36, 0, Math.PI, 0); g.fill(); g.fillStyle = '#a8a08a'; g.beginPath(); g.ellipse(664, 344, 34, 34, 0, 3.3, 7); g.fill();
  const txt = (y, bg, fg, t) => { g.fillStyle = bg; g.fillRect(0, y, 640, 96); g.fillStyle = fg; g.font = '700 54px Georgia,serif'; g.fillText(t, t.length > 12 ? 320 : 256, y + 50); };
  txt(512, '#ecdfae', '#5b4a26', 'OTIUM REFICIT VIRES'); txt(608, '#96938c', '#2e2c29', '1613 · 1913');
  g.fillStyle = '#fff'; g.fillRect(768, 768, 256, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// a wall sheet from a to b (x, z), y0..y1, in tiles of the picture r (about `t` metres each); outside = to the right of a -> b
function sheet(m, a, b, y0, y1, r, t, tint) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = Math.max(1, Math.round(L / t)), ny = Math.max(1, Math.round((y1 - y0) / t)), P = (i, j) => [a[0] + (b[0] - a[0]) * i / nx, y0 + (y1 - y0) * j / ny, a[1] + (b[1] - a[1]) * i / nx];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) m.texQuad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), r, tint);
}
function hip(m, x, y, z, w, d, h, inset, col) { // a hipped roof, the ridge along x
  const X = w / 2, Z = d / 2, a = [x - X, y, z - Z], b = [x + X, y, z - Z], c = [x + X, y, z + Z], e = [x - X, y, z + Z], r0 = [x - X + inset, y + h, z], r1 = [x + X - inset, y + h, z];
  m.quad(e, c, r1, r0, col); m.quad(b, a, r0, r1, col); m.tri(c, b, r1, col); m.tri(a, e, r0, col);
}
// windows on a wall facing +z (f = 0) or turned by f quarter turns about the building's middle; xs = their middles, y = the sill
function wins(m, xs, y, w, h, wall, f, r) { const c = [1, 0, -1, 0][f], s = [0, 1, 0, -1][f], P = (u, v) => [u * c + wall * s, v, -u * s + wall * c]; for (const x of xs) m.texQuad(P(x - w / 2, y), P(x + w / 2, y), P(x + w / 2, y + h), P(x - w / 2, y + h), r); }
const row = (n, w) => Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * w);
function pediment(m, w, y, h, z, z1, col, edge) { m.tri([-w / 2, y, z1], [w / 2, y, z1], [0, y + h, z1], col); const a = Math.atan2(h, w / 2); for (const s of [-1, 1]) { const n = [Math.sin(a) * 0.28, Math.cos(a) * 0.28], p = [[s * (w / 2 + 0.5), y - 0.05], [0, y + h + 0.2]], q = p.map(([x, yy]) => [x + s * n[0], yy + n[1]]); const F = [[p[0], p[1], q[1], q[0]]]; for (const [A, B, C, D] of F) { const f = z1 + 0.35, k = [A, B, C, D].map((v) => [v[0], v[1], f]); if (s < 0) m.quad(k[0], k[1], k[2], k[3], edge); else m.quad(k[1], k[0], k[3], k[2], edge); const b0 = [D[0], D[1], z], b1 = [C[0], C[1], z], f0 = [D[0], D[1], f], f1 = [C[0], C[1], f]; if (s < 0) m.quad(f0, f1, b1, b0, 0x7a7f80); else m.quad(f1, f0, b0, b1, 0x7a7f80); const u0 = [A[0], A[1], z1], u1 = [B[0], B[1], z1], v0 = [A[0], A[1], f], v1 = [B[0], B[1], f]; if (s < 0) m.quad(u0, u1, v1, v0, edge); else m.quad(u1, u0, v0, v1, edge); } } }

function raekoda(m, w, d) { // the front to +z
  const R = 0xd59a8c, WH = 0xf2eee4, ROOF = 0x96402c, ST = 0x9d978c, y1 = 4.3, y2 = 8.9, H = 12.3, Z = d / 2;
  m.box(0, -1, 0, w + 0.3, 3.4, d + 0.3, 0, ST); m.box(0, H / 2, 0, w, H, d, 0, R); m.box(0, 2.5, 0, w + 0.12, 3.6, d + 0.12, 0, 0xc98b7c);
  m.box(0, y1 + 0.05, 0, w + 0.35, 0.28, d + 0.35, 0, WH); m.box(0, H - 0.35, 0, w + 0.4, 0.5, d + 0.4, 0, WH); m.box(0, H + 0.02, 0, w + 1.1, 0.26, d + 1.1, 0, WH);
  const rw = 11.6; m.box(0, (H + 0.3) / 2, Z + 0.35, rw, H + 0.3, 0.9, 0, R); m.box(0, y1 + 0.05, Z + 0.4, rw + 0.35, 0.28, 1.1, 0, WH); m.box(0, H + 0.02, Z + 0.45, rw + 0.9, 0.3, 1.5, 0, WH); // the middle part steps forward
  pediment(m, rw, H + 0.17, 2.9, Z - 4, Z + 0.8, R, WH); m.texQuad([-0.8, H + 0.7, Z + 0.83], [0.8, H + 0.7, Z + 0.83], [0.8, H + 2.1, Z + 0.83], [-0.8, H + 2.1, Z + 0.83], T.sq);
  for (const x of [-rw / 2 + 0.35, -1.95, 1.95, rw / 2 - 0.35]) m.box(x, (y1 + H) / 2, Z + 0.86, 0.62, H - y1 - 0.4, 0.14, 0, WH); for (const s of [-1, 1]) for (const x of [rw / 2 + 0.55, w / 2 - 0.35]) m.box(s * x, (y1 + H) / 2, Z + 0.05, 0.6, H - y1 - 0.4, 0.16, 0, WH);
  const side = [1, 2, 3].map((k) => rw / 2 + 0.6 + (w / 2 - rw / 2 - 0.9) * (k - 0.5) / 3), xs = side.map((x) => -x).concat(side), mid = [-3.75, 0, 3.75];
  wins(m, xs, 1.3, 1.35, 2.3, Z + 0.09, 0, T.arch); wins(m, [-3.75, 3.75], 1.3, 1.4, 2.4, Z + 0.83, 0, T.arch); wins(m, [0], 0.15, 2.5, 3.7, Z + 0.84, 0, T.door);
  wins(m, xs, 5.2, 1.35, 2.7, Z + 0.03, 0, T.win); wins(m, mid, 5.2, 1.45, 2.8, Z + 0.83, 0, T.win); wins(m, xs, 9.3, 1.25, 1.9, Z + 0.03, 0, T.win); wins(m, mid, 9.3, 1.3, 1.95, Z + 0.83, 0, T.win);
  for (const f of [1, 3]) { wins(m, row(5, 3.6), 1.3, 1.3, 2.2, w / 2 + 0.09, f, T.arch); wins(m, row(5, 3.6), 5.2, 1.3, 2.6, w / 2 + 0.03, f, T.win); wins(m, row(5, 3.6), 9.3, 1.2, 1.9, w / 2 + 0.03, f, T.win); }
  wins(m, row(9, 3.8), 5.2, 1.3, 2.6, Z + 0.03, 2, T.win); wins(m, row(9, 3.8), 9.3, 1.2, 1.9, Z + 0.03, 2, T.win); wins(m, row(9, 3.8), 1.3, 1.3, 2.2, Z + 0.09, 2, T.win);
  hip(m, 0, H + 0.14, 0, w + 0.9, d + 0.9, 7.2, 9, ROOF); for (const x of [-13, -9, 9, 13]) { m.box(x, H + 1.6, Z - 2.3, 1.3, 1.7, 2.4, 0, WH); m.gable(x, H + 2.45, Z - 2.3, 2.6, 1.3, 0.6, Math.PI / 2, ROOF, 0.12); m.texQuad([x - 0.5, H + 0.95, Z - 1.08], [x + 0.5, H + 0.95, Z - 1.08], [x + 0.5, H + 2.25, Z - 1.08], [x - 0.5, H + 2.25, Z - 1.08], T.sq); } for (const x of [-6.4, 6.6]) m.box(x, H + 6.8, -1.6, 1.1, 2.6, 0.8, 0, 0xa5614c);
  // the tower on the ridge: a square foot with the clocks, an eight-sided lantern, the helmet, the ball and the vane
  const ty = H + 5.4; m.box(0, ty + 1.9, 0, 3.7, 4.6, 3.7, 0, WH); m.box(0, ty + 4.25, 0, 4.2, 0.28, 4.2, 0, 0xd9d3c6); for (let f = 0; f < 4; f++) wins(m, [0], ty + 1.7, 2.1, 2.1, 1.88, f, T.clock);
  m.cone(0, ty + 4.4, 0, 1.62, 1.55, 3.1, 8, 0xf2eee4); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 6.283, c = Math.cos(a), s = Math.sin(a), q = 1.5; m.texQuad([c * q + s * 0.36, ty + 4.8, s * q - c * 0.36], [c * q - s * 0.36, ty + 4.8, s * q + c * 0.36], [c * q - s * 0.36, ty + 6.9, s * q + c * 0.36], [c * q + s * 0.36, ty + 6.9, s * q - c * 0.36], T.lancet, 0xffffff); }
  const DK = 0x39443f; for (const [y, r0, r1, h] of [[7.5, 2.0, 1.75, 0.35], [7.85, 1.75, 1.25, 0.9], [8.75, 1.25, 0.5, 0.6], [9.35, 0.5, 0.36, 1.0], [10.35, 0.5, 0.05, 2.0]]) m.cone(0, ty + y, 0, r0, r1, h, 8, DK); m.cone(0, ty + 12.2, 0, 0.26, 0.26, 0.4, 8, 0xd6b45a); m.box(0, ty + 13.2, 0, 0.07, 1.8, 0.07, 0, 0x2a2c2c); m.box(0.35, ty + 13.7, 0, 0.8, 0.35, 0.04, 0, 0xd6b45a);
}
function fountain(m, x, y, z) { // the Kissing Students (2 m tall, bronze, under their umbrella) on their round basin
  const G = 0x8d8a84, W2 = 0x6f98a8, B = 0x3a3a34; m.cone(x, y - 0.4, z, 4.3, 4.3, 0.85, 28, G); m.cone(x, y + 0.45, z, 4.4, 4.4, 0.12, 28, 0xa6a39c); m.cone(x, y + 0.57, z, 3.95, 0.1, 0.02, 28, W2); m.cone(x, y + 0.5, z, 0.95, 0.85, 0.6, 16, G);
  const p = (dx, s, skirt) => { const X = x + dx, y0 = y + 1.1, lean = -s * 0.09; if (skirt) m.cone(X, y0 + 0.35, z, 0.27, 0.13, 0.62, 10, B); for (const k of [-1, 1]) m.box(X, y0 + 0.4, z + k * 0.09, 0.12, 0.85, 0.13, 0, B); m.box(X + lean * 0.5, y0 + 1.12, z, 0.24, 0.62, 0.4, 0, B, 1.1); m.cone(X + lean * 1.4, y0 + 1.42, z, 0.12, 0.1, 0.12, 8, B); m.cone(X + lean * 1.9, y0 + 1.52, z, 0.09, 0.125, 0.12, 8, B); m.cone(X + lean * 1.9, y0 + 1.64, z, 0.125, 0.06, 0.13, 8, B); m.box(X + lean * 2, y0 + 1.2, z + 0.2 * s, 0.34, 0.1, 0.1, s * 0.4, B); };
  p(-0.24, -1, true); p(0.24, 1, false); m.box(x + 0.12, y + 2.65, z + 0.16, 0.035, 1.1, 0.035, 0, B); m.cone(x + 0.1, y + 3.0, z + 0.05, 0.98, 0.04, 0.42, 12, B);
}
function ylikool(m, w, d) { // the front to +z: the long house with its six columns, two wings behind
  const WL = 0xe9e2cc, WH = 0xf6f3ea, RF = 0x6d7472, D0 = 17, H = 13.2, zc = d / 2 - D0 / 2, Z = d / 2, cw = 21;
  m.box(0, -1, zc, w + 0.3, 3.6, D0 + 0.3, 0, 0xa19c90); m.box(0, H / 2, zc, w, H, D0, 0, WL); m.box(0, 4.7, zc, w + 0.3, 0.26, D0 + 0.3, 0, WH); m.box(0, H - 0.2, zc, w + 0.9, 0.5, D0 + 0.9, 0, WH);
  hip(m, 0, H + 0.05, zc, w + 0.8, D0 + 0.8, 4.6, 9, RF);
  for (const s of [-1, 1]) { const ww = 14, zd = d - D0, x = s * (w / 2 - ww / 2); m.box(x, 5.4, -D0 / 2, ww, 10.8, zd, 0, WL); m.box(x, 10.9, -D0 / 2, ww + 0.7, 0.35, zd + 0.7, 0, WH); m.gable(x, 11, -D0 / 2, zd, ww, 3.4, Math.PI / 2, RF, 0.3); wins2(x + s * ww / 2, s); }
  function wins2(x, s) { for (let k = 0; k < 11; k++) for (const [y, h] of [[1.3, 2.4], [6, 2.7]]) { const z = -Z + 2.6 + k * 4, f = x + s * 0.03, a = [f, y, z + s * 0.7], b = [f, y, z - s * 0.7]; m.texQuad(a, b, [b[0], y + h, b[2]], [a[0], y + h, a[2]], T.win); } }
  const xs = []; for (let x = cw / 2 + 2.2; x < w / 2 - 1; x += 3.42) xs.push(x, -x); wins(m, xs, 1.2, 1.4, 2.5, Z + 0.03, 0, T.win); wins(m, xs, 5.5, 1.45, 3.0, Z + 0.03, 0, T.win); wins(m, xs, 9.7, 1.3, 1.9, Z + 0.03, 0, T.win);
  // the portico: a flight of steps, a base with three doors, six columns 9 m tall two storeys high, the entablature and the pediment
  const pz = Z + 3.6; m.box(0, 0.3, Z + 2.1, cw + 1.2, 1.4, 4.8, 0, 0xb6b1a5); for (let k = 0; k < 4; k++) m.box(0, 0.75 - k * 0.2, pz + 1.1 + k * 0.36, cw - 3, 0.2, 0.5, 0, 0xb6b1a5);
  for (const x of row(6, 3.75)) { m.cone(x, 1, pz, 0.72, 0.62, 0.4, 14, WH); m.cone(x, 1.4, pz, 0.58, 0.47, 9.6, 16, WH); m.cone(x, 11, pz, 0.5, 0.74, 0.4, 14, WH); m.box(x, 11.5, pz, 1.5, 0.24, 1.5, 0, WH); }
  m.box(0, 12.4, Z + 1.9, cw + 0.4, 1.6, 4.9, 0, WH); m.box(0, 13.3, Z + 2, cw + 1.2, 0.3, 5.6, 0, WH); pediment(m, cw + 0.4, 13.45, 3.9, Z - 7, Z + 4.35, WL, WH); m.box(0, 14.7, Z + 4.4, 5, 1.1, 0.12, 0, WH);
  wins(m, [-7.5, -3.75, 0, 3.75, 7.5], 1.05, 1.9, 3.3, Z + 0.04, 0, T.door); wins(m, [-7.5, -3.75, 0, 3.75, 7.5], 5.6, 1.6, 3.2, Z + 0.04, 0, T.arch); wins(m, [-7.5, -3.75, 0, 3.75, 7.5], 9.7, 1.3, 1.9, Z + 0.04, 0, T.win);
}
// a bar along x between x0 and x1 that follows the deck's curve, from u0 to u1 above it, t thick
function slope(m, x0, x1, deck, u0, u1, z, t, c) { const a = deck(x0), b = deck(x1), h = t / 2, P = (x, y, s) => [x, y, z + s * h]; m.quad(P(x0, a + u0, 1), P(x1, b + u0, 1), P(x1, b + u1, 1), P(x0, a + u1, 1), c); m.quad(P(x1, b + u0, -1), P(x0, a + u0, -1), P(x0, a + u1, -1), P(x1, b + u1, -1), c); m.quad(P(x0, a + u1, 1), P(x1, b + u1, 1), P(x1, b + u1, -1), P(x0, a + u1, -1), c); }
// a bridge over the road (the road along local z, the bridge along x). y = 0 at the road; ground(x, z) = the ground there
function bridge(m, devil, ground) {
  const O = 5.6, SP = devil ? 5.3 : 5.0, HT = devil ? 6.5 : 6.1, BW = devil ? 2.4 : 2.7, X1 = 17, col = devil ? 0xffffff : 0xf0d98a; // half opening, the arch's crown, the deck's top, half the bridge's width
  const deck = (x) => HT - Math.max(0, Math.abs(x) - O) ** 1.5 * (devil ? 0.055 : 0.04), under = (x) => 2.3 + (SP - 2.3) * Math.sqrt(Math.max(0, 1 - (x / O) ** 2 * 0.985));
  const n = 14, dk = devil ? 0x8f8c86 : 0xeadcae;
  for (const s of [-1, 1]) { // both faces: the arch cut out of them
    const z = s * BW, F = (x0, x1, a0, a1, b0, b1) => { const q = [[x0, a0, z], [x1, a1, z], [x1, b1, z], [x0, b0, z]]; if (s > 0) m.quad(q[0], q[1], q[2], q[3], dk); else m.quad(q[1], q[0], q[3], q[2], dk); };
    for (let k = 0; k < n; k++) { const x0 = -O + k * 2 * O / n, x1 = x0 + 2 * O / n; F(x0, x1, under(x0), under(x1), deck(x0), deck(x1)); }
    for (const e of [-1, 1]) { // the abutment and the ramp, faced with stone (a picture tile every 3 m), down into the ground
      for (let k = 0; k < 4; k++) { const a = O + k * (X1 - O) / 4, b = a + (X1 - O) / 4, x0 = e > 0 ? a : -b, x1 = e > 0 ? b : -a, y0 = Math.min(ground(x0, z), ground(x1, z)) - 1; const q = [[x0, y0, z], [x1, y0, z], [x1, deck(x1), z], [x0, deck(x0), z]]; if (s > 0) m.texQuad(q[0], q[1], q[2], q[3], T.stone, devil ? 0xb4b0a8 : 0xd8c79a); else m.texQuad(q[1], q[0], q[3], q[2], T.stone, devil ? 0xb4b0a8 : 0xd8c79a); }
    }
    // the parapet: Inglisild a white rail on yellow panels, Kuradisild a heavy concrete wall with sunk panels
    const N2 = 22; for (let k = 0; k < N2; k++) { const x0 = -X1 + k * 2 * X1 / N2, x1 = x0 + 2 * X1 / N2, xm = (x0 + x1) / 2, L = x1 - x0; const bar = (u0, u1, t, c, x2, x3) => slope(m, x2 === undefined ? x0 : x2, x3 === undefined ? x1 : x3, deck, u0, u1, z, t, c); if (devil) { bar(-0.05, 1.1, 0.42, 0x99968f); bar(0.27, 0.85, 0.48, 0x7e7b75, xm - L * 0.36, xm + L * 0.36); bar(1.1, 1.26, 0.6, 0xa8a59d); } else { bar(0.1, 0.94, 0.16, col); bar(0.94, 1.06, 0.3, 0xf6f3ea); bar(-0.05, 0.14, 0.28, 0xf6f3ea); m.box(x0, deck(x0) + 0.55, z, 0.2, 1.15, 0.26, 0, 0xf6f3ea); } }
    const zf = z + s * (devil ? 0.26 : 0.17), Q = (cx, y, w, h, r) => { const a = [cx - s * w / 2, y, zf], b = [cx + s * w / 2, y, zf]; m.texQuad(a, b, [b[0], y + h, zf], [a[0], y + h, zf], r); };
    if (devil) Q(0, HT + 0.18, 4.6, 0.8, T.y1913); else { m.box(0, HT + 0.75, z, 2.1, 1.75, 0.26, 0, 0xf6f3ea); m.gable(0, HT + 1.62, z, 2.2, 0.4, 0.35, 0, 0xf6f3ea, 0.05); const zq = z + s * 0.14, a = [-s * 0.72, HT + 0.05, zq], b = [s * 0.72, HT + 0.05, zq]; m.texQuad(a, b, [b[0], HT + 1.49, zq], [a[0], HT + 1.49, zq], T.medal); Q(-3.4, HT + 0.2, 4.2, 0.62, T.otium); Q(3.4, HT + 0.2, 4.2, 0.62, T.otium); }
  }
  for (let k = 0; k < n; k++) { const x0 = -O + k * 2 * O / n, x1 = x0 + 2 * O / n; m.quad([x0, under(x0), -BW], [x1, under(x1), -BW], [x1, under(x1), BW], [x0, under(x0), BW], devil ? 0x7c7973 : 0xcdbb84); }
  const D = 24; for (let k = 0; k < D; k++) { const x0 = -X1 + k * 2 * X1 / D, x1 = x0 + 2 * X1 / D; m.quad([x0, deck(x0), BW], [x1, deck(x1), BW], [x1, deck(x1), -BW], [x0, deck(x0), -BW], 0x8a7f6c); }
  for (const e of [-1, 1]) { const x = e * O, a = [x, -1, e > 0 ? -BW : BW], b = [x, -1, e > 0 ? BW : -BW]; m.texQuad(a, b, [x, 2.32, b[2]], [x, 2.32, a[2]], T.stone, devil ? 0xb4b0a8 : 0xd8c79a); // under the arch's feet
    for (let k = 0; k < 9; k++) { const xx = e * (X1 + 0.2 + k * 0.42), top = deck(X1) - (k + 1) * 0.19, g = Math.min(ground(xx, 0), top) - 0.4; if (top < ground(xx, 0) - 0.1) break; m.box(xx, (top + g) / 2, 0, 0.44, top - g, BW * 2, 0, 0x9c978b); } // steps at its ends
    if (devil) for (const s of [-1, 1]) { m.box(e * (O + 1.1), HT + 0.85, s * BW, 1.5, 1.9, 0.9, 0, 0x99968f); m.box(e * (O + 1.1), HT + 1.85, s * BW, 1.8, 0.2, 1.2, 0, 0xa8a59d); } }
}
function toomkirik(m) { // origin: the middle of the choir (now the museum); west = -x. Brick everywhere, the nave without its roof
  const br = 0xffffff, BR = T.brick, H = 15, wall = (a, b, h, y) => { sheet(m, a, b, (y || 0) - 1.5, h, BR, 4, br); sheet(m, b, a, (y || 0) - 1.5, h, BR, 4, br); };
  const lan = (x, y, z, s, w, h) => { for (const q of [s]) { const zf = z + q * 0.06, a = [x - q * w / 2, y, zf], b = [x + q * w / 2, y, zf]; m.texQuad(a, b, [b[0], y + h, zf], [a[0], y + h, zf], T.lancet); } };
  // the choir with its roof
  const bx = (x0, x1, z0, z1, h) => { sheet(m, [x0, z1], [x1, z1], -1.5, h, BR, 4); sheet(m, [x1, z1], [x1, z0], -1.5, h, BR, 4); sheet(m, [x1, z0], [x0, z0], -1.5, h, BR, 4); sheet(m, [x0, z0], [x0, z1], -1.5, h, BR, 4); m.quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], 0x6a5348); };
  bx(-15.5, 15.5, -13, 13, H); m.gable(0, H, 0, 31, 26, 10.5, 0, 0x8a4532, 0.4); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { lan(-13 + k * 5.2, 3, s * 13, s, 2.2, 9); m.box(-10.4 + k * 5.2, 5, s * 13.6, 1.1, 13, 1.3, 0, 0x8a5240, 0.75); }
  // the nave: side walls broken off at uneven heights, the two rows of pillars, all open to the sky
  const X0 = -52, X1 = -15.5; for (const s of [-1, 1]) { const hs = [12, 13.5, 9, 6.5, 10, 12.5, 7.5, 11]; for (let k = 0; k < 8; k++) { const a = X0 + k * (X1 - X0) / 8, b = a + (X1 - X0) / 8; wall([a, s * 15], [b, s * 15], hs[(k * (s > 0 ? 1 : 3)) % 8]); m.box((a + b) / 2, hs[(k * (s > 0 ? 1 : 3)) % 8] + 0.1, s * 15, b - a, 0.25, 1.0, 0, 0x7d4e3e); if (k % 2) lan((a + b) / 2, 1.6, s * 15, s, 2.4, 5.5); }
    for (let k = 0; k < 6; k++) { const x = X0 + 5 + k * 5.4, h = 8 + ((k * 7 + (s > 0 ? 3 : 0)) % 5); m.box(x, h / 2 - 0.5, s * 6, 1.7, h, 1.7, 0, 0x8a5240); if (k < 5 && k !== 2) m.box(x + 2.7, h - 1, s * 6, 3.8, 1.6, 1.3, 0, 0x8a5240); } }
  // the two west towers, cut off at 22 m, and the great door between them
  for (const s of [-1, 1]) { const z = s * 10.4; bx(X0 - 11, X0, z - 5.6, z + 5.6, 22); for (let j = 0; j < 3; j++) for (const [px, pz, a] of [[X0 - 5.5, z + 5.6, 0], [X0 - 5.5, z - 5.6, 2], [X0 - 11, z, 3]]) { const c = [1, 0, -1, 0][a], q = [0, 1, 0, -1][a], w = 1.3, y = 3 + j * 6.2, off = 0.06; m.texQuad([px - w * c + q * off, y, pz + w * q + c * off], [px + w * c + q * off, y, pz - w * q + c * off], [px + w * c + q * off, y + 4.4, pz - w * q + c * off], [px - w * c + q * off, y + 4.4, pz + w * q + c * off], T.lancet); } }
  wall([X0 - 9, -4.8], [X0 - 9, 4.8], 14); m.texQuad([X0 - 9.06, 0, -2.2], [X0 - 9.06, 0, 2.2], [X0 - 9.06, 7, 2.2], [X0 - 9.06, 7, -2.2], T.lancet);
}

export function createTartu(world) {
  const map = atlas(), mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.86, metalness: 0, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: 0 }); mat.name = 'tartu';
  const out = [], R = world.road;
  const add = (name, fn, x, y, z, rot) => { const m = new Mesher({ uv: [896 / S, 1 - 896 / S] }); fn(m); const o = new THREE.Mesh(m.build(), mat); o.position.set(x, y, z); o.rotation.y = rot; o.name = 'landmark_' + name; o.castShadow = o.receiveShadow = true; o.visible = false; o.userData.far = name === 'toomkirik' ? 220 : name === 'raekoda' ? 260 : 200; o.castShadow = name !== 'toomkirik'; out.push(o); };
  for (const h of world.houses) {
    if (!h.lib) continue; const k = h.lib.m, rot = h.rot + Math.PI, c = Math.cos(rot), s = Math.sin(rot), at = (lx, lz) => [h.x + lx * c + lz * s, h.z - lx * s + lz * c];
    if (k === 'raekoda') { const [fx, fz] = at(0, h.d / 2 + 1), y = world.heightAt(fx, fz), [qx, qz] = at(0, h.d / 2 + 17), fy = world.heightAt(qx, qz) - y; add(k, (m) => { raekoda(m, h.w, h.d); fountain(m, 0, fy, h.d / 2 + 17); }, h.x, y, h.z, rot); world.addCollider(qx, qz, 4.4, 0, 3); }
    else if (k === 'ylikool') { const [fx, fz] = at(0, h.d / 2 + 4); add(k, (m) => ylikool(m, h.w, h.d), h.x, world.heightAt(fx, fz) + 0.4, h.z, rot); }
    else if (k === 'toomkirik') add(k, toomkirik, h.x, world.heightAt(h.x, h.z), h.z, h.rot);
  }
  (world.stage.toome || []).forEach((s, k) => { // the two bridges over Lossi tänav
    const i = Math.round(s / world.DS), rot = Math.atan2(R.tx[i], R.tz[i]), c = Math.cos(rot), sn = Math.sin(rot), x = R.rx[i], z = R.rz[i], y = R.ry[i];
    const g = (lx, lz) => world.heightAt(x + lx * c + lz * sn, z - lx * sn + lz * c) - y;
    add(k ? 'inglisild' : 'kuradisild', (m) => bridge(m, !k, g), x, y, z, rot);
    for (const e of [-1, 1]) for (const f of [-1, 1]) { const w = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c], a = w(e * 6, f * 2.4), b = w(e * 17, f * 2.4); world.addWall(a[0], a[1], b[0], b[1], 0.4); const q = w(e * 6, -2.4), r = w(e * 6, 2.4); if (f > 0) world.addWall(q[0], q[1], r[0], r[1], 0.4); }
  });
  const two = out.filter((o) => /sild/.test(o.name)); // (the two bridges are 180 m apart: one mesh, one draw call)
  if (two.length === 2) { const [a, b] = two; for (const o of two) o.updateMatrix(); b.geometry.applyMatrix4(a.matrix.clone().invert().multiply(b.matrix)); a.geometry = mergeGeometries([a.geometry, b.geometry]); a.geometry.computeBoundingSphere(); a.userData.far = 330; a.name = 'landmark_toome'; out.splice(out.indexOf(b), 1); }
  return out;
}

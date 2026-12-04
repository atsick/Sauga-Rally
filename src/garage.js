// The rally game's menu background (20 Nov): a service garage with the chosen car on a turntable, instead of the stage behind the menus.
// It is drawn on its own camera LAYER (GARAGE_LAYER): while a garage page of the menu is open the main camera sees only that layer, so
// the stage (terrain, trees, sky, rain) is not drawn at all; on the stage the camera sees layer 0 and the garage costs nothing. The car
// meshes and every light are on this layer too (main.js), so the same shader programs serve both views (no recompiling when it opens).
// The garage stands around the car wherever the car is (the floor at the car's wheels); the car itself is only turned for the picture.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { drawAd } from './adverts.js';
import { human, randomLook, animateHumans, humanUniforms } from './people.js';

export const GARAGE_LAYER = 3;
const W = 26, D = 20, H = 6.6; // inside size of the hall (m)

function bannerTex(lines, bg, fg, stripe) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
  if (stripe) { g.fillStyle = stripe; for (let k = 0; k < 3; k++) g.fillRect(0, 196 + k * 18, 1024, 9); g.fillRect(0, 22, 1024, 9); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, k) => { g.font = `bold ${k ? 54 : 120}px "Arial Narrow","Roboto Condensed",Arial,sans-serif`; g.fillText(t, 512, lines.length === 1 ? 128 : 104 + k * 84); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// (step 78, Ats: 'make the garage look more like a real garage, as if the mechanics have just left a minute ago') ------------------
// the pictures in the sponsor atlas's free row (y 768-1024, x 0-1536): the service whiteboard, the wall clock, the laptop's screen,
// the pizza box lid
function drawProps(g) {
  // whiteboard 0..512: the service plan in marker, ticked jobs, a sketch of a corner
  g.fillStyle = '#f4f5f2'; g.fillRect(0, 768, 512, 256); g.strokeStyle = '#8a8f96'; g.lineWidth = 6; g.strokeRect(3, 771, 506, 250);
  const pen = (c, w) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w; g.lineCap = 'round'; };
  g.font = 'bold 30px "Comic Sans MS","Marker Felt",Arial'; pen('#1b3d99', 3); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText('SERVICE B  30 min', 18, 808);
  g.font = 'bold 21px "Comic Sans MS","Marker Felt",Arial';
  const jobs = [['dampers FL + RR', 1], ['tyres: gravel hard x4', 1], ['check brake pads', 1], ['bonnet pins!!', 0], ['wash radiator (mud)', 0], ['TIME CARD -> marshal', 0]];
  jobs.forEach(([t, ok], k) => { const y = 840 + k * 27; pen('#141414', 2.5); g.strokeRect(20, y - 15, 15, 15); if (ok) { pen('#1f8a3a', 4); g.beginPath(); g.moveTo(21, y - 8); g.lineTo(27, y); g.lineTo(38, y - 20); g.stroke(); } pen(k === 3 ? '#c8102e' : '#141414', 2); g.fillText(t, 46, y); });
  pen('#c8102e', 3); g.beginPath(); g.arc(395, 880, 52, Math.PI * 0.9, Math.PI * 2.05); g.stroke(); g.beginPath(); g.moveTo(342, 905); g.lineTo(325, 960); g.stroke(); // a corner sketched
  g.font = 'bold 20px "Comic Sans MS",Arial'; g.fillText('L3 tightens', 330, 990); g.fillText('dont cut!', 405, 950);
  pen('#141414', 2); g.font = '18px Arial'; g.fillText('SS2 start 14:32', 330, 812);
  // the wall clock 512..768: white face, numbers, hands at about 14:29
  g.fillStyle = '#1a1b1d'; g.beginPath(); g.arc(640, 896, 124, 0, 6.283); g.fill(); g.fillStyle = '#f7f7f2'; g.beginPath(); g.arc(640, 896, 112, 0, 6.283); g.fill();
  g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 22px Arial';
  for (let k = 1; k <= 12; k++) { const a = k / 12 * 6.283 - Math.PI / 2; g.fillText(String(k), 640 + Math.cos(a) * 90, 896 + Math.sin(a) * 90); }
  for (let k = 0; k < 60; k++) { const a = k / 60 * 6.283; g.fillRect(640 + Math.cos(a) * 104 - 1, 896 + Math.sin(a) * 104 - 1, 2, 2); }
  const hand = (a, l, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(640, 896); g.lineTo(640 + Math.cos(a - Math.PI / 2) * l, 896 + Math.sin(a - Math.PI / 2) * l); g.stroke(); };
  hand((2 + 29 / 60) / 12 * 6.283, 58, 7, '#141414'); hand(29 / 60 * 6.283, 86, 5, '#141414'); hand(41 / 60 * 6.283, 92, 2, '#c8102e');
  g.fillStyle = '#c8102e'; g.font = 'bold 14px Arial'; g.fillText('SAUGA RALLY', 640, 850);
  // the laptop's screen 768..1152: the data logger (speed, revs, throttle traces) left running
  g.fillStyle = '#0c1118'; g.fillRect(768, 768, 384, 256);
  for (const [c, f, o, amp] of [['#3ad06a', 0.06, 860, 40], ['#f2c14e', 0.11, 925, 26], ['#5aa0ff', 0.045, 985, 22]]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < 360; x += 3) { const y = o + Math.sin(x * f) * amp * (0.6 + 0.4 * Math.sin(x * 0.013)) + Math.sin(x * f * 3.1) * amp * 0.2; x ? g.lineTo(780 + x, y) : g.moveTo(780 + x, y); } g.stroke(); }
  g.fillStyle = '#9fb0c8'; g.font = 'bold 15px monospace'; g.textAlign = 'left'; g.fillText('SS1 URU  run 2  v max 168 km/h', 780, 790); g.fillStyle = '#e04848'; g.fillRect(1130, 778, 12, 12);
  // the pizza box lid 1152..1536
  g.fillStyle = '#d8c39a'; g.fillRect(1152, 768, 384, 256); g.fillStyle = '#b3161a'; g.beginPath(); g.arc(1344, 880, 62, 0, 6.283); g.fill(); g.fillStyle = '#f6f0de'; g.font = '900 30px Arial'; g.textAlign = 'center'; g.fillText('PIZZA', 1344, 872); g.font = 'bold 16px Arial'; g.fillText('Suure-Jaani', 1344, 902);
  g.fillStyle = '#7a5a2a'; g.font = 'bold 18px Arial'; g.fillText('KUUM & KIIRE · tel. 5123 4567', 1344, 985);
}
// a cylinder from point a to point b (radius r, seg sides, the ends closed unless open)
function cyl(m, a, b, r, seg, col, open) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
  const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], ul = Math.hypot(u[0], u[1], u[2]); u[0] /= ul; u[1] /= ul; u[2] /= ul;
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const ring = (p) => { const o = []; for (let i = 0; i < seg; i++) { const t = i / seg * 6.283, c = Math.cos(t) * r, s = Math.sin(t) * r; o.push([p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]); } return o; };
  const A = ring(a), B = ring(b);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; m.quad(A[i], A[j], B[j], B[i], col); if (!open) { m.tri(a, A[j], A[i], col); m.tri(b, B[i], B[j], col); } }
}
// a rally wheel on its own (centre c, axle direction ax): the tyre, the rim and the hub
function wheel(m, mm, c, ax, rimCol) {
  const h = (k) => [c[0] + ax[0] * k, c[1] + ax[1] * k, c[2] + ax[2] * k];
  cyl(m, h(-0.1), h(0.1), 0.31, 22, 0x1b1c1e); cyl(m, h(-0.104), h(0.104), 0.22, 22, 0x111214);
  cyl(mm, h(-0.108), h(0.106), 0.2, 18, rimCol); cyl(mm, h(0.106), h(0.116), 0.06, 10, 0x8a8e94);
}
function addProps(sm, R) {
  const m = new Mesher(), mm = new Mesher(), gm = new Mesher(); // (rough things, metal things, things that glow)
  const UV = (x, y, w, h) => [x / 2048, 1 - (y + h) / 1024, (x + w) / 2048, 1 - y / 1024];
  // --- along the walls (out of the camera's ring) ---
  // the service whiteboard on the left wall, on two brackets; the wall clock over the roller door; a fire extinguisher by the side door
  { const x = -12.83, y = 2.35, z = -2.2, w = 2.4, h = 1.2; sm.texQuad([x, y - h / 2, z + w / 2], [x, y - h / 2, z - w / 2], [x, y + h / 2, z - w / 2], [x, y + h / 2, z + w / 2], UV(2, 770, 508, 252)); m.box(x - 0.03, y - h / 2 - 0.04, z, 0.12, 0.05, w, 0, 0x9aa0a6); }
  { const x = -4.65, y = 3.7, z = -9.8, r = 0.42; sm.texQuad([x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], UV(514, 770, 252, 252)); }
  cyl(m, [-12.55, 0.55, 6.3], [-12.55, 1.15, 6.3], 0.09, 12, 0xc0201c); m.box(-12.55, 1.22, 6.3, 0.06, 0.12, 0.06, 0, 0x1a1a1c); m.box(-12.75, 0.9, 6.3, 0.06, 0.4, 0.2, 0, 0xc0201c);
  // oil drums by the back wall (one tipped on its side), a hand pump in one; cardboard boxes of parts by the workbench; a broom
  for (const [x, z, col] of [[-11.9, -8.6, 0x1f4f8a], [-11.2, -8.9, 0x1f4f8a], [-11.6, -7.9, 0x141414]]) { cyl(mm, [x, 0, z], [x, 0.88, z], 0.29, 16, col); for (const y of [0.3, 0.6]) cyl(mm, [x, y, z], [x, y + 0.03, z], 0.3, 16, 0x6a6e74, true); }
  cyl(mm, [-10.6, 0.29, -7.9], [-10.6, 0.29, -7.02], 0.29, 16, 0xb3161a); cyl(m, [-11.2, 0.88, -8.9], [-11.2, 1.55, -8.9], 0.025, 6, 0x2a2a2c); m.box(-11.2, 1.58, -8.9, 0.2, 0.08, 0.08, 0, 0xb3161a);
  for (const [x, y, z, w, h, d, r, c] of [[-9.0, 0.22, -8.6, 0.6, 0.44, 0.45, 0.1, 0xb58a5a], [-9.05, 0.6, -8.55, 0.5, 0.32, 0.4, -0.15, 0xa67c4c], [-8.4, 0.18, -8.2, 0.45, 0.36, 0.35, 0.4, 0xb58a5a], [-8.95, 0.86, -8.6, 0.34, 0.2, 0.28, 0.3, 0xc8a070]]) { m.box(x, y, z, w, h, d, r, c); m.box(x, y + h / 2 + 0.002, z, w * 0.9, 0.004, 0.06, r, 0xd8c8a0); }
  cyl(m, [-3.0, 0.02, -9.6], [-2.6, 1.45, -9.75], 0.015, 6, 0x9a6a3a); m.box(-3.04, 0.06, -9.55, 0.42, 0.1, 0.07, -0.1, 0x2a6a3a);
  // the engine hoist (yellow) in the back left, a gearbox hanging from it on a chain
  { const x = -10.2, z = -4.6; m.box(x, 0.06, z, 0.1, 0.1, 1.6, 0, 0xe0b020); for (const sx of [-0.45, 0.45]) m.box(x + sx, 0.06, z + 0.7, 0.1, 0.1, 0.8, sx * 0.6, 0xe0b020);
    cyl(m, [x, 0.06, z - 0.6], [x, 1.85, z - 0.6], 0.06, 8, 0xe0b020); cyl(m, [x, 1.8, z - 0.7], [x + 0.2, 2.05, z + 0.9], 0.055, 8, 0xe0b020); cyl(m, [x, 0.8, z - 0.55], [x + 0.05, 1.55, z - 0.05], 0.045, 8, 0xb3161a);
    cyl(mm, [x + 0.2, 2.0, z + 0.9], [x + 0.2, 1.45, z + 0.9], 0.012, 4, 0x8a8e94); m.box(x + 0.2, 1.25, z + 0.9, 0.42, 0.36, 0.55, 0.3, 0x3a3c40); cyl(mm, [x + 0.2, 1.25, z + 1.15], [x + 0.2, 1.25, z + 1.45], 0.08, 10, 0x6a6e74); }
  // a spare front bumper and a damper leaning on the right wall; spare wheels leaning on the tool chests
  m.box(12.55, 0.55, -5.4, 0.18, 0.45, 1.75, 0, 0xf0efea); m.box(12.48, 0.38, -5.4, 0.08, 0.1, 1.6, 0, 0x1a1a1c);
  cyl(mm, [12.4, 0.05, -4.2], [12.6, 0.62, -4.2], 0.035, 8, 0x2a5ab0); cyl(mm, [12.4, 0.12, -4.2], [12.5, 0.45, -4.2], 0.08, 10, 0xe0b020, true);
  wheel(m, mm, [-11.05, 0.33, -0.3], [0.94, 0.33, 0], 0xf0efea); wheel(m, mm, [-11.0, 0.33, 0.45], [0.94, 0.33, 0], 0xf0efea);
  // --- around the car (low things, so the camera sees over them) ---
  // the air line: a yellow hose from its reel on the left wall across the floor to the wheel gun left by the turntable
  { cyl(m, [-12.7, 1.2, 1.6], [-12.45, 1.2, 1.6], 0.32, 18, 0xe0b020); cyl(m, [-12.44, 1.2, 1.6], [-12.36, 1.2, 1.6], 0.2, 14, 0x2a2a2c);
    const P = [[-12.4, 1.0, 1.6], [-12.2, 0.03, 1.8], [-10.5, 0.02, 2.4], [-8.6, 0.02, 1.4], [-7.2, 0.02, 2.6], [-6.0, 0.02, 3.4], [-5.0, 0.02, 2.2], [-4.4, 0.02, 1.1], [-3.9, 0.04, 0.55]];
    const S = []; for (let i = 0; i < P.length - 1; i++) for (let t = 0; t < 1; t += 0.2) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], t2 = t * t, t3 = t2 * t; S.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3))); }
    S.push(P[P.length - 1]); for (let i = 0; i < S.length - 1; i++) cyl(m, S[i], S[i + 1], 0.018, 6, 0xe8c020, true);
    m.box(-3.7, 0.08, 0.42, 0.26, 0.13, 0.1, 0.6, 0x1a1a1c); cyl(mm, [-3.62, 0.08, 0.35], [-3.42, 0.08, 0.2], 0.03, 8, 0x8a8e94); m.box(-3.78, 0.0 + 0.04, 0.5, 0.06, 0.1, 0.06, 0.6, 0x1a1a1c); }
  // the trolley jack, pushed back from the car, its handle up; two axle stands; a wheel off, lying flat with its wheel nuts in a tray
  { const x = 4.1, z = -2.0, a = 0.5; m.box(x, 0.09, z, 0.36, 0.13, 0.95, a, 0xc0201c); cyl(mm, [x - 0.17, 0.05, z - 0.35], [x + 0.17, 0.05, z - 0.35], 0.05, 10, 0x2a2a2c);
    cyl(mm, [x + Math.sin(a) * 0.45, 0.14, z + Math.cos(a) * 0.45], [x + Math.sin(a) * 0.95, 0.95, z + Math.cos(a) * 0.95], 0.02, 6, 0x9aa0a6); m.box(x + Math.sin(a) * 0.98, 1.0, z + Math.cos(a) * 0.98, 0.3, 0.04, 0.04, a, 0x1a1a1c); }
  for (const [x, z] of [[3.7, 1.9], [-3.8, -2.4]]) { mm.cone(x, 0, z, 0.17, 0.05, 0.36, 4, 0xc0201c); cyl(mm, [x, 0.3, z], [x, 0.52, z], 0.025, 6, 0x9aa0a6); m.box(x, 0.54, z, 0.1, 0.03, 0.06, 0, 0x2a2a2c); }
  wheel(m, mm, [4.4, 0.105, 0.6], [0, 1, 0], 0xf0efea); m.box(4.9, 0.02, 1.25, 0.24, 0.03, 0.16, 0.3, 0x5a5e64); for (let k = 0; k < 5; k++) cyl(mm, [4.82 + (k % 3) * 0.06, 0.035, 1.22 + (k >> 1) * 0.05], [4.82 + (k % 3) * 0.06, 0.06, 1.22 + (k >> 1) * 0.05], 0.016, 6, 0xc0c4ca);
  // the mechanic's creeper half out from where the car was; a brake disc and pads on a rag
  m.box(-3.65, 0.09, 2.7, 0.5, 0.04, 1.05, 0.25, 0x2a5ab0); for (const [dx, dz] of [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]]) cyl(m, [-3.65 + dx, 0.0, 2.7 + dz], [-3.65 + dx, 0.07, 2.7 + dz], 0.035, 8, 0x1a1a1c);
  m.box(-3.95, 0.008, -0.9, 0.55, 0.008, 0.45, 0.4, 0x7a9ab8); cyl(mm, [-3.95, 0.012, -0.9], [-3.95, 0.04, -0.9], 0.15, 18, 0x8a8e94); cyl(mm, [-3.95, 0.04, -0.9], [-3.95, 0.045, -0.9], 0.06, 12, 0x5a5e64);
  for (const dz of [-0.12, 0.12]) m.box(-3.6, 0.03, -0.75 + dz, 0.12, 0.03, 0.06, 0, 0x2a2a2c);
  // the rolling tool trolley (red, a drawer left open) with the tools and a mug of coffee on top
  { const x = -5.6, z = -3.2, a = 0.35; m.box(x, 0.5, z, 0.75, 0.86, 0.48, a, 0xc0201c); for (let k = 0; k < 4; k++) m.box(x + Math.cos(a) * 0.0, 0.2 + k * 0.17, z + 0.0, 0.7, 0.012, 0.5, a, 0x2a2a2c);
    const ox = Math.sin(a) * 0.2, oz = Math.cos(a) * 0.2; m.box(x + ox, 0.71, z + oz, 0.66, 0.1, 0.44, a, 0xa81a16); // the drawer pulled out
    for (let k = 0; k < 7; k++) mm.box(x + ox - 0.25 + k * 0.08, 0.77, z + oz, 0.022, 0.012, 0.3, a + 0.05, 0xb8bcc2);
    m.box(x, 0.94, z, 0.78, 0.02, 0.5, a, 0x2a2a2c);
    for (const [dx, dz, l, r] of [[-0.2, -0.05, 0.28, 0.2], [-0.1, 0.1, 0.22, -0.4], [0.15, -0.1, 0.32, 0.9]]) mm.box(x + dx, 0.965, z + dz, 0.035, 0.012, l, a + r, 0xc0c4ca);
    m.box(x + 0.05, 0.962, z + 0.05, 0.22, 0.01, 0.16, a + 0.6, 0x5a86b8); // a rag
    cyl(m, [x + 0.25, 0.95, z + 0.12], [x + 0.25, 1.06, z + 0.12], 0.042, 12, 0xf0efea); cyl(m, [x + 0.25, 1.05, z + 0.12], [x + 0.25, 1.052, z + 0.12], 0.036, 12, 0x3a2414, true); // the mug, coffee still in it
    for (const [dx, dz] of [[-0.32, -0.2], [0.32, -0.2], [-0.32, 0.2], [0.32, 0.2]]) cyl(m, [x + dx, 0.0, z + dz], [x + dx, 0.07, z + dz], 0.035, 8, 0x1a1a1c); }
  // the engineer's table: the laptop left open on the data logger, its charger cable, a cable reel, a headset; a second mug
  { const x = 5.6, z = 4.2, a = -0.6; m.box(x, 0.72, z, 0.9, 0.03, 0.6, a, 0x3a3c40); for (const [dx, dz] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) cyl(mm, [x + dx * Math.cos(a) + dz * Math.sin(a), 0, z - dx * Math.sin(a) + dz * Math.cos(a)], [x + dx * Math.cos(a) + dz * Math.sin(a), 0.71, z - dx * Math.sin(a) + dz * Math.cos(a)], 0.02, 6, 0x8a8e94);
    m.box(x, 0.745, z + 0.05, 0.4, 0.02, 0.28, a, 0x2a2b2e); // the laptop's base
    const c = Math.cos(a), s2 = Math.sin(a); // (u across the table, w toward its back)
    const bk = -0.13, P2 = (u, v) => { const ww = bk - v * 0.25; return [x + u * c + ww * s2, 0.755 + v, z + 0.05 - u * s2 + ww * c]; };
    sm.texQuad(P2(-0.19, 0.0), P2(0.19, 0.0), P2(0.19, 0.25), P2(-0.19, 0.25), UV(770, 770, 380, 252));
    const Q = (u, v) => { const p = P2(u, v); return [p[0] - 0.008 * s2, p[1], p[2] - 0.008 * c]; }; m.quad(Q(0.21, -0.005), Q(-0.21, -0.005), Q(-0.21, 0.265), Q(0.21, 0.265), 0x2a2b2e); // the lid's back
    cyl(m, [x - 0.3, 0.74, z + 0.2], [x - 0.3, 0.85, z + 0.2], 0.04, 12, 0x1f4f8a); cyl(m, [x - 0.3, 0.845, z + 0.2], [x - 0.3, 0.847, z + 0.2], 0.034, 12, 0x3a2414, true);
    m.box(x + 0.28, 0.75, z - 0.12, 0.16, 0.04, 0.12, 0.3, 0x141414); // the headset
    cyl(m, [x + 0.9, 0.18, z - 0.4], [x + 0.9, 0.18, z - 0.2], 0.18, 14, 0xe0b020); cyl(m, [x + 0.9, 0.18, z - 0.42], [x + 0.9, 0.18, z - 0.18], 0.1, 10, 0x1a1a1c);
    const C = [[x + 0.9, 0.05, z - 0.3], [x + 0.5, 0.01, z - 0.1], [x + 0.2, 0.01, z + 0.3], [x - 0.1, 0.4, z + 0.25], [x - 0.05, 0.73, z + 0.15]]; for (let i = 0; i < C.length - 1; i++) cyl(m, C[i], C[i + 1], 0.008, 5, 0x141414, true); }
  // a work light on its tripod aimed where the car's wheel was (its head glows), and a crate with an open pizza box on it
  { const x = 2.8, z = -3.9; for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283; cyl(mm, [x + Math.cos(a) * 0.38, 0, z + Math.sin(a) * 0.38], [x, 0.7, z], 0.014, 5, 0x2a2a2c); } cyl(mm, [x, 0.7, z], [x, 1.55, z], 0.018, 6, 0x2a2a2c);
    m.box(x, 1.62, z, 0.3, 0.22, 0.14, 0.6, 0x1a1a1c); gm.box(x - 0.05, 1.62, z + 0.07, 0.24, 0.16, 0.02, 0.6, 0xfff6e2); }
  { const x = 6.6, z = -5.6; m.box(x, 0.3, z, 0.8, 0.6, 0.6, 0.2, 0x8a6a48); m.box(x, 0.615, z, 0.4, 0.03, 0.4, 0.4, 0xd8c39a);
    const a = 0.4, c = Math.cos(a), s2 = Math.sin(a), L = (u, v, w) => [x + u * c + w * s2, 0.63 + v, z - u * s2 + w * c];
    sm.texQuad(L(-0.2, 0, -0.2), L(0.2, 0, -0.2), L(0.2, 0.36, -0.34), L(-0.2, 0.36, -0.34), UV(1250, 790, 190, 190)); // the lid, open
    m.box(x - 0.02, 0.634, z + 0.04, 0.12, 0.006, 0.1, 0.9, 0xd8a050); m.box(x + 0.08, 0.634, z - 0.06, 0.1, 0.006, 0.12, -0.3, 0xd8a050); } // two slices left
  // a blue bucket with a sponge by the wash bay; a fan heater left on
  cyl(m, [2.2, 0, 4.8], [2.2, 0.32, 4.8], 0.16, 14, 0x2a5ab0); cyl(m, [2.2, 0.3, 4.8], [2.2, 0.302, 4.8], 0.14, 12, 0x6a8090, true); m.box(2.25, 0.34, 4.78, 0.12, 0.05, 0.08, 0.3, 0xe8d040);
  m.box(-2.6, 0.2, 4.9, 0.32, 0.38, 0.22, 0.8, 0xe07a20); gm.box(-2.55, 0.2, 4.79, 0.22, 0.2, 0.01, 0.8, 0xff6a20);
  const mk = (mh, mat, name) => { const o = new THREE.Mesh(mh.build(), mat); o.name = name; o.receiveShadow = true; return o; };
  return [mk(m, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 }), 'garageProps'),
    mk(mm, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.7 }), 'garageMetal'),
    (() => { const o = new THREE.Mesh(gm.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); o.material.color.setScalar(2.0); o.name = 'garageGlow'; return o; })(),
    floorDecals()];
}
// oil stains, rubber marks where the cars came in, a drain along the door, a stencilled bay number: one transparent picture on the floor
function floorDecals() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d');
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const X = (x) => (x + 13) / 26 * 1024, Z = (z) => (z + 10) / 20 * 1024;
  for (let k = 0; k < 2400; k++) { const x = rnd() * 1024, z = rnd() * 1024, r = 2 + rnd() * 12, d = rnd() < 0.55; g.fillStyle = d ? `rgba(30,28,26,${0.015 + rnd() * 0.03})` : `rgba(235,232,225,${0.015 + rnd() * 0.025})`; g.beginPath(); g.ellipse(x, z, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 6.283); g.fill(); } // (the concrete's mottling)
  g.strokeStyle = 'rgba(20,20,22,0.35)'; g.lineWidth = 1.5; for (let x = -12; x <= 12; x += 4) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), 1024); g.stroke(); } for (let z = -8; z <= 8; z += 4) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(1024, Z(z)); g.stroke(); } // saw-cut joints
  for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(25,22,20,${0.08 + rnd() * 0.1})`; g.lineWidth = 0.6 + rnd(); g.beginPath(); let x = rnd() * 1024, z = rnd() * 1024; g.moveTo(x, z); for (let i = 0; i < 6; i++) { x += (rnd() - 0.5) * 40; z += (rnd() - 0.5) * 40; g.lineTo(x, z); } g.stroke(); } // hairline cracks
  for (let k = 0; k < 26; k++) { const x = X(-11 + rnd() * 22), z = Z(-9 + rnd() * 18), r = 10 + rnd() * 45; const f = g.createRadialGradient(x, z, 0, x, z, r); f.addColorStop(0, `rgba(18,14,10,${0.35 + rnd() * 0.3})`); f.addColorStop(0.7, 'rgba(18,14,10,0.15)'); f.addColorStop(1, 'rgba(18,14,10,0)'); g.fillStyle = f; g.beginPath(); g.ellipse(x, z, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, 6.283); g.fill(); }
  g.strokeStyle = 'rgba(10,10,10,0.35)'; g.lineCap = 'round'; for (const sx of [-0.78, 0.78]) for (const off of [0, 0.12]) { g.lineWidth = 9; g.beginPath(); g.moveTo(X(sx + off), Z(9.8)); g.bezierCurveTo(X(sx + off + 0.3), Z(6), X(sx + off - 0.4), Z(4.5), X(sx * 0.9 + off), Z(2.6)); g.stroke(); }
  g.fillStyle = 'rgba(25,25,28,0.85)'; g.fillRect(X(-4), Z(9.25), X(4) - X(-4), 20); g.fillStyle = 'rgba(120,120,125,0.8)'; for (let x = X(-4); x < X(4); x += 7) g.fillRect(x, Z(9.25) + 2, 3, 16);
  g.save(); g.translate(X(-4.6), Z(-6.5)); g.rotate(Math.PI / 2); g.fillStyle = 'rgba(232,190,70,0.75)'; g.font = '900 64px "Arial Black",Arial'; g.textAlign = 'center'; g.fillText('BAY 1', 0, 0); g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  p.rotation.x = -Math.PI / 2; p.position.y = 0.004; p.name = 'garageFloorDecals'; return p;
}

export function createGarage(eventName) {
  const group = new THREE.Group(); group.name = 'garage';
  const m = new Mesher();
  const R = (a, b) => a + Math.random() * (b - a);
  // floor: polished concrete in slabs, painted bay lines, the turntable
  for (let ix = -W / 2; ix < W / 2; ix += 2) for (let iz = -D / 2; iz < D / 2; iz += 2) m.box(ix + 1, -0.05, iz + 1, 1.98, 0.1, 1.98, 0, (Math.abs(ix + iz) % 4 < 2) ? 0x6b6d70 : 0x67696c);
  for (const sx of [-1, 1]) m.box(sx * 4.2, 0.005, 0, 0.12, 0.01, 9, 0, 0xe0b23a);
  m.box(0, 0.005, -4.5, 8.52, 0.01, 0.12, 0, 0xe0b23a);
  m.cone(0, 0.012, 0, 3.15, 0, 0.0005, 64, 0xe0b23a); m.cone(0, 0.02, 0, 3.0, 0, 0.0005, 64, 0x2b2d31); // (flat discs: the yellow rim and the turntable)
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; m.box(Math.cos(a) * 2.2, 0.026, Math.sin(a) * 2.2, 0.06, 0.004, 1.2, -a, 0x3a3d42); }
  // walls: corrugated grey-blue steel above a dark wainscot, all four sides (the camera turns all the way round)
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, n = Math.round(len / 0.5);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f;
      m.box(x, 1.6 + (H - 1.6) / 2, z, len / n + 0.01, H - 1.6, k % 2 ? 0.16 : 0.24, rot, k % 2 ? 0x5d6872 : 0x66727d);
    }
    m.box((x0 + x1) / 2, 0.8, (z0 + z1) / 2, len, 1.6, 0.3, rot, 0x2c3036);
    m.box((x0 + x1) / 2, 1.62, (z0 + z1) / 2, len, 0.06, 0.34, rot, 0xd8a43a);
  };
  wall(-W / 2, -D / 2, W / 2, -D / 2); wall(W / 2, D / 2, -W / 2, D / 2); wall(-W / 2, D / 2, -W / 2, -D / 2); wall(W / 2, -D / 2, W / 2, D / 2);
  // roof: dark ceiling and steel trusses
  m.box(0, H + 0.1, 0, W + 1, 0.2, D + 1, 0, 0x24272b);
  for (let x = -W / 2 + 2; x < W / 2; x += 4) { m.box(x, H - 0.25, 0, 0.25, 0.5, D, 0, 0x3c4148); for (let z = -D / 2 + 1.5; z < D / 2; z += 3) m.box(x, H - 0.55, z, 0.08, 0.12, 2.6, 0, 0x4a5058); }
  // the roller door on the back wall (closed), a side door
  m.box(0, 2.6, -D / 2 + 0.2, 8, 5.2, 0.08, 0, 0x8a939c);
  for (let y = 0.3; y < 5.2; y += 0.3) m.box(0, y, -D / 2 + 0.26, 8, 0.04, 0.04, 0, 0x6f7880);
  m.box(-W / 2 + 0.2, 1.1, 5, 0.08, 2.2, 1.0, 0, 0x3a4e66);
  // tyre stacks, a rack of wheels, tool chests, a workbench with shelves, jerry cans, a jack, cones
  const tyre = (x, y, z) => { m.cone(x, y, z, 0.34, 0.34, 0.26, 18, 0x1c1d1f); m.cone(x, y + 0.26, z, 0.34, 0.16, 0.0005, 18, 0x111213); };
  for (const [x, z, n] of [[-10.5, -8, 5], [-9.6, -8.3, 4], [-10.2, -7.2, 3], [9.8, 7.8, 5], [10.6, 8.2, 4], [-10.8, 7.6, 2]]) for (let k = 0; k < n; k++) tyre(x, k * 0.27, z);
  for (let k = 0; k < 6; k++) { m.box(8.5 + k * 0.62 - 1.5, 1.6, -9.3, 0.24, 0.66, 0.66, 0, 0x1c1d1f); m.box(8.5 + k * 0.62 - 1.5, 1.6, -9.3, 0.25, 0.36, 0.36, 0, 0xd8d6d0); }
  m.box(8.5, 1.18, -9.3, 4.2, 0.08, 0.8, 0, 0x50565e); m.box(8.5, 2.02, -9.3, 4.2, 0.08, 0.8, 0, 0x50565e);
  for (const x of [6.5, 10.5]) m.box(x, 1.1, -9.3, 0.08, 2.2, 0.8, 0, 0x50565e);
  for (const [x, z, r] of [[-11.6, -3, 0], [-11.6, -1.6, 0], [11.6, 2.5, 0], [11.6, 3.9, 0]]) { m.box(x, 0.5, z, 0.7, 1.0, 1.2, r, 0xb02a24); for (let k = 0; k < 4; k++) m.box(x + (x < 0 ? 0.36 : -0.36), 0.2 + k * 0.22, z, 0.02, 0.03, 1.0, r, 0x2a2a2c); m.box(x, 1.02, z, 0.72, 0.04, 1.22, r, 0x2a2a2c); }
  m.box(-6, 0.92, -9.4, 4.6, 0.08, 1.0, 0, 0x8a6a48); for (const x of [-8.1, -3.9]) m.box(x, 0.45, -9.4, 0.08, 0.9, 0.9, 0, 0x50565e);
  for (const y of [2.0, 2.9]) m.box(-6, y, -9.65, 4.6, 0.05, 0.5, 0, 0x50565e);
  for (let k = 0; k < 6; k++) m.box(-7.8 + k * 0.7, 2.25, -9.65, 0.3, 0.45, 0.4, 0, k % 3 === 1 ? 0x3c6a3a : 0xb8302a);
  for (let k = 0; k < 5; k++) m.box(-7.6 + k * 0.9, 3.15, -9.65, R(0.3, 0.6), R(0.25, 0.4), 0.4, 0, [0x2f5a9a, 0xd8a43a, 0x6a6e74, 0xc04030, 0x3a3e44][k]);
  m.box(4.6, 0.12, 4.4, 0.5, 0.18, 1.4, 0.4, 0xc0302a); m.box(4.42, 0.5, 5.0, 0.06, 0.8, 0.06, 0.4, 0x2a2a2c);
  for (const [x, z] of [[-4.6, 4.8], [-5.2, 3.6], [5.4, -4.6]]) { m.cone(x, 0, z, 0.2, 0.03, 0.55, 10, 0xff6a1a); m.box(x, 0.02, z, 0.42, 0.04, 0.42, 0, 0x1c1d1f); }
  // pennants on a line across the hall (team colours)
  for (let k = 0; k < 22; k++) { const x = -W / 2 + 1 + k * 1.12, y = H - 0.55 - Math.sin(k / 21 * Math.PI) * 0.35, cols = [0xd83a2a, 0xf2c14e, 0x2f6ad0, 0xf0f0ea]; m.tri([x - 0.35, y, 3], [x + 0.35, y, 3], [x, y - 0.6, 3], cols[k % 4]); m.tri([x + 0.35, y, 3], [x - 0.35, y, 3], [x, y - 0.6, 3], cols[k % 4]); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 });
  const mesh = new THREE.Mesh(m.build(), mat); mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'garageHall';
  group.add(mesh);
  // light strips under the roof (unlit material: they glow, and bloom on Medium and above)
  const lm = new Mesher();
  for (let x = -W / 2 + 4; x < W / 2 - 1; x += 4) for (const z of [-6, 0, 6]) lm.box(x, H - 0.9, z, 0.22, 0.08, 3.2, 0, 0xfff6e2);
  const lights = new THREE.Mesh(lm.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  lights.material.color.setScalar(2.2); lights.name = 'garageLights'; group.add(lights);
  // banners on the walls
  const bn = (tex, w, h, x, y, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); p.position.set(x, y, z); p.rotation.y = ry; group.add(p); return p; };
  bn(bannerTex([eventName.toUpperCase(), 'SERVICE PARK'], '#141a22', '#f2c14e', '#c8352a'), 8, 2, 0, 5.6, -D / 2 + 0.3, 0);
  bn(bannerTex(['GRAVEL ROAD', 'RALLY TEAM'], '#c8352a', '#ffffff'), 6, 1.5, W / 2 - 0.25, 3.6, -2, -Math.PI / 2);
  bn(bannerTex(['ESTONIA', 'REAL ROADS · AGAINST THE CLOCK'], '#f2f0ea', '#1b232d', '#2f6ad0'), 6, 1.5, -W / 2 + 0.25, 3.6, 2, Math.PI / 2);
  // (28 Nov) the sponsors' vinyl banners and wall signs (adverts.js): all of them in one picture and one mesh, so one draw call
  const SP = { rehvivahetus: [0, 0, 1024], pank: [1024, 0, 1024], kraaviabiG: [0, 256, 1024], podrakindlustusG: [1024, 256, 1024], lembituG: [0, 512, 512], vastemoisaG: [512, 512, 512], saeveskiG: [1024, 512, 512], saunG: [1536, 512, 512] };
  const atlas = (() => {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(1536, 768, 512, 256); // (the white patch the frames and ties use)
    for (const k in SP) drawAd(g, k, SP[k][0], SP[k][1], SP[k][2], 256);
    drawProps(g); // (step 78: the whiteboard, the clock, the laptop's screen, the pizza box lid in the free row at y 768)
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
  })();
  const sm = new Mesher({ uv: [1792 / 2048, 1 - 896 / 1024] });
  // key, centre x y z, facing (ry: 0 = towards +z), height; rigid = a board in a frame on the wall, otherwise a vinyl banner tied on
  const sign = (key, x, y, z, ry, h, rigid) => {
    const [px, py, pw] = SP[key], w = h * pw / 256, c = Math.cos(ry), sn = Math.sin(ry), rx = c, rz = -sn, nx = sn, nz = c;
    const P = (u, v, d) => [x + rx * u + nx * d, y + v, z + rz * u + nz * d];
    sm.texQuad(P(-w / 2, -h / 2, 0.02), P(w / 2, -h / 2, 0.02), P(w / 2, h / 2, 0.02), P(-w / 2, h / 2, 0.02), [(px + 2) / 2048, 1 - (py + 254) / 1024, (px + pw - 2) / 2048, 1 - (py + 2) / 1024]);
    if (rigid) sm.box(x - nx * 0.01, y, z - nz * 0.01, w + 0.1, h + 0.1, 0.05, ry, 0x2a2c30); // the board's edge and back
    else for (const u of [-0.47, 0.47]) for (const v of [-0.42, 0.42]) { const q = P(u * w, v * h, 0.0); sm.box(q[0] - nx * 0.04, q[1] + 0.02, q[2] - nz * 0.04, 0.03, 0.03, 0.1, ry, 0xd8d6d0); } // the ties at its eyelets
  };
  sign('pank', -8.5, 4.4, -D / 2 + 0.32, 0, 1.6);                  // back wall, over the workbench
  sign('rehvivahetus', 8.5, 3.95, -D / 2 + 0.32, 0, 1.5);           // back wall, over the wheel rack
  sign('kraaviabiG', 0, 4.25, D / 2 - 0.32, Math.PI, 1.8);          // front wall, the big one in the middle
  sign('vastemoisaG', -8.5, 2.9, D / 2 - 0.32, Math.PI, 2.0, true); // front wall, a printed board
  sign('podrakindlustusG', 8.5, 4.35, D / 2 - 0.32, Math.PI, 1.4);  // front wall, over the tyre stacks
  sign('lembituG', W / 2 - 0.3, 3.2, 6.2, -Math.PI / 2, 2.0, true);  // right wall, past the tool chests
  sign('saeveskiG', -W / 2 + 0.3, 3.0, -6.0, Math.PI / 2, 1.8, true); // left wall, the sawmill's plywood sign
  sign('saunG', -W / 2 + 0.3, 3.3, 8.0, Math.PI / 2, 1.3, true);     // left wall, by the side door
  for (const o of addProps(sm, R)) group.add(o); // (step 78: the work the mechanics left a minute ago)
  const sMesh = new THREE.Mesh(sm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.7, metalness: 0 }));
  sMesh.name = 'garageSponsors'; group.add(sMesh);
  group.traverse((o) => o.layers.set(GARAGE_LAYER));
  group.visible = true;

  // (step 30) THE PODIUM after the rally when you finish in the top 3: three steps by the right wall (the team banner behind them), the
  // three crews on them (driver and co-driver, medals, the winners with a trophy) cheering, gold and white confetti; the camera looks at
  // it from beside the turntable. setPodium(rows) builds it ([{ name, suit, me }] 1st..3rd), setPodium(null) takes it away.
  const pod = new THREE.Group(); pod.visible = false; group.add(pod);
  const podU = humanUniforms(); podU.uCheer.value = 1;
  let podMesh = null, podKey = '', conf = null;
  const PX = 8.4, STEP = [[0, 1.0, 0xf2c14e], [-1.75, 0.68, 0xc8ccd2], [1.75, 0.44, 0xc8823a]]; // (z, height, medal colour) for 1st, 2nd, 3rd
  function setPodium(rows) {
    const key = rows ? rows.map((r) => r.name + r.suit).join('|') : '';
    if (key === podKey) return; podKey = key; pod.visible = !!rows;
    if (podMesh) { pod.remove(podMesh); podMesh.geometry.dispose(); podMesh = null; }
    if (!rows) return;
    const m = new Mesher({ anim: true }); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    STEP.forEach(([z, h, medal], k) => {
      m.box(PX, h / 2, z, 1.4, h, 1.7, 0, 0x1b2a44); m.box(PX - 0.71, h * 0.55, z, 0.02, h * 0.5, 0.7, 0, medal); // the step and its plate
      m.box(PX - 0.72, h * 0.55, z, 0.02, h * 0.22, 0.14, 0, 0x101418); // (the number's dark centre)
      const r = rows[k]; if (!r) return;
      for (const [dz, co] of [[-0.38, false], [0.38, true]]) {
        const look = randomLook(rnd, { pose: 'down' }); look.kid = false; look.H = 1.72 + rnd() * 0.16; look.b = 0.95 + rnd() * 0.15; look.hair = rnd() < 0.5 ? 'short' : 'cap';
        look.cols.jacket = r.suit; look.cols.trousers = r.suit; look.cols.hat = r.suit; look.shorts = false;
        human(m, Object.assign(look, { x: PX, y: h, z: z + dz, face: -Math.PI / 2, medal, ph: k * 2 + (co ? 1 : 0) }));
      }
      if (k === 0) { m.cone(PX - 0.35, h + 1.1, z, 0.06, 0.13, 0.2, 10, 0xf2c14e); m.cone(PX - 0.35, h + 0.95, z, 0.03, 0.03, 0.15, 8, 0xd8b040); } // the trophy
    });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }); animateHumans(mat, podU);
    podMesh = new THREE.Mesh(m.build(), mat); podMesh.layers.set(GARAGE_LAYER); pod.add(podMesh);
    if (!conf) { // confetti: 260 flakes falling and swirling over the podium (one small Points draw)
      const n = 260, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { P[i * 3] = PX + (Math.random() - 0.5) * 3; P[i * 3 + 1] = Math.random() * 5; P[i * 3 + 2] = (Math.random() - 0.5) * 5.5; const c = [[1, 0.82, 0.3], [1, 1, 1], [0.9, 0.2, 0.2], [0.3, 0.5, 1]][i % 4]; C.set(c, i * 3); }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      conf = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.07, vertexColors: true })); conf.layers.set(GARAGE_LAYER); conf.frustumCulled = false; pod.add(conf);
    }
  }

  // the camera: slowly round the car, a little above it; the car turns on its table
  let t = Math.random() * 10;
  function update(dt, A, camera, floorY) {
    t += dt;
    group.position.set(A.px, floorY, A.pz);
    if (pod.visible) { // the podium: the camera beside the turntable looking at the steps, drifting slowly; confetti falls
      podU.uTime.value += dt;
      const P = conf.geometry.attributes.position; for (let i = 0; i < P.count; i++) { let y = P.getY(i) - dt * (0.5 + (i % 7) * 0.08); if (y < 0) y += 5; P.setY(i, y); P.setX(i, P.getX(i) + Math.sin(t * 2 + i) * dt * 0.15); } P.needsUpdate = true;
      const a = Math.sin(t * 0.18) * 0.35;
      camera.position.set(A.px + PX - 5.2 * Math.cos(a), floorY + 1.75, A.pz - 5.2 * Math.sin(a) + 0.4);
      camera.lookAt(A.px + PX, floorY + 1.55, A.pz);
      return;
    }
    const a = 0.6 + t * 0.07, r = 7.4, cx = A.px + Math.sin(a) * r, cz = A.pz + Math.cos(a) * r;
    camera.position.set(cx, floorY + 1.55 + Math.sin(t * 0.21) * 0.25, cz);
    camera.lookAt(A.px, floorY + 0.7, A.pz);
  } // (the picture is shifted right by main.js, which knows where the menu panel is)
  return { group, update, setPodium, get yaw() { return -t * 0.22; } };
}

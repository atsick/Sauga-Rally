// (step 111, 23 Dec) THE CEREMONY after a rally (top three) and the champion's at the end of a season: an evening stage with a screen, light
// beams and three steps, the winning car beside it, the three crews (crew.js: real bodies in their race suits) and photographers and marshals
// in front (figures.js). It runs like a film: the crews are presented and wave; the winners lift the trophies; champagne; then they go on
// celebrating while the camera drifts. createPodium() -> { group, set(show), update(dt), camera(cam, at), yaw }. Built when it is first shown,
// taken away when the page is left; only the garage layer sees it.
import * as THREE from 'three';
import { GARAGE_LAYER } from './flags.js';
import { Mesher } from './mesher.js';
import { figure, figureTex, figureNames } from './figures.js';
import { createCrew } from './crew.js';

const V3 = THREE.Vector3, CX = -3.3, CZ = -1.9; // (the middle of the steps; the car stands at 0, 0)
const STEP = [[0, 0.95, 0xf2c14e, '1'], [-1.95, 0.62, 0xc9ced6, '2'], [1.95, 0.4, 0xc4803e, '3']]; // x from the middle, height, metal, number
const T = { lift: 5.5, close: 8.6, cut: 12.4, spray: 13.4, after: 22 }; // (seconds: the trophies go up, close-up, the bottles, the spray, the party)
const ease = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const SPONSORS = [['MULGI PANK', 'RAUDNA OIL', 'RAADIO URU'], ['LEMBITU TURVA', 'RAADIO URU', 'MULGI PANK'], ['SAUGA SAUN', 'MULGI PANK', 'RAUDNA OIL']];
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const metal = (c, r) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: r === undefined ? 0.28 : r, emissive: c, emissiveIntensity: 0.12 });

function screenTex(show) { // the screen behind the steps
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 768; const g = cv.getContext('2d'), W = 2048, H = 768;
  let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b1a33'); gr.addColorStop(0.55, '#123a6b'); gr.addColorStop(1, '#0a1428'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.5; for (let k = 0; k < 9; k++) { g.fillStyle = k % 3 === 0 ? '#f2c14e' : '#2f6ad0'; g.globalAlpha = k % 3 === 0 ? 0.55 : 0.22; g.beginPath(); const x = 1180 + k * 120; g.moveTo(x, H); g.lineTo(x + 40 + (k % 2) * 40, H); g.lineTo(x + 420, 0); g.lineTo(x + 380, 0); g.fill(); } g.restore();
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#f2c14e'; g.font = '700 74px "Barlow Condensed",Arial'; g.fillText(show.kicker, W / 2, 96, 1900);
  g.fillStyle = '#ffffff'; g.font = '700 210px "Barlow Condensed",Arial'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; g.fillText(show.title, W / 2, 262, 1900); g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(0, H - 150, W, 150); g.font = '700 58px "Barlow Condensed",Arial'; ['MULGI PANK', 'RAUDNA OIL', 'RAADIO URU', 'SAUGA SAUN', 'LEMBITU TURVA', 'KÕIDAMA SAEVESKI'].forEach((t, k) => { g.fillStyle = ['#0f5a3a', '#141414', '#c8102e', '#7a4a2a', '#1c2a3a', '#7a1f14'][k]; g.fillText(t, (k + 0.5) * W / 6, H - 74, W / 6 - 40); });
  g.fillStyle = 'rgba(0,0,0,.10)'; for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); // (the screen's dots)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function nightTex() { // the evening behind the stage: the last light over the forest, the service park's lamps out of focus
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 600; const g = cv.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const gr = g.createLinearGradient(0, 0, 0, 500); gr.addColorStop(0, '#060a16'); gr.addColorStop(0.55, '#15233f'); gr.addColorStop(0.82, '#4a3a4c'); gr.addColorStop(1, '#a2603a'); g.fillStyle = gr; g.fillRect(0, 0, 1600, 600);
  g.filter = 'blur(3px)'; g.fillStyle = '#070b0e'; for (let x = -10; x < 1610; x += 7 + rnd() * 9) { const h = 70 + rnd() * 75 + 30 * Math.sin(x * 0.011), w = 11 + rnd() * 9; g.beginPath(); g.moveTo(x - w, 520); g.lineTo(x, 470 - h); g.lineTo(x + w, 520); g.fill(); } g.fillRect(0, 450, 1600, 150);
  g.filter = 'blur(2px)'; for (let k = 0; k < 90; k++) { const x = rnd() * 1600, y = 415 + rnd() * 75, r = 3 + rnd() * 9; g.globalAlpha = 0.25 + rnd() * 0.5; g.fillStyle = ['#ffd28a', '#ffe9c4', '#ff9a5a', '#9fc4ff', '#ff5a4a'][Math.floor(rnd() * 5)]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plateTex(n, name) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#111a28'; g.fillRect(0, 0, 512, 256); g.fillStyle = ['#f2c14e', '#d5dae0', '#d08a48'][n - 1]; g.fillRect(0, 0, 512, 10); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 170px "Barlow Condensed",Arial'; g.fillText(String(n), 256, 98); g.fillStyle = '#fff'; g.font = '600 50px "Barlow Condensed",Arial'; g.fillText(name, 256, 214, 490); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
const glowTex = (() => { let t = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (t = new THREE.CanvasTexture(cv)); }; })();

function trophy(size, col) { // a cup with two handles on a dark base; its origin is where the hands hold it
  const o = new THREE.Group(), m = metal(col, 0.2), P = [[0.001, -0.1], [0.05, -0.1], [0.05, -0.085], [0.016, -0.07], [0.014, -0.03], [0.03, -0.012], [0.062, 0.03], [0.078, 0.09], [0.083, 0.15], [0.09, 0.165], [0.084, 0.165], [0.074, 0.1], [0.05, 0.035], [0.001, 0.015]].map(([x, y]) => new THREE.Vector2(x, y));
  o.add(new THREE.Mesh(new THREE.LatheGeometry(P, 32), m)); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.35 })); base.position.y = -0.125; o.add(base);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0065, 10, 22, Math.PI * 1.15), m); h.position.set(s * 0.082, 0.088, 0); h.rotation.z = s > 0 ? -Math.PI / 2 - 0.2 : Math.PI / 2 - 0.27; o.add(h); }
  o.scale.setScalar(size); return o;
}
function bottle() { const o = new THREE.Group(), g = new THREE.MeshStandardMaterial({ color: 0x173a22, roughness: 0.15, metalness: 0.1 }), P = [[0.001, -0.15], [0.045, -0.15], [0.047, -0.14], [0.047, 0.02], [0.04, 0.06], [0.018, 0.12], [0.0155, 0.17], [0.001, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
  o.add(new THREE.Mesh(new THREE.LatheGeometry(P, 22), g)); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0172, 0.021, 0.07, 18), metal(0xe0b84a)); f.position.y = 0.135; o.add(f); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0478, 0.0478, 0.075, 22, 1, true), new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.7 })); l.position.y = -0.055; o.add(l); return o; }

export function createPodium() {
  const group = new THREE.Group(); group.name = 'podium'; group.visible = false;
  let key = '', t = 0, crews = [], junk = [], drops = null, conf = null, flashes = [], beams = [], popped = false, press = null;
  const keep = (o) => { junk.push(o); return o; };
  function clear() { for (const c of crews) c.dispose(); for (const o of junk) { if (o.dispose) o.dispose(); } junk = []; crews = []; flashes = []; beams = []; group.clear(); }
  function build(show) {
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(keep(geo), keep(mat)); m.position.set(x || 0, y || 0, z || 0); group.add(m); return m; };
    const floor = add(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.45, metalness: 0.2 }), 0, -0.004, 0); floor.rotation.x = -Math.PI / 2;
    const m = new Mesher(); // the stage deck, its edge light, the steps, the truss
    m.box(CX, 0.02, CZ + 0.15, 8.6, 0.1, 4.4, 0, 0x2a2e35); m.box(CX, 0.075, CZ + 0.15, 8.4, 0.02, 4.2, 0, 0x7a1620);
    for (const [x, h, c] of STEP) { m.box(CX + x, 0.08 + h / 2, CZ, 1.9, h, 1.35, 0, 0x1a2536); m.box(CX + x, 0.08 + h + 0.012, CZ, 1.94, 0.024, 1.39, 0, c); }
    for (const x of [-6.6, 6.6]) for (const k of [-1, 1]) m.box(CX + x + k * 0.16, 3, CZ - 2.7, 0.05, 6, 0.05, 0, 0x8b929b);
    for (const y of [5.7, 6.0]) m.box(CX, y, CZ - 2.7, 13.5, 0.05, 0.05, 0, 0x8b929b); for (let k = 0; k < 22; k++) m.box(CX - 6.5 + k * 0.62, 5.85, CZ - 2.7, 0.03, 0.42, 0.03, k % 2 ? 0 : 0, 0x767d86);
    add(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }));
    const lm = new Mesher(); lm.box(CX, 0.045, CZ + 2.36, 8.6, 0.05, 0.02, 0, 0xf2c14e); for (const s of [-1, 1]) lm.box(CX + s * 4.31, 0.045, CZ + 0.15, 0.02, 0.05, 4.4, 0, 0xf2c14e); add(lm.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    add(new THREE.PlaneGeometry(12.4, 4.65), new THREE.MeshBasicMaterial({ map: keep(screenTex(show)), toneMapped: false, color: 0xc4c4c4 }), CX, 3.05, CZ - 2.55); add(new THREE.PlaneGeometry(64, 24), new THREE.MeshBasicMaterial({ map: keep(nightTex()), toneMapped: false }), 0, 8, CZ - 9);
    STEP.forEach(([x, h, , n], k) => { const r = show.rows[k]; if (r) add(new THREE.PlaneGeometry(Math.min(1.7, h * 2), Math.min(0.85, h)), new THREE.MeshBasicMaterial({ map: keep(plateTex(+n, r.name)), color: 0xdddddd }), CX + x, 0.08 + h / 2, CZ + 0.685); });
    // light beams from the truss
    const bg = keep(new THREE.CylinderGeometry(0.05, 0.75, 6.6, 20, 1, true)); bg.translate(0, -3.3, 0);
    for (let k = 0; k < 7; k++) { const bm = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color([0xfff1cc, 0x9fc4ff, 0xffd98a][k % 3]) } }, vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = -position.y / 6.6; vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 uC; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(vN, vV)), 1.3); gl_FragColor = vec4(uC * e * (1.0 - vY) * 0.42, 1.0); }' })); const b = new THREE.Mesh(bg, bm); b.position.set(CX - 5.4 + k * 1.8, 5.75, CZ - 2.4); group.add(b); beams.push(b); }
    // the photographers and marshals in front, from behind: the camera looks over their shoulders
    { const im = new Image(), tx = keep(new THREE.Texture(im)); im.onload = () => { tx.needsUpdate = true; }; im.src = figureTex; tx.colorSpace = THREE.SRGBColorSpace; const fm = new Mesher({ uv: [0, 0] }), at = { x: 0, y: 0, w: 512, h: 512, AW: 512, AH: 512 }, N = figureNames('pv').concat(figureNames('m')); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 15; k++) { const x = CX - 5.6 + k * 0.72 + rnd() * 0.3, z = CZ + 3.35 + rnd() * 0.8; if (Math.abs(x) < 1.7) continue; figure(fm, N[(k * 5 + 1) % N.length], { x, y: 0, z, face: Math.PI + (CX - x) * -0.09, scale: 0.94 + rnd() * 0.1, tint: [0.62, 0.62, 0.66], kind: 0 }, at); if (k % 2) flashes.push([x, 1.62, z - 0.25, rnd() * 4]); }
      press = add(fm.build(), new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, roughness: 0.85 })); }
    const fl = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))); fl.visible = false; group.add(fl); flashes.sprite = fl;
    // the crews: the driver on the left, the co-driver on the right (as seen), a trophy each
    show.rows.forEach((r, k) => { if (!r) return; const [x, h, met] = STEP[k], hs = hash(r.name + k); for (const co of [0, 1]) {
      const who = co ? (hs % 3 === 0 ? 4 : (hs % 4 + 1 + (hs >>> 4) % 3) % 4) : hs % 4, c = createCrew(who, { suit: r.suit, name: co ? 'CO-DRIVER' : r.short || r.name, sponsors: SPONSORS[(hs + co) % 3] }); c.root.position.set(CX + x + (co ? 0.43 : -0.43), 0.08 + h + 0.024, CZ + 0.05); c.root.rotation.y = (co ? -1 : 1) * 0.1 - x * 0.05; group.add(c.root); c.place = k; c.co = co; c.ph = (hs % 100) / 16 + co * 2.1; c.cup = trophy(k ? 0.92 : show.big ? 1.6 : 1.3, met); c.root.add(c.cup); c.bot = k === 0 || co === 0 ? bottle() : null; if (c.bot) c.root.add(c.bot); crews.push(c); } });
    { const n = 700, g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3)); drops = { g, v: new Float32Array(n * 3), life: new Float32Array(n), i: 0, n, p: new THREE.Points(g, keep(new THREE.PointsMaterial({ size: 0.055, map: glowTex(), color: 0xfff4d8, transparent: true, opacity: 0.75, depthWrite: false }))) }; drops.p.frustumCulled = false; group.add(drops.p); }
    { const n = 420, g = keep(new THREE.PlaneGeometry(0.035, 0.05)), im2 = new THREE.InstancedMesh(g, keep(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5 })), n); conf = { m: im2, n, d: [] }; for (let i = 0; i < n; i++) { conf.d.push([CX + (Math.random() - 0.5) * 9, Math.random() * 6, CZ - 1.2 + Math.random() * 4.6, 0.55 + Math.random() * 0.5, Math.random() * 6.28, 2 + Math.random() * 4]); im2.setColorAt(i, new THREE.Color([0xf2c14e, 0xffffff, 0x1f6fd0, 0x111111, 0xc8352a][i % 5])); } im2.frustumCulled = false; group.add(im2); }
    group.traverse((o) => o.layers.set(GARAGE_LAYER));
  }
  function set(show) {
    const k = show ? show.title + show.kicker + show.rows.map((r) => r && r.name + r.suit).join('|') : ''; if (k === key) return; key = k; clear(); group.visible = !!show; t = 0; popped = false; if (show) build(show);
  }

  const L = (x, y, z) => new V3(x, y, z), tmp = new V3(), tm2 = new V3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S1 = new V3(1, 1, 1), UP = new V3(0, 1, 0);
  function poseCrew(c) {
    const k = c.place, w = c.ph, sy = c.W('UArmL').y, br = Math.sin(t * 1.7 + w) * 0.008, sway = Math.sin(t * 0.8 + w) * 0.02, joy = ease(T.lift, T.lift + 0.8, t);
    const bounce = joy * Math.max(0, Math.sin(t * 5.2 + w * 1.3)) * 0.035 * (t < T.cut || t > T.after ? 1 : 0.4), look = (c.co ? 1 : -1) * 0.12 + Math.sin(t * 0.55 + w) * 0.32;
    c.legs(sway, 0.012 + 0.03 * joy * (0.5 + 0.5 * Math.sin(t * 5.2 + w * 1.3 + 2.4)), 0.13); c.root.position.y = 0.08 + STEP[k][1] + 0.024 + bounce * 0;
    const lean = t > T.spray && t < T.after ? -0.1 : 0; c.torso([0, sway * 1.5, -sway], [0.02 + lean, 0, sway], [br - 0.03 * joy + lean, sway * 2, 0], look, -0.05 * joy + Math.sin(t * 0.9 + w) * 0.05, Math.sin(t * 0.7 + w) * 0.05);
    const down = (s) => { const g = s === 'L' ? 1 : -1; c.reach(s, L(g * 0.27 + sway, sy - 0.52, 0.05), L(g * 0.3, 0, -1), [L(0, -1, 0.12), L(0, 0, 1)], 0.28); };
    const wave = (s, hi) => { const g = s === 'L' ? 1 : -1, a = Math.sin(t * 7 + w); c.reach(s, L(g * (0.4 + 0.07 * a), sy + 0.32 + 0.1 * (hi || 0), 0.14), L(g, -0.4, -0.1), [L(-g * 0.1 + 0.28 * a, 1, 0.05), L(-g, 0.25 * a, 0.1)], 0.06, 0.22); };
    const clap = () => { const a = Math.max(0, Math.sin(t * 13 + w)) * 0.1; for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1; c.reach(s, L(g * (0.045 + a), sy - 0.13, 0.33), L(g, -0.9, -0.1), [L(-g * 0.22, 0.85, 0.5), L(0, 0.5, -0.85)], 0.1); } };
    const holdCup = (u) => { // u 0: in front of the chest, 1: high over the head
      const r = 0.085 * c.cup.scale.x, y = sy - 0.22 + u * 0.8, z = 0.34 - u * 0.24, tilt = Math.sin(t * 2.2 + w) * 0.07 * u; c.cup.visible = true; c.cup.position.set(sway + tilt * 0.3, y + 0.04, z + 0.03); c.cup.rotation.set(0.06, 0, -tilt);
      for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1; c.reach(s, L(sway + g * (r + 0.03 - 0.012 * u), y - 0.055 - 0.02 * u + g * tilt * 0.1, z), L(g * (0.8 + u * 0.4), -0.8 + u * 0.6, -0.15 + 0.5 * u), [L(-g * 0.05 * (1 - u) + g * 0.12 * u, 0.95, 0.3 - 0.25 * u), L(-g * 0.25, -0.1, 0.97)], 0.3, 0.36 * u); } };
    c.cup.visible = false; if (c.bot) c.bot.visible = false;
    if (t < T.cut) {
      const u = (k === 0 ? 1 : 0.92) * ease(T.lift + k * 0.5 + c.co * 0.18, T.lift + 1.1 + k * 0.5 + c.co * 0.18, t) * (1 - 0.35 * ease(10.6, 11.8, t));
      holdCup(u);
    } else {
      c.cup.visible = true; c.cup.position.set((c.co ? 0.36 : -0.36), 0.15 * c.cup.scale.x, 0.42); c.cup.rotation.set(0, 0, 0); // (the trophies stand on the step)
      if (t < T.after) {
        if (c.bot) { // shake, then spray over the others
          const sp = ease(T.spray, T.spray + 0.35, t), sh = Math.sin(t * 24) * 0.035 * (1 - sp * 0.6), aim = Math.sin(t * 1.3 + w) * 0.5 + (c.co ? -0.35 : 0.35) * (k === 0 ? 0.4 : 1) - (STEP[k][0] / 1.95) * 0.75; const d = L(Math.sin(aim) * 0.62, 0.52, 0.62).normalize(), hx = -0.1 + aim * 0.1, base = L(hx, sy - 0.06 + sh, 0.36), up = L(0, 1, 0).lerp(d, 0.35 + 0.65 * sp).normalize();
          c.bot.visible = true; c.bot.position.copy(base); c.bot.quaternion.setFromUnitVectors(UP, up); const side = new V3().crossVectors(up, L(0, 0, 1)).normalize();
          c.reach('R', base.clone().addScaledVector(up, -0.09).addScaledVector(side, -0.0).add(L(-0.075, -0.02, -0.03)), L(-1, -0.7, -0.2), [L(0.85, 0.1, 0.5), up.clone()], 0.85); c.reach('L', base.clone().addScaledVector(up, 0.12).add(L(0.07, 0.0, -0.03)), L(1, -0.5, -0.1), [L(-0.85, 0.15, 0.5), up.clone()], 0.8, 0.1);
          if (sp > 0.6 && t < T.after - 0.8) { c.root.updateMatrixWorld(true); tmp.copy(up).multiplyScalar(0.18).add(base); c.root.localToWorld(tmp); group.worldToLocal(tmp); tm2.copy(up).applyQuaternion(c.root.quaternion); const n = k === 0 ? 5 : 4; for (let q = 0; q < n; q++) { const i = drops.i = (drops.i + 1) % drops.n, P = drops.g.attributes.position.array, sp2 = 3.6 + Math.random() * 1.8 + Math.sin(t * 9 + w); P[i * 3] = tmp.x; P[i * 3 + 1] = tmp.y; P[i * 3 + 2] = tmp.z; for (let e = 0; e < 3; e++) drops.v[i * 3 + e] = [tm2.x, tm2.y, tm2.z][e] * sp2 + (Math.random() - 0.5) * 0.9; drops.life[i] = 1.5; } }
        } else { wave('L', 1); wave('R', 1); }
      } else { // the party: they take turns waving with one arm or both, and clapping
        const p = Math.floor((t - T.after + w * 1.7) / 4.3) % 4; if (p === 0) { wave('R', 1); down('L'); } else if (p === 1) clap(); else if (p === 2) { wave('L', 1); wave('R', 1); } else { down('R'); wave('L'); }
      }
    }
  }
  function update(dt) {
    if (!group.visible) return null; dt = Math.min(dt, 0.1); t += dt; let pop = null;
    if (t > T.after + 60) t = T.after + 10; // (then the party goes on)
    for (const c of crews) poseCrew(c); if (!popped && t > T.spray) { popped = true; pop = 'pop'; }
    { const P = drops.g.attributes.position.array; for (let i = 0; i < drops.n; i++) if (drops.life[i] > 0) { drops.life[i] -= dt; drops.v[i * 3 + 1] -= 7.5 * dt; for (let e = 0; e < 3; e++) { drops.v[i * 3 + e] *= 1 - 0.7 * dt; P[i * 3 + e] += drops.v[i * 3 + e] * dt; } if (P[i * 3 + 1] < 0.1 || drops.life[i] <= 0) { P[i * 3 + 1] = -50; drops.life[i] = 0; } } drops.g.attributes.position.needsUpdate = true; }
    const on = t > T.lift + 0.6; conf.m.visible = on; if (on) { for (let i = 0; i < conf.n; i++) { const d = conf.d[i]; d[1] -= d[3] * dt; if (d[1] < 0.1) d[1] = 6; const s = Math.sin(t * d[5] * 0.4 + d[4]); Q.setFromEuler(new THREE.Euler(t * d[5] + d[4], t * d[5] * 0.7, d[4])); M4.compose(tmp.set(d[0] + s * 0.18, d[1], d[2] + s * 0.08), Q, S1); conf.m.setMatrixAt(i, M4); } conf.m.instanceMatrix.needsUpdate = true; }
    beams.forEach((b, k) => { b.rotation.set(0.42 + 0.16 * Math.sin(t * 0.5 + k * 1.1), 0, (3 - k) * 0.1 + 0.22 * Math.sin(t * 0.37 + k * 2.3)); });
    { const f = flashes.sprite; let hit = false; for (const [x, y, z, ph] of flashes) { const q = (t * 0.9 + ph * 1.7) % (t < T.cut ? 1.9 : 3.4); if (q < 0.07) { f.position.set(x, y, z); f.scale.setScalar(0.9); hit = true; } } f.visible = hit; }
    return pop;
  }
  // the shots: [from, to] of the time, the camera's place and what it looks at at both ends, the lens
  const SH = [
    [0, T.lift, [CX + 2.7, 2.1, 6.2], [CX + 1.5, 1.85, 4.3], [CX + 1.0, 1.75, CZ], [CX + 0.3, 1.75, CZ], 44], // over the photographers, pushing in; the car on the right
    [T.lift, T.close, [CX - 1.5, 1.2, 2.35], [CX - 1.0, 1.35, 2.0], [CX, 1.85, CZ], [CX, 2.05, CZ], 50], // low from the left: the trophies go up
    [T.close, T.cut, [CX + 0.45, 2.4, 1.15], [CX - 0.35, 2.5, 0.95], [CX, 2.6, CZ], [CX, 2.66, CZ], 40], // the winners close
    [T.cut, T.spray + 3.6, [CX + 2.9, 1.7, 2.0], [CX + 2.0, 1.8, 2.3], [CX, 1.75, CZ], [CX, 1.85, CZ], 46], // the bottles, from the right
    [T.spray + 3.6, T.after, [CX - 0.6, 1.6, 2.6], [CX + 0.4, 2.2, 3.4], [CX, 1.75, CZ], [CX, 1.75, CZ], 46]];
  function camera(cam, ox, oy, oz, fov) {
    press.visible = t < T.lift; // (after the first shot the camera works in front of them)
    let P, A, f = 42; const s = SH.find((q) => t >= q[0] && t < q[1]);
    if (s) { const u = ease(s[0], s[1], t) * 0.6 + 0.4 * (t - s[0]) / (s[1] - s[0]), mix = (a, b) => a.map((x, i) => x + (b[i] - x) * u); P = mix(s[2], s[3]); A = mix(s[4], s[5]); f = s[6]; }
    else { const a = Math.sin((t - T.after) * 0.12) * 0.42, r = 5.0 - 0.6 * Math.cos((t - T.after) * 0.17); P = [CX + Math.sin(a) * r, 1.9 + 0.25 * Math.sin(t * 0.21), CZ + Math.cos(a) * r]; A = [CX + 0.3, 1.7, CZ]; f = 44; }
    cam.position.set(ox + P[0], oy + P[1], oz + P[2]); cam.lookAt(ox + A[0], oy + A[1], oz + A[2]); fov(f);
  }
  return { group, set, update, camera, yaw: 2.62, get t() { return t; }, set t(v) { t = v; } };
}

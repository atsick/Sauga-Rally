// (step 111, 23 Dec, Ats: 'the ceremony has to be made well, not stick figures') THE CREWS ON THE PODIUM: real human bodies (tools/crewmodels.py,
// MakeHuman, CC0) in race suits, with 25 bones moved by code: they wave, clap, lift the trophy and spray the champagne. Only made when a
// podium is shown and only drawn in the service hall, so the stages carry none of it. createCrew(who, look) -> { root, bones, pose helpers }.
import * as THREE from 'three';
import { unzlibSync } from 'fflate';
import { H, G, FACES } from './props/crews.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
let D = null;
function data() {
  if (D) return D;
  const s = atob(G), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const b = unzlibSync(z), n = H.nv; let o = 0;
  const i16 = (len) => { const a = new Int16Array(len), lo = b.subarray(o, o + len), hi = b.subarray(o + len, o + 2 * len); for (let i = 0; i < len; i++) a[i] = lo[i] | (hi[i] << 8); o += 2 * len; return a; };
  const pos = []; for (let p = 0; p < H.people; p++) { const a = i16(n * 3), f = new Float32Array(n * 3); for (let k = 0; k < 3; k++) { let sum = 0; for (let i = 0; i < n; i++) { if (p === 0) { sum += a[k * n + i]; f[i * 3 + k] = sum; } else f[i * 3 + k] = pos[0][i * 3 + k] * H.q + a[k * n + i]; } } for (let i = 0; i < f.length; i++) f[i] /= H.q; pos.push(f); }
  const by4 = () => { const a = new Uint8Array(n * 4); for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) a[i * 4 + k] = b[o + k * n + i]; o += 4 * n; return a; };
  const skin = by4(), wgt = by4(), inner = b.slice(o, o + n); o += n;
  const uvs = i16(n * 2), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = (uvs[i] & 65535) / 65535 * 2; uv[i * 2 + 1] = (uvs[n + i] & 65535) / 65535; }
  const di = i16(H.ni), idx = new Uint16Array(H.ni); { let c = 0; for (let i = 0; i < H.ni; i++) { c = (c + di[i]) & 65535; idx[i] = c; } }
  return (D = { pos, skin, wgt, inner, uv, idx });
}
const faceTex = {};
const face = (k) => { if (!faceTex[k]) { const t = new THREE.TextureLoader().load(FACES[k]); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; faceTex[k] = t; } return faceTex[k]; };
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const lum = (c) => ((c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;

// the race suit, painted flat: the left half is the front, the right half the back (x -1.05..1.05 m, y 0..2.1 m of the resting body)
export function suitTexture(col, name, sponsors) {
  const W = 1024, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = W; const g = cv.getContext('2d'), k = W / 2.1;
  const light = lum(col) > 0.45, ink = light ? '#14181d' : '#ffffff', dark = '#15181d', acc = light ? '#c8352a' : '#f2c14e';
  for (const back of [0, 1]) {
    g.save(); g.translate(back * W, 0); g.beginPath(); g.rect(0, 0, W, W); g.clip();
    const X = (x) => W / 2 + (back ? -x : x) * k, Y = (y) => W - y * k, box = (x0, y0, x1, y1, c) => { g.fillStyle = c; g.fillRect(Math.min(X(x0), X(x1)), Y(y1), Math.abs(X(x1) - X(x0)), Math.abs(y1 - y0) * k); };
    box(-1.05, 0, 1.05, 2.1, hex(col));
    // panels: dark flanks and inner legs, an accent line beside them, dark shoulders
    g.fillStyle = dark; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.2), Y(0.1)); g.lineTo(X(s * 0.115), Y(0.98)); g.lineTo(X(s * 0.135), Y(1.33)); g.lineTo(X(s * 0.3), Y(1.36)); g.lineTo(X(s * 0.36), Y(0.1)); g.fill(); g.strokeStyle = acc; g.lineWidth = 7; g.beginPath(); g.moveTo(X(s * 0.2), Y(0.1)); g.lineTo(X(s * 0.115), Y(0.98)); g.lineTo(X(s * 0.135), Y(1.33)); g.stroke(); }
    // seams and soft shading of the cloth
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.07), Y(1.53)); g.lineTo(X(s * 0.24), Y(1.44)); g.stroke(); box(s * 0.02, 0.12, s * 0.024, 0.86, 'rgba(0,0,0,.16)'); }
    for (let i = 0; i < 900; i++) { const x = Math.random() * W, y = Math.random() * W, r = 8 + Math.random() * 34; g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.018)' : 'rgba(255,255,255,.02)'; g.beginPath(); g.ellipse(x, y, r, r * 0.35, Math.random() * 3, 0, 7); g.fill(); }
    // belt, cuffs and boots
    box(-0.4, 1.0, 0.4, 1.045, dark); if (!back) box(-0.03, 0.997, 0.03, 1.048, '#c9ced4');
    box(-0.5, 0, 0.5, 0.135, '#101215'); box(-0.5, 0.135, 0.5, 0.15, acc); box(-0.5, 0, 0.5, 0.022, '#e8e6e0');
    const txt = (t, x, y, h, w, c, f) => { g.fillStyle = c; g.font = `${f || 700} ${h * k}px "Barlow Condensed","Arial Narrow",Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X(x), Y(y), w * k); };
    const patch = (t, x, y, w, h, bg, c) => { box(x - w / 2, y - h / 2, x + w / 2, y + h / 2, bg); txt(t, x, y, h * 0.8, w * 0.92, c); };
    if (back) { txt('SAUGA RALLY', 0, 1.36, 0.062, 0.25, ink); txt(name.toUpperCase(), 0, 1.285, 0.045, 0.24, acc); patch(sponsors[0], 0, 1.2, 0.22, 0.05, '#f2f0ea', '#16191d'); }
    else {
      box(-0.005, 1.05, 0.005, 1.5, 'rgba(0,0,0,.5)'); // the zip
      patch(sponsors[0], -0.075, 1.36, 0.115, 0.036, '#f2f0ea', '#16191d'); patch(sponsors[1], 0.075, 1.36, 0.115, 0.036, acc, light ? '#ffffff' : '#16191d'); txt('SAUGA RALLY', 0, 1.235, 0.034, 0.2, ink);
      { const x = 0.078, y = 1.415; [['#1f6fd0'], ['#101010'], ['#ffffff']].forEach(([c], i) => box(x - 0.026, y + 0.012 - i * 0.012, x + 0.026, y + 0.024 - i * 0.012, c)); } // the flag of Estonia
      txt(name, -0.078, 1.42, 0.024, 0.1, ink, 600);
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

let eyeT = null;
function eyeTex() { // an eyeball: the iris at the middle of the picture
  if (eyeT) return eyeT; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#e9e4de'; g.fillRect(0, 0, 128, 128);
  const c = 64, R = 15; g.fillStyle = '#2d3f52'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill(); for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; g.strokeStyle = i % 2 ? 'rgba(130,165,190,.8)' : 'rgba(70,105,135,.8)'; g.beginPath(); g.moveTo(c + Math.cos(a) * 6, c + Math.sin(a) * 6); g.lineTo(c + Math.cos(a) * 13, c + Math.sin(a) * 13); g.stroke(); }
  g.fillStyle = '#08090b'; g.beginPath(); g.arc(c, c, 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(c - 4, c - 5, 2.4, 0, 7); g.fill();
  eyeT = new THREE.CanvasTexture(cv); eyeT.colorSpace = THREE.SRGBColorSpace; return eyeT;
}

// look: { suit: colour, name, sponsors: [3 names], cap: bool, hair: colour }
export function createCrew(who, look) {
  const d = data(), P = d.pos[who], n = H.nv, J = H.joints[who], g = new THREE.BufferGeometry();
  // normals over the whole skin (the seam at the back of the head is two vertices at one place: averaged)
  const N = new Float32Array(n * 3), a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < H.ni; i += 3) { const [p, q, r] = [d.idx[i], d.idx[i + 1], d.idx[i + 2]]; a.fromArray(P, p * 3); b.fromArray(P, q * 3).sub(a); c.fromArray(P, r * 3).sub(a); b.cross(c); for (const k of [p, q, r]) { N[k * 3] += b.x; N[k * 3 + 1] += b.y; N[k * 3 + 2] += b.z; } }
  { const at = new Map(); for (let i = 0; i < n; i++) { const k = P[i * 3] + ',' + P[i * 3 + 1] + ',' + P[i * 3 + 2], j = at.get(k); if (j === undefined) at.set(k, i); else for (let e = 0; e < 3; e++) { const s = N[i * 3 + e] + N[j * 3 + e]; N[i * 3 + e] = N[j * 3 + e] = s; } } }
  for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
  // the suit's triangles choose the front or the back of the painted suit, so its vertices along the sides are doubled
  const S = H.groups.find((x) => x[0] === 'suit'), src = [], out = new Uint16Array(H.ni), m = new Map(), cls = {};
  for (const [name, s0, len] of H.groups) for (let i = s0; i < s0 + len; i++) cls[d.idx[i]] = name;
  const add = (v, side) => { const k = v * 3 + side; let j = m.get(k); if (j === undefined) { j = src.length; m.set(k, j); src.push([v, side]); } return j; };
  for (let i = 0; i < H.ni; i += 3) { let side = 0; if (i >= S[1]) { const z = N[d.idx[i] * 3 + 2] + N[d.idx[i + 1] * 3 + 2] + N[d.idx[i + 2] * 3 + 2]; side = z >= 0 ? 1 : 2; } for (let e = 0; e < 3; e++) out[i + e] = add(d.idx[i + e], side); }
  const M = src.length, pos = new Float32Array(M * 3), nor = new Float32Array(M * 3), uv = new Float32Array(M * 2), col = new Float32Array(M * 3), si = new Uint16Array(M * 4), sw = new Float32Array(M * 4);
  let ky = 0; for (let i = 1; i < P.length; i += 3) ky = Math.max(ky, P[i]); ky = 1.77 / ky; // (the badges sit at the same place on a short and a tall body)
  src.forEach(([v, side], j) => {
    for (let e = 0; e < 3; e++) { pos[j * 3 + e] = P[v * 3 + e]; nor[j * 3 + e] = N[v * 3 + e]; col[j * 3 + e] = 1; }
    for (let e = 0; e < 4; e++) { si[j * 4 + e] = d.skin[v * 4 + e]; sw[j * 4 + e] = d.wgt[v * 4 + e] / 255; }
    const x = P[v * 3], y = P[v * 3 + 1], C = cls[v];
    if (side) { uv[j * 2] = side === 1 ? (x + 1.05) / 4.2 : 0.5 + (1.05 - x) / 4.2; uv[j * 2 + 1] = y * ky / 2.1; }
    else if (C === 'head') { uv[j * 2] = d.uv[v * 2]; uv[j * 2 + 1] = d.uv[v * 2 + 1]; if (d.inner[v]) { col[j * 3] = 0.3; col[j * 3 + 1] = 0.1; col[j * 3 + 2] = 0.1; } }
    else { uv[j * 2] = 0.5; uv[j * 2 + 1] = 0.06; if (C === 'lash') col.fill(0.06, j * 3, j * 3 + 3); else if (C === 'teeth') { col[j * 3] = 1.12; col[j * 3 + 1] = 1.3; col[j * 3 + 2] = 1.42; } else if (C === 'hands') { col[j * 3] = 1.0; col[j * 3 + 1] = 0.93; col[j * 3 + 2] = 0.9; } } // (hands: the skin of the neck, a little redder)
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(out, 1));
  g.addGroup(0, S[1], 0); g.addGroup(S[1], S[2], 1);
  const suitT = suitTexture(look.suit, look.name, look.sponsors);
  const skinM = new THREE.MeshStandardMaterial({ map: face(H.face[who]), vertexColors: true, roughness: 0.62, metalness: 0 }), suitM = new THREE.MeshStandardMaterial({ map: suitT, roughness: 0.8, metalness: 0 });
  const mesh = new THREE.SkinnedMesh(g, [skinM, suitM]); mesh.frustumCulled = false; mesh.castShadow = true;
  // the bones stand where the joints are, all with the world's axes, so a turn is always about plain x / y / z
  const bones = {}, list = H.bones.map((nm) => { const o = new THREE.Bone(); o.name = nm; bones[nm] = o; return o; }), at = J.map((p) => new V3().fromArray(p));
  H.parent.forEach((p, k) => { list[k].position.copy(at[k]); if (p >= 0) { list[k].position.sub(at[p]); list[p].add(list[k]); } });
  const root = new THREE.Group(); root.add(mesh); mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  const I = Object.fromEntries(H.bones.map((nm, k) => [nm, k])), W = (nm) => at[I[nm]], hang = (bone, o, p) => { o.position.copy(p).sub(W(bone)); bones[bone].add(o); return o; };
  // eyes, the collar, the cap, the hair at the back of a woman's head
  const eg = new THREE.SphereGeometry(1, 20, 14); eg.rotateY(-Math.PI / 2);
  { const u = eg.attributes.uv, q = eg.attributes.position; for (let i = 0; i < u.count; i++) { const z = q.getZ(i), r = Math.acos(Math.max(-1, Math.min(1, z))) / 1.5, l = Math.hypot(q.getX(i), q.getY(i)) || 1; u.setXY(i, 0.5 + 0.5 * Math.min(1, r) * q.getX(i) / l, 0.5 + 0.5 * Math.min(1, r) * q.getY(i) / l); } }
  const eyeM = new THREE.MeshStandardMaterial({ map: eyeTex(), roughness: 0.12 }), eyes = H.eyes[who].map(([p, r]) => { const e = new THREE.Mesh(eg, eyeM); e.scale.setScalar(r * 0.97); return hang('Head', e, new V3().fromArray(p)); });
  const eyeY = H.eyes[who][0][0][1], eyeZ = H.eyes[who][0][0][2], fem = H.fem[who];
  let hx = 0, top = 0, zb = 9, zf = -9; for (let i = 0; i < n; i++) if (cls[i] === 'head') { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; top = Math.max(top, y); if (y > eyeY + 0.035 && y < eyeY + 0.085) { hx = Math.max(hx, Math.abs(x)); zb = Math.min(zb, z); zf = Math.max(zf, z); } }
  { const cz = (zb + zf) / 2, rz = (zf - zb) / 2, y0 = eyeY + 0.036, h = top - y0 + 0.02, cap = new THREE.Group(), cm = new THREE.MeshStandardMaterial({ color: look.suit, roughness: 0.85, side: THREE.DoubleSide }), dm = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.8, side: THREE.DoubleSide });
    const pr = []; for (let k = 0; k <= 12; k++) { const t2 = k / 12 * Math.PI / 2; pr.push(new THREE.Vector2(Math.max(0.0001, Math.pow(Math.cos(t2), 0.72)), Math.sin(t2))); }
    const dome = new THREE.Mesh(new THREE.LatheGeometry(pr, 36), cm); dome.scale.set(hx + 0.012, h, rz + 0.012); cap.add(dome);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.004, 0.024, 36, 1, true), dm); band.scale.set(hx + 0.0125, 1, rz + 0.0125); band.position.y = 0.008; cap.add(band);
    const pg = new THREE.PlaneGeometry(1, 1, 16, 8), q = pg.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) * 2, v = q.getY(i) + 0.5, A = u * 0.95; q.setXYZ(i, Math.sin(A) * (hx + 0.012) * (1 - 0.04 * v), 0.012 - 0.026 * v * v - 0.02 * u * u * (0.35 + v * 0.65), Math.cos(A) * (rz + 0.011) + v * 0.104 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)))); } pg.computeVertexNormals();
    cap.add(new THREE.Mesh(pg, dm)); const btnM = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), dm); btnM.position.y = h; cap.add(btnM);
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const c2 = cv.getContext('2d'); c2.fillStyle = lum(look.suit) > 0.45 ? '#14181d' : '#ffffff'; c2.font = '700 60px "Barlow Condensed",Arial'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('SAUGA', 128, 34, 240); c2.fillText('RALLY', 128, 76, 160); const t3 = new THREE.CanvasTexture(cv); t3.colorSpace = THREE.SRGBColorSpace;
      const lg = new THREE.PlaneGeometry(0.075, 0.03, 8, 1), lq = lg.attributes.position; for (let i = 0; i < lq.count; i++) { const x = lq.getX(i), yy = 0.045 + lq.getY(i), el = Math.min(1, yy / h), rr = Math.pow(Math.max(0.01, Math.cos(Math.asin(el))), 0.72); lq.setXYZ(i, x, yy, Math.sqrt(Math.max(0, rr * rr - (x / (hx + 0.011)) ** 2)) * (rz + 0.011) + 0.0065); } lg.computeVertexNormals(); cap.add(new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: t3, transparent: true, roughness: 0.8 }))); }
    cap.rotation.x = -0.09; hang('Head', cap, new V3(0, y0, cz));
    if (fem) { const hm = new THREE.MeshStandardMaterial({ color: 0x7a5533, roughness: 0.55 }), tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0, 0.03, 0.005), new V3(0, 0.02, -0.05), new V3(0.006, -0.05, -0.085), new V3(0.012, -0.14, -0.08), new V3(0.006, -0.23, -0.07)]), 20, 0.024, 9), hm); { const q2 = tail.geometry.attributes.position, e = new V3(); for (let i = 0; i < q2.count; i++) { e.fromBufferAttribute(q2, i); if (e.y < -0.1) { const k = 1 - Math.min(1, (-0.1 - e.y) / 0.13) * 0.75; q2.setX(i, 0.01 + (e.x - 0.01) * k); } } } hang('Head', tail, new V3(0, y0 + 0.01, zb)); } }
  { const nk = W('Neck'), col2 = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.05, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.8, side: THREE.DoubleSide })); col2.scale.z = 1.08; col2.rotation.x = 0.28; hang('Chest', col2, new V3(0, nk.y + 0.012, nk.z + 0.006)); }

  for (const s of 'LR') { // the cuffs over the wrists
    const w0 = W('Hand' + s), f = w0.clone().sub(W('LArm' + s)).normalize(), cf = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.043, 0.05, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.8, side: THREE.DoubleSide }));
    cf.quaternion.setFromUnitVectors(new V3(0, 1, 0), f); hang('LArm' + s, cf, w0.clone().addScaledVector(f, -0.022)); }

  // ---------- posing: directions in the body's own frame (x = the person's left, y up, z forward) ----------
  const q0 = new Q4(), q1 = new Q4(), q2 = new Q4(), v0 = new V3(), v1 = new V3(), v2 = new V3(), E = new THREE.Euler(), O = {}; // (O: each bone's turn in the body's frame)
  const setO = (nm, q) => { const p = H.parent[I[nm]]; if (!O[nm]) O[nm] = new Q4(); O[nm].copy(q); bones[nm].quaternion.copy(p >= 0 ? q0.copy(O[H.bones[p]]).invert().multiply(q) : q); };
  const keepO = (nm) => setO(nm, O[H.bones[H.parent[I[nm]]]]);
  const rest = {}; for (const s of 'LR') { const nb = H.bones.length, si2 = s === 'L' ? 0 : 1; rest[s] = { u: W('LArm' + s).clone().sub(W('UArm' + s)), f: W('Hand' + s).clone().sub(W('LArm' + s)), k: at[nb + 2 + si2 * 2].clone().sub(at[nb + 3 + si2 * 2]).normalize(), h: W('Fing' + s).clone().sub(W('Hand' + s)).normalize() }; rest[s].lu = rest[s].u.length(); rest[s].lf = rest[s].f.length(); }
  function torso(hips, spine, chest, headYaw, headPitch, roll) { // turns (radians): [pitch, yaw, roll] of the hips, spine and chest, and where the head looks
    setO('Hips', q1.setFromEuler(E.set(...hips))); setO('Spine', q1.setFromEuler(E.set(...spine)).premultiply(O.Hips)); setO('Chest', q1.setFromEuler(E.set(...chest)).premultiply(O.Spine));
    setO('Neck', q1.setFromEuler(E.set(headPitch * 0.4, headYaw * 0.4, (roll || 0) * 0.4, 'YXZ')).premultiply(O.Chest)); setO('Head', q1.setFromEuler(E.set(headPitch * 0.6, headYaw * 0.6, (roll || 0) * 0.6, 'YXZ')).premultiply(O.Neck));
  }
  const pt = (nm) => { v2.set(0, 0, 0); let k = I[nm]; const chain = []; while (k >= 0) { chain.push(k); k = H.parent[k]; } v2.copy(at[chain[chain.length - 1]]).add(offset); for (let i = chain.length - 2; i >= 0; i--) v2.add(v1.copy(at[chain[i]]).sub(at[chain[i + 1]]).applyQuaternion(O[H.bones[chain[i + 1]]])); return v2; };
  const offset = new V3();
  // the arm of side s reaches for the point to (body frame, metres), its elbow towards pole; hand: [the way the fingers point, the way the
  // knuckles run (index finger's side)]; curl 0 open .. 1 a fist
  function reach(s, to, pole, hand, curl, shrug) {
    const r = rest[s], sg = s === 'L' ? 1 : -1; setO('Clav' + s, q1.setFromEuler(E.set(0, 0, sg * (shrug || 0))).premultiply(O.Chest));
    const A = pt('UArm' + s).clone(), dir = new V3().subVectors(to, A), L = Math.min(dir.length(), (r.lu + r.lf) * 0.995); dir.normalize();
    const x = (r.lu * r.lu - r.lf * r.lf + L * L) / (2 * L), h = Math.sqrt(Math.max(0, r.lu * r.lu - x * x)), side = new V3().copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), el = dir.clone().multiplyScalar(x).addScaledVector(side, h), fo = dir.clone().multiplyScalar(L).sub(el);
    const turn = (nm, from, d2) => { const base = O[H.bones[H.parent[I[nm]]]]; v0.copy(from).applyQuaternion(base).normalize(); setO(nm, q1.setFromUnitVectors(v0, v1.copy(d2).normalize()).multiply(base)); };
    turn('UArm' + s, r.u, el); turn('LArm' + s, r.f, fo);
    if (hand) { // the hand's own frame: fingers along hand[0], the knuckle line along hand[1]
      const f = (a2, b2) => { const X = a2.clone().normalize(), Z = new V3().crossVectors(X, b2).normalize(), Y = new V3().crossVectors(Z, X); return new THREE.Matrix4().makeBasis(X, Y, Z); };
      q2.setFromRotationMatrix(f(hand[0], hand[1]).multiply(f(r.h, r.k).invert()));
      { const hq = q2.clone(), fq = O['LArm' + s]; const half = fq.clone().slerp(hq, 0.4); const ax = fo.clone().normalize(); q1.copy(half).multiply(fq.clone().invert()); const tw = new Q4(ax.x * (q1.x * ax.x + q1.y * ax.y + q1.z * ax.z), ax.y * (q1.x * ax.x + q1.y * ax.y + q1.z * ax.z), ax.z * (q1.x * ax.x + q1.y * ax.y + q1.z * ax.z), q1.w).normalize(); setO('LArm' + s, tw.multiply(fq)); setO('Hand' + s, hq); } // (the forearm turns part of the way with the hand)
    } else keepO('Hand' + s);
    const kx = r.k.clone().multiplyScalar(-sg), c1 = curl * 1.35; // (the fingers bend about the line of the knuckles)
    setO('Fing' + s, q1.setFromAxisAngle(kx, c1).premultiply(O['Hand' + s])); setO('Tip' + s, q1.setFromAxisAngle(kx, c1 * 1.25).premultiply(O['Fing' + s]));
    setO('Thumb' + s, q1.setFromAxisAngle(r.h, -sg * curl * 0.5).premultiply(O['Hand' + s]));
  }
  // both feet stay where they are; dy = how far the hips are let down (metres), the knees bend forward
  function legs(dx, dy, spread) {
    offset.set(dx, -dy, 0); bones.Hips.position.copy(at[0]).add(offset);
    for (const s of 'LR') {
      const sg = s === 'L' ? 1 : -1, A = pt('ULeg' + s).clone(), F = W('Foot' + s).clone(); F.x = sg * (spread || 0.13); F.z += 0;
      const lu = W('LLeg' + s).distanceTo(W('ULeg' + s)), lf = W('Foot' + s).distanceTo(W('LLeg' + s)), dir = F.sub(A), L = Math.min(dir.length(), (lu + lf) * 0.9995); dir.normalize();
      const x = (lu * lu - lf * lf + L * L) / (2 * L), h = Math.sqrt(Math.max(0, lu * lu - x * x)), side = new V3(sg * 0.18, 0, 1).addScaledVector(dir, -dir.z - sg * 0.18 * dir.x).normalize(), kn = dir.clone().multiplyScalar(x).addScaledVector(side, h), sh = dir.clone().multiplyScalar(L).sub(kn);
      const turn = (nm, from, d2) => { q1.setFromUnitVectors(v0.copy(from).normalize(), v1.copy(d2).normalize()); setO(nm, q1); };
      turn('ULeg' + s, v2.copy(W('LLeg' + s)).sub(W('ULeg' + s)), kn); turn('LLeg' + s, v2.copy(W('Foot' + s)).sub(W('LLeg' + s)), sh); setO('Foot' + s, q1.setFromEuler(E.set(0, sg * 0.12, 0)));
    }
  }
  const handAt = (s, out2) => out2.copy(pt('Hand' + s)).add(v1.copy(rest[s].h).applyQuaternion(O['Hand' + s]).multiplyScalar(0.075)); // (the palm)
  torso([0, 0, 0], [0, 0, 0], [0, 0, 0], 0, 0);
  return { root, mesh, bones, height: top, eyeY, W, torso, reach, legs, handAt, hang, blink(k) { for (const e of eyes) e.visible = true; void k; }, dispose() { g.dispose(); suitT.dispose(); skinM.dispose(); suitM.dispose(); } };
}

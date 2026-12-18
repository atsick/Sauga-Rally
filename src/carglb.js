// Rally step 19 (28 Nov): cars built from an imported 3D model (tools/glbcar.py -> src/models/<id>.js) instead of the procedural tables in
// carmesh.js. Same public interface as createCarMesh(): {root, body, wheels, parts, update, sync, debris, reset, tails, setDirt, paintMat,
// siren}, the same body frame (x lateral, left -; y up, ground 0; z = -lon, front -z) and the same damage model (dents move the vertices,
// parts open / fall off, glass cracks / breaks, lamps break). Visual only: the physics (car.js / tire.js) is untouched.
// Draw calls (one material for every opaque part, one for the glass): body, body glass, bonnet, 2 x door + door glass, 2 mirrors,
// 2 bumpers, 4 x (tyre, rim, caliper).
// The livery is a canvas texture laid on by projection from the REST position (aRest) - sides (left / right drawn separately so the
// writing reads the right way round), top, and front / rear - so it opens and falls off with the doors and bonnet and needs no UVs.
import * as THREE from 'three';
import { unzlibSync } from 'fflate';
import { installTyreShader } from './carmesh.js';
import { Mesher } from './mesher.js';
import { human, animateHumans, humanUniforms } from './people.js';
import { drawLogo, logoIcon } from './adverts.js';
import * as TRIO_ASTI from './models/trioasti.js';
import * as RIDGE_THUNDER from './models/ridgethunder.js';
import * as SOLAR_QUATTRO from './models/solarquattro.js';
import * as SAVANNA_SANREMO from './models/savannasanremo.js';
import * as SAPPHIRE_TOYAMA from './models/sapphiretoyama.js';
import * as CUB_MINI from './models/cubmini.js';

// id -> model data and the livery drawn on it (colours = the old cars', rally step 14). Sponsors (28 Nov, step 27): Ats's made-up local
// companies, his spelling: each car its own main sponsor (door, under the number board, and bonnet) and its own mix of the others on the
// sun strip, rear quarters, front wings, side skirts, mirrors, rear window strip and mudflaps. [text, background or null, text colour,
// italic]; '\n' splits a long name over two lines
const MODELS = {
  trioN: {
    data: TRIO_ASTI, paint: '#f0efea', number: '23', reg: '707 LOL', band: '#1d3f8f',
    blue: '#1d3f8f', red: '#b8141c', // (the Trio's linear 0.05, 0.14, 0.46 / 0.62, 0.025, 0.04 in sRGB, a touch brighter for the canvas)
    sponsors: { door: ['Mulgi Pank', '#0f5a3a', '#ffffff'], bonnet: ['Mulgi Pank', '#0f5a3a', '#ffffff'], rear: ['LÕHAVERE KRAAVIABI', null, '#b3161a', true], wing: ['RAADIO URU', null, '#1d3f8f'],
      skirt: ['Vana Kõidama Saekaater', null, '#141414'], mirror: ['SAUGA SAUN', null, '#1d3f8f'], rw: ['TOHVRI VEETORN', '#ffffff'], flap: ['Mulgi\nPank', '#0f5a3a', '#ffffff'] },
    sun: 'Raudna Oil', drop: 0, art: 'trio', bonnetU: .77, // (the bonnet sticker behind the vents, clear of the lamp pod)
  },
  // (step 20) the Ridge from Thunderbolt '96: the Ridge's livery (rally step 6 / 14): red slash across the doors with a black line behind
  // it, red stripe on the front wings, red outer bonnet corners, red lower bumpers; the big wing white with red end plates
  ridgeN: {
    data: RIDGE_THUNDER, paint: '#f2f1ec', number: '7', reg: 'KRAAV 1', band: '#b3161a', red: '#c41d27', black: '#1c1c1f',
    sponsors: { door: ['Raudna Oil', '#b3161a', '#ffffff', true], bonnet: ['Raudna Oil', null, '#b3161a', true], rear: ['Mulgi Pank', null, '#0f5a3a'], wing: ['SAUGA SAUN', null, '#141414'],
      skirt: ['TOHVRI VEETORN', null, '#141414'], mirror: ['Väike Kool', null, '#b3161a'], rw: ['Tiheda Kruusa Müük', '#ffffff'], flap: ['Raudna\nOil', '#b3161a', '#ffffff'] },
    sun: 'RAADIO URU', drop: 0, art: 'ridge',
  },
  // (step 21) the Solar's livery (rally step 6 / 14): yellow lower body, nose and rear-flare band, a grey diagonal with a red line across
  // the doors; silver wheels. (step 79) the car itself is now TonyWony's Quattro S1 (its own wing and six-lamp bumper pod, painted ours)
  solarN: {
    data: SOLAR_QUATTRO, paint: '#f2f1ec', number: '1', reg: 'AUDIS 87', rRegY: .68, band: '#141414', red: '#ce1a2a', grey: '#a6aab0', yellow: '#f6d000',
    sponsors: { door: ['LÕHAVERE\nKRAAVIABI', '#e39a1c', '#141414'], bonnet: ['LÕHAVERE KRAAVIABI', null, '#141414'], rear: ['Vana Kõidama Saekaater', null, '#141414', true], wing: ['Mulgi Pank', null, '#0f5a3a'],
      skirt: ['RAADIO URU', null, '#141414'], mirror: ['Raudna Oil', null, '#c81e1e'], rw: ['SAUGA SAUN', '#f6d000'], flap: ['LÕHAVERE\nKRAAVIABI', '#e39a1c', '#141414'] },
    sun: 'Tiheda Kruusa Müük', sunBg: '#f2c230', sunFg: '#141414', drop: 0, art: 'solar', boardDU: .12, // (the board moved forward off the diagonal)
  },
  // (step 22) the Savanna from Sanremo '70: the Savanna's livery (rally step 6 / 14): a green ribbon with a red line along the flanks, a green
  // swoosh on the rear quarters, a green bonnet panel outlined in red, green lower nose; white wheels, bull bar and snorkel (tools/glbcar.py)
  savannaN: {
    data: SAVANNA_SANREMO, paint: '#f2f1ec', number: '14', reg: 'VRUUM', band: '#1f7a3a', red: '#c8202c', green: '#009d6c',
    sponsors: { door: ['Vana Kõidama\nSaekaater', '#1f7a3a', '#ffffff'], bonnet: ['Vana Kõidama\nSaekaater', null, '#ffffff'], rear: ['Raudna Oil', null, '#c81e1e', true], wing: ['Tiheda Kruusa Müük', null, '#141414'],
      skirt: ['Mulgi Pank', null, '#0f5a3a'], mirror: ['RAADIO URU', null, '#c8202c'], rw: ['Väike Kool', '#ffffff'], flap: ['Vana Kõidama\nSaekaater', '#1f7a3a', '#ffffff'] },
    sun: 'SAUGA SAUN', drop: 0, art: 'savanna', rearDU: .15, // (the rear quarter is short on this car)
  },
  // (step 23) the Sapphire from mk2design's Generic Toyama XR Sedan: the Sapphire's livery (rally step 6 / 14): blue, yellow crescents on
  // the rear doors, the rear quarters, the bonnet and the boot; gold ten-spoke wheels (the model's own), the model's big wing in body colour
  sapphireN: {
    data: SAPPHIRE_TOYAMA, paint: '#1b3d99', number: '5', reg: '555 PORI', fRegY: .44, rRegY: .36, band: '#1b3d99', yellow: '#f4c21c',
    sponsors: { door: ['Tiheda Kruusa\nMüük', '#f2c230', '#1b3d99', true], bonnet: ['Tiheda Kruusa Müük', null, '#f2c230'], rear: ['RAADIO URU', null, '#f2c230'], wing: ['Väike Kool', null, '#ffffff'],
      skirt: ['Raudna Oil', null, '#ffffff'], mirror: ['TOHVRI VEETORN', null, '#f2c230'], rw: ['LÕHAVERE KRAAVIABI', '#f2c230'], flap: ['Tiheda Kruusa\nMüük', '#f2c230', '#1b3d99'] },
    sun: 'Mulgi Pank', drop: 0, art: 'sapphire', bonnetU: 1.66, rearDU: .3, // (the bonnet sticker in front of the scoop)
  },
  // (step 24) the Cub from Ivan_WSK's Mini Cooper Mk1: the Cub's livery (rally step 6 / 14): red, white roof, two white bonnet stripes,
  // black around the arches; four driving lamps on a bar in front of the grille (tools/glbcar.py `spots`); wing mirrors stay on the body
  cubN: {
    data: CUB_MINI, paint: '#b3161a', number: '37', reg: 'PISI 66', band: '#141414', white: '#f0efe8', black: '#18181a',
    sponsors: { door: ['RAADIO URU', '#f4f2ea', '#b3161a', true], bonnet: ['RAADIO URU', '#f4f2ea', '#b3161a', true], rear: ['TOHVRI VEETORN', null, '#ffffff'], wing: ['LÕHAVERE KRAAVIABI', null, '#ffffff'],
      skirt: ['SAUGA SAUN', null, '#ffffff'], mirror: ['Mulgi Pank', null, '#ffffff'], rw: ['Raudna Oil', '#ffffff'], flap: ['RAADIO\nURU', '#c8102e', '#ffffff'] },
    sun: 'Väike Kool', crewDU: .15, suit: '#1f3a6a', drop: 0, art: 'cub', rearDU: .45, // (the rear sticker clear of the fuel cap)
  },
};
export const glbCars = () => Object.keys(MODELS);
export const glbCredit = (id) => (MODELS[id] ? MODELS[id].data.H.credit : undefined); // the in-game credit line (CC BY)
export const isGlbCar = (name) => !!MODELS[name];

const B64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const decoded = {};
// (step 88) the registration plates' half size (m): bigger than a real one (0.52 x 0.11 m) so they read from the chase camera, his ask
const REG = { w: .31, h: .085 };
function decode(id) {
  if (decoded[id]) return decoded[id];
  const { H, G } = MODELS[id].data, buf = unzlibSync(B64(G)).buffer, [lo, hi] = H.q, out = {};
  for (const e of H.pieces) {
    const qp = new Uint16Array(buf, e.pos, e.nv * 3), qn = new Int8Array(buf, e.nrm, e.nv * 2), qu = new Uint16Array(buf, e.uv, e.nv * 2);
    const pos = new Float32Array(e.nv * 3), nrm = new Float32Array(e.nv * 3), uv = new Float32Array(e.nv * 2);
    for (let i = 0; i < e.nv * 3; i++) pos[i] = lo + qp[i] / 65535 * (hi - lo);
    for (let i = 0; i < e.nv; i++) { // octahedral normals
      let x = qn[i * 2] / 127, y = qn[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (ox >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); }
      const l = Math.hypot(x, y, z) || 1; nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
    }
    for (let i = 0; i < e.nv * 2; i++) uv[i] = qu[i] / 65535;
    const idx = e.nv < 65536 ? new Uint16Array(buf, e.idx, e.ni) : new Uint32Array(buf, e.idx, e.ni);
    out[e.name] = { e, pos, nrm, uv, k: new Uint8Array(buf, e.k, e.nv), rm: new Uint8Array(buf, e.rm, e.nv * 2), idx };
  }
  // (step 88) the registration plates: a flat plate (two triangles, paint, so the livery's end picture shows the plate drawn there) just in
  // front of whatever is frontmost (or rearmost) in its rectangle, on the bumper (falls off with it) or the body
  const M0 = MODELS[id];
  if (M0.reg) for (const front of [true, false]) {
    const y0 = front ? (M0.fRegY || .36) : (M0.rRegY || (M0.plateY || .5) - .2), pn = out[front ? 'bumperF' : 'bumperR'] ? (front ? 'bumperF' : 'bumperR') : 'body';
    let ze = front ? 9 : -9;
    for (const nm in out) { if (nm === 'tyre' || nm === 'rim' || nm.endsWith('_glass')) continue; const P = out[nm].pos;
      for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < REG.w + .01 && Math.abs(P[i + 1] - y0) < REG.h + .01 && (front ? P[i + 2] < 0 : P[i + 2] > 0)) ze = front ? Math.min(ze, P[i + 2]) : Math.max(ze, P[i + 2]); }
    if (Math.abs(ze) > 8) continue;
    const z = ze + (front ? -0.012 : 0.012), d = out[pn], nv = d.pos.length / 3, sg = front ? -1 : 1;
    const pos = new Float32Array(d.pos.length + 12), nrm = new Float32Array(d.nrm.length + 12), uv = new Float32Array(d.uv.length + 8), k = new Uint8Array(d.k.length + 4), rm = new Uint8Array(d.rm.length + 8);
    pos.set(d.pos); nrm.set(d.nrm); uv.set(d.uv); k.set(d.k); rm.set(d.rm);
    const C = [[-REG.w - .005, y0 - REG.h - .005], [REG.w + .005, y0 - REG.h - .005], [REG.w + .005, y0 + REG.h + .005], [-REG.w - .005, y0 + REG.h + .005]]; let r0 = 0; for (let i = 0; i < d.k.length; i++) if (d.k[i] === 0) { r0 = i; break; }
    C.forEach(([x, y], j) => { pos.set([x, y, z], (nv + j) * 3); nrm.set([0, 0, sg], (nv + j) * 3); uv.set([0, 0], (nv + j) * 2); k[nv + j] = 0; rm[(nv + j) * 2] = d.rm[r0 * 2]; rm[(nv + j) * 2 + 1] = d.rm[r0 * 2 + 1]; });
    const I = d.idx, idx = new (nv + 4 < 65536 ? Uint16Array : Uint32Array)(I.length + 6); idx.set(I);
    idx.set(front ? [nv, nv + 2, nv + 1, nv, nv + 3, nv + 2] : [nv, nv + 1, nv + 2, nv, nv + 2, nv + 3], I.length);
    out[pn] = { ...d, e: { ...d.e, nv: nv + 4, ni: idx.length }, pos, nrm, uv, k, rm, idx };
  }
  return (decoded[id] = out);
}
// (step 63) WHAT BREAKS OFF THE SHELL. The head and tail lamps and the printed mudflaps are part of the one 'body' mesh (their lenses of
// 'body_glass'), so they stayed in the air when the panels round them fell off. Each of their triangles now gets a code (aBrk: 1-4 the
// lamps FL FR RL RR, 5-8 the mudflaps FL FR RL RR); the vertex shader folds a group to a point once it is broken off (no new draw calls)
// and a loose copy of it flies as debris. A vertex shared with the shell round it is copied, so folding a lamp never pulls at the paint.
// A lamp = its lamp, lens and amber triangles near that end and side, plus the trim (kind 1) inside the same box: the bezel, the reflector.
const BRK_NAMES = ['lightL', 'lightR', 'lightTL', 'lightTR', 'flapFL', 'flapFR', 'flapRL', 'flapRR'];
const BRKS = {};
export function breakGroups(id) { // (exported for test/breakage.test.mjs)
  if (BRKS[id]) return BRKS[id];
  const D = decode(id), H = MODELS[id].data.H, [l0, l1] = H.lon, LAMP = [3, 4, 5, 6, 13, 14];
  const box = []; for (let c = 0; c < 4; c++) box.push([9, -9, 9, -9, 9, -9]);
  const lampOf = (k, x, lon) => { // which lamp a lamp-kind vertex belongs to (-1: none), by end and side
    if (!LAMP.includes(k)) return -1;
    const front = lon > l1 - 0.45, rear = lon < l0 + 0.45; if (!front && !rear) return -1; // (side repeaters stay on the body)
    if ((k === 3 || k === 14) && !front) return -1; if ((k === 4 || k === 6 || k === 13) && !rear) return -1;
    return (front ? 0 : 2) + (x < 0 ? 0 : 1);
  };
  for (const nm of ['body', 'body_glass']) { const d = D[nm];
    for (let i = 0; i < d.k.length; i++) { const x = d.pos[i * 3], y = d.pos[i * 3 + 1], lon = -d.pos[i * 3 + 2], c = lampOf(d.k[i], x, lon); if (c < 0) continue;
      const b = box[c]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.min(b[4], lon); b[5] = Math.max(b[5], lon); } }
  const M = 0.012, inBox = (c, x, y, lon) => { const b = box[c]; return x > b[0] - M && x < b[1] + M && y > b[2] - M && y < b[3] + M && lon > b[4] - M && lon < b[5] + M; };
  const FLAPZ = [-(1.1 - 0.4), -(-1.5 - 0.4)]; // (tools/glbcar.py: the printed mudflaps 0.4 m behind each axle, 0.62-0.9 m out, 0.06-0.40 m high)
  const flapOf = (d, i) => { const x = d.pos[i * 3], y = d.pos[i * 3 + 1], z = d.pos[i * 3 + 2], ax = Math.abs(x);
    if (d.k[i] !== 1 || ax < 0.6 || ax > 0.92 || y < 0.04 || y > 0.42) return -1;
    for (let r = 0; r < 2; r++) if (Math.abs(z - FLAPZ[r]) < 0.004) return 4 + r * 2 + (x < 0 ? 0 : 1);
    return -1; };
  const out = { spots: {}, has: new Array(9).fill(false) };
  for (const nm of ['body', 'body_glass']) {
    const d = D[nm], nt = d.idx.length / 3, tc = new Uint8Array(nt);
    for (let t = 0; t < nt; t++) {
      const a = d.idx[t * 3], b = d.idx[t * 3 + 1], e = d.idx[t * 3 + 2];
      const f = flapOf(d, a); if (f >= 0 && flapOf(d, b) === f && flapOf(d, e) === f) { tc[t] = f + 1; continue; }
      for (let c = 0; c < 4; c++) { let ok = true, lamp = false;
        for (const v of [a, b, e]) { const k = d.k[v]; if (!(LAMP.includes(k) || k === 1) || !inBox(c, d.pos[v * 3], d.pos[v * 3 + 1], -d.pos[v * 3 + 2])) { ok = false; break; } if (lampOf(k, d.pos[v * 3], -d.pos[v * 3 + 2]) === c) lamp = true; }
        if (ok && (lamp || d.k[a] === 1)) { tc[t] = c + 1; break; } }
    }
    // copy the vertices a group shares with another group (or the shell), then pack the piece again
    const nv = d.k.length, owner = new Int16Array(nv).fill(-1), dup = new Map(), src = [], code = [], idx = new Uint32Array(d.idx.length);
    for (let v = 0; v < nv; v++) { src.push(v); code.push(0); }
    for (let t = 0; t < nt; t++) for (let j = 0; j < 3; j++) {
      const v = d.idx[t * 3 + j], c = tc[t];
      if (owner[v] < 0) { owner[v] = c; code[v] = c; idx[t * 3 + j] = v; continue; }
      if (owner[v] === c) { idx[t * 3 + j] = v; continue; }
      const key = v * 16 + c; let n = dup.get(key); if (n === undefined) { n = src.length; src.push(v); code.push(c); dup.set(key, n); } idx[t * 3 + j] = n;
    }
    const N = src.length, pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), uv = new Float32Array(N * 2), k = new Uint8Array(N), rm = new Uint8Array(N * 2), brk = new Uint8Array(code);
    const sum = {}; // centres of each group (where the glass flies from)
    for (let i = 0; i < N; i++) { const s = src[i];
      for (let j = 0; j < 3; j++) { pos[i * 3 + j] = d.pos[s * 3 + j]; nrm[i * 3 + j] = d.nrm[s * 3 + j]; }
      uv[i * 2] = d.uv[s * 2]; uv[i * 2 + 1] = d.uv[s * 2 + 1]; k[i] = d.k[s]; rm[i * 2] = d.rm[s * 2]; rm[i * 2 + 1] = d.rm[s * 2 + 1];
      if (brk[i]) { out.has[brk[i]] = true; const S = sum[brk[i]] || (sum[brk[i]] = [0, 0, 0, 0]); S[0] += pos[i * 3]; S[1] += pos[i * 3 + 1]; S[2] += pos[i * 3 + 2]; S[3]++; } }
    for (const c in sum) { const S = sum[c], nm2 = BRK_NAMES[c - 1]; if (!out.spots[nm2]) out.spots[nm2] = [S[0] / S[3], S[1] / S[3], S[2] / S[3]]; }
    out[nm] = { e: d.e, pos, nrm, uv, k, rm, brk, idx: N < 65536 ? new Uint16Array(idx) : idx };
  }
  // the windows' centres and the bottom edges the broken glass keeps a jagged rim along (side: the belt line)
  const gl = { glassF: [0, 0, 0, 0], glassR: [0, 0, 0, 0], glassSL: [0, 0, 0, 0], glassSR: [0, 0, 0, 0] }; let wsY = 9, rwY = 9;
  for (const nm of ['body_glass', 'doorL_glass', 'doorR_glass']) { const d = D[nm]; if (!d) continue;
    for (let i = 0; i < d.k.length; i++) { const k = d.k[i], x = d.pos[i * 3], y = d.pos[i * 3 + 1];
      const g = k === 11 ? 'glassF' : k === 12 ? 'glassR' : k === 10 ? (x < 0 ? 'glassSL' : 'glassSR') : null; if (!g) continue;
      const S = gl[g]; S[0] += x; S[1] += y; S[2] += d.pos[i * 3 + 2]; S[3]++; if (k === 11) wsY = Math.min(wsY, y); if (k === 12) rwY = Math.min(rwY, y); } }
  for (const g in gl) { const S = gl[g]; if (S[3]) out.spots[g] = [S[0] / S[3], S[1] / S[3], S[2] / S[3]]; }
  out.glY = [H.belt, wsY, rwY];
  return (BRKS[id] = out);
}
function geometry(d, restY) { // restY: a fixed rest height (wheels: the rim's mud), else the real rest position
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos.slice(), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d.nrm.slice(), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
  const rest = d.pos.slice(); if (restY != null) for (let i = 1; i < rest.length; i += 3) rest[i] = restY;
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3)); g.setAttribute('aRestN', new THREE.BufferAttribute(d.nrm, 3));
  g.setAttribute('aK', new THREE.BufferAttribute(d.k, 1)); g.setAttribute('aRM', new THREE.BufferAttribute(d.rm, 2, true));
  g.setAttribute('aBrk', new THREE.BufferAttribute(d.brk || new Uint8Array(d.k.length), 1)); // (step 63: 0 = never folds)
  g.setIndex(new THREE.BufferAttribute(d.idx, 1)); g.computeBoundingSphere();
  return g;
}

let ATLAS = {};
function atlasTex(id) {
  if (ATLAS[id]) return ATLAS[id];
  const t = new THREE.Texture(); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { t.image = flapPrint(id, im); t.needsUpdate = true; }; im.src = MODELS[id].data.T; }
  return (ATLAS[id] = t);
}

// (step 27) the printed mudflaps: tools/glbcar.py put the old print at 592, 512 (256 x 256) of every model's atlas; it is painted over
// here with the car's own flap sponsor (same layout: white edges top and bottom, the name in the middle)
function flapPrint(id, im) {
  const F = MODELS[id].sponsors.flap; if (!F || typeof document === 'undefined') return im;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const k = im.width / 1024, x0 = 592 * k, y0 = 512 * k, s = 256 * k;
  g.fillStyle = F[1]; g.fillRect(x0, y0, s, s); g.fillStyle = '#f2f2ec'; g.fillRect(x0, y0, s, 15 * k); g.fillRect(x0, y0 + 241 * k, s, 15 * k);
  const L = F[0].split('\n'), px = Math.round((L.length > 1 ? 40 : 52) * k); g.fillStyle = F[2]; g.font = `900 ${px}px "Arial Black", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
  L.forEach((t, n) => g.fillText(t, x0 + s / 2, y0 + s / 2 + (n - (L.length - 1) / 2) * px * 1.15, s * .9));
  return c;
}
let MASKS = {}, WHITE = null;
function trimMaskTex(id) { // (models with see-through trim decals) their alpha, else a 1x1 white
  if (MASKS[id]) return MASKS[id];
  if (!MODELS[id].data.MASK) { if (!WHITE) { WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.needsUpdate = true; } return (MASKS[id] = WHITE); }
  const t = new THREE.Texture(); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = MODELS[id].data.MASK; }
  return (MASKS[id] = t);
}
// ---- the livery canvas: rows 0-288 right side, 288-576 left side, 576-896 top, 896-1024 front (left half) / rear (right half) ----
const LV = { W: 1024, sideH: 288, topY: 576, topH: 320, endY: 896, endH: 128, yTop: 1.48, yBot: 0.12, xw: 1.0 };
// (step 77) sc = 2: the same picture at twice the resolution (the car being driven: the small stickers stay sharp); drawn in 1024 units
function liveryTex(id, sc = 1) {
  const M = MODELS[id], H = M.data.H, [l0, l1] = H.lon, L = l1 - l0, c = document.createElement('canvas'); c.width = c.height = LV.W * sc;
  const g = c.getContext('2d'), W = LV.W; g.scale(sc, sc);
  g.fillStyle = M.paint; g.fillRect(0, 0, W, W);
  const sideX = (right, lon) => (right ? (lon - l0) : (l1 - lon)) / L * W, sideY = (right, y) => (right ? 0 : LV.sideH) + (LV.yTop - y) / (LV.yTop - LV.yBot) * LV.sideH;
  const topX = (lon) => (lon - l0) / L * W, topY = (x) => LV.topY + (x / LV.xw * 0.5 + 0.5) * LV.topH;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // painting helpers in car coordinates: side shapes are drawn on both sides ([lon, y] points), top shapes as [lon, x], end bands by height
  const sidePoly = (pts, col) => { for (const right of [true, false]) { g.fillStyle = col; g.beginPath(); for (const [u, y] of pts) g.lineTo(sideX(right, u), sideY(right, y)); g.closePath(); g.fill(); } };
  const topPoly = (pts, col) => { g.fillStyle = col; g.beginPath(); for (const [u, x] of pts) g.lineTo(topX(u), topY(x)); g.closePath(); g.fill(); };
  const endBand = (front, y0, y1, col) => { const a = LV.endY + (LV.yTop - y1) / (LV.yTop - LV.yBot) * LV.endH, b = LV.endY + (LV.yTop - y0) / (LV.yTop - LV.yBot) * LV.endH; g.fillStyle = col; g.fillRect(front ? 0 : W / 2, a, W / 2, b - a); };
  const band = (yOf, h, u0, u1, col) => { const P = []; for (let u = u0; u <= u1 + 1e-6; u += .01) P.push([u, yOf(u) + h]); for (let u = u1; u >= u0 - 1e-6; u -= .01) P.push([u, yOf(u) - h]); sidePoly(P, col); };
  const hood = H.pieces.find((p) => p.name === 'hood'), hoodRear = -hood.holder[2];
  // 1. the car's own paint scheme
  if (M.art === 'trio') { // the Trio's three bands sweeping up the flanks (blue - red - blue), as on the old car: centre 0.50 m at the front, rising to the rear
    const yc = (u) => 0.50 + 0.50 * Math.pow(ss(0.65, -2.30, u), 1.5), UEND = 0.74;
    for (const [dy, col] of [[0.10, M.blue], [0, M.red], [-0.10, M.blue]]) band((u) => yc(u) + dy, .046, l0 - .05, UEND, col);
    for (const [ax, col] of [[.52, M.blue], [.60, M.red]]) for (const sx of [-1, 1]) topPoly([[hoodRear, sx * ax - .028], [l1 + .1, sx * ax - .028], [l1 + .1, sx * ax + .028], [hoodRear, sx * ax + .028]], col); // bonnet stripes
    endBand(false, .47, .53, M.red); // a red band across the rear panel at 0.5 m
  } else if (M.art === 'ridge') { // the old Ridge's shapes (carmesh.js LIVERY.ridge), in the same car coordinates
    const uc = (y) => -0.58 + (y - 0.62) * 1.1, yT = H.belt + .015, sl = (off, hw, col) => sidePoly([[uc(0) + off - hw, 0], [uc(yT) + off - hw, yT], [uc(yT) + off + hw, yT], [uc(0) + off + hw, 0]], col); // (below the windows only)
    sl(-0.30, .038, M.black); sl(0, .165, M.red); // the black line behind the red slash
    band((u) => 0.60 + (u - 0.62) * 0.35, .07, 0.62, l1 + .1, M.red); // the stripe along the front wing
    const f = l1 - 1.95, xe = (u) => 0.54 + (1.55 - (u - f)) * 0.30, u0 = Math.max(hoodRear, 0.9 + f); // outer bonnet corners
    for (const sx of [-1, 1]) { const P = []; for (let u = u0; u <= l1 + .1; u += .02) P.push([u, sx * xe(u)]); P.push([l1 + .1, sx * 1.2], [u0, sx * 1.2]); topPoly(P, M.red); }
    endBand(true, 0, .33, M.red); endBand(false, 0, .40, M.red); // lower bumpers, wrapped round their corners
    sidePoly([[l1 - .3, 0], [l1 + .1, 0], [l1 + .1, .33], [l1 - .3, .33]], M.red); sidePoly([[l0 - .1, 0], [l0 + .38, 0], [l0 + .38, .40], [l0 - .1, .40]], M.red);
    sidePoly([[l0 - .1, 1.06], [l0 + .6, 1.06], [l0 + .6, 1.5], [l0 - .1, 1.5]], M.red); // the wing's end plates (nothing else of the car is that high so far back)
  } else if (M.art === 'savanna') { // the old Savanna's shapes (carmesh.js LIVERY.savanna)
    const circ = (cu, cy, r, cut) => { const P = []; for (let a = 0; a < 6.283; a += .1) P.push([Math.min(cu + Math.cos(a) * r, cut), cy + Math.sin(a) * r]); return P; };
    sidePoly(circ(-1.82, .74, .27, -1.3), M.green); sidePoly(circ(-1.70, .80, .22, -1.3), M.paint); // the swoosh: a crescent on the rear quarter
    const yb = (u) => 0.50 + 0.07 * Math.sin(u * 1.9 + 0.4);
    band(yb, .072, -2.3, 1.5, M.green); band((u) => yb(u) + .112, .026, -2.3, 1.5, M.red); // the ribbon and the red line over it
    const f = l1 - 1.95, xe = (u) => 0.50 - (u - f - 0.9) * 0.20; // the bonnet panel narrowing to the front, outlined in red
    for (const [w, col] of [[.03, M.red], [-.03, M.green]]) { const P = []; for (let u = hoodRear; u <= l1 + .1; u += .02) P.push([u, xe(u) + w]); for (let u = l1 + .1; u >= hoodRear; u -= .02) P.push([u, -(xe(u) + w)]); topPoly(P, col); }
    endBand(true, 0, .36, M.green); // green lower nose
  } else if (M.art === 'cub') { // the old Cub's shapes (carmesh.js LIVERY.cub): white roof, two white bonnet stripes, black round the wheel arches
    topPoly([[l0 - .1, -1.2], [H.ws[0] + .02, -1.2], [H.ws[0] + .02, 1.2], [l0 - .1, 1.2]], M.white); // (the top picture behind the windscreen = the roof)
    for (const sx of [-1, 1]) topPoly([[hoodRear - .05, sx * .17 - .055], [l1 + .1, sx * .17 - .055], [l1 + .1, sx * .17 + .055], [hoodRear - .05, sx * .17 + .055]], M.white);
    const circ = (cu, cy, r) => { const P = []; for (let a = 0; a < 6.283; a += .08) P.push([cu + Math.cos(a) * r, cy + Math.sin(a) * r]); return P; };
    for (const ax of [1.1, -1.5]) sidePoly(circ(ax, .31, .47), M.black);
  } else if (M.art === 'sapphire') { // the old Sapphire's crescents (carmesh.js LIVERY.sapphire): two circles, the second one cut out of the first
    const circ = (cu, cy, r, sx = 1) => { const P = []; for (let a = 0; a < 6.283; a += .08) P.push([cu + Math.cos(a) * r * sx, cy + Math.sin(a) * r]); return P; };
    sidePoly(circ(-0.80, .64, .27), M.yellow); sidePoly(circ(-0.71, .64, .245), M.paint); // on the rear door
    g.save(); g.beginPath(); for (const right of [true, false]) g.rect(Math.min(sideX(right, -1.6), sideX(right, l0 - .2)), 0, Math.abs(sideX(right, -1.6) - sideX(right, l0 - .2)), LV.topY); g.clip();
    sidePoly(circ(-1.92, .74, .15), M.yellow); sidePoly(circ(-1.86, .74, .125), M.paint); g.restore(); // on the rear quarter (behind lon -1.6 only)
    topPoly(circ(1.30, 0, .46, 1 / .9), M.yellow); topPoly(circ(1.40, 0, .39, 1 / .9), M.paint); // on the bonnet
    g.fillStyle = M.paint; g.fillRect(topX(l0 - .2), LV.topY, topX(hoodRear) - topX(l0 - .2), LV.topH); // (only the bonnet: the roof and boot stay plain)
    const eX = (x) => W / 2 + (x / LV.xw * 0.25 + 0.25) * W, eY = (y) => LV.endY + (LV.yTop - y) / (LV.yTop - LV.yBot) * LV.endH; // the rear face picture
    for (const [cy, r, col] of [[.78, .2, M.yellow], [.71, .17, M.paint]]) { g.fillStyle = col; g.beginPath(); g.ellipse(eX(0), eY(cy), r / LV.xw * 0.25 * W, r / (LV.yTop - LV.yBot) * LV.endH, 0, 0, 6.283); g.fill(); }
    g.fillStyle = M.paint; g.fillRect(W / 2, eY(.55), W / 2, LV.endH); // (the arc only above 0.55 m)
  } else if (M.art === 'solar') { // the old Solar's shapes (carmesh.js LIVERY.solar)
    const yT = H.belt + .015, uc = (y) => -0.30 - (y - 0.62), dg = (off, hw, col) => sidePoly([[uc(0) + off - hw, 0], [uc(yT) + off - hw, yT], [uc(yT) + off + hw, yT], [uc(0) + off + hw, 0]], col);
    dg(0, .115, M.grey); dg(.19, .022, M.red); // grey diagonal (leaning back) with a red line in front of it
    sidePoly([[l0 - .1, 0], [l1 + .1, 0], [l1 + .1, .44], [l0 - .1, .44]], M.yellow); endBand(true, 0, .44, M.yellow); endBand(false, 0, .44, M.yellow); // lower body all round
    sidePoly([[l0 - .1, .62], [-1.2, .62], [-1.2, .70], [l0 - .1, .70]], M.yellow); // band over the rear flares
    const f = l1 - 1.95; topPoly([[1.62 + f, -1.2], [l1 + .1, -1.2], [l1 + .1, 1.2], [1.62 + f, 1.2]], M.yellow); // the nose
  }
  // 2. stickers on the sides: door number board + sponsor under it (front doors: they open and fall off with them), rear quarter, front wing
  // text centred at (x, y); a '\n' in it = two lines, each a little over half the size (the font's size is the first number in `font`)
  const txt = (s, x, y, w, font, col, rot) => {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = s.split('\n'), px0 = +font.match(/(\d+)px/)[1], pxL = L.length > 1 ? Math.round(px0 * 0.56) : px0; g.font = font.replace(/\d+px/, pxL + 'px');
    L.forEach((t, k) => { const fw = g.measureText(t).width; if (fw > w) { g.save(); g.scale(w / fw, 1); g.fillText(t, 0, (k - (L.length - 1) / 2) * pxL * 1.08); g.restore(); } else g.fillText(t, 0, (k - (L.length - 1) / 2) * pxL * 1.08); });
    g.restore(); };
  const px = W / L; // canvas pixels per metre along the car
  // (step 77) the helpers of the small print: ink on this paint, the team colour of the pinstripe, the crew's names, the Estonian flag
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255; };
  const darkPaint = lum(M.paint) < .45, ink = darkPaint ? '#f4f4ef' : '#141416', pin = M.band !== M.paint ? M.band : (M.yellow || M.red || '#c8102e');
  let crewName = 'A. TOOMSALU'; try { const d = (localStorage.getItem('rally_driver') || '').trim(); if (d) { const p = d.split(/\s+/); crewName = (p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : d).toUpperCase(); } } catch (e) { /* no storage */ }
  const flagEE = (x, y, w, h) => { for (const [k, col] of [[0, '#0072ce'], [1, '#111111'], [2, '#ffffff']]) { g.fillStyle = col; g.fillRect(x, y + k * h / 3, w, h / 3 + .5); } g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = .6; g.strokeRect(x, y, w, h); };
  for (const right of [true, false]) {
    const uD = (H.door[0] + H.door[1]) / 2 + .02 + (M.boardDU || 0), yD = H.belt - .21, bw = .56 * px, bh = .28 * (LV.sideH / (LV.yTop - LV.yBot));
    const x = sideX(right, uD), y = sideY(right, yD);
    g.fillStyle = '#f6f5ef'; rr(x - bw / 2, y - bh / 2, bw, bh, 10); g.fill(); g.strokeStyle = '#1a1a1c'; g.lineWidth = 3; g.stroke(); // (outlined: white board on a white car)
    g.fillStyle = M.band; g.fillRect(x - bw / 2, y - bh / 2, bw, bh * .24);
    txt('SAUGA RALLY 2026', x, y - bh / 2 + bh * .12, bw * .9, `bold ${Math.round(bh * .17)}px Arial`, '#fff');
    txt(M.number, x, y + bh * .12, bw * .9, `bold ${Math.round(bh * .66)}px "Arial Black", Arial`, '#111');
    const sp = (S, lon, yy, w, h) => { if (!S) return; const sx = sideX(right, lon), sy = sideY(right, yy), ww = w * px, hh = h * (LV.sideH / (LV.yTop - LV.yBot));
      if (S[1]) { g.fillStyle = S[1]; rr(sx - ww / 2, sy - hh / 2, ww, hh, 6); g.fill(); g.strokeStyle = S[2]; g.globalAlpha = .55; g.lineWidth = Math.max(1, hh * .05); rr(sx - ww / 2 + hh * .1, sy - hh / 2 + hh * .1, ww - hh * .2, hh * .8, 4); g.stroke(); g.globalAlpha = 1; }
      drawLogo(g, S[0], sx - ww / 2 + hh * .14, sy - hh / 2 + hh * .08, ww - hh * .28, hh * .84, S[2], { italic: S[3], ac: S[1] || M.paint }); }; // (step 77: the company's emblem beside its name)
    sp(M.sponsors.door, uD, yD - .26, .8, .16);           // the main sponsor, big, under the number board
    sp(M.sponsors.rear, -1.5 - .32 + (M.rearDU || 0), H.belt - .1, .66, .12);   // rear quarter, above the rear arch (axle at lon -1.5)
    sp(M.sponsors.wing, 1.1 - .25, H.belt - .1, .46, .1);  // front wing, between the door and the front arch (axle at lon 1.1)
    // (the skirt sponsor is in the contingency row since step 77)
    const mb = mirrorBox(id, right ? 'R' : 'L');
    if (mb && M.sponsors.mirror && mb[2] > .06) sp(M.sponsors.mirror, mb[0], mb[1], mb[2] * .8, mb[3] * .35); // small, on the mirror's outer face
    // (step 77, Ats: 'real cars have many more details on the body') the small print a real rally car carries
    const mx = (lon, yy, w, h, fn) => { const sx = sideX(right, lon), sy = sideY(right, yy), ww = w * px, hh = h * (LV.sideH / (LV.yTop - LV.yBot)); fn(sx - ww / 2, sy - hh / 2, ww, hh); };
    // the crew's names behind the front door (driver above, co-driver under), each with the flag and the blood group
    const rf = -1.5 - .32 + (M.rearDU || 0) + .35, nw = Math.min(.46, H.door[0] - rf - .06), nu = H.door[0] - .03 - nw / 2; // (between the door's rear edge and the rear-quarter sponsor)
    mx(nu, H.belt - .085, nw, .1, (x, y, w, h) => {
      for (const [k, nm, bg] of [[0, crewName, '0+'], [1, 'R. KASK', 'A+']]) { const yy = y + k * h * .52, fh = h * .44;
        flagEE(x, yy + fh * .1, fh * 1.4, fh * .8); g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `bold ${Math.round(fh * .9)}px Arial`;
        const t = nm + '  ' + bg, tw = g.measureText(t).width, s2 = Math.min(1, (w - fh * 1.7) / tw); g.save(); g.translate(x + fh * 1.7, yy + fh * .52); g.scale(s2, 1); g.fillText(t, 0, 0); g.restore(); } });
    // the safety stickers under the names: the electrical cut-off (a red spark in a blue-edged triangle) and the extinguisher (E)
    mx(nu + nw / 2 - .1, H.belt - .2, .16, .075, (x, y, w, h) => {
      const t = h; g.fillStyle = '#1f4fb4'; g.beginPath(); g.moveTo(x + t * .5, y); g.lineTo(x + t, y + t); g.lineTo(x, y + t); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + t * .5, y + t * .2); g.lineTo(x + t * .84, y + t * .88); g.lineTo(x + t * .16, y + t * .88); g.closePath(); g.fill();
      g.fillStyle = '#d0141c'; g.beginPath(); g.moveTo(x + t * .56, y + t * .3); g.lineTo(x + t * .4, y + t * .62); g.lineTo(x + t * .52, y + t * .6); g.lineTo(x + t * .44, y + t * .84); g.lineTo(x + t * .62, y + t * .52); g.lineTo(x + t * .5, y + t * .54); g.closePath(); g.fill();
      const ex = x + w - t * .55; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex, y + t / 2, t * .5, 0, 6.283); g.fill(); g.fillStyle = '#d0141c'; g.beginPath(); g.arc(ex, y + t / 2, t * .42, 0, 6.283); g.fill();
      g.fillStyle = '#ffffff'; g.font = `900 ${Math.round(t * .62)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E', ex, y + t * .54); });
    // the contingency row: the small technical sponsors in a strip along the sill between the wheels
    mx(-0.2 + (M.skirtDU || 0), Math.max(.29, H.belt - .62), 1.5, .07, (x, y, w, h) => {
      g.fillStyle = darkPaint ? 'rgba(255,255,255,.14)' : 'rgba(10,10,12,.82)'; g.fillRect(x, y, w, h);
      const names = ['TOHVRI TYRES', 'PÕHJA PIDURID', M.sponsors.skirt ? M.sponsors.skirt[0] : 'NORDGRAVEL', 'KÕVA VEDRU', 'SAUGA MOTORSPORT'], cw = w / names.length;
      names.forEach((n, k) => drawLogo(g, n, x + k * cw + cw * .06, y + h * .12, cw * .88, h * .76, '#f4f4ef', { ac: '#141414' })); });
    // tow-strap arrows at both ends (yellow, 'TOW'), on the bumpers' corners
    for (const [lon, dir] of [[l1 - .16, 1], [l0 + .16, -1]]) mx(lon, .4, .16, .05, (x, y, w, h) => {
      const fwd = (right ? 1 : -1) * dir; g.fillStyle = '#f2c230'; g.beginPath(); const tip = fwd > 0 ? x + w : x, bk = fwd > 0 ? x : x + w; g.moveTo(bk, y + h * .2); g.lineTo(tip - fwd * h * .7, y + h * .2); g.lineTo(tip - fwd * h * .7, y); g.lineTo(tip, y + h / 2); g.lineTo(tip - fwd * h * .7, y + h); g.lineTo(tip - fwd * h * .7, y + h * .8); g.lineTo(bk, y + h * .8); g.closePath(); g.fill();
      g.fillStyle = '#141414'; g.font = `900 ${Math.round(h * .5)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TOW', x + w / 2 - fwd * h * .3, y + h * .52); });
    // a thin pinstripe along the belt line in the team colour
    { const y0 = sideY(right, H.belt - .02); g.fillStyle = pin; g.fillRect(Math.min(sideX(right, l0 + .25), sideX(right, l1 - .35)), y0, Math.abs(sideX(right, l1 - .35) - sideX(right, l0 + .25)), 2.2); }
  }
  // 3. top: the bonnet sticker; the sun strip over the windscreen (drawn on the
  // glass by the glass shader from this same picture)
  if (M.sponsors.bonnet) { // the main sponsor across the bonnet (on a panel of its colour when it has one)
    const S = M.sponsors.bonnet, two = S[0].includes('\n'), x = topX(M.bonnetU || hoodRear + .5), y = topY(0), h = (two ? .24 : .15) * px, bw = topY(.4) - topY(-.4);
    if (S[1]) { g.save(); g.translate(x, y); g.fillStyle = S[1]; rr(-h * .62, -bw / 2 - 6, h * 1.24, bw + 12, 8); g.fill(); g.restore(); }
    txt(S[0], x, y, bw * .94, `${S[3] ? 'italic ' : ''}bold ${Math.round(h * .8)}px "Arial Black", Arial`, S[2], -Math.PI / 2); } // (reads from in front of the car)
  { const [w0] = H.ws, x0 = topX(w0 - .02), x1 = topX(w0 + .13); g.fillStyle = M.sunBg || M.band; g.fillRect(x0, LV.topY, x1 - x0, LV.topH);
    txt(M.sun, (x0 + x1) / 2, topY(0), (topY(.5) - topY(-.5)), `bold ${Math.round((x1 - x0) * .62)}px "Arial Black", Arial`, M.sunFg || '#fff', -Math.PI / 2); }
  // (step 77) 3b. the ROOF NUMBER (for the helicopter: reads from behind, the chase camera sees it), the RALLY PLATE at the front of the
  // bonnet (reads from in front) with the bonnet pins beside it, and the rally plate on the tail
  { const cu = H.ws[0] - (M.roofDU || .62), x = topX(cu), y = topY(0), pw = .5 * px, ph = topY(.3) - topY(-.3);
    g.save(); g.translate(x, y); g.fillStyle = '#f6f5ef'; rr(-pw / 2, -ph / 2, pw, ph, 10); g.fill(); g.strokeStyle = '#151517'; g.lineWidth = 3; g.stroke();
    g.fillStyle = M.band; g.fillRect(-pw / 2 + 4, -ph / 2 + 4, pw * .16, ph - 8); g.restore();
    txt(M.number, x + pw * .07, y, ph * .82, `bold ${Math.round(pw * .7)}px "Arial Black", Arial`, '#111', Math.PI / 2);
    txt('SAUGA RALLY', x - pw * .38, y, ph * .86, `bold ${Math.round(pw * .1)}px Arial`, '#fff', Math.PI / 2); }
  { const hd = decode(id).hood; let hf = -9; if (hd) for (let i = 2; i < hd.pos.length; i += 3) hf = Math.max(hf, -hd.pos[i]); if (hf < 0) hf = l1 - .3;
    const x = topX(hf - .13), y = topY(0), pl = .16 * px, pw = topY(.24) - topY(-.24);
    g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); g.fillStyle = '#f6f5ef'; rr(-pw / 2, -pl / 2, pw, pl, 6); g.fill(); g.strokeStyle = '#151517'; g.lineWidth = 2; g.stroke();
    g.fillStyle = M.band; g.fillRect(-pw / 2 + 3, -pl / 2 + 3, pw - 6, pl * .3); g.fillStyle = '#fff'; g.font = `bold ${Math.round(pl * .22)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SAUGA RALLY 2026', 0, -pl / 2 + 3 + pl * .15);
    g.fillStyle = '#111'; g.font = `900 ${Math.round(pl * .55)}px "Arial Black", Arial`; g.fillText(M.number, 0, pl * .17); g.restore();
    for (const sx of [-1, 1]) { const px2 = topX(hf - .1), py2 = topY(sx * .52); g.fillStyle = '#26272a'; g.beginPath(); g.arc(px2, py2, 6, 0, 6.283); g.fill(); g.fillStyle = '#b8bcc2'; g.beginPath(); g.arc(px2, py2, 4, 0, 6.283); g.fill(); g.strokeStyle = '#26272a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px2, py2); g.lineTo(px2 - 14, py2 + sx * 6); g.stroke(); } } // (the bonnet pins and their clip cables)
  { const eX = (x) => W / 2 + (x / LV.xw * 0.25 + 0.25) * W, eY = (y) => LV.endY + (LV.yTop - y) / (LV.yTop - LV.yBot) * LV.endH, y0 = M.plateY || .5;
    const x0 = eX(-.24), x1 = eX(.24), ya = eY(y0 + .07), yb = eY(y0 - .07); g.fillStyle = '#f6f5ef'; rr(x0, ya, x1 - x0, yb - ya, 4); g.fill(); g.strokeStyle = '#151517'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = M.band; g.fillRect(x0 + 2, ya + 2, x1 - x0 - 4, (yb - ya) * .3); txt('SAUGA RALLY 2026', (x0 + x1) / 2, ya + (yb - ya) * .17, (x1 - x0) * .9, `bold ${Math.round((yb - ya) * .24)}px Arial`, '#fff');
    txt(M.number, (x0 + x1) / 2, ya + (yb - ya) * .65, (x1 - x0) * .5, `900 ${Math.round((yb - ya) * .58)}px "Arial Black", Arial`, '#111'); }
  // (5 Dec, step 88, Ats chose them) 3c. ESTONIAN REGISTRATION PLATES, front and rear bumper: white, the blue EU strip with the ring of stars
  // and EST, the car's own personalised plate (M.reg). The front picture is seen from in front, so its letters are drawn mirrored.
  if (M.reg) for (const front of [true, false]) {
    const eX = (x) => (front ? 0 : W / 2) + (x / LV.xw * 0.25 + 0.25) * W, eY = (y) => LV.endY + (LV.yTop - y) / (LV.yTop - LV.yBot) * LV.endH;
    const y0 = front ? (M.fRegY || .36) : (M.rRegY || (M.plateY || .5) - .2), x0 = eX(-REG.w), x1 = eX(REG.w), ya = eY(y0 + REG.h), yb = eY(y0 - REG.h), w = x1 - x0, h = yb - ya;
    g.save(); g.translate((x0 + x1) / 2, (ya + yb) / 2); if (front) g.scale(-1, 1);
    g.fillStyle = '#f7f7f2'; rr(-w / 2, -h / 2, w, h, 3); g.fill(); g.strokeStyle = '#151517'; g.lineWidth = 1.5; g.stroke();
    const bw = w * .1; g.fillStyle = '#1b3f9c'; g.fillRect(-w / 2 + 1.5, -h / 2 + 1.5, bw, h - 3);
    g.fillStyle = '#f2c400'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.arc(-w / 2 + 1.5 + bw / 2 + Math.cos(a) * bw * .26, -h / 2 + h * .32 + Math.sin(a) * bw * .26, Math.max(.6, bw * .045), 0, 6.283); g.fill(); }
    g.fillStyle = '#fff'; g.font = `bold ${Math.max(5, Math.round(h * .26))}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EST', -w / 2 + 1.5 + bw / 2, h * .28);
    const t = M.reg, fs = Math.round(h * .84); g.fillStyle = '#111'; g.font = `900 ${fs}px "Arial Black", Arial`; const tw = g.measureText(t).width, room = w - bw - 8, sx = Math.min(1, room / Math.max(1, tw));
    g.save(); g.translate(bw / 2 + 1, h * .05); g.scale(sx, 1); g.fillText(t, 0, 0); g.strokeStyle = '#111'; g.lineWidth = Math.max(1, fs * .07); g.lineJoin = 'round'; g.strokeText(t, 0, 0); g.restore(); g.restore(); // (a stroke: heavy letters that read from the chase camera)
  }
  // 4. the strip across the top of the rear window (the glass shader draws it from the rear picture, inside rwBounds)
  const RW = rwBounds(id);
  if (RW && M.sponsors.rw) { const S = M.sponsors.rw, eX = (x) => W / 2 + (x / LV.xw * 0.25 + 0.25) * W, eY = (y) => LV.endY + (LV.yTop - y) / (LV.yTop - LV.yBot) * LV.endH;
    const x0 = eX(-RW[2]), x1 = eX(RW[2]), y0 = eY(RW[1]), y1 = eY(RW[0]);
    g.fillStyle = M.paint; g.fillRect(x0, y0, x1 - x0, y1 - y0); // (the glass behind the letters: see-through tint; drawn as the body colour band)
    g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    txt(S[0], (x0 + x1) / 2, (y0 + y1) / 2 + 1, (x1 - x0) * .9, `bold ${Math.round((y1 - y0) * .8)}px "Arial Black", Arial`, S[1]); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// a mirror's outer face from its vertices (rest coordinates): [lon centre, y centre, length, height], or null
const MIRB = {};
function mirrorBox(id, sd) {
  const k = id + sd; if (k in MIRB) return MIRB[k];
  const d = decode(id)['mirror' + sd]; if (!d) return (MIRB[k] = null);
  let ax = 0; for (let i = 0; i < d.pos.length; i += 3) ax = Math.max(ax, Math.abs(d.pos[i]));
  let u0 = 1e9, u1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < d.pos.length; i += 3) if (Math.abs(d.pos[i]) > ax - .05 && d.k[i / 3] === 0) { const u = -d.pos[i + 2], y = d.pos[i + 1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return (MIRB[k] = u1 > u0 ? [(u0 + u1) / 2, (y0 + y1) / 2, u1 - u0, y1 - y0] : null);
}
// the rear window's sticker strip: [y bottom, y top, half width] in rest coordinates (from the glass of kind 12), or null
const RWB = {};
function rwBounds(id) {
  if (id in RWB) return RWB[id];
  const D = decode(id); let y0 = 1e9, y1 = -1e9;
  for (const nm in D) { const d = D[nm]; for (let i = 0; i < d.k.length; i++) if (d.k[i] === 12) { const y = d.pos[i * 3 + 1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (!(y1 > y0 + .12)) return (RWB[id] = null);
  const top = y1 - .02, bot = top - Math.min(.075, (y1 - y0) * .3); let xh = 0;
  for (const nm in D) { const d = D[nm]; for (let i = 0; i < d.k.length; i++) if (d.k[i] === 12 && d.pos[i * 3 + 1] > bot - .02) xh = Math.max(xh, Math.abs(d.pos[i * 3])); }
  return (RWB[id] = [bot, top, xh * .8]);
}

const MUD = `float mudN = 0.5 + 0.3 * sin(vRP.x * 9.0 + vRP.z * 7.0) * sin(vRP.y * 13.0 - vRP.z * 5.0) + 0.2 * sin(vRP.z * 23.0 + vRP.y * 17.0);
float mudK = clamp(clamp((0.82 - vRP.y) * 1.8, 0.0, 1.0) * uDirt * 2.6 * (0.7 + 0.6 * mudN), 0.0, 1.0) * step(vK, 1.5);
mudK = max(mudK, uDirt * 0.14 * step(vK, 1.5) * (0.6 + 0.4 * mudN)); // a film of dust over the whole car`;
function bodyMaterial(id, uni) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: atlasTex(id), roughness: .3, metalness: .1, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.15, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aRest; attribute vec3 aRestN; attribute float aK; attribute vec2 aRM; attribute float aBrk; uniform vec4 uBrkA, uBrkB; varying vec3 vRP; varying vec3 vRN; varying float vK; varying vec2 vRM;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = aRest; vRN = aRestN; vK = aK; vRM = aRM;\n{ float bc = aBrk, bs = bc < 0.5 ? 0.0 : bc < 1.5 ? uBrkA.x : bc < 2.5 ? uBrkA.y : bc < 3.5 ? uBrkA.z : bc < 4.5 ? uBrkA.w : bc < 5.5 ? uBrkB.x : bc < 6.5 ? uBrkB.y : bc < 7.5 ? uBrkB.z : uBrkB.w; if (bs > 1.5) transformed = vec3(0.0); } // (step 63: broken off: folded to a point)');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRP; varying vec3 vRN; varying float vK; varying vec2 vRM;
uniform sampler2D liveryMap, trimMask; uniform vec4 uLv; uniform vec4 uLv2; uniform vec4 uTrimTile; uniform float uDirt, uHeadOn, uDRL, uTail, uBrake, uHL, uHR;`)
      .replace('#include <map_fragment>', `
vec4 atl = texture2D(map, vMapUv);
if (vK > 7.5 && vK < 8.5 && texture2D(trimMask, (vMapUv - uTrimTile.xy) / uTrimTile.zw).r < 0.5) discard; // see-through trim decals (Sanremo)
// livery: projected from the rest position (side / top / front-rear), blended by the rest normal
vec3 lN = normalize(vRN); float lon = -vRP.z, L = uLv.y - uLv.x;
float sv = clamp((uLv.z - vRP.y) / (uLv.z - uLv.w), 0.0, 1.0);
vec3 cS = texture2D(liveryMap, vec2((vRP.x > 0.0 ? lon - uLv.x : uLv.y - lon) / L, (vRP.x > 0.0 ? 0.0 : uLv2.x) + sv * uLv2.x)).rgb;
vec3 cT = texture2D(liveryMap, vec2((lon - uLv.x) / L, uLv2.y + clamp(vRP.x / uLv2.w * 0.5 + 0.5, 0.0, 1.0) * uLv2.z)).rgb;
vec3 cE = texture2D(liveryMap, vec2(clamp(vRP.x / uLv2.w * 0.25 + 0.25, 0.0, 0.5) + (lN.z > 0.0 ? 0.5 : 0.0), uLv2.y + uLv2.z + sv * (1.0 - uLv2.y - uLv2.z))).rgb;
vec3 lw = pow(abs(lN), vec3(4.0)); float nyT = clamp((lN.y - 0.3) / 0.7, 0.0, 1.0); // (the top picture only where a surface faces clearly up: sloped flanks keep the side picture)
float wT = pow(nyT, 4.0), wS = lw.x + (lN.y > 0.0 ? 0.0 : lw.y) + (lN.y > 0.0 ? lw.y - wT : 0.0);
vec3 liv = (cS * wS + cT * wT + cE * lw.z) / max(wS + wT + lw.z, 1e-4);
float isPaint = 1.0 - step(0.5, vK);
diffuseColor.rgb *= mix(atl.rgb, liv, isPaint);
${MUD}
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.085, 0.058), mudK * 0.92);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(mix(vRM.x, roughnessFactor, isPaint), 0.93, mudK);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = mix(mix(vRM.y, metalnessFactor, isPaint), 0.0, mudK);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float head = (step(2.5, vK) - step(3.5, vK)) * (vRP.x < 0.0 ? step(uHL, 0.5) : step(uHR, 0.5));
  float pod = step(6.5, vK) - step(7.5, vK), tail = step(3.5, vK) - step(4.5, vK);
  float lum = max(atl.r, max(atl.g, atl.b)), red = clamp((atl.r - max(atl.g, atl.b)) * 3.0, 0.0, 1.0);
  totalEmissiveRadiance += atl.rgb * smoothstep(0.35, 0.9, lum) * head * (uHeadOn * 0.9 + uDRL * 0.12);
  totalEmissiveRadiance += vec3(1.0, 0.95, 0.85) * pod * (uHeadOn * 1.2 + 0.25);
  totalEmissiveRadiance += vec3(1.0, 0.05, 0.03) * red * tail * (uTail * 1.4 + uBrake * 2.4) * (1.0 - mudK * 0.6); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= isPaint * (1.0 - mudK);
#endif`);
  };
  m.customProgramCacheKey = () => 'glbBody2';
  return m;
}
function glassMaterial(id, uni) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: atlasTex(id), roughness: .05, metalness: 0, transparent: true, opacity: .8, envMapIntensity: 1.3, side: THREE.DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; attribute vec3 aRest; attribute float aBrk; uniform vec4 uBrkA, uBrkB; varying float vK; varying vec3 vRP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vRP = aRest;\n{ float bc = aBrk, bs = bc < 0.5 ? 0.0 : bc < 1.5 ? uBrkA.x : bc < 2.5 ? uBrkA.y : bc < 3.5 ? uBrkA.z : bc < 4.5 ? uBrkA.w : bc < 5.5 ? uBrkB.x : bc < 6.5 ? uBrkB.y : bc < 7.5 ? uBrkB.z : uBrkB.w; if (bs > 1.5) transformed = vec3(0.0); } // (step 63: broken off: folded to a point)');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vK; varying vec3 vRP; uniform sampler2D liveryMap; uniform vec4 uLv; uniform vec4 uLv2; uniform vec2 uSun; uniform vec3 uRW; uniform float uGlassF, uGlassR, uTail, uBrake, uHeadOn, uHL, uHR; uniform vec2 uWin; uniform vec3 uGlY; uniform vec4 uBrkA;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
// (step 63) the side windows break too (per side), and the lamp lenses crack with their lamp; a window broken out keeps a jagged
// rim of glass along its bottom edge (the belt line for the side windows, the lowest glass for the screens)
float gS = (vK > 10.5 && vK < 11.5) ? uGlassF : (vK > 11.5 && vK < 12.5) ? uGlassR : (vK > 9.5 && vK < 10.5) ? (vRP.x < 0.0 ? uWin.x : uWin.y)
  : (vK > 12.5 && vK < 13.5) ? (vRP.x < 0.0 ? uBrkA.z : uBrkA.w) : (vK > 13.5) ? (vRP.x < 0.0 ? uHL : uHR) : 0.0;
if (gS > 1.5) { float y0 = vK < 10.5 ? uGlY.x : vK < 11.5 ? uGlY.y + 0.02 : vK < 12.5 ? uGlY.z : -99.0;
  float jt = (vRP.x + vRP.z) * 13.0, jh = mix(gHash(vec2(floor(jt), vK)), gHash(vec2(floor(jt) + 1.0, vK)), fract(jt));
  if (vRP.y > y0 + 0.01 + 0.075 * jh) discard; }
float lon = -vRP.z;
if (vK > 10.5 && vK < 11.5 && lon > uSun.x && lon < uSun.y) { // the sun strip, from the livery's top picture
  diffuseColor = vec4(texture2D(liveryMap, vec2((lon - uLv.x) / (uLv.y - uLv.x), uLv2.y + clamp(vRP.x / uLv2.w * 0.5 + 0.5, 0.0, 1.0) * uLv2.z)).rgb, 1.0); }
if (vK > 11.5 && vK < 12.5 && vRP.y > uRW.x && vRP.y < uRW.y && abs(vRP.x) < uRW.z) { // the sticker strip across the top of the rear window
  vec3 c = texture2D(liveryMap, vec2(clamp(vRP.x / uLv2.w * 0.25 + 0.25, 0.0, 0.5) + 0.5, uLv2.y + uLv2.z + (uLv.z - vRP.y) / (uLv.z - uLv.w) * (1.0 - uLv2.y - uLv2.z))).rgb;
  diffuseColor = vec4(c, 0.96); }
if (gS > 0.5) { // (step 63) cracked: crazed safety glass (the edges of small cells, finer on a lamp lens) under a light frosting
  vec2 gp = (vK < 10.5 ? vec2(vRP.z, vRP.y) : vec2(vRP.x, vRP.y - vRP.z * 0.6)) * (vK > 12.5 ? 38.0 : 15.0);
  vec2 gc = floor(gp), gf = fract(gp); float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), hp = vec2(gHash(gc + o), gHash(gc + o + 17.31));
    float dd = length(o + hp - gf); if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd; }
  float edge = 1.0 - smoothstep(0.015, 0.06, d2 - d1);
  diffuseColor = mix(diffuseColor, vec4(0.82, 0.85, 0.88, 0.92), (edge * 0.75 + 0.08) * (vK > 12.5 ? 0.45 : 1.0)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vK > 13.5) totalEmissiveRadiance += vec3(1.0, 0.97, 0.9) * uHeadOn * 0.08; // head lamp lens
else if (vK > 12.5) { float red = clamp((diffuseColor.r - max(diffuseColor.g, diffuseColor.b)) * 3.0, 0.0, 1.0); totalEmissiveRadiance += vec3(1.0, 0.05, 0.03) * red * (uTail * 0.9 + uBrake * 1.8); }`);
  };
  m.customProgramCacheKey = () => 'glbGlass4';
  return m;
}

export const glbSuit = (id) => (MODELS[id] ? new THREE.Color(MODELS[id].suit || MODELS[id].band).getHex() : 0xc8102e); // (step 30: the crew's suit colour)
// (19 Dec, step 90) THE GHOST CAR's shape (ghost.js): the whole model car in ONE geometry (one draw call): the shell, the glass, the
// bonnet, bumpers, doors, mirrors and the four wheels where they stand at rest, positions and normals only, in the car's own frame (the
// centre of mass at 0, as createGlbCarMesh's root). wheels: the car's wheels [{ lat, lon }]; hy: the wheel centres' height below it.
export function ghostGeometry(id, wheels, hy) {
  const M = MODELS[id], H = M.data.H, D = decode(id), BG = breakGroups(id), by = -0.55 - (M.drop || 0), WN = ['FL', 'FR', 'RL', 'RR'], list = [];
  for (const d of [BG.body, BG.body_glass]) list.push([d, 0, by, 0, false]);
  for (const nm of ['hood', 'bumperF', 'bumperR', 'trunk', 'doorL', 'doorR', 'doorL_glass', 'doorR_glass', 'mirrorL', 'mirrorR']) if (D[nm]) list.push([D[nm], 0, by, 0, false]);
  wheels.forEach((w, n) => {
    const sx = n % 2 === 0 ? -1 : 1, rear = n >= 2 && D.tyreR, ox = w.lat + sx * (Math.abs(H.wheelX[WN[n]]) - 0.75), oy = hy + (rear ? H.rearDY : 0);
    for (const d of rear ? [D.tyreR, D.rimR] : [D.tyre, D.rim]) list.push([d, ox, oy, -w.lon, sx < 0]);
  });
  let nv = 0, ni = 0; for (const [d] of list) { nv += d.pos.length / 3; ni += d.idx.length; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), idx = new Uint32Array(ni); let v0 = 0, i0 = 0;
  for (const [d, ox, oy, oz, flip] of list) {
    const n = d.pos.length / 3, f = flip ? -1 : 1; // (a left wheel is the right one turned round: x and z flipped)
    for (let i = 0; i < n; i++) { const a = i * 3, b = (v0 + i) * 3; pos[b] = ox + f * d.pos[a]; pos[b + 1] = oy + d.pos[a + 1]; pos[b + 2] = oz + f * d.pos[a + 2]; nrm[b] = f * d.nrm[a]; nrm[b + 1] = d.nrm[a + 1]; nrm[b + 2] = f * d.nrm[a + 2]; }
    for (let i = 0; i < d.idx.length; i++) idx[i0 + i] = v0 + d.idx[i];
    v0 += n; i0 += d.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  return g;
}
export function createGlbCarMesh(opts) {
  const id = opts.body, M = MODELS[id], H = M.data.H, D = decode(id), BG = breakGroups(id);
  const root = new THREE.Group(), body = new THREE.Group(); body.position.y = -0.55 - (M.drop || 0); root.add(body);
  const uni = {
    liveryMap: { value: typeof document !== 'undefined' ? liveryTex(id) : null },
    uLv: { value: new THREE.Vector4(H.lon[0], H.lon[1], LV.yTop, LV.yBot) },
    uLv2: { value: new THREE.Vector4(LV.sideH / LV.W, LV.topY / LV.W, LV.topH / LV.W, LV.xw) },
    uSun: { value: new THREE.Vector2(H.ws[0] - .02, H.ws[0] + .13) },
    uRW: { value: new THREE.Vector3(...(rwBounds(id) || [9, 9, 0])) },
    trimMask: { value: trimMaskTex(id) }, uTrimTile: { value: new THREE.Vector4(...(H.trimTile || [0, 0, 1, 1])) },
    uDirt: { value: 0 }, uHeadOn: { value: 0 }, uDRL: { value: 1.4 }, uTail: { value: .25 }, uBrake: { value: 0 }, uHL: { value: 0 }, uHR: { value: 0 }, uGlassF: { value: 0 }, uGlassR: { value: 0 },
    uBrkA: { value: new THREE.Vector4() }, uBrkB: { value: new THREE.Vector4() }, uWin: { value: new THREE.Vector2() }, uGlY: { value: new THREE.Vector3(...BG.glY) }, // (step 63)
  };
  const paint = bodyMaterial(id, uni), glass = glassMaterial(id, uni);
  let lvHi = false; // (step 77) the car being driven gets its livery at 2048 (sharp small print); the others keep 1024 (memory)
  const setLivery = (hi) => { if (typeof document === 'undefined' || hi === lvHi) return; lvHi = hi; const old = uni.liveryMap.value; uni.liveryMap.value = liveryTex(id, hi ? 2 : 1); if (old) old.dispose(); };
  const deform = [];
  const reg = (g) => (deform.push({ geo: g, rest: new Float32Array(g.attributes.position.array), restN: new Float32Array(g.attributes.normal.array) }), g);
  const mesh = (name, mat, dent = true) => { const d = name === 'body' || name === 'body_glass' ? BG[name] : D[name], m = new THREE.Mesh(dent ? reg(geometry(d)) : geometry(d), mat); m.castShadow = mat === paint; m.receiveShadow = true; return m; };
  const shellM = mesh('body', paint), shellG = mesh('body_glass', glass, false); body.add(shellM, shellG);
  // (step 30) the crew: the driver on the left with his hands on the wheel, the co-driver on the right with the pace notes; helmets in white
  // with the car's colour band, race suits in the team colour. One small mesh (one draw call); they bounce in their seats when cheering.
  const crewU = humanUniforms(), cm = new Mesher({ anim: true }), suit = new THREE.Color(M.suit || M.band).getHex(), hipU = (H.door[0] + H.door[1]) / 2 - 0.2 + (M.crewDU || 0);
  // the seat height: as low as the car's belt line says, and lower still where the roof is low (the Solar), so the helmet clears it
  let roofY = 9; { const bp = D.body.pos; let top = -9; for (let i = 0; i < bp.length; i += 3) if (Math.abs(Math.abs(bp[i]) - (M.crewX || 0.36)) < 0.14 && Math.abs(-bp[i + 2] - (hipU + 0.05)) < 0.18 && bp[i + 1] > top) top = bp[i + 1]; if (top > 0.6) roofY = top; }
  // (step 32) never so low that the legs go through the floor (the seat at least 0.36 m up in body space, the floor pan is about 0.2);
  // under a low roof the crew reclines instead (helmet top about 0.53 x height above the hip when upright)
  const hipY = Math.max(0.36, Math.min(H.belt - (M.crewDY || 0.47), roofY - 0.08 - 0.545 * 1.78)), headRoom = roofY - 0.07 - hipY;
  const recline = (h) => Math.min(0.5, Math.max(0, Math.acos(Math.min(1, Math.max(0, (headRoom - 0.08 * h) / (0.455 * h)))))); if (typeof window !== 'undefined') (window.__crewInfo = window.__crewInfo || {})[opts.body] = { belt: H.belt, roofY, hipY, hipU, wheelY: H.wheelY };
  for (const [sx, pose, h] of [[-1, 'seated-drive', 1.78], [1, 'seated-notes', 1.74]]) {
    human(cm, { x: sx * (M.crewX || 0.36), y: hipY, z: -hipU, face: Math.PI, H: h, b: 1.05, sh: 1, hp: 1, pose, recline: recline(h), hair: 'helmet', anim: false, gloves: 0x1a1a1c, ph: sx,
      cols: { jacket: suit, trousers: suit, skin: 0xe2b392, hair: 0x2e2420, shoes: 0x1a1a1c, hat: sx < 0 ? 0xf2f0ea : (M.helmet2 || 0xf2f0ea) } });
  }
  const crewMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); animateHumans(crewMat, crewU);
  const crew = new THREE.Mesh(cm.build(), crewMat); crew.name = 'crew'; body.add(crew);
  // (step 68, Ats: 'the driver and co-driver ... very pixelated, super low quality inside the car') THE CREW CLOSE UP: the same two people
  // with ~2.5x the sides and round helmets (people.js o.hq), built the first time the replay's onboard shot needs them and shown only then
  // (the driving view keeps the light crew: no cost there)
  let crewHi = null, hqOn = false, wcK = -1;
  function setCrewHQ(v) {
    if (v === hqOn) return; hqOn = v;
    if (v && !crewHi) {
      const ch = new Mesher({ anim: true });
      for (const [sx, pose, h] of [[-1, 'seated-drive', 1.78], [1, 'seated-notes', 1.74]]) human(ch, { x: sx * (M.crewX || 0.36), y: hipY, z: -hipU, face: Math.PI, H: h, b: 1.05, sh: 1, hp: 1, pose, recline: recline(h), hair: 'helmet', anim: false, gloves: 0x1a1a1c, ph: sx, hq: true, band: suit,
        cols: { jacket: suit, trousers: suit, skin: 0xe2b392, hair: 0x2e2420, shoes: 0x1a1a1c, hat: sx < 0 ? 0xf2f0ea : (M.helmet2 || 0xf2f0ea) } });
      crewHi = new THREE.Mesh(ch.build(), crewMat); crewHi.name = 'crewHi'; body.add(crewHi);
    }
    if (crewHi) crewHi.visible = v; crew.visible = !v && wcK < 0;
  }
  // (step 37) THE WHEEL CHANGE at the roadside, shown simply: the crew out of the car at that wheel (the driver crouched at it, the co-driver
  // standing by), the wheel off in the middle of it, a wheel lying on the ground beside them. One small mesh per wheel position, made the first time it is needed (only the one
  // in use is drawn: one draw call while it lasts), the same material as the crew in the car.
  const chg = [null, null, null, null], mkChg = (n) => { // (made on first use: no memory for cars that never change a wheel)
    const sx = n % 2 === 0 ? -1 : 1, lon = n < 2 ? 1.1 : -1.5, fw = n < 2 ? 1 : -1, cg = new Mesher({ anim: true });
    const kit = (hat) => ({ jacket: suit, trousers: suit, skin: 0xe2b392, hair: 0x2e2420, shoes: 0x1a1a1c, hat });
    human(cg, { x: sx * 1.68, y: 0.17, z: -lon, face: -sx * Math.PI / 2, H: 1.78, b: 1.05, sh: 1, hp: 1, pose: 'seated-drive', hair: 'helmet', anim: false, gloves: 0x1a1a1c, ph: 1, cols: kit(0xf2f0ea) });
    human(cg, { x: sx * 1.55, y: 0, z: -lon + fw * 1.05, face: Math.atan2(-sx * 0.9, fw * 0.8), H: 1.74, b: 1.05, sh: 1, hp: 1, pose: 'hips', hair: 'helmet', anim: false, gloves: 0x1a1a1c, ph: 2, cols: kit(M.helmet2 || 0xf2f0ea) });
    const mm = new THREE.Mesh(cg.build(), crewMat); mm.visible = false; mm.castShadow = true; body.add(mm); return mm;
  };
  // hinged parts: a holder at the hinge, the mesh (built in body coordinates) offset back by it; mirrors ride on the doors
  const parts = {};
  const hinge = (nm, extra, parent) => {
    const e = D[nm].e, holder = new THREE.Group(), m = mesh(nm, paint), hp = new THREE.Vector3(...e.holder), pp = parent ? parts[parent].abs : new THREE.Vector3();
    holder.position.copy(hp).sub(pp); m.position.copy(hp).negate(); holder.add(m);
    for (const x of extra || []) { const mm = mesh(x, glass, false); mm.position.copy(m.position); holder.add(mm); }
    (parent ? parts[parent].holder : body).add(holder);
    parts[nm] = { holder, mesh: m, state: 0, rest: holder.position.clone(), abs: hp };
    return parts[nm];
  };
  hinge('hood'); hinge('bumperF').sign = 1; if (D.bumperR) hinge('bumperR').sign = -1; // (Sanremo: the rear bumper is part of the body)
  if (D.trunk) { hinge('trunk'); parts.trunk.tg = false; parts.trunk.drop = false; } // (a model with a boot lid: hinged at its front edge)
  hinge('doorL', ['doorL_glass']).side = -1; hinge('doorR', ['doorR_glass']).side = 1;
  for (const sd of ['L', 'R']) hinge('mirror' + sd, null, D['mirror' + sd].e.parent === 'body' ? null : 'door' + sd); // (Cub: wing mirrors on the body)

  // headlight beams (as on every car: two spot lights, so the light count and the shader programs are the same for all cars)
  const beams = [];
  for (const sx of [-1, 1]) {
    const Lt = new THREE.SpotLight(0xfff4cc, 0, 90, .5, .5, 1.2); Lt.position.set(sx * .6, .68, -(H.lon[1] - .05));
    const tgt = new THREE.Object3D(); tgt.position.set(sx * .36, .3, -30); body.add(Lt, tgt); Lt.target = tgt; beams.push(Lt);
  }

  // wheels: the model's own rim, the game's tyre material (the four rally compounds' tread and band), the model's caliper per wheel
  const tyreMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, envMapIntensity: .6, side: THREE.DoubleSide });
  if (opts.rallyKit) installTyreShader(tyreMat);
  const tyreG = geometry(D.tyre, .35); { const n = tyreG.attributes.position.count, col = new Float32Array(n * 3).fill(.055); tyreG.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const rimG = geometry(D.rim, .35), wheels = [], WN = ['FL', 'FR', 'RL', 'RR'];
  // (Cheetah) bigger rear wheels: their own tyre / rim, the centre raised by H.rearDY so the bigger tyre still meets the ground
  let tyreGR = tyreG, rimGR = rimG; if (D.tyreR) { tyreGR = geometry(D.tyreR, .35); const n = tyreGR.attributes.position.count; tyreGR.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.055), 3)); rimGR = geometry(D.rimR, .35); }
  for (let n = 0; n < 4; n++) {
    const grp = new THREE.Group(), spin = new THREE.Group(), sx = n % 2 === 0 ? -1 : 1, flip = sx < 0 ? Math.PI : 0;
    const rear = n >= 2 && D.tyreR;
    for (const [g, mat] of [[rear ? tyreGR : tyreG, tyreMat], [rear ? rimGR : rimG, paint]]) { const m = new THREE.Mesh(g, mat); m.rotation.y = flip; m.castShadow = true; spin.add(m); }
    spin.position.x = sx * (Math.abs(H.wheelX[WN[n]]) - 0.75); if (rear) spin.position.y = H.rearDY; grp.add(spin);
    if (D['cal' + WN[n]]) { const cal = new THREE.Mesh(geometry(D['cal' + WN[n]], .35), paint); cal.position.x = spin.position.x; cal.position.y = spin.position.y; grp.add(cal); } // (Sanremo: no calipers)
    wheels.push({ group: grp, spin, tyre: spin.children[0] });
  }

  /* ---- damage & animation (as carmesh.js) ---- */
  function hash3(a, b, c) { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); }
  function applyDents(dents) {
    for (const { geo, rest, restN } of deform) {
      const a = geo.attributes.position.array; a.set(rest);
      if (!dents.length) { geo.attributes.normal.array.set(restN); geo.attributes.normal.needsUpdate = true; geo.attributes.position.needsUpdate = true; continue; }
      for (let k = 0; k < a.length; k += 3) {
        let x = a[k], y = a[k + 1], z = a[k + 2]; const lon = -z, lat = x;
        for (const d of dents) {
          const dist = Math.hypot(lon - d.lon, lat - d.lat, (y - d.y) * 1.2); if (dist >= d.radius) continue;
          let f = 1 - dist / d.radius; f *= f; const nn = .7 + .6 * hash3(rest[k] * 23 + d.lon * 9, rest[k + 1] * 19 + d.lat * 5, rest[k + 2] * 29);
          x += -d.nz * d.depth * f * nn; z += d.nx * d.depth * f * nn; y -= .12 * d.depth * f * hash3(rest[k] * 7, rest[k + 1] * 7, d.lon);
        }
        a[k] = x; a[k + 1] = y; a[k + 2] = z;
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    }
  }
  const debris = []; let lastDents = -1;
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1f, roughness: .2, metalness: .8 });
  function sync(A) {
    if (A.dents.length !== lastDents) { applyDents(A.dents); lastDents = A.dents.length; }
    for (const nm in parts) {
      const want = A.parts[nm] || 0, P = parts[nm];
      if (P.state === want) continue; const prev = P.state; P.state = want;
      if (nm === 'glassF' || nm === 'glassR') continue;
      if (want === 0) { P.holder.visible = true; P.holder.rotation.set(0, 0, 0); P.holder.position.copy(P.rest); continue; }
      if (want === 1) {
        if (nm === 'hood') P.holder.rotation.x = .55;
        else if (nm === 'trunk') P.holder.rotation.x = -.45;
        else if (nm.startsWith('door')) P.holder.rotation.y = P.side * .55;
        else if (nm.startsWith('bumper')) { P.holder.rotation.x = nm === 'bumperF' ? .35 : -.35; P.holder.position.y = P.rest.y - .08; }
        else if (nm.startsWith('mirror')) P.holder.rotation.z = nm === 'mirrorL' ? -.5 : .5;
      } else if (want === 2 && prev < 2) {
        const wp = new THREE.Vector3(), wq = new THREE.Quaternion(); P.holder.getWorldPosition(wp); P.holder.getWorldQuaternion(wq);
        P.holder.visible = false;
        const c = P.holder.clone(true); c.visible = true; c.position.copy(wp); c.quaternion.copy(wq); c.scale.set(1, 1, 1);
        debris.push({ mesh: c, name: nm });
      }
    }
    uni.uGlassF.value = A.parts.glassF || 0; uni.uGlassR.value = A.parts.glassR || 0;
    uni.uWin.value.set(A.parts.glassSL || 0, A.parts.glassSR || 0); // (step 63: the side windows)
    for (const [nm, key] of [['lightL', 'uHL'], ['lightR', 'uHR']]) uni[key].value = A.parts[nm] || 0;
    // (step 63) the lamps (head and tail) and the mudflaps: folded away in the shell's shader, a loose copy of each flies off
    for (let c = 0; c < 8; c++) {
      const s = A.parts[BRK_NAMES[c]] || 0, U = c < 4 ? uni.uBrkA.value : uni.uBrkB.value, ax = 'xyzw'[c % 4];
      if (s === 2 && U[ax] < 2) { const m = BG.has[c + 1] ? looseGroup(c + 1) : c < 2 ? shard(c) : null; if (m) debris.push({ mesh: m, name: BRK_NAMES[c] }); }
      U[ax] = s;
    }
  }
  // a broken-off group as it is now (dents and all), in its own small meshes with the car's materials
  // (step 66) THE REPLAY'S ONBOARD CAMERA: between the driver's and the co-driver's helmets, just behind them, looking out through the
  // windscreen: the crew frame the picture and the road is in the middle. That is in front of the cage's main hoop in every car (behind it,
  // the hoop's diagonal runs across the whole picture; tried and dropped), and under the roof. Body coordinates.
  function cabinSpot() {
    crew.geometry.computeBoundingBox(); const back = crew.geometry.boundingBox.max.z, P = BG.body.pos, nv = P.length / 3;
    let hoop = 9; // (the hoop: the first thing behind the crew between the seats, under the roof lining: only its diagonal is there)
    for (let v = 0; v < nv; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (Math.abs(x) < 0.15 && y > hipY + 0.45 && y < roofY - 0.12 && z > back - 0.25 && z < hoop) hoop = z; }
    return [0, Math.min(roofY - 0.13, hipY + 0.68), Math.min(back + 0.04, hoop - 0.06, 0.84 - H.ws[0])]; // (tools/glbcar.py puts the hoop 0.9 m or more behind the windscreen's foot)
  }
  const lp = new THREE.Vector3(), lq = new THREE.Quaternion();
  let groundFn = null; // (step 65: main.js gives the drawn ground under a tyre)
  function looseGroup(code) {
    const g = new THREE.Group();
    for (const sm of [shellM, shellG]) {
      const G = sm.geometry, B = G.attributes.aBrk.array, I = G.index.array, keep = [];
      for (let t = 0; t < I.length; t += 3) if (B[I[t]] === code) keep.push(I[t], I[t + 1], I[t + 2]);
      if (!keep.length) continue;
      const map = new Map(), out = new THREE.BufferGeometry(), at = {};
      for (const nm in G.attributes) at[nm] = [];
      const ix = keep.map((v) => { let n = map.get(v); if (n === undefined) { n = map.size; map.set(v, n); for (const nm in G.attributes) { const A = G.attributes[nm]; for (let j = 0; j < A.itemSize; j++) at[nm].push(nm === 'aBrk' ? 0 : A.array[v * A.itemSize + j]); } } return n; });
      for (const nm in G.attributes) { const A = G.attributes[nm]; out.setAttribute(nm, new THREE.BufferAttribute(new A.array.constructor(at[nm]), A.itemSize, A.normalized)); }
      out.setIndex(ix); out.computeBoundingSphere();
      const m = new THREE.Mesh(out, sm.material); m.castShadow = sm.material === paint; g.add(m);
    }
    body.getWorldPosition(lp); body.getWorldQuaternion(lq); g.position.copy(lp); g.quaternion.copy(lq);
    return g;
  }
  function shard(c) { // (a model without lamp triangles found: the old dark shard)
    const m = new THREE.Mesh(new THREE.BoxGeometry(.22, .08, .05), shardMat);
    const p = new THREE.Vector3(c === 0 ? -.6 : .6, .68, -(H.lon[1] - .05)); body.localToWorld(p); m.position.copy(p); return m;
  }
  // (step 63) where a part is, in the world (the glass flies from there): the windows' and the lamps' centres
  const sp = new THREE.Vector3();
  function spot(nm) { const S = BG.spots[nm]; if (!S) return null; sp.set(S[0], S[1], S[2]); return shellM.localToWorld(sp); }
  // (step 37) a wheel lying on the ground beside a wheel change (the same tyre and rim meshes, axle up)
  const loose = new THREE.Group(); for (const c of wheels[0].spin.children) { const m = new THREE.Mesh(c.geometry, c.material); m.rotation.z = Math.PI / 2; loose.add(m); } loose.visible = false; body.add(loose);
  let offWheel = -1;
  function setWheelChange(k, u) {
    if (k >= 0 && !chg[k]) chg[k] = mkChg(k);
    for (let n = 0; n < 4; n++) if (chg[n]) chg[n].visible = n === k;
    wcK = k; crew.visible = k < 0 && !hqOn; if (crewHi) crewHi.visible = k < 0 && hqOn; loose.visible = k >= 0 && u > 0.1;
    if (k >= 0) { const sx = k % 2 === 0 ? -1 : 1, lon = k < 2 ? 1.1 : -1.5; loose.position.set(sx * 1.25, 0.11, -lon + (k < 2 ? -1.0 : 1.0)); }
    offWheel = k >= 0 && u > 0.18 && u < 0.82 ? k : -1; // (the wheel is off in the middle of it)
  }
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const wEul = new THREE.Euler(0, 0, 0, 'YXZ'), wq = new THREE.Quaternion(), sq = new THREE.Quaternion(), cq = new THREE.Quaternion(), vY = new THREE.Vector3(0, 1, 0), vZ = new THREE.Vector3(0, 0, 1), wp = new THREE.Vector3();
  function update(A, dt, night) {
    root.position.set(A.px, A.y, A.pz); root.rotation.set(0, 0, 0); root.rotation.order = 'YXZ';
    root.rotation.y = A.yaw; root.rotation.x = A.pitch; root.rotation.z = A.roll;
    const phys = A.wheels[0].zc !== undefined, lf0 = A.P.lfree, tr = A.P.wheelR;
    for (let n = 0; n < 4; n++) {
      const w = A.wheels[n], g = wheels[n], lf = lf0 + (w.front ? A.P.rideF || 0 : A.P.rideR || 0); // (28 Nov: front / rear ride height)
      let free = 0;
      if (phys) {
        const hang = Math.min(lf - w.comp, lf + .1);
        free = clamp((hang - lf) / .1, 0, 1);
        wp.set(w.lat, -hang, -w.lon).applyQuaternion(root.quaternion).add(root.position);
        const sag = w.sag || 0; // (step 37: a soft or flat tyre lets the corner down; car.js already has the wheel lower by it)
        if (wp.y < w.h + tr - sag) wp.y = w.h + tr - sag;
        // (step 65) the tyre stands on the ground AS DRAWN: car.js feels the gravel through a +-3.5 cm noise in the ground (w.h) that the
        // smooth road does not show, so a loaded tyre sank up to 4-5 cm into the road in the dips (his 'tyres going through the ground').
        // Now a wheel on the ground sits on the drawn surface (main.js drawnGround), moved at most 10 cm from where the physics has it
        // (the body is not moved: the wheel takes the bump like the suspension would); in the air it only never goes below it.
        if (groundFn) { const ax = Math.cos(A.yaw) * 0.1, az = -Math.sin(A.yaw) * 0.1, gy = Math.max(groundFn(w.x, w.z), groundFn(w.x + ax, w.z + az), groundFn(w.x - ax, w.z - az)) + tr - sag; /* (the highest ground under the tyre's width: on a bank its uphill edge no longer goes in) */ if (w.comp > 0) wp.y = clamp(gy, wp.y - 0.1, wp.y + 0.1); else if (wp.y < gy) wp.y = Math.min(gy, wp.y + 0.1); }
        g.group.position.copy(wp);
      } else g.group.position.set(w.x, w.y, w.z);
      { const ti = A.tyreInfo, rim = !!ti && ti.T[n].state === 'rim', sq = rim ? 1 : 1 - (w.sag || 0) / tr; // (flat: the wheel squashed, its foot on the road; on the rim: no tyre)
        g.group.scale.set(1, sq, 1 + (1 - sq) * 0.6); if (g.tyre) g.tyre.visible = !rim; g.group.visible = n !== offWheel; }
      wEul.set(A.pitch * free, A.yaw, A.roll * (.5 + .5 * free));
      wq.setFromEuler(wEul);
      sq.setFromAxisAngle(vY, w.front ? -w.steer : 0);
      cq.setFromAxisAngle(vZ, w.dmg > .4 ? (n % 2 ? -1 : 1) * w.dmg * .18 : 0);
      g.group.quaternion.copy(wq).multiply(sq).multiply(cq);
      g.spin.rotation.x = -w.spin;
    }
    const brake = A.brk > .05, on = night > .35 ? 1 : 0;
    uni.uBrake.value = brake ? 1 : 0; uni.uTail.value = on ? 1 : .25; uni.uHeadOn.value = on ? 7 : 0;
    uni.uDRL.value = on ? 2.2 : 1.4;
    // (step 65) a night rally stage (night = 2 from main.js): the same two beams reach much further (main beam + the driving lamps of a
    // rally car at night): brighter, slower fall-off, longer range. No new lights, so nothing to recompile and no cost on Low.
    const far = night > 1.5;
    for (const L of beams) { L.distance = far ? 190 : 90; L.decay = far ? 0.85 : 1.2; }
    beams[0].intensity = on * ((A.parts.lightL || 0) === 0 ? (far ? 300 : 220) : 0);
    beams[1].intensity = on * ((A.parts.lightR || 0) === 0 ? (far ? 300 : 220) : 0);
  }
  function reset() { lastDents = -1; for (const k in parts) parts[k].state = -1; uni.uHL.value = 0; uni.uHR.value = 0; uni.uGlassF.value = 0; uni.uGlassR.value = 0; uni.uBrkA.value.set(0, 0, 0, 0); uni.uBrkB.value.set(0, 0, 0, 0); uni.uWin.value.set(0, 0); }
  function setDirt(v) { uni.uDirt.value = v; }
  parts.glassF = { holder: new THREE.Object3D(), mesh: new THREE.Object3D(), state: 0 }; parts.glassR = { holder: new THREE.Object3D(), mesh: new THREE.Object3D(), state: 0 };
  function redent(A) { applyDents(A.dents); lastDents = A.dents.length; } // (3 Dec: the replay's dents, the same number but others)
  return { root, body, wheels, parts, update, sync, debris, reset, redent, tails: [], setDirt, paintMat: paint, siren: null, crew, spot, setCrewHQ, setLivery, setGround(fn) { groundFn = fn; }, cabin: cabinSpot(), /* (step 66: the replay's onboard camera) */ setWheelChange, setCheer(v, dt) { crewU.uCheer.value = v; crewU.uTime.value += dt || 0.016; } };
}

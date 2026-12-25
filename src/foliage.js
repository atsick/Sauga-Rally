// Trees built from alpha-cut foliage cards with volumetric normals, bark trunks, grass tufts that
// stream in around the car, roadside bushes, rocks and delineator posts.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { hash2 } from './noise.js';
import { makeFoliageAtlas, makeBarkTexture, ATLAS_COLS, ATLAS_ROWS } from './textures.js';
import { SURF } from './world.js';
import { FLAGS, MIRROR_LAYER } from './flags.js';
import { treeModels } from './treemodels.js';

const EPS = 0.004;
// ambient sky fill added to foliage so shadow sides never go black (set from scene.js per time of day)
export const foliageFill = { value: new THREE.Color(0.12, 0.14, 0.17) };
// u0, v0, u1, v1 per atlas tile (4 x 2 grid, row 0 on top)
const TILE = Array.from({ length: ATLAS_COLS * ATLAS_ROWS }, (_, i) => { const c = i % ATLAS_COLS, r = Math.floor(i / ATLAS_COLS); return [c / ATLAS_COLS, 1 - (r + 1) / ATLAS_ROWS, (c + 1) / ATLAS_COLS, 1 - r / ATLAS_ROWS]; });

class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.t = null; }
  get count() { return this.p.length / 3; }
  vtx(p, n, u, v, c) {
    const k = this.count;
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.c.push(c[0], c[1], c[2]);
    return k;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.t) g.setAttribute('aTuft', new THREE.Float32BufferAttribute(this.t, 4)); // grass: rank, height above the base, offset from the tuft centre
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
const lerp = (a, b, t) => a + (b - a) * t;

// card: base edge centred on B (half-width pw along P), far edge centred on T (half-width tw along P)
function card(buf, B, T, P, pw, tw, tile, nB, nT, cB, cT) {
  const t = TILE[tile], u0 = t[0] + EPS, u1 = t[2] - EPS, vb = t[3] - EPS, vt = t[1] + EPS; // twig tiles attach at the top (vb)
  const a = buf.vtx([B[0] - P[0] * pw, B[1] - P[1] * pw, B[2] - P[2] * pw], nB, u0, vb, cB);
  const b = buf.vtx([B[0] + P[0] * pw, B[1] + P[1] * pw, B[2] + P[2] * pw], nB, u1, vb, cB);
  const c = buf.vtx([T[0] + P[0] * tw, T[1] + P[1] * tw, T[2] + P[2] * tw], nT, u1, vt, cT);
  const d = buf.vtx([T[0] - P[0] * tw, T[1] - P[1] * tw, T[2] - P[2] * tw], nT, u0, vt, cT);
  buf.quad(a, b, c, d);
}
// two-segment card (base -> middle -> tip) so branches can arch and droop
function card2(buf, B, M, T, P, wB, wM, wT, tile, nB, nM, nT, cB, cM, cT) {
  const t = TILE[tile], u0 = t[0] + EPS, u1 = t[2] - EPS, vb = t[3] - EPS, vt = t[1] + EPS, vm = (vb + vt) / 2;
  const row = (C, w, n, c, v) => [buf.vtx([C[0] - P[0] * w, C[1] - P[1] * w, C[2] - P[2] * w], n, u0, v, c), buf.vtx([C[0] + P[0] * w, C[1] + P[1] * w, C[2] + P[2] * w], n, u1, v, c)];
  const a = row(B, wB, nB, cB, vb), b = row(M, wM, nM, cM, vm), c = row(T, wT, nT, cT, vt);
  buf.quad(a[0], a[1], b[1], b[0]); buf.quad(b[0], b[1], c[1], c[0]);
}
// thin four-sided stick between two points (branches)
function stick(buf, p0, p1, r0, r1, col) {
  const d = norm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
  let a = norm([-d[2], 0, d[0]]); if (Math.hypot(a[0], a[2]) < 0.1) a = [1, 0, 0];
  const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
  const ring = (p, r, v) => [0, 1, 2, 3, 4].map((k) => { const th = (k / 4) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th); const n = [a[0] * c + b[0] * sn, a[1] * c + b[1] * sn, a[2] * c + b[2] * sn]; return buf.vtx([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, k / 8, v, col); });
  const A = ring(p0, r0, 0), Bq = ring(p1, r1, 1);
  for (let k = 0; k < 4; k++) buf.quad(A[k], A[k + 1], Bq[k + 1], Bq[k]);
}
// free-standing square clump facing a random direction, centred at C
function clump(buf, C, size, tile, ctr, up, cA, rnd) {
  const ax = norm([rnd() - 0.5, (rnd() - 0.5) * 0.7, rnd() - 0.5]);
  let ay = norm([rnd() - 0.5, rnd() - 0.2, rnd() - 0.5]);
  const dot = ax[0] * ay[0] + ax[1] * ay[1] + ax[2] * ay[2];
  ay = norm([ay[0] - ax[0] * dot, ay[1] - ax[1] * dot, ay[2] - ax[2] * dot]);
  const t = TILE[tile], u0 = t[0] + EPS, u1 = t[2] - EPS, v0 = t[1] + EPS, v1 = t[3] - EPS;
  const h = size / 2;
  const nrm = norm([C[0] - ctr[0], (C[1] - ctr[1]) * 0.7 + up, C[2] - ctr[2]]);
  const pts = [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]].map(([sx, sy, u, v]) =>
    buf.vtx([C[0] + ax[0] * h * sx + ay[0] * h * sy, C[1] + ax[1] * h * sx + ay[1] * h * sy, C[2] + ax[2] * h * sx + ay[2] * h * sy], nrm, u, v, cA));
  buf.quad(pts[0], pts[1], pts[2], pts[3]);
}
// tapered trunk
let OUTW = false; // (step 121, rally stages) logs and stumps were built inside out (you saw their far inner side): the faces turned round
function trunk(buf, x, y0, z, r0, r1, h, sides, bark, vscale, col) {
  const u0 = bark === 0 ? 0.0 : 0.5, u1 = bark === 0 ? 0.5 : 1.0;
  const rings = [];
  for (let k = 0; k <= 1; k++) {
    const ring = [];
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const r = k ? r1 : r0;
      ring.push(buf.vtx([x + c * r, y0 + (k ? h : 0), z + sn * r], [c, 0.1, sn], lerp(u0, u1, s / sides), k ? vscale : 0, col));
    }
    rings.push(ring);
  }
  for (let s = 0; s < sides; s++) if (OUTW) buf.quad(rings[0][s], rings[1][s], rings[1][s + 1], rings[0][s + 1]); else buf.quad(rings[0][s], rings[0][s + 1], rings[1][s + 1], rings[1][s]);
}

export function createFoliage(world, colorAt, renderer) {
  OUTW = !!world.stage;
  const atlas = makeFoliageAtlas();
  const barkTex = makeBarkTexture();
  const fixNormal = (sh) => {
    sh.uniforms.uFill = foliageFill;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFill;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uFill;\n#include <opaque_fragment>');
  };
  const leafMat = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
  // foliage right in front of the lens dissolves so the camera never ends up inside a spruce
  leafMat.onBeforeCompile = (sh) => {
    fixNormal(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n{ float camD = length(vViewPosition); if (camD < 4.5) { float h = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); if (h > (camD - 1.2) / 3.3) discard; } }');
  };
  leafMat.customProgramCacheKey = () => 'leaf2'; leafMat.name = 'leaf';
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, vertexColors: true, roughness: 0.95, metalness: 0 }); barkMat.name = 'bark';

  // ---------------- far trees: a few opaque textured cones / bipyramids, one material, no alpha ----------------
  function cone(buf, x, y, z, r, h, sides, cB, cT, rot) {
    const t = TILE[7], u0 = t[0] + 0.01, u1 = t[2] - 0.01, v0 = t[1] + 0.01, v1 = t[3] - 0.01;
    const apex = [x, y + h, z], up = h >= 0 ? 1 : -0.6, ny = h >= 0 ? 0.5 : -0.3;
    const base = [];
    for (let k = 0; k < sides; k++) { const a = rot + (k / sides) * 6.2832; base.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r, a]); }
    for (let k = 0; k < sides; k++) {
      const A = base[k], B = base[(k + 1) % sides], am = rot + ((k + 0.5) / sides) * 6.2832;
      const nA = norm([Math.cos(A[3]), ny, Math.sin(A[3])]), nB = norm([Math.cos(B[3]), ny, Math.sin(B[3])]), nT = norm([Math.cos(am) * 0.35, up, Math.sin(am) * 0.35]);
      const uu = (k % 2) * 0.5;
      const i0 = buf.vtx([A[0], A[1], A[2]], nA, lerp(u0, u1, uu), v0, cB);
      const i1 = buf.vtx([B[0], B[1], B[2]], nB, lerp(u0, u1, uu + 0.5), v0, cB);
      const i2 = buf.vtx(apex, nT, lerp(u0, u1, uu + 0.25), v1, cT);
      buf.i.push(i0, i1, i2);
    }
  }
  function addFar(L, t) {
    const s = t.h / 12, x = t.x, z = t.z, y = t.y - 0.2;
    let sr = t.rot * 7919 % 1; const rnd = () => (sr = (sr * 9301 + 0.49297) % 1);
    const tint = 0.85 + 0.3 * hash2(Math.floor(x), Math.floor(z), 71), rot = rnd() * 6.28;
    if (t.kind === 0) { // three stacked cones
      const k = tint;
      cone(L, x, y + 1.2 * s, z, 3.3 * s, 4.8 * s, 7, [0.2 * k, 0.25 * k, 0.2 * k], [0.32 * k, 0.4 * k, 0.3 * k], rot);
      cone(L, x, y + 4.0 * s, z, 2.5 * s, 4.8 * s, 7, [0.22 * k, 0.28 * k, 0.21 * k], [0.34 * k, 0.43 * k, 0.32 * k], rot + 0.5);
      cone(L, x, y + 6.9 * s, z, 1.7 * s, 5.2 * s, 7, [0.24 * k, 0.3 * k, 0.22 * k], [0.4 * k, 0.5 * k, 0.36 * k], rot + 1.0);
    } else if (t.kind === 1) { // pine: thin stem and a flat irregular crown
      cone(L, x, y, z, 0.2 * s, 9.5 * s, 3, [0.45 * tint, 0.34 * tint, 0.26 * tint], [0.4 * tint, 0.3 * tint, 0.22 * tint], rot);
      cone(L, x, y + 8.2 * s, z, 3.1 * s, 2.0 * s, 6, [0.18 * tint, 0.27 * tint, 0.2 * tint], [0.3 * tint, 0.42 * tint, 0.3 * tint], rot);
      cone(L, x, y + 8.2 * s, z, 3.1 * s, -1.4 * s, 6, [0.18 * tint, 0.27 * tint, 0.2 * tint], [0.1 * tint, 0.15 * tint, 0.11 * tint], rot);
    } else { // birch: pale stem and a round crown
      cone(L, x, y, z, 0.12 * s, 8 * s, 3, [0.85, 0.85, 0.8], [0.8, 0.8, 0.74], rot);
      const c = [0.34 * tint, 0.5 * tint, 0.2 * tint], d = [0.2 * tint, 0.32 * tint, 0.12 * tint];
      cone(L, x, y + 5.2 * s, z, 2.5 * s, 4.2 * s, 6, d, c, rot);
      cone(L, x, y + 5.2 * s, z, 2.5 * s, -2.2 * s, 6, d, [0.15 * tint, 0.24 * tint, 0.09 * tint], rot);
    }
  }

  // ---------------- trees ----------------
  // lod 0 = near (many cards), 1 = mid, 2 = far
  function addTree(L, B, t, lod) {
    if (lod >= 2) return addFar(L, t);
    const s = t.h / 12, x = t.x, z = t.z, y = t.y - 0.2;
    let sr = t.rot * 7919 % 1; const rnd = () => (sr = (sr * 9301 + 0.49297) % 1);
    const tint = t.tint !== undefined ? t.tint : 0.85 + 0.3 * hash2(Math.floor(x), Math.floor(z), 71); // (prototypes are built neutral: the instance colour carries the tint)
    const hue = t.hue !== undefined ? t.hue : hash2(Math.floor(x * 3), Math.floor(z * 3), 72);
    if (t.kind === 0) { // spruce: drooping, up-turned branches in irregular whorls
      const lowY = y + (1.7 + 1.3 * rnd()) * s, top = y + 11.8 * s;
      const W = [17, 10][lod], maxN = [7, 5][lod];
      trunk(B, x, y, z, 0.24 * s, 0.03 * s, top - y, lod === 0 ? 7 : 5, 0, (top - y) / 2.2, [0.5, 0.45, 0.4]);
      for (let w = 0; w < W; w++) {
        const f = w / (W - 1);
        const wy = lerp(lowY, top - 0.9 * s, f);
        const rad = lerp(3.5, 0.35, Math.pow(f, 0.82)) * s * (0.9 + 0.2 * rnd());
        const n = Math.max(3, Math.round(lerp(maxN, 3, f * f)));
        const off = rnd() * 6.28;
        for (let k = 0; k < n; k++) {
          const th = off + (k / n) * 6.2832 + (rnd() - 0.5) * 0.7;
          const cx = Math.cos(th), sz = Math.sin(th);
          const len = rad * (1.15 + 0.3 * rnd()) + 0.5 * s;
          const by = wy + (rnd() - 0.5) * 0.9 * s;
          const rise = lerp(0.1, 0.06, f) * len, droop = lerp(0.62, 0.02, f) * len * (0.8 + 0.4 * rnd());
          const Bp = [x + cx * 0.15 * s, by, z + sz * 0.15 * s];
          const Mp = [x + cx * len * 0.5, by + rise, z + sz * len * 0.5];
          const Tp = [x + cx * len, by + rise * 0.4 - droop, z + sz * len];
          const P = [-sz, 0, cx];
          const shade = tint * lerp(0.58, 1.05, f * 0.55 + 0.45 * rnd()) * (1 + (hue - 0.5) * 0.14);
          card2(L, Bp, Mp, Tp, P, 0.11 * len, 0.34 * len, 0.2 * len, 0, norm([cx * 0.3, 0.9, sz * 0.3]), norm([cx * 0.6, 0.75, sz * 0.6]), norm([cx * 0.9, 0.35, sz * 0.9]),
            [shade * 0.5, shade * 0.54, shade * 0.5], [shade * 0.85, shade * 0.9, shade * 0.82], [shade, shade * 1.03, shade * 0.92]);
        }
      }
      const tc = [tint * 0.75, tint * 0.78, tint * 0.7], tc2 = [tint, tint * 1.03, tint * 0.93];
      card(L, [x, top - 2.2 * s, z], [x, top + 0.4 * s, z], [1, 0, 0], 0.75 * s, 0.04 * s, 0, [0, 1, 0], [0, 1, 0], tc, tc2);
      card(L, [x, top - 2.2 * s, z], [x, top + 0.4 * s, z], [0, 0, 1], 0.75 * s, 0.04 * s, 0, [0, 1, 0], [0, 1, 0], tc, tc2);
    } else if (t.kind === 1) { // scots pine: straight trunk, grey below and orange above, irregular layered crown
      const th = 10.6 * s, sides = lod === 0 ? 7 : 5;
      trunk(B, x, y, z, 0.22 * s, 0.13 * s, th * 0.55, sides, 0, th / 2.6, [0.5, 0.43, 0.38]);
      trunk(B, x, y + th * 0.55, z, 0.13 * s, 0.045 * s, th * 0.45, sides, 0, th / 3.6, [1.0, 0.6, 0.38]);
      const nBr = [8, 5][lod], per = [2, 1][lod];
      const cc = [x, y + th * 0.82, z];
      for (let k = 0; k < nBr; k++) {
        const a = (k / nBr) * 6.2832 + rnd() * 0.8, hh = th * (0.58 + 0.38 * rnd()), bl = (1.4 + 2.6 * rnd()) * s * (hh > th * 0.85 ? 0.7 : 1);
        const Bp = [x, y + hh, z], E = [x + Math.cos(a) * bl, y + hh + (0.2 + 0.9 * rnd()) * s, z + Math.sin(a) * bl];
        if (lod === 0) stick(B, Bp, E, 0.05 * s, 0.02 * s, [0.8, 0.5, 0.34]);
        for (let q = 0; q < per; q++) {
          const C = [E[0] + (rnd() - 0.5) * 1.4 * s, E[1] + (rnd() - 0.2) * 0.9 * s, E[2] + (rnd() - 0.5) * 1.4 * s];
          const sh = tint * (0.7 + 0.4 * rnd());
          clump(L, C, (2.6 + rnd() * 1.9) * s, 2, cc, 0.55, [sh * 0.82, sh * 0.95, sh * 0.85], rnd);
        }
      }
      for (let q = 0; q < (lod === 0 ? 3 : 1); q++) clump(L, [x + (rnd() - 0.5) * 1.2 * s, y + th + (rnd() - 0.4) * 0.6 * s, z + (rnd() - 0.5) * 1.2 * s], (2.4 + rnd() * 1.4) * s, 2, cc, 0.6, [tint * 0.8, tint * 0.95, tint * 0.85], rnd);
    } else { // birch: pale trunk, airy light-green crown
      const th = 8.8 * s;
      trunk(B, x, y, z, 0.12 * s, 0.05 * s, th, lod === 0 ? 6 : 4, 1, th / 1.1, [1, 1, 1]);
      const n = [16, 9][lod];
      const cc = [x, y + 6.8 * s, z];
      for (let k = 0; k < n; k++) {
        const a = rnd() * 6.28, f = rnd(), rr = Math.sqrt(rnd()) * lerp(2.5, 0.9, f) * s, hh = lerp(4.2, 9.8, f) * s;
        const C = [x + Math.cos(a) * rr, y + hh, z + Math.sin(a) * rr];
        const sh = tint * (0.82 + 0.5 * rnd());
        if (lod === 0 && f < 0.6) stick(B, [x, y + hh * 0.85, z], C, 0.03 * s, 0.012 * s, [0.9, 0.9, 0.86]);
        clump(L, C, (2.7 + rnd() * 1.7) * s, 1, cc, 0.35, [sh * (1.05 + (hue - 0.5) * 0.3), sh * 1.12, sh * 0.72], rnd);
      }
    }
  }
  // horizontal log lying on the ground (bark texture), open ends capped with a pale cut face
  function logH(buf, x, y, z, r, len, ang, col) {
    const dx = Math.cos(ang), dz = Math.sin(ang), sides = 7, rings = [];
    for (let e = 0; e <= 1; e++) {
      const ring = [], cx = x + dx * len * (e - 0.5), cz = z + dz * len * (e - 0.5);
      for (let k = 0; k <= sides; k++) { const a = (k / sides) * 6.2832, ca = Math.cos(a), sa = Math.sin(a); const n = [-dz * ca, sa, dx * ca]; ring.push(buf.vtx([cx + n[0] * r, y + r + n[1] * r, cz + n[2] * r], n, k / sides * 0.5, e * len / 2, col)); }
      rings.push(ring);
    }
    for (let k = 0; k < sides; k++) if (OUTW) buf.quad(rings[0][k], rings[1][k], rings[1][k + 1], rings[0][k + 1]); else buf.quad(rings[0][k], rings[0][k + 1], rings[1][k + 1], rings[1][k]);
  }
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true }); rockMat.name = 'rock';
  // forest floor next to a tree: windfall logs, stumps and mossy boulders
  const floorSolid = new Set(); // forest-floor rocks already made solid (a cell can be built more than once)
  function addFloor(B, RK, t) {
    const hh = hash2(Math.floor(t.x * 3), Math.floor(t.z * 3), 97);
    if (hh >= 0.2) return;
    const a = hash2(Math.floor(t.x), Math.floor(t.z), 98) * 6.28, ox = t.x + Math.cos(a) * 2.6, oz = t.z + Math.sin(a) * 2.6;
    if (world.nearestRoad(ox, oz, world.halfW + 3) || world.nearestTrack(ox, oz, world.TW + 2)) return;
    const oy = world.heightAt(ox, oz);
    if (hh < 0.07) logH(B, ox, oy - 0.08, oz, 0.16 + hh * 2, 3 + hh * 40, a + 1.2, [0.55, 0.5, 0.42]);
    else if (hh < 0.13) { trunk(B, ox, oy - 0.1, oz, 0.28, 0.24, 0.5, 7, 0, 0.4, [0.6, 0.52, 0.42]); }
    else if (world.stage && hash2(Math.floor(ox), Math.floor(oz), 132) < 0.5 && (world.nearestRoad(ox, oz, world.halfW + 15) || world.nearestTrack(ox, oz, world.TW + 8))) return; // (step 35: half the boulders within 15 m of the road, 8 m of a track, left out)
    else { const sz = 0.5 + (hh - 0.13) * 18, g = 0.36 + hh; if (world.stage && world.addCollider && !floorSolid.has(ox + ',' + oz)) { floorSolid.add(ox + ',' + oz); world.addCollider(ox, oz, sz * 0.8, sz * 0.75); } if (world.stage) lump(RK, ox, oy, oz, sz * 0.75, [g * 0.56, g * 0.62, g * 0.5], hh); else RK.cone(ox, oy - sz * 0.35, oz, sz, sz * 0.45, sz * 0.9, 7, [g * 0.78, g * 0.84, g * 0.62], 0.2); }
  }
  // (step 35, rally stages) a forest-floor boulder as a lumpy, half-buried stone instead of the flat-topped cone (that read as a box)
  const ICO = (() => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, ix = g.index, V = []; for (let v = 0; v < p.count; v++) V.push([p.getX(v), p.getY(v), p.getZ(v)]); const I = []; const n = ix ? ix.count : p.count; for (let f = 0; f < n; f++) I.push(ix ? ix.getX(f) : f); g.dispose(); return { V, I }; })();
  function lump(M, x, y, z, sz, col, sd) {
    const ph = sd * 97.3, rot = sd * 41.0, c = Math.cos(rot), sn = Math.sin(rot);
    const P = ICO.V.map(([px, py, pz]) => {
      const k = 1 + 0.26 * Math.sin(px * 3.1 + pz * 2.3 + ph) * Math.cos(py * 2.7 - px * 1.9 + ph * 0.7);
      const lx = px * k * sz * 1.2, lz = pz * k * sz;
      return [x + lx * c - lz * sn, y + Math.max(py, -0.3) * k * sz * 0.7 + sz * 0.05, z + lx * sn + lz * c];
    });
    for (let f = 0; f < ICO.I.length; f += 3) {
      const a = P[ICO.I[f]], b = P[ICO.I[f + 1]], d = P[ICO.I[f + 2]], up = (a[1] + b[1] + d[1]) / 3 > y + sz * 0.45 ? 1 : 0, j = 0.88 + 0.24 * hash2(f, Math.floor(sd * 1e4), 133);
      M.tri(a, b, d, [col[0] * j * (1 - 0.12 * up), col[1] * j, col[2] * j * (1 - 0.2 * up)]); // (the tops a little greener: moss)
    }
  }
  function buildTrees(cx, cz, CS, lod) {
    const L = new Buf(), B = new Buf(), RK = lod <= 1 ? new Mesher() : null;
    const x0 = cx * CS, z0 = cz * CS, TC = world.TC;
    for (let ix = Math.floor(x0 / TC); ix <= Math.floor((x0 + CS) / TC); ix++) {
      for (let iz = Math.floor(z0 / TC); iz <= Math.floor((z0 + CS) / TC); iz++) {
        for (const t of world.treesInCell(ix, iz)) {
          if (t.x < x0 || t.x >= x0 + CS || t.z < z0 || t.z >= z0 + CS) continue;
          if (lod === 3) { if (hash2(Math.floor(t.x), Math.floor(t.z), 91) > 0.55) continue; addTree(L, B, { ...t, h: t.h * 1.22 }, 2); continue; }
          addTree(L, B, t, lod);
          if (RK) addFloor(B, RK, t);
        }
      }
    }
    if (!L.count && !B.count) return null;
    const g = new THREE.Group();
    if (L.count) { const m = new THREE.Mesh(L.build(), leafMat); m.userData.leaf = true; g.add(m); }
    if (B.count) { const m = new THREE.Mesh(B.build(), barkMat); g.add(m); }
    if (RK && !RK.empty) { const m = new THREE.Mesh(RK.build(), rockMat); m.receiveShadow = true; g.add(m); }
    return g;
  }

  // =====================================================================================================================
  // New trees (?trees=0 gives the old ones back). Same tree shapes as before, drawn differently:
  //  - a handful of prototype trees per species (built with addTree above) are INSTANCED: a forest cell is a list of
  //    positions, sizes, turns and tints, not megabytes of merged triangles, and it appears without a hitch
  //  - beyond T.lod0 every tree is a camera-facing billboard, baked once at start-up from the full-detail prototype
  //    (colour + normals, so it takes the same sun, sky and fog as the real thing); billboards live in 192 m blocks
  //  - the change is per tree, by its own distance, and it dissolves (ordered dither) over 22 m instead of popping; the far
  //    edge of the forest fades in the same way. No billboard is ever nearer than T.lod0.
  //  - near trees throw their shadows with the mid-detail prototype (half the triangles, same shadow)
  //  - trees sway a little, in the vertex shader
  //  (step 34) On a rally stage the prototypes are REAL TREE MODELS (treemodels.js: 38 of them, spruces, pines, birches, other leafy
  //  trees, big old ones, fruit trees, shrubs and dead ones), each ONE mesh (leaves and wood, one material, one draw call per cell and
  //  prototype) in two details: lod 0 up to T.lodM, then (dissolving over 6 m) lod 1 with a fifth of the leaf cards (bigger), then the billboard.
  //  Which model a tree gets: its kind (spruce / pine / leafy) and site (world.js: yard, alley, leafy forest), a few dead ones and shrubs
  //  for the small ones, and per 128 m cell a small subset of each class (so a cell costs few draw calls but the forest varies).
  const NV = 4, TS = 128, IB = 192, FADE = 22;
  const MT = __RALLY__ && renderer && world.stage && FLAGS.trees && FLAGS.mtrees ? treeModels() : null;
  let mtReady = !MT, flat = null, IC = NV, IR = 3, IMP_TILE = 256; // (billboard atlas: IC columns by IR rows of IMP_TILE pixels)
  // (step 122) model trees: IV pictures of each prototype, taken round the half circle (from behind a tree is its mirror image, so IV
  // pictures are 2 IV directions), and IS stacked strips that follow its outline instead of one rectangle that is mostly air
  let IV = 1, IS = 1, impT = null;
  const lod2U = { value: new THREE.Vector2(24, 30) };
  const windU = { value: 0 }, windAmp = { value: FLAGS.wind ? 0.0011 : 0 }, lodU = { value: new THREE.Vector2(100, 122) }, edgeU = { value: new THREE.Vector2(450, 514) };
  const DN = 'float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));';
  const SWAY = 'float ph = tb.x * 0.13 + tb.z * 0.17; vec2 sw = vec2(sin(uWindT * 1.1 + ph) + 0.5 * sin(uWindT * 2.3 + ph * 1.7), cos(uWindT * 0.9 + ph * 1.3)) * (th * th * uWindAmp);';
  const treeMats = { leaf: null, bark: null, imp: null, mt0: null, mt1: null };
  let mtDepth = null;
  // model trees: lod 0 keeps a tree while it is nearer than uLod2 (dithered over the band), lod 1 takes the rest out to uLod; the depth
  // copy (shadows) draws every instance whole. The tile: uv inside the atlas = tile corner + fract(model uv) * tile size (wood repeats)
  function modelMat(lod, depth) {
    const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: MT.tex, alphaTest: 0.42, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ map: MT.tex, vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWindT = windU; sh.uniforms.uWindAmp = windAmp; sh.uniforms.uLod = lodU; sh.uniforms.uLod2 = lod2U;
      if (!depth) fixNormal(sh);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aTile; varying vec4 vTile; uniform float uWindT, uWindAmp; uniform vec2 uLod, uLod2; varying vec2 vKeep;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTile = aTile;\n#ifdef USE_INSTANCING\n  { vec3 tb = instanceMatrix[3].xyz; float th = position.y; ' + SWAY + ' transformed.xz += sw; float d = distance(cameraPosition.xz, tb.xz); vKeep = vec2(1.0 - smoothstep(uLod2.x, uLod2.y, d), 1.0 - smoothstep(uLod.x, uLod.y, d)); }\n#else\n  vKeep = vec2(1.0);\n#endif');
      const keep = depth ? '' : lod === 0 ? '{ ' + DN + ' if (dn >= vKeep.x) discard; }' : '{ ' + DN + ' if (dn < vKeep.x || dn >= vKeep.y) discard; }';
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vTile; varying vec2 vKeep;')
        .replace('#include <map_fragment>', keep + '\n{ vec2 tg = abs(vTile.zw); diffuseColor *= textureGrad(map, vTile.xy + fract(vMapUv) * tg, dFdx(vMapUv) * tg, dFdy(vMapUv) * tg); }');
      if (!depth) sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n{ float camD = length(vViewPosition); if (vTile.z < 0.0 && camD < 4.5) { float h = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); if (h > (camD - 1.2) / 3.3) discard; } }');
    };
    m.customProgramCacheKey = () => 'tree-mt' + lod + (depth ? 'd' : '');
    m.name = 'tree';
    return m;
  }
  function instMat(leaf) {
    const m = leaf ? new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true })
      : new THREE.MeshStandardMaterial({ map: barkTex, vertexColors: true, roughness: 0.95, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWindT = windU; sh.uniforms.uWindAmp = windAmp; sh.uniforms.uLod = lodU;
      if (leaf) fixNormal(sh);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindT, uWindAmp; uniform vec2 uLod; varying float vKeep;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n  { vec3 tb = instanceMatrix[3].xyz; float th = position.y; ' + SWAY + ' transformed.xz += sw; vKeep = 1.0 - smoothstep(uLod.x, uLod.y, distance(cameraPosition.xz, tb.xz)); }\n#else\n  vKeep = 1.0;\n#endif');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vKeep;')
        .replace('#include <map_fragment>', '{ ' + DN + ' if (dn >= vKeep) discard; }\n#include <map_fragment>');
      if (leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n{ float camD = length(vViewPosition); if (camD < 4.5) { float h = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); if (h > (camD - 1.2) / 3.3) discard; } }');
    };
    m.customProgramCacheKey = () => 'tree-' + (leaf ? 'leaf' : 'bark');
    m.name = leaf ? 'leaf' : 'bark';
    return m;
  }
  function impMat() {
    const m = new THREE.MeshStandardMaterial({ map: imp.albedo.texture, vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.33, alphaToCoverage: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFill = foliageFill; sh.uniforms.uWindT = windU; sh.uniforms.uWindAmp = windAmp; sh.uniforms.uLod = lodU; sh.uniforms.uEdge = edgeU; sh.uniforms.impNormal = { value: imp.normal.texture };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aOff; uniform float uWindT, uWindAmp; uniform vec2 uLod, uEdge; varying vec3 vImpR; varying vec3 vImpF; varying float vImpFlip; varying vec2 vKeep;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec2 tc = cameraPosition.xz - position.xz; float td = max(length(tc), 0.001); tc /= td;
            vImpF = vec3(tc.x, 0.0, tc.y); vImpR = vec3(tc.y, 0.0, -tc.x); vImpFlip = aOff.z;
            vKeep = vec2(1.0 - smoothstep(uLod.x, uLod.y, td), 1.0 - smoothstep(uEdge.x, uEdge.y, td));
            vec3 tb = position; float th = aOff.y; ` + SWAY + `
            transformed += vImpR * aOff.x + vec3(sw.x, aOff.y, sw.y); }`)
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n  if (vKeep.x >= 1.0 || vKeep.y <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // a real tree stands here, or it is past the edge: no pixels');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uFill; uniform sampler2D impNormal; varying vec3 vImpR; varying vec3 vImpF; varying float vImpFlip; varying vec2 vKeep;')
        .replace('#include <map_fragment>', '{ ' + DN + ' if (dn < vKeep.x || dn >= vKeep.y) discard; }\n{ vec4 it = texture2D(map, vMapUv, -0.5); diffuseColor.rgb *= it.rgb * it.rgb; diffuseColor.a *= it.a; }')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  { vec3 nn = texture2D(impNormal, vMapUv).xyz * 2.0 - 1.0; nn.x *= vImpFlip; normal = normalize((viewMatrix * vec4(vImpR * nn.x + vec3(0.0, nn.y, 0.0) + vImpF * nn.z, 0.0)).xyz); }')
        .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uFill;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'tree-imp';
    m.name = 'impostor';
    return m;
  }

  // (step 122) the billboard of a model tree: aOff = (x, y) of the outline point, the tree's own turn, its first tile; uv = inside the tile.
  // The picture is the one taken from where the camera stands; half way to the next picture one dissolves into the other (one texture
  // read per pixel, not two). So the billboard shows the side of the tree that the model in front of it showed.
  function impMatViews() {
    const m = new THREE.MeshStandardMaterial({ map: imp.albedo.texture, vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFill = foliageFill; sh.uniforms.uWindT = windU; sh.uniforms.uWindAmp = windAmp; sh.uniforms.uLod = lodU; sh.uniforms.uEdge = edgeU; sh.uniforms.impNormal = { value: imp.normal.texture };
      sh.uniforms.uGrid = { value: new THREE.Vector3(IC, IR, IV) };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aOff; uniform vec3 uGrid; uniform float uWindT, uWindAmp; uniform vec2 uLod, uEdge; varying vec3 vImpR; varying vec3 vImpF; varying vec2 vKeep; varying vec4 vPic; varying vec3 vMix;
          vec3 pic(float k) { // -> the atlas uv of picture k (0 .. 2 IV - 1) of this tree, and its mirroring
            k = mod(k, 2.0 * uGrid.z); float back = step(uGrid.z, k), t = aOff.w + k - back * uGrid.z, row = floor((t + 0.5) / uGrid.x);
            return vec3((t - row * uGrid.x + mix(uv.x, 1.0 - uv.x, back)) / uGrid.x, (row + uv.y) / uGrid.y, 1.0 - 2.0 * back);
          }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec2 tc = cameraPosition.xz - position.xz; float td = max(length(tc), 0.001); tc /= td;
            vImpF = vec3(tc.x, 0.0, tc.y); vImpR = vec3(tc.y, 0.0, -tc.x);
            vKeep = vec2(1.0 - smoothstep(uLod.x, uLod.y, td), 1.0 - smoothstep(uEdge.x, uEdge.y, td));
            float a = (atan(tc.x, tc.y) - aOff.z) * uGrid.z / PI, k = floor(a); vec3 A = pic(k), B = pic(k + 1.0);
            vPic = vec4(A.xy, B.xy); vMix = vec3(smoothstep(0.3, 0.7, a - k), A.z, B.z);
            vec3 tb = position; float th = aOff.y; ` + SWAY + `
            transformed += vImpR * aOff.x + vec3(sw.x, aOff.y, sw.y); }`)
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n  if (vKeep.x >= 1.0 || vKeep.y <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // a real tree stands here, or it is past the edge: no pixels');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uFill; uniform sampler2D impNormal; varying vec3 vImpR; varying vec3 vImpF; varying vec2 vKeep; varying vec4 vPic; varying vec3 vMix; vec2 pUv; float pFlip, pLod;')
        .replace('#include <map_fragment>', '{ ' + DN + ` if (dn < vKeep.x || dn >= vKeep.y) discard;
          bool second = fract(dn * 7.0) < vMix.x; pUv = second ? vPic.zw : vPic.xy; pFlip = second ? vMix.z : vMix.y;
          vec2 px = vec2(textureSize(map, 0)); pLod = 0.5 * log2(max(length(dFdx(vPic.xy) * px) * length(dFdy(vPic.xy) * px), 1e-6)); // (the mip level is worked out once: neighbours can be reading different pictures)
          vec4 it = textureLod(map, pUv, max(pLod - 0.5, 0.0)); diffuseColor.rgb *= it.rgb * it.rgb; diffuseColor.a *= it.a; }`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  { vec3 nn = textureLod(impNormal, pUv, max(pLod, 0.0)).xyz * 2.0 - 1.0; nn.x *= pFlip; normal = normalize((viewMatrix * vec4(vImpR * nn.x + vec3(0.0, nn.y, 0.0) + vImpF * nn.z, 0.0)).xyz); }')
        .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uFill;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'tree-impv';
    m.name = 'impostor';
    return m;
  }

  // ---- prototypes: NV shapes per species, near and mid detail, leaves and wood separate ----
  const protos = [];
  let imp = null;
  function buildProtos() {
    for (let kind = 0; kind < 3; kind++) {
      protos.push([]);
      for (let v = 0; v < NV; v++) {
        const P = { leaf: [], bark: [], hw: 1, y0: 0, y1: 1 };
        for (let lod = 0; lod < 2; lod++) {
          const L = new Buf(), B = new Buf();
          addTree(L, B, { x: 0, y: 0.2, z: 0, h: 12, kind, rot: 0.137 + v * 0.6180339 + kind * 0.311, tint: 1, hue: 0.5 }, lod);
          P.leaf.push(L.build()); P.bark.push(B.build());
        }
        const bb = new THREE.Box3();
        for (const g of [P.leaf[0], P.bark[0]]) { g.computeBoundingBox(); bb.union(g.boundingBox); }
        P.hw = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z) + 0.15; P.y0 = bb.min.y - 0.05; P.y1 = bb.max.y + 0.15;
        protos[kind].push(P);
      }
    }
    flat = protos.flat();
  }
  // ---- billboards: each prototype drawn once, side on, into two small atlases (colour with alpha, and normals) ----
  function bakeImpostors() {
    const W = IMP_TILE * IC, H = IMP_TILE * IR;
    const mk = () => { const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 4; rt.scissorTest = true; return rt; };
    imp = { albedo: mk(), normal: mk() };
    const vs = 'varying vec2 vUv; varying vec3 vC; varying vec3 vN; void main(){ vUv = uv; vC = color; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    const fsHead = 'uniform sampler2D map; uniform float cut; varying vec2 vUv; varying vec3 vC; varying vec3 vN; void main(){ vec4 t = texture2D(map, vUv); if (t.a < cut) discard; ';
    // colour is stored as its square root: foliage is dark, and 8 bits of plain linear light would band
    const mat = (tex, cut, normals) => new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, cut: { value: cut } }, vertexColors: true, side: THREE.DoubleSide, vertexShader: vs,
      fragmentShader: fsHead + (normals ? 'gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0); }' : 'gl_FragColor = vec4(sqrt(max(t.rgb * vC, 0.0)), 1.0); }') });
    // (model trees: one mesh, the texture through its tile)
    const vsT = 'attribute vec4 aTile; varying vec4 vT; ' + vs.replace('void main(){', 'void main(){ vT = aTile;');
    const fsT = fsHead.replace('varying vec2 vUv;', 'varying vec2 vUv; varying vec4 vT;').replace('vec4 t = texture2D(map, vUv);', 'vec2 tg = abs(vT.zw); vec4 t = textureGrad(map, vT.xy + fract(vUv) * tg, dFdx(vUv) * tg, dFdy(vUv) * tg);');
    const matT = (normals) => new THREE.ShaderMaterial({ uniforms: { map: { value: MT.tex }, cut: { value: 0.42 } }, vertexColors: true, side: THREE.DoubleSide, vertexShader: vsT,
      fragmentShader: fsT + (normals ? 'gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0); }' : 'gl_FragColor = vec4(sqrt(max(t.rgb * vC, 0.0)), 1.0); }') });
    const mL = MT ? [matT(false), matT(true)] : [mat(atlas, 0.42, false), mat(atlas, 0.42, true)], mB = MT ? [] : [mat(barkTex, -1, false), mat(barkTex, -1, true)];
    const sc = new THREE.Scene(), leaf = new THREE.Mesh(MT ? flat[0].geo[0] : flat[0].leaf[0], mL[0]), bark = new THREE.Mesh(MT ? new THREE.BufferGeometry() : flat[0].bark[0], mB[0]);
    bark.visible = !MT;
    leaf.frustumCulled = false; bark.frustumCulled = false; sc.add(leaf, bark);
    if (MT) for (const P of flat) { // (the half width that holds the tree from every side it is pictured from)
      const a = P.geo[0].attributes.position.array; let w = 0;
      for (let k = 0; k < IV; k++) { const c = Math.cos(k * Math.PI / IV), sn = Math.sin(k * Math.PI / IV); for (let i = 0; i < a.length; i += 3) w = Math.max(w, Math.abs(a[i] * c - a[i + 2] * sn)); }
      P.iw = w + 0.1;
    }
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    cam.position.set(0, 0, 100);
    const prevRT = renderer.getRenderTarget(), prevCol = new THREE.Color(), prevA = renderer.getClearAlpha(), prevAuto = renderer.autoClear, prevTM = renderer.toneMapping;
    renderer.getClearColor(prevCol);
    renderer.autoClear = true; renderer.toneMapping = THREE.NoToneMapping;
    for (let pass = 0; pass < 2; pass++) {
      const rt = pass ? imp.normal : imp.albedo;
      if (pass) renderer.setClearColor(new THREE.Color(0.5, 0.8, 0.8), 0); else renderer.setClearColor(new THREE.Color(0.3, 0.36, 0.25), 0);
      for (let q = 0; q < flat.length * IV; q++) {
        const P = flat[Math.floor(q / IV)], c = q % IC, r = Math.floor(q / IC);
        leaf.rotation.y = -(q % IV) * Math.PI / IV;
        if (MT) { leaf.geometry = P.geo[0]; leaf.material = mL[pass]; } else { leaf.geometry = P.leaf[0]; bark.geometry = P.bark[0]; leaf.material = mL[pass]; bark.material = mB[pass]; }
        cam.left = -(P.iw || P.hw); cam.right = P.iw || P.hw; cam.bottom = P.y0; cam.top = P.y1; cam.updateProjectionMatrix();
        rt.viewport.set(c * IMP_TILE, r * IMP_TILE, IMP_TILE, IMP_TILE); rt.scissor.set(c * IMP_TILE, r * IMP_TILE, IMP_TILE, IMP_TILE);
        renderer.setRenderTarget(rt);
        renderer.render(sc, cam);
      }
    }
    if (MT) outlines();
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevA); renderer.autoClear = prevAuto; renderer.toneMapping = prevTM;
    for (const m of [...mL, ...mB]) m.dispose();
  }
  // (step 122) the outline of each prototype: IS strips stacked on each other, the same on both sides of the trunk, that hold everything
  // its pictures show with the least empty air. P.out = IS + 1 points [half width, height], both as fractions of the picture
  const ON = 16; // (heights and widths are tried in sixteenths of the picture)
  function outlines() {
    const px = new Uint8Array(IMP_TILE * IMP_TILE * 4), half = IMP_TILE / 2, MARGIN = 2.5; // (pixels kept round the tree for the smaller mip levels)
    for (let p = 0; p < flat.length; p++) {
      const need = new Float32Array(IMP_TILE); // per row of pixels: how far from the middle there is tree
      for (let k = 0; k < IV; k++) {
        const q = p * IV + k;
        renderer.readRenderTargetPixels(imp.albedo, (q % IC) * IMP_TILE, Math.floor(q / IC) * IMP_TILE, IMP_TILE, IMP_TILE, px);
        for (let y = 0; y < IMP_TILE; y++) for (let x = 0; x < IMP_TILE; x++) if (px[(y * IMP_TILE + x) * 4 + 3] > 80) {
          const w = Math.min(1, (Math.abs(x + 0.5 - half) + 0.5 + MARGIN) / half);
          for (let j = Math.max(0, y - 2); j <= Math.min(IMP_TILE - 1, y + 2); j++) if (w > need[j]) need[j] = w;
        }
      }
      let lo = 0, hi = IMP_TILE; while (lo < hi && !need[lo]) lo++; while (hi > lo && !need[hi - 1]) hi--;
      flat[p].out = fitStrips(need, lo, hi);
    }
  }
  // the least area with IS strips: best[height][width] after s strips, tried from every lower height and width (a small table, once a tree)
  function fitStrips(need, lo, hi) {
    const Y = (i) => lo + (hi - lo) * i / ON, fits = (i0, w0, i1, w1) => {
      const a = Y(i0), b = Y(i1);
      for (let y = Math.floor(a); y < b; y++) { const u = Math.max(0, (y - a) / (b - a)), v = Math.min(1, (y + 1 - a) / (b - a)); if (Math.min(w0 + (w1 - w0) * u, w0 + (w1 - w0) * v) < need[y] * ON - 1e-3) return false; }
      return true;
    };
    let best = [new Float64Array(ON + 1)]; const from = []; // (strip 0 starts at the bottom, at any width)
    for (let s = 1; s <= IS; s++) {
      const B = [], F = [];
      for (let i = 0; i <= ON; i++) { B.push(new Float64Array(ON + 1).fill(1e9)); F.push(new Int32Array(ON + 1)); }
      for (let i0 = 0; i0 < ON; i0++) { if (!best[i0]) continue; for (let i1 = i0 + 1; i1 <= ON; i1++) { if (s === IS && i1 < ON) continue; for (let w0 = 0; w0 <= ON; w0++) { if (best[i0][w0] >= 1e9) continue; for (let w1 = 0; w1 <= ON; w1++) {
        const A = best[i0][w0] + (i1 - i0) * (w0 + w1); if (A < B[i1][w1] && fits(i0, w0, i1, w1)) { B[i1][w1] = A; F[i1][w1] = i0 * 32 + w0; }
      } } } }
      best = B; from.push(F);
    }
    let i = ON, w = 0; for (let k = 1; k <= ON; k++) if (best[ON][k] < best[ON][w]) w = k;
    const out = [[w / ON, Y(i) / IMP_TILE]];
    for (let s = IS - 1; s >= 0; s--) { const f = from[s][i][w]; i = f >> 5; w = f & 31; out.unshift([w / ON, Y(i) / IMP_TILE]); }
    return out;
  }
  // every tree gets its prototype, size and colour from its own position, so the instanced tree and its billboard always agree
  const treeBase = (cx, cz, kind) => Math.floor(hash2(cx, cz, 101 + kind) * NV) % NV; // (cx, cz: the near cell)
  // model trees: class -> prototype numbers; how many of a class one cell uses
  const CLS = {}, SUB = { spruce: 2, pine: 1, birch: 2, broad: 1, big: 1, yard: 1, shrub: 1, deadC: 1, deadB: 1 };
  if (MT) MT.protos.forEach((p, i) => { const c = p.cls === 'dead' ? (/pine|Stick/.test(p.name) ? 'deadC' : 'deadB') : p.cls; (CLS[c] || (CLS[c] = [])).push(i); });
  function pickModel(t, cx, cz, fx, fz) {
    const r = hash2(fx, fz, 96), r2 = hash2(fz, fx, 97), small = t.h < 4.5, site = t.site || 0;
    let c;
    if (t.shrub) c = 'shrub';
    else if (t.kind === 0) c = small && r < 0.4 ? 'shrub' : r > 0.975 ? 'deadC' : 'spruce';
    else if (t.kind === 1) c = small && r < 0.3 ? 'shrub' : r > 0.97 ? 'deadC' : 'pine';
    else if (small && r < 0.5) c = 'shrub';
    else if (r > 0.985) c = 'deadB';
    else if (site === 2) c = r2 < 0.82 ? 'birch' : 'big'; // (an alley: birches, now and then an old linden, oak or maple)
    else if (site === 1) c = r2 < 0.35 ? 'yard' : r2 < 0.7 ? 'big' : 'birch'; // (by a farmhouse: apple trees, old oaks, lindens, maples)
    else if (site === 3) c = r2 < 0.45 ? 'broad' : r2 < 0.85 ? 'birch' : 'big';
    else c = r2 < 0.68 ? 'birch' : r2 < 0.93 ? 'broad' : 'big';
    const L = CLS[c], n = L.length, k = Math.min(SUB[c], n), b = Math.floor(hash2(cx, cz, 111 + c.charCodeAt(0) + c.length * 7) * n);
    return L[(b + Math.floor(hash2(fx, fz, 98) * k)) % n];
  }
  function treeLook(t, o) {
    const fx = Math.floor(t.x), fz = Math.floor(t.z), cx = Math.floor(t.x / TS), cz = Math.floor(t.z / TS);
    o.s = t.h / 12; o.sx = o.s * (0.93 + 0.14 * hash2(Math.floor(t.x * 2), Math.floor(t.z * 2), 94));
    if (MT) {
      o.p = pickModel(t, cx, cz, fx, fz);
      // a tall tree grown in a forest is slender: the models are 12 m tall, so one scaled up to 20-25 m gets a narrower crown and trunk
      o.sx *= Math.max(0.5, Math.min(1, 1.2 - 0.3 * o.s));
      // (step 35, 'branches in the air': a bush squeezed to the height of a small tree stood on thin air) a bush keeps its own shape, at
      // most 3.2 m tall and 4.4 m across
      if (MT.protos[o.p].cls === 'shrub') { o.s = Math.min(t.h, 3.2) / 12; o.sx = Math.min(o.s * (0.93 + 0.14 * hash2(Math.floor(t.x * 2), Math.floor(t.z * 2), 94)), 2.2 / flat[o.p].hw); }
    } else {
      const b = treeBase(cx, cz, t.kind);
      o.v = t.kind === 0 && hash2(fx, fz, 93) < 0.5 ? (b + 1) % NV : b; // two spruce shapes per cell, one pine, one birch
      o.p = t.kind * NV + o.v;
    }
    const tint = 0.85 + 0.3 * hash2(fx, fz, 71), hue = hash2(Math.floor(t.x * 3), Math.floor(t.z * 3), 72);
    o.r = t.kind === 0 ? tint * (1 + (hue - 0.5) * 0.14) : t.kind === 2 ? tint * (1 + (hue - 0.5) * 0.3 / 1.05) : tint; o.g = t.kind === 0 ? o.r : tint;
    o.flip = hash2(fx, fz, 95) < 0.5 ? -1 : 1;
    return o;
  }
  const look = {};
  function treesIn(x0, z0, size) {
    const TC = world.TC, list = [];
    for (let ix = Math.floor(x0 / TC); ix <= Math.floor((x0 + size) / TC); ix++) for (let iz = Math.floor(z0 / TC); iz <= Math.floor((z0 + size) / TC); iz++) {
      for (const t of world.treesInCell(ix, iz)) if (t.x >= x0 && t.x < x0 + size && t.z >= z0 && t.z < z0 + size) list.push(t);
    }
    return list;
  }
  const treeGroup = new THREE.Group();
  const roadShrubs = new Map(); // (step 35, model trees) 128 m cell -> the roadside bushes there, drawn as model shrubs: { x, z, y, h, rot, shrub }
  const pKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

  // ---- far: billboards, one mesh per 192 m block ----
  const blocks = new Map();
  let bQueue = [], bScanX = 1e9, bScanZ = 1e9;
  function makeBlock(bx, bz) {
    const x0 = bx * IB, z0 = bz * IB, list = treesIn(x0, z0, IB).filter((t) => !t.broken), n = list.length, R = { bx, bz, x: x0 + IB / 2, z: z0 + IB / 2, mesh: null }; // (step 38: a broken tree has no billboard)
    if (!n) return R;
    if (MT) return makeBlockMT(R, list);
    const pos = new Float32Array(n * 12), off = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), nrm = new Float32Array(n * 12), idx = new Uint16Array(n * 6);
    let ymin = 1e9, ymax = -1e9;
    for (let i = 0; i < n; i++) {
      const t = list[i], o = treeLook(t, look), y = t.y - 0.2;
      // four corners that the vertex shader spreads out to face the camera
      const P = flat[o.p], hw = P.hw * o.sx, b0 = P.y0 * o.s, b1 = P.y1 * o.s, ic = o.p % IC, ir = Math.floor(o.p / IC);
      const ua = ic / IC, ub = (ic + 1) / IC, va = ir / IR, vb = (ir + 1) / IR, u0 = o.flip > 0 ? ua : ub, u1 = o.flip > 0 ? ub : ua;
      for (let k = 0; k < 4; k++) {
        const q = i * 12 + k * 3, right = k === 1 || k === 2, top = k >= 2;
        pos[q] = t.x; pos[q + 1] = y; pos[q + 2] = t.z;
        off[q] = right ? hw : -hw; off[q + 1] = top ? b1 : b0; off[q + 2] = o.flip;
        col[q] = o.r; col[q + 1] = o.g; col[q + 2] = o.g; nrm[q + 1] = 1;
        uv[i * 8 + k * 2] = right ? u1 : u0; uv[i * 8 + k * 2 + 1] = top ? vb : va;
      }
      const a = i * 4, w = i * 6;
      idx[w] = a; idx[w + 1] = a + 1; idx[w + 2] = a + 2; idx[w + 3] = a; idx[w + 4] = a + 2; idx[w + 5] = a + 3;
      if (y < ymin) ymin = y; if (y + b1 > ymax) ymax = y + b1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('aOff', new THREE.BufferAttribute(off, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(R.x, (ymin + ymax) / 2, R.z), Math.hypot(IB * 0.71 + 12, (ymax - ymin) / 2));
    R.mesh = new THREE.Mesh(g, treeMats.imp);
    R.mesh.layers.enable(MIRROR_LAYER); // (the rear-view mirror shows every tree as its billboard)
    treeGroup.add(R.mesh);
    return R;
  }
  // (step 122) the same block of model trees: strips round the outline, and the tree's turn, so that the shader can pick the picture
  function makeBlockMT(R, list) {
    const n = list.length, nv = (IS + 1) * 2, V = n * nv;
    const pos = new Float32Array(V * 3), off = new Float32Array(V * 4), uv = new Float32Array(V * 2), col = new Float32Array(V * 3), nrm = new Int8Array(V * 3), idx = V > 65535 ? new Uint32Array(n * IS * 6) : new Uint16Array(n * IS * 6);
    let ymin = 1e9, ymax = -1e9, v = 0, w = 0;
    for (const t of list) {
      const o = treeLook(t, look), y = t.y - 0.2, P = flat[o.p], h = P.y1 - P.y0;
      for (let s = 0; s <= IS; s++) for (const side of [-1, 1]) {
        const [hw, hy] = P.out[s];
        pos[v * 3] = t.x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = t.z; nrm[v * 3 + 1] = 127;
        off[v * 4] = side * hw * P.iw * o.sx; off[v * 4 + 1] = (P.y0 + hy * h) * o.s; off[v * 4 + 2] = t.rot; off[v * 4 + 3] = o.p * IV;
        uv[v * 2] = 0.5 + side * hw / 2; uv[v * 2 + 1] = hy;
        col[v * 3] = o.r; col[v * 3 + 1] = o.g; col[v * 3 + 2] = o.g;
        if (s < IS && side < 0) { idx[w++] = v; idx[w++] = v + 1; idx[w++] = v + 3; idx[w++] = v; idx[w++] = v + 3; idx[w++] = v + 2; }
        v++;
      }
      if (y < ymin) ymin = y; if (y + P.y1 * o.s > ymax) ymax = y + P.y1 * o.s;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true)); g.setAttribute('aOff', new THREE.BufferAttribute(off, 4));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(R.x, (ymin + ymax) / 2, R.z), Math.hypot(IB * 0.71 + 12, (ymax - ymin) / 2));
    R.mesh = new THREE.Mesh(g, treeMats.imp);
    R.mesh.layers.enable(MIRROR_LAYER);
    treeGroup.add(R.mesh);
    return R;
  }
  // the pictures for this preset: T.imp = [pictures of the half circle, pixels a picture, strips] (scene.js TREES)
  function bakeViews(T) {
    if (imp) { imp.albedo.dispose(); imp.normal.dispose(); treeMats.imp.dispose(); }
    for (const R of [...blocks.values()]) dropBlock(R);
    bScanX = 1e9;
    impT = T.imp; [IV, IMP_TILE, IS] = impT;
    IC = IV * Math.max(1, Math.floor(4096 / IMP_TILE / IV)); IR = Math.ceil(flat.length * IV / IC);
    bakeImpostors(); treeMats.imp = impMatViews();
  }
  function dropBlock(R) { if (R.mesh) { treeGroup.remove(R.mesh); R.mesh.geometry.dispose(); } blocks.delete(pKey(R.bx, R.bz)); }

  // ---- near: instanced prototypes, one small set of meshes per 128 m cell ----
  const tCells = new Map();
  let nQueue = [], nScanX = 1e9, nScanZ = 1e9, tDist = -1, tLod = -1, tShadows = null;
  function makeCell(cx, cz) {
    const x0 = cx * TS, z0 = cz * TS, list = treesIn(x0, z0, TS);
    { const rs = roadShrubs.get(pKey(cx, cz)); if (rs) list.push(...rs); } // (step 35: the roadside bushes, as model shrubs)
    const C = { cx, cz, x: x0 + TS / 2, z: z0 + TS / 2, n: list.length, groups: [], floor: null, list };
    if (!list.length) return C;
    const by = new Map();
    for (const t of list) {
      const o = treeLook(t, look), gk = o.p;
      let G = by.get(gk);
      if (!G) { G = { p: o.p, m: [], c: [], xz: [] }; by.set(gk, G); }
      const c = Math.cos(t.rot), sn = Math.sin(t.rot);
      if (t.fallM) G.m.push(...t.fallM); else G.m.push(c * o.sx, 0, -sn * o.sx, 0, 0, o.s, 0, 0, sn * o.sx, 0, c * o.sx, 0, t.x, t.y - 0.2, t.z, 1); // (step 38: a broken tree lies where it fell)
      G.c.push(o.r, o.g, o.g); G.xz.push(t.x, t.z);
    }
    for (const G of by.values()) {
      G.n = G.xz.length / 2;
      G.srcM = new Float32Array(G.m); G.srcC = new Float32Array(G.c); G.m = G.c = null;
      // the instance buffers hold only the trees that are near enough right now (packTrees), so far trees cost no vertices
      // (model trees: two, lod 0 and lod 1)
      G.buf = [];
      for (let j = 0; j < (MT ? 2 : 1); j++) {
        const B = { k: -1, sum: -1, im: new THREE.InstancedBufferAttribute(new Float32Array(G.n * 16), 16), ic: new THREE.InstancedBufferAttribute(new Float32Array(G.n * 3), 3) };
        B.im.setUsage(THREE.DynamicDrawUsage); B.ic.setUsage(THREE.DynamicDrawUsage); G.buf.push(B);
      }
      G.meshes = []; G.proxies = [];
      const P = flat[G.p], bs = new THREE.Sphere(new THREE.Vector3(C.x, 0, C.z), 1);
      { let y0 = 1e9, y1 = -1e9; for (let i = 0; i < G.n; i++) { const y = G.srcM[i * 16 + 13], s = G.srcM[i * 16 + 5]; if (y < y0) y0 = y; if (y + P.y1 * s > y1) y1 = y + P.y1 * s; } bs.center.y = (y0 + y1) / 2; bs.radius = Math.hypot(TS * 0.71 + 10, (y1 - y0) / 2 + 1); }
      if (MT) for (let lod = 0; lod < 2; lod++) {
        const m = new THREE.InstancedMesh(P.geo[lod], treeMats['mt' + lod], 0);
        m.instanceMatrix = G.buf[lod].im; m.instanceColor = G.buf[lod].ic; m.customDepthMaterial = mtDepth;
        m.boundingSphere = bs; m.count = 0; m.userData.j = lod;
        G.meshes.push(m); treeGroup.add(m);
      }
      if (!MT) for (let lod = 0; lod < 2; lod++) for (const part of ['leaf', 'bark']) {
        const geo = P[part][lod];
        if (!geo.index || !geo.index.count) continue;
        const m = new THREE.InstancedMesh(geo, treeMats[part], 0);
        m.instanceMatrix = G.buf[0].im; if (part === 'leaf') m.instanceColor = G.buf[0].ic;
        m.boundingSphere = bs; m.count = 0;
        if (lod === 0) G.meshes.push(m);
        else { // the mid-detail copy is drawn into the shadow map only
          m.onBeforeShadow = function () { this.count = this.userData.k; };
          m.onAfterShadow = function () { this.count = 0; };
          m.userData.k = 0; G.proxies.push(m);
        }
        treeGroup.add(m);
      }
      C.groups.push(G);
    }
    const B = new Buf(), RK = new Mesher();
    for (const t of list) if (!t.shrub) addFloor(B, RK, t);
    C.floor = [];
    if (B.count) C.floor.push(new THREE.Mesh(B.build(), barkMat));
    if (!RK.empty) { const m = new THREE.Mesh(RK.build(), rockMat); m.receiveShadow = true; C.floor.push(m); }
    for (const m of C.floor) treeGroup.add(m);
    C.list = null;
    return C;
  }
  function dropCell(C) {
    for (const G of C.groups) for (const m of [...G.meshes, ...G.proxies]) { treeGroup.remove(m); m.dispose(); }
    if (C.floor) for (const m of C.floor) { treeGroup.remove(m); m.geometry.dispose(); }
    tCells.delete(pKey(C.cx, C.cz));
  }
  // copy into the instance buffers the trees of this cell that are within reach of the camera
  // (buffer j of group G gets the trees between r0 and r1 metres from the camera)
  function fillInst(G, j, camX, camZ, r0, r1) {
    const xz = G.xz, a0 = r0 > 0 ? r0 * r0 : -1, a1 = r1 * r1, B = G.buf[j];
    let k = 0, sum = 0;
    for (let i = 0; i < G.n; i++) { const dx = xz[i * 2] - camX, dz = xz[i * 2 + 1] - camZ, d2 = dx * dx + dz * dz; if (d2 <= a1 && d2 >= a0) { sum += i + 1; k++; } }
    if (sum !== B.sum || k !== B.k) { // a different set than last time (usually it is the same, and nothing is uploaded)
      const M = B.im.array, Cc = B.ic.array, sM = G.srcM, sC = G.srcC;
      let w = 0;
      for (let i = 0; i < G.n; i++) {
        const dx = xz[i * 2] - camX, dz = xz[i * 2 + 1] - camZ, d2 = dx * dx + dz * dz;
        if (d2 > a1 || d2 < a0) continue;
        const a = i * 16, b = w * 16;
        for (let q = 0; q < 16; q++) M[b + q] = sM[a + q];
        Cc[w * 3] = sC[i * 3]; Cc[w * 3 + 1] = sC[i * 3 + 1]; Cc[w * 3 + 2] = sC[i * 3 + 2];
        w++;
      }
      B.sum = sum; B.k = k;
      B.im.needsUpdate = true; B.ic.needsUpdate = true;
    }
    return k;
  }
  let lastPack = null;
  function packTrees(C, camX, camZ, reach, shadows) {
    lastPack = [camX, camZ, reach, shadows];
    for (const G of C.groups) {
      if (MT) { // lod 0 out to the end of its band, lod 1 from the start of it (5 m of slack each way: the sets are refreshed every 4 m)
        const ks = [fillInst(G, 0, camX, camZ, 0, lod2U.value.y + 5), fillInst(G, 1, camX, camZ, lod2U.value.x - 5, reach)];
        for (const m of G.meshes) { const k = ks[m.userData.j]; m.count = k; m.visible = k > 0; m.castShadow = !!shadows; }
        continue;
      }
      const k = fillInst(G, 0, camX, camZ, 0, reach);
      const proxy = shadows && FLAGS.shadow;
      for (const m of G.meshes) { m.count = k; m.visible = k > 0; m.castShadow = shadows && !proxy; }
      for (const m of G.proxies) { m.userData.k = k; m.visible = proxy && k > 0; m.castShadow = proxy; }
    }
  }
  // ---- (step 38) thin trees that the car snaps ----
  // the trunk radius of each tree model at its foot, in model units (the models are 12 m tall; measured from the packed meshes, and by eye
  // where the trunk is part of the leaf texture); a tree's drawn trunk = this x its width scale. world.js asks for it (W.trunkOf) the first
  // time something touches a tree, and a car that snaps a thin one calls W.onTreeBreak: the tree falls over in the car's direction from a
  // break 0.4-0.7 m up (its instance matrix turns about that point in about a second), and a stump stays (one shared instanced mesh)
  const TRUNK = { spruceDense: 0.33, spruceLp: 0.26, spruceOld: 0.3, spruceTall: 0.22, pineBlackpine: 0.2, pinePine: 0.15, pinePlantationpine: 0.11,
    birchBeech: 0.26, birchBirch: 0.11, birchLocust: 0.19, broadBeech: 0.26, broadHornbeam: 0.1, broadLocust: 0.19, broadPoplar: 0.09, bigOak: 0.4,
    bigPlane: 0.2, bigWalnut: 0.38, lindenHQ: 0.4, yardFruittree: 0.24, shrubThicket: 0.05, shrub: 0.03, deadBarelocust: 0.22, deadBareoak: 0.5, deadDeadpine: 0.3, deadStick: 0.2 };
  const trunkTab = MT ? MT.protos.map((p) => { for (let n = p.name.length; n > 3; n--) { const v = TRUNK[p.name.slice(0, n)]; if (v !== undefined) return v; } return TRUNK[p.cls] !== undefined ? TRUNK[p.cls] : 0.25; }) : null;
  const tLook = {};
  if (world.stage) world.trunkOf = (t) => { const o = treeLook(t, tLook); t.hDrawn = o.s * 12; return (trunkTab ? trunkTab[o.p] : [0.24, 0.22, 0.12][t.kind] || 0.2) * o.sx; };
  const falling = [], _m0 = new THREE.Matrix4(), _m1 = new THREE.Matrix4(), _ax = new THREE.Vector3(), _q = new THREE.Quaternion();
  let stumps = null;
  function addStump(t, h) {
    if (!stumps) {
      const g = new THREE.CylinderGeometry(0.85, 1, 1, 7, 1); g.translate(0, 0.5, 0);
      const m = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x8b7d6a, roughness: 0.95, metalness: 0 });
      stumps = new THREE.InstancedMesh(g, m, 48); stumps.count = 0; stumps.castShadow = true; stumps.receiveShadow = true; stumps.frustumCulled = false;
      treeGroup.add(stumps);
    }
    if (stumps.count >= 48) return -1;
    const r = Math.max(0.035, t.tr || 0.08);
    _m0.compose(_ax.set(t.x, t.y - 0.25, t.z), _q.identity(), new THREE.Vector3(r, h + 0.25, r));
    stumps.setMatrixAt(stumps.count++, _m0); stumps.instanceMatrix.needsUpdate = true;
    return stumps.count - 1;
  }
  function findInst(t) {
    const C = tCells.get(pKey(Math.floor(t.x / TS), Math.floor(t.z / TS)));
    if (C) for (const G of C.groups) for (let i = 0; i < G.n; i++) if (G.xz[i * 2] === t.x && G.xz[i * 2 + 1] === t.z) return { C, G, i };
    return null;
  }
  if (world.stage) world.onTreeBreak = (t, vx, vz) => {
    const v = Math.hypot(vx, vz) || 1, h = 0.4 + 0.3 * hash2(Math.floor(t.x * 5), Math.floor(t.z * 5), 131);
    // falls the way the car went, a little to one side
    const side = (hash2(Math.floor(t.x * 7), Math.floor(t.z * 7), 132) - 0.5) * 0.7, dx = (vx / v) * Math.cos(side) - (vz / v) * Math.sin(side), dz = (vx / v) * Math.sin(side) + (vz / v) * Math.cos(side);
    const o = treeLook(t, tLook), c = Math.cos(t.rot), sn = Math.sin(t.rot);
    const m0 = new Float32Array([c * o.sx, 0, -sn * o.sx, 0, 0, o.s, 0, 0, sn * o.sx, 0, c * o.sx, 0, t.x, t.y - 0.2, t.z, 1]);
    const F = { t, m0, h, ax: [dz, 0, -dx], end: 1.38 + 0.12 * hash2(Math.floor(t.x), Math.floor(t.z), 133), t0: -1 };
    falling.push(F);
    t.brk = { m0, h, ax: F.ax, end: F.end, stump: addStump(t, h) }; // (step 56: kept for the replay)
    // the far billboard of its block goes (the rear-view mirror shows the billboards)
    const bk = pKey(Math.floor(t.x / IB), Math.floor(t.z / IB)), R = blocks.get(bk);
    if (R) { dropBlock(R); blocks.set(bk, makeBlock(R.bx, R.bz)); }
  };
  // (3 Dec, step 56, Ats: 'the replay shows the fallen trees from the start, before they were hit') the replay stands a snapped tree up
  // again (its stump hidden), lets it fall when the replayed car hits it, and puts it down where it lay at the end
  function setInst(t, m) { const I = findInst(t); if (I) { I.G.srcM.set(m, I.i * 16); for (const B of I.G.buf) B.sum = -1; if (lastPack) packTrees(I.C, ...lastPack); } }
  const _mz = new THREE.Matrix4().makeScale(0, 0, 0);
  function stumpShow(t, on) {
    if (!stumps || !t.brk || t.brk.stump < 0) return;
    if (on) _m0.compose(_ax.set(t.x, t.y - 0.25, t.z), _q.identity(), new THREE.Vector3(Math.max(0.035, t.tr || 0.08), t.brk.h + 0.25, Math.max(0.035, t.tr || 0.08)));
    stumps.setMatrixAt(t.brk.stump, on ? _m0 : _mz); stumps.instanceMatrix.needsUpdate = true;
  }
  const unfall = (t) => { for (let n = falling.length - 1; n >= 0; n--) if (falling[n].t === t) falling.splice(n, 1); };
  if (world.stage) world.treeReplay = {
    stand(t) { if (!t.brk) return; unfall(t); if (t.fallM) t.fallEnd = t.fallM; t.fallM = null; setInst(t, t.brk.m0); stumpShow(t, false); },
    fall(t) { if (!t.brk) return; unfall(t); t.fallM = null; stumpShow(t, true); falling.push({ t, m0: t.brk.m0, h: t.brk.h, ax: t.brk.ax, end: t.brk.end, t0: -1 }); },
    settle(t) { if (!t.brk) return; unfall(t); if (t.fallEnd) { t.fallM = t.fallEnd; setInst(t, t.fallM); } else falling.push({ t, m0: t.brk.m0, h: t.brk.h, ax: t.brk.ax, end: t.brk.end, t0: -1e9 }); stumpShow(t, true); },
  };
  function stepFalls(time) {
    for (let n = falling.length - 1; n >= 0; n--) {
      const F = falling[n]; if (F.t0 < 0) F.t0 = time;
      const u = Math.min(1, (time - F.t0) / 1.1), a = F.end * u * u; // (it tips slowly, then drops)
      const t = F.t, py = t.y - 0.2 + F.h;
      _m0.fromArray(F.m0); _ax.set(F.ax[0], 0, F.ax[2]).normalize();
      _m1.makeTranslation(-t.x, -py, -t.z).premultiply(new THREE.Matrix4().makeRotationAxis(_ax, a)).premultiply(new THREE.Matrix4().makeTranslation(t.x, py - 0.3 * u, t.z));
      _m0.premultiply(_m1);
      const m = _m0.toArray(); if (u >= 1) { t.fallM = m; falling.splice(n, 1); }
      const I = findInst(t);
      if (I) { I.G.srcM.set(m, I.i * 16); for (const B of I.G.buf) B.sum = -1; if (lastPack) packTrees(I.C, ...lastPack); }
    }
  }
  const boxDist = (C, x, z, half) => Math.hypot(Math.max(Math.abs(x - C.x) - half, 0), Math.max(Math.abs(z - C.z) - half, 0));
  // T: { lod0, dist, shadows }
  function updateTreesNew(camX, camZ, T, budgetMs, time) {
    windU.value = time;
    if (falling.length) stepFalls(time);
    if (!mtReady) return 0; // (model trees: until their texture is in and the billboards are baked)
    if (MT && T.imp !== impT) bakeViews(T);
    if (MT && T.lod0M) T = { ...T, lod0: T.lod0M };
    lodU.value.set(T.lod0, T.lod0 + FADE); edgeU.value.set(T.dist - 70, T.dist - 6);
    { const L = Math.min(T.lodM || 24, T.lod0 - 12); if (L !== lod2U.value.x) { lod2U.value.set(L, L + 6); nScanX = 1e9; } }
    const t0 = performance.now();
    if (T.dist !== tDist || T.lod0 !== tLod || T.shadows !== tShadows) { tDist = T.dist; tLod = T.lod0; tShadows = T.shadows; bScanX = 1e9; nScanX = 1e9; }
    const reach = T.lod0 + FADE + 5; // (5 m of slack: the near set is refreshed every 4 m of travel)
    if (Math.hypot(camX - nScanX, camZ - nScanZ) > 4) {
      nScanX = camX; nScanZ = camZ; nQueue = [];
      const R = Math.ceil((reach + 8) / TS) + 1, ccx = Math.floor(camX / TS), ccz = Math.floor(camZ / TS);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const cx = ccx + dx, cz = ccz + dz, d = Math.hypot(Math.max(Math.abs(camX - (cx + 0.5) * TS) - TS / 2, 0), Math.max(Math.abs(camZ - (cz + 0.5) * TS) - TS / 2, 0));
        if (d <= reach + 8 && !tCells.has(pKey(cx, cz))) nQueue.push({ cx, cz, d });
      }
      nQueue.sort((a, b) => b.d - a.d); // nearest last: taken with pop()
      for (const C of tCells.values()) { if (boxDist(C, camX, camZ, TS / 2) > reach + 60) dropCell(C); else if (C.n) packTrees(C, camX, camZ, reach, T.shadows); }
    }
    if (Math.hypot(camX - bScanX, camZ - bScanZ) > 24) {
      bScanX = camX; bScanZ = camZ; bQueue = [];
      const R = Math.ceil((T.dist + IB) / IB) + 1, ccx = Math.floor(camX / IB), ccz = Math.floor(camZ / IB);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const bx = ccx + dx, bz = ccz + dz, d = Math.hypot(Math.max(Math.abs(camX - (bx + 0.5) * IB) - IB / 2, 0), Math.max(Math.abs(camZ - (bz + 0.5) * IB) - IB / 2, 0));
        if (d <= T.dist + 30 && !blocks.has(pKey(bx, bz))) bQueue.push({ bx, bz, d });
      }
      bQueue.sort((a, b) => b.d - a.d);
      for (const R2 of blocks.values()) if (boxDist(R2, camX, camZ, IB / 2) > T.dist + 120) dropBlock(R2);
    }
    let built = 0;
    while (nQueue.length && (built === 0 || performance.now() - t0 < budgetMs)) {
      const q = nQueue.pop(), k = pKey(q.cx, q.cz);
      if (tCells.has(k)) continue;
      const C = makeCell(q.cx, q.cz);
      tCells.set(k, C); built++;
      if (C.n) packTrees(C, camX, camZ, reach, T.shadows);
    }
    while (bQueue.length && (built === 0 || performance.now() - t0 < budgetMs)) {
      const q = bQueue.pop(), k = pKey(q.bx, q.bz);
      if (!blocks.has(k)) { blocks.set(k, makeBlock(q.bx, q.bz)); built++; }
    }
    return built;
  }
  function clearTreesNew() { for (const C of [...tCells.values()]) dropCell(C); for (const R of [...blocks.values()]) dropBlock(R); nQueue = []; bQueue = []; nScanX = 1e9; bScanX = 1e9; }
  if (FLAGS.trees && renderer && MT) {
    flat = MT.protos;
    treeMats.mt0 = modelMat(0); treeMats.mt1 = modelMat(1); mtDepth = modelMat(0, true);
    MT.ready.then(() => { mtReady = true; }); // (updateTreesNew bakes the billboards: how many pictures is up to the preset)
  } else if (FLAGS.trees && renderer) { buildProtos(); bakeImpostors(); treeMats.leaf = instMat(true); treeMats.bark = instMat(false); treeMats.imp = impMat(); }

  // ---------------- roadside: bushes, rocks, delineator posts ----------------
  function buildRoadside(propMat) {
    const out = new THREE.Group();
    const L = new Buf(), rocks = new Mesher(), posts = new Mesher(), sink = new Buf();
    const { rx, rz, tx, tz, curv } = world.road;
    const M = world.M, hw = world.halfW;
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < M; i += 4) {
      const nx = -tz[i], nz = tx[i];
      for (const side of [-1, 1]) {
        const r = rnd();
        const d = hw + 2.2 + rnd() * 6;
        const x = rx[i] + nx * side * d + (rnd() - 0.5) * 3, z = rz[i] + nz * side * d + (rnd() - 0.5) * 3;
        if (world.nearestRoad(x, z, hw + 1.6)) continue;
        let near = false;
        for (const v of world.villages) if (Math.hypot(v.x - x, v.z - z) < 40) near = true;
        if (near || world.waterAt(x, z) > -1e8 || (world.pavedAt && (world.pavedAt(x, z) || world.sandAt(x, z) || (world.yardAt && world.yardAt(x, z))))) continue; // (not in a lake; step 92: not on the runway)
        const y = world.heightAt(x, z);
        if (r < 0.36) { // bush cluster
          const n = 4 + Math.floor(rnd() * 4), sz = 0.8 + rnd() * 1.0, tone = 0.7 + rnd() * 0.5;
          const cc = [x, y + sz * 0.6, z];
          // (step 35, his 'branches in the air': these card clumps float half a metre up. With the tree models (a rally stage) the bush is a
          // model shrub standing on the ground instead; the cards go to a buffer that is thrown away, so the random numbers stay the same)
          const Lb = MT ? sink : L;
          if (MT) { const k = pKey(Math.floor(x / TS), Math.floor(z / TS)); let a = roadShrubs.get(k); if (!a) roadShrubs.set(k, (a = [])); a.push({ x, z, y, h: 1.2 + sz * 1.1, kind: 2, site: 0, rot: tone * 9.7, r: 0, shrub: true }); }
          for (let k = 0; k < n; k++) {
            const C = [x + (rnd() - 0.5) * sz * 1.7, y + sz * (0.3 + rnd() * 0.7), z + (rnd() - 0.5) * sz * 1.7];
            const sh = tone * (0.8 + 0.4 * rnd());
            clump(Lb, C, sz * (0.9 + rnd() * 0.7), 1, cc, 0.5, [sh * 0.95, sh, sh * 0.7], rnd);
          }
        } else if (r < 0.46) { // boulder
          const sz = 0.35 + rnd() * rnd() * 1.4, ico = new THREE.IcosahedronGeometry(1, 1);
          const pa = ico.attributes.position, ix = ico.index;
          const grey = 0.28 + rnd() * 0.18, warm = rnd() * 0.06;
          // (step 35, his playtest: 'a tiny rock damages the car a lot, and here they are everywhere': on a stage every other one is left
          // out. The random numbers are still drawn, so the bushes and the rest of the verge stay where they were.)
          const keepRock = !world.stage || hash2(Math.floor(x * 2), Math.floor(z * 2), 131) >= 0.5;
          const V = [];
          for (let v = 0; v < pa.count; v++) {
            const px = pa.getX(v), py = pa.getY(v), pz = pa.getZ(v);
            const k = 1 + 0.28 * Math.sin(px * 3.1 + pz * 2.3 + seed) * Math.cos(py * 2.7 - px * 1.9);
            V.push([x + px * k * sz * 1.25, y + Math.max(py, -0.35) * k * sz * 0.8 + sz * 0.15, z + pz * k * sz * 1.05]);
          }
          const cnt = ix ? ix.count : pa.count;
          for (let f = 0; f < cnt; f += 3) {
            const a = ix ? ix.getX(f) : f, b = ix ? ix.getX(f + 1) : f + 1, c = ix ? ix.getX(f + 2) : f + 2;
            const j = 0.85 + rnd() * 0.3;
            if (keepRock) rocks.tri(V[a], V[b], V[c], [grey * j + warm, grey * j, grey * j - warm * 0.5]);
          }
          ico.dispose();
          if (keepRock && world.stage && world.addCollider) world.addCollider(x, z, sz * 1.02, sz); // (solid: the car stops against it and is damaged)
        }
      }
    }
    // (20 Nov) flowering verges, on every quality (Low has no grass tufts): stands of daisies, lupines or cow parsley and tansy along
    // the road in patches, on open ground only, up on the bank behind a ditch; crossed cards in the roadside leaf mesh (no extra draw calls)
    for (let i = 2; i < M; i += 2) {
      for (const side of [-1, 1]) {
        const nx = -tz[i] * side, nz = tx[i] * side, e = 1.2 + rnd() * 4.5;
        let x = rx[i] + nx * (hw + 0.4 + e), z = rz[i] + nz * (hw + 0.4 + e);
        const fp = flowerPatch(x, z);
        if (fp < 0.6 || rnd() > smoothstep(0.6, 0.74, fp) * 0.85) continue;
        const rq = world.nearestRoad(x, z, hw + 12);
        if (!rq || rq.d < hw + 1.3) continue;
        if (world.ditchAt && world.ditchAt(rq.idx, rq.t, rq.side) > 0.3 && rq.d - hw - 0.4 < 2.7) { x += nx * 1.6; z += nz * 1.6; } // (not in the ditch: on its bank)
        if (world.forestAt(x, z) > 0.3 || world.surfaceAt(x, z) !== SURF.GRASS || (world.openTrack || world.nearestTrack)(x, z, world.TW + 2) || world.waterAt(x, z) > -1e8) continue;
        let near = false;
        for (const v of world.villages) if (Math.hypot(v.x - x, v.z - z) < 45) near = true;
        if (near) continue;
        const kind = flowerKind(x, z), tile = 8 + kind, t = TILE[tile], u0 = t[0] + EPS, u1 = t[2] - EPS, v0 = t[1] + EPS, v1 = t[3] - EPS;
        const n = 2 + Math.floor(rnd() * 3);
        for (let q = 0; q < n; q++) {
          const px = x + (rnd() - 0.5) * 2.4, pz = z + (rnd() - 0.5) * 2.4, py = world.heightAt(px, pz);
          const w = 0.9 + rnd() * 0.6, h = kind === 0 ? 0.5 + rnd() * 0.3 : 0.85 + rnd() * 0.45, sh = 0.85 + rnd() * 0.25, rot = rnd() * 3.1416;
          const lo = [0.5 * sh, 0.52 * sh, 0.48 * sh], hi = [sh, sh, sh * 0.96], up = [0, 1, 0];
          for (let c = 0; c < 2; c++) {
            const a2 = rot + c * 1.5708, cx = Math.cos(a2) * w * 0.5, cz = Math.sin(a2) * w * 0.5;
            const i0 = L.vtx([px - cx, py - 0.05, pz - cz], up, u0, v0, lo), i1 = L.vtx([px + cx, py - 0.05, pz + cz], up, u1, v0, lo);
            const i2 = L.vtx([px + cx, py + h, pz + cz], up, u1, v1, hi), i3 = L.vtx([px - cx, py + h, pz - cz], up, u0, v1, hi);
            L.quad(i0, i1, i2, i3);
          }
        }
      }
    }
    // delineator posts on the tighter bends
    for (let i = 0; i < M; i += 3) {
      if (Math.abs(curv[i]) < 0.006) continue;
      const nx = -tz[i], nz = tx[i];
      for (const side of [-1, 1]) {
        const d = hw + 1.0, x = rx[i] + nx * side * d, z = rz[i] + nz * side * d;
        const y = world.heightAt(x, z);
        posts.box(x, y + 0.45, z, 0.1, 0.9, 0.1, 0, [0.62, 0.62, 0.6]);
        posts.box(x, y + 0.72, z, 0.105, 0.14, 0.105, 0, [0.9, 0.12, 0.08]);
        if (world.breakables) world.breakables.add({ x, z, r: 0.08, kind: 'post', boxes: [[x, y + 0.45, z, 0.1, 0.9, 0.1, 0, [0.62, 0.62, 0.6]], [x, y + 0.72, z, 0.105, 0.14, 0.105, 0, [0.9, 0.12, 0.08]]] }); // (step 57: the car knocks it over)
      }
    }
    if (L.count) { const m = new THREE.Mesh(L.build(), leafMat); out.add(m); }
    if (!rocks.empty) out.add(new THREE.Mesh(rocks.build(), propMat));
    if (!posts.empty) { const m = new THREE.Mesh(posts.build(), propMat); out.add(m); }
    if (MT) clearTreesNew(); // (cells built before this get rebuilt with the roadside shrubs)
    return out;
  }

  // ---------------- grass tufts around the car ----------------
  // New grass (?grass=0 for the old): the same tufts, but fewer of them stand up as the distance grows (each has a rank; the ones
  // above the local density sink into their own base, so nothing pops) and the ones left get wider, so the meadow keeps its cover.
  // A cell only draws the part of its tufts that can be standing at its distance.
  const grassUniforms = { gTime: { value: 0 }, gNear: { value: 30 }, gFar: { value: 50 }, gThin: { value: 0.3 } };
  const grassMat = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true });
  grassMat.onBeforeCompile = (sh) => {
    fixNormal(sh);
    Object.assign(sh.uniforms, grassUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float gTime, gNear, gFar, gThin;\n#define ATLAS_ROWS_F ' + ATLAS_ROWS.toFixed(1) + (FLAGS.grass ? '\nattribute vec4 aTuft;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float hgt = clamp(fract(uv.y * ATLAS_ROWS_F), 0.0, 1.0);
        float gd = length(position.xz - cameraPosition.xz);
        float gf = 1.0 - smoothstep(gNear, gFar, gd);
        transformed.y -= (1.0 - gf) * hgt * 0.9;
        float ph = position.x * 0.9 + position.z * 0.6;
        transformed.x += sin(gTime * 1.7 + ph) * 0.07 * hgt * hgt;
        transformed.z += cos(gTime * 1.3 + ph * 1.3) * 0.05 * hgt * hgt;` + (FLAGS.grass ? `
        float tdn = mix(1.0, gThin, smoothstep(gFar * 0.3, gFar, length(position.xz - aTuft.zw - cameraPosition.xz)));
        float tk = smoothstep(0.0, 0.07, tdn * 1.07 - aTuft.x);
        transformed.y -= aTuft.y * (1.0 - tk);
        transformed.xz += aTuft.zw * (min(inversesqrt(tdn), 1.6) - 1.0) * tk;` : ''));
  };
  grassMat.customProgramCacheKey = () => 'grass' + (FLAGS.grass ? '2' : ''); grassMat.name = 'grass';
  const GC = 12; // grass cell size
  // (20 Nov) smooth value noise for the flower patches and the kind of flower in each
  const vnoise = (x, z, cs, salt) => { const fx = x / cs, fz = z / cs, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
    const a = hash2(ix, iz, salt), b = hash2(ix + 1, iz, salt), c = hash2(ix, iz + 1, salt), d = hash2(ix + 1, iz + 1, salt); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; };
  const flowerPatch = (x, z) => 0.65 * vnoise(x, z, 34, 301) + 0.35 * vnoise(x, z, 11, 302);
  const flowerKind = (x, z) => Math.min(2, Math.floor(vnoise(x, z, 60, 303) * 3));
  const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let density = 1;
  const cells = new Map();
  const grassGroup = new THREE.Group();
  let gRadius = 0;
  function buildGrassCell(gx, gz) {
    const B = new Buf();
    const x0 = gx * GC, z0 = gz * GC, hw = world.halfW;
    const N = Math.round(380 * density);
    const up = [0, 1, 0];
    const ends = new Uint32Array(17); let ej = 0;
    if (FLAGS.grass) B.t = [];
    for (let k = 0; k < N; k++) {
      { const j = Math.floor(k * 16 / N); while (ej <= j) ends[ej++] = B.i.length; }
      const rank = (k + 0.5) / N;
      const x = x0 + hash2(gx * 131 + k, gz, 41) * GC, z = z0 + hash2(gx, gz * 137 + k, 43) * GC;
      const forest = world.forestAt(x, z);
      const wy = world.waterAt(x, z);
      if (wy > -1e8) { // lakeside: reeds standing in the shallows, nothing in deep water
        const hh = world.heightAt(x, z);
        if (hh < wy - 0.5 || hh > wy + 0.2 || hash2(k, gz, 77) > 0.16 || world.nearestTrack(x, z, world.TW + 4)) continue;
        const sh2 = 0.8 + hash2(k, gx, 79) * 0.4, rw = 0.8 + hash2(gx, k, 81) * 0.6, rh = 1.3 + hash2(gz, k, 83) * 0.9, rt = hash2(k, gz, 85) * 3.14, y0 = Math.min(hh, wy - 0.05);
        const t6 = TILE[6], ru0 = t6[0] + EPS, ru1 = t6[2] - EPS, rv0 = t6[1] + EPS, rv1 = t6[3] - EPS;
        for (let qq = 0; qq < 2; qq++) { const a = rt + qq * 1.5708, cx = Math.cos(a) * rw * 0.5, sz = Math.sin(a) * rw * 0.5; const lo = [0.2 * sh2, 0.26 * sh2, 0.12 * sh2], hi = [0.5 * sh2, 0.52 * sh2, 0.3 * sh2];
          const i0 = B.vtx([x - cx, y0, z - sz], up, ru0, rv0, lo), i1 = B.vtx([x + cx, y0, z + sz], up, ru1, rv0, lo), i2 = B.vtx([x + cx, y0 + rh, z + sz], up, ru1, rv1, hi), i3 = B.vtx([x - cx, y0 + rh, z - sz], up, ru0, rv1, hi); B.quad(i0, i1, i2, i3);
          if (B.t) B.t.push(rank, 0, -cx, -sz, rank, 0, cx, sz, rank, rh, cx, sz, rank, rh, -cx, -sz); }
        continue;
      }
      if (world.surfaceAt(x, z) !== SURF.GRASS) continue;
      if (world.nearestTrack(x, z, world.TW + 0.6)) continue;
      const rd = world.nearestRoad(x, z, hw + 1.1);
      if (rd) continue;
      // (20 Nov) the roadside: e = metres past the road edge, dd = how much of a ditch there is on this side (stage gravel roads)
      let e = 99, dd = 0;
      { const rq = world.nearestRoad(x, z, hw + 12.4); if (rq) { e = rq.d - (hw + 0.4); dd = world.ditchAt ? world.ditchAt(rq.idx, rq.t, rq.side) : 0; } }
      if (dd > 0.3 && e < 1.5 && hash2(k, gz * 3 + gx, 93) < 0.65 * dd) continue; // the ditch's foreslope: mostly bare soil
      const y = world.heightAt(x, z);
      const pick = hash2(k, gx * 7 + gz, 71);
      const rot = hash2(k, gx * 3 + gz, 61) * 3.1416, sh = 0.75 + hash2(k, gz * 5 + gx, 67) * 0.5, r1 = hash2(k, gx, 53), r2 = hash2(k, gz, 59);
      let tile = 3, w, h, lo, hi, quads = 2;
      if (forest > 0.4) { // forest floor: ferns, bilberry, a little grass
        if (pick < 0.34) { tile = 4; w = 1.0 + r1 * 0.9; h = 0.55 + r2 * 0.5; lo = [0.12 * sh, 0.24 * sh, 0.08 * sh]; hi = [0.24 * sh, 0.42 * sh, 0.13 * sh]; }
        else if (pick < 0.7) { tile = 5; w = 0.7 + r1 * 0.7; h = 0.4 + r2 * 0.4; lo = [0.12 * sh, 0.2 * sh, 0.07 * sh]; hi = [0.24 * sh, 0.38 * sh, 0.11 * sh]; }
        else if (pick < 0.85 || forest < 0.6) { w = 0.8 + r1 * 0.6; h = 0.25 + r2 * 0.3; lo = [0.12 * sh, 0.22 * sh, 0.08 * sh]; hi = [0.22 * sh, 0.38 * sh, 0.12 * sh]; }
        else continue;
      } else {
        const col = colorAt(x, z);
        const dry = col[0] > col[1] * 1.1;
        // (20 Nov) flowering verges: in patches (a 34 m value noise), mostly within ten metres of the road, a few out in the meadows;
        // one kind per patch (daisies and buttercups, lupines, cow parsley and tansy), taller than the grass around them
        const fp = flowerPatch(x, z), fv = e < 10.5 && !(dd > 0.3 && e < 2.3) ? smoothstep(0.58, 0.72, fp) * 0.55 : smoothstep(0.74, 0.84, fp) * 0.3;
        if (forest < 0.3 && fv > 0 && hash2(k, gx * 11 + gz, 91) < fv) {
          const kind = flowerKind(x, z); tile = 8 + kind;
          w = 0.8 + r1 * 0.7; h = kind === 0 ? 0.5 + r2 * 0.35 : 0.85 + r2 * 0.5;
          const f = 0.82 + (sh - 0.75) * 0.3; lo = [0.5 * f, 0.52 * f, 0.48 * f]; hi = [f, f, f * 0.96];
        } else if (pick < 0.16 && forest < 0.25) { tile = 6; w = 0.9 + r1 * 0.7; h = 0.7 + r2 * 0.6; const c = dry ? [0.6, 0.52, 0.28] : [0.36, 0.5, 0.2]; lo = c.map((v) => v * sh * 0.7); hi = c.map((v) => v * sh * 1.25); }
        else if (pick < 0.2 && forest > 0.1) { tile = 5; w = 0.8 + r1 * 0.8; h = 0.5 + r2 * 0.5; lo = [0.22 * sh, 0.34 * sh, 0.1 * sh]; hi = [0.38 * sh, 0.55 * sh, 0.16 * sh]; }
        else { w = 0.9 + r1 * 0.8; h = 0.3 + r2 * 0.42; lo = [col[0] * sh * 0.8, col[1] * sh * 0.8, col[2] * sh * 0.8]; hi = [col[0] * sh * 1.32, col[1] * sh * 1.22, col[2] * sh * 1.0]; }
      }
      if (dd > 0.3 && e > 1.4 && e < 2.4 && tile < 8) { h *= 1.25; lo = lo.map((v) => v * 0.8); hi = hi.map((v) => v * 0.85); } // damp, lush grass in the ditch bottom
      const t = TILE[tile], u0 = t[0] + EPS, u1 = t[2] - EPS, v0 = t[1] + EPS, v1 = t[3] - EPS;
      for (let q = 0; q < quads; q++) {
        const a = rot + q * 1.5708, cx = Math.cos(a) * w * 0.5, sz = Math.sin(a) * w * 0.5;
        const i0 = B.vtx([x - cx, y - 0.04, z - sz], up, u0, v0, lo), i1 = B.vtx([x + cx, y - 0.04, z + sz], up, u1, v0, lo);
        const i2 = B.vtx([x + cx, y + h, z + sz], up, u1, v1, hi), i3 = B.vtx([x - cx, y + h, z - sz], up, u0, v1, hi);
        B.quad(i0, i1, i2, i3);
        if (B.t) B.t.push(rank, 0, -cx, -sz, rank, 0, cx, sz, rank, h + 0.04, cx, sz, rank, h + 0.04, -cx, -sz);
      }
    }
    if (!B.count) return null;
    while (ej < 17) ends[ej++] = B.i.length;
    const m = new THREE.Mesh(B.build(), grassMat);
    m.frustumCulled = true; m.receiveShadow = true;
    m.userData.ends = ends; m.userData.cx = x0 + GC / 2; m.userData.cz = z0 + GC / 2;
    if (FLAGS.grass) m.geometry.boundingSphere.radius += 1.2; // (tufts widen with distance)
    return m;
  }
  function updateGrass(cam, radius, time, budget = 2) {
    grassUniforms.gTime.value = time;
    if (radius !== gRadius) {
      gRadius = radius;
      for (const [, c] of cells) { if (c.mesh) { grassGroup.remove(c.mesh); c.mesh.geometry.dispose(); } }
      cells.clear();
    }
    if (radius <= 0) return;
    grassUniforms.gNear.value = radius * 0.55; grassUniforms.gFar.value = radius;
    if (FLAGS.stream) return updateGrassNew(cam, radius, budget);
    const gx0 = Math.floor(cam.x / GC), gz0 = Math.floor(cam.z / GC), R = Math.ceil(radius / GC) + 1;
    const todo = [];
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const gx = gx0 + dx, gz = gz0 + dz, key = gx + ',' + gz;
      if (cells.has(key)) continue;
      const d = Math.hypot((gx + 0.5) * GC - cam.x, (gz + 0.5) * GC - cam.z);
      if (d < radius + GC * 0.6) todo.push({ gx, gz, key, d });
    }
    todo.sort((a, b) => a.d - b.d);
    for (let i = 0; i < Math.min(budget, todo.length); i++) {
      const t = todo[i], mesh = buildGrassCell(t.gx, t.gz);
      cells.set(t.key, { mesh });
      if (mesh) grassGroup.add(mesh);
    }
    for (const [key, c] of cells) {
      const [gx, gz] = key.split(',').map(Number);
      if (Math.hypot((gx + 0.5) * GC - cam.x, (gz + 0.5) * GC - cam.z) > radius + GC * 2) {
        if (c.mesh) { grassGroup.remove(c.mesh); c.mesh.geometry.dispose(); }
        cells.delete(key);
      }
    }
  }
  // new streaming: look for missing / stale cells only after the car has moved a little; no per-frame garbage
  let gTodo = [], gScanX = 1e9, gScanZ = 1e9;
  const gKey = (gx, gz) => (gx + 32768) * 65536 + (gz + 32768);
  // how much of a cell's tufts can be standing when its nearest point is d away (same curve as the shader)
  function grassRange(mesh, d, radius) {
    const dn = Math.max(0, d - GC * 0.71 - 1.5), t = Math.min(1, Math.max(0, (dn - radius * 0.3) / (radius * 0.7))), dens = 1 - 0.7 * t * t * (3 - 2 * t);
    mesh.geometry.setDrawRange(0, mesh.userData.ends[Math.min(16, Math.ceil(Math.min(1, dens * 1.07) * 16))]);
  }
  function updateGrassNew(cam, radius, budget) {
    if (cells.size === 0 && gTodo.length === 0) gScanX = 1e9;
    if (Math.hypot(cam.x - gScanX, cam.z - gScanZ) > 1.5) {
      gScanX = cam.x; gScanZ = cam.z; gTodo = [];
      const gx0 = Math.floor(cam.x / GC), gz0 = Math.floor(cam.z / GC), R = Math.ceil(radius / GC) + 1;
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const gx = gx0 + dx, gz = gz0 + dz;
        if (cells.has(gKey(gx, gz))) continue;
        const d = Math.hypot((gx + 0.5) * GC - cam.x, (gz + 0.5) * GC - cam.z);
        if (d < radius + GC * 0.6) gTodo.push({ gx, gz, d });
      }
      gTodo.sort((a, b) => b.d - a.d); // nearest last: taken with pop()
      for (const [key, c] of cells) {
        const d = Math.hypot((c.gx + 0.5) * GC - cam.x, (c.gz + 0.5) * GC - cam.z);
        if (d > radius + GC * 2) { if (c.mesh) { grassGroup.remove(c.mesh); c.mesh.geometry.dispose(); } cells.delete(key); continue; }
        if (FLAGS.grass && c.mesh) grassRange(c.mesh, d, radius);
      }
    }
    const t0 = performance.now();
    for (let i = 0; gTodo.length && (i === 0 || budget > 100 || performance.now() - t0 < 2); i++) { // (a couple of milliseconds a frame; a full budget when priming)
      const t = gTodo.pop(), key = gKey(t.gx, t.gz);
      if (cells.has(key)) continue;
      const mesh = buildGrassCell(t.gx, t.gz);
      if (mesh && FLAGS.grass) grassRange(mesh, t.d, radius);
      cells.set(key, { mesh, gx: t.gx, gz: t.gz });
      if (mesh) grassGroup.add(mesh);
    }
  }
  // wetness darkening and quality changes have to reach the new tree materials too
  function setTint(lm, bk) { for (const k of ['leaf', 'mt0', 'mt1', 'imp']) if (treeMats[k]) treeMats[k].color.setScalar(lm); if (treeMats.bark) treeMats.bark.color.setScalar(bk); }
  function refreshMats() { for (const k in treeMats) if (treeMats[k]) treeMats[k].needsUpdate = true; rockMat.needsUpdate = true; }
  return { lodU, treeGroup, impInfo: () => ({ imp, IV, IS, IC, IR, IMP_TILE, flat }), treeModelOf: (t) => (MT ? MT.protos[treeLook(t, {}).p].name : null), updateTrees: updateTreesNew, clearTrees: clearTreesNew, setTint, refreshMats, get treeCells() { return tCells.size + blocks.size; },
    leafMat, barkMat, grassMat, buildTrees, buildRoadside, grassGroup, updateGrass, setDensity(d) { if (d !== density) { density = d; for (const [, c] of cells) { if (c.mesh) { grassGroup.remove(c.mesh); c.mesh.geometry.dispose(); } } cells.clear(); } }, setCastShadow(on) { /* trees only */ } };
}

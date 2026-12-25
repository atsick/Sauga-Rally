// Procedural textures: tileable noise, ground detail, road surfaces (colour + height/roughness)
// and the foliage / bark atlases. Everything is generated once at start-up.
import * as THREE from 'three';

const smooth = (t) => t * t * (3 - 2 * t);
function hashI(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// tileable value noise on an N x N grid with `cells` lattice cells
export function tileValue(N, cells, seed) {
  const out = new Float32Array(N * N), k = cells / N;
  for (let y = 0; y < N; y++) {
    const fy = y * k, j0 = Math.floor(fy), ty = smooth(fy - j0), j1 = (j0 + 1) % cells, jj = j0 % cells;
    for (let x = 0; x < N; x++) {
      const fx = x * k, i0 = Math.floor(fx), tx = smooth(fx - i0), i1 = (i0 + 1) % cells, ii = i0 % cells;
      const a = hashI(ii, jj, seed), b = hashI(i1, jj, seed), c = hashI(ii, j1, seed), d = hashI(i1, j1, seed);
      out[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}
export function tileFbm(N, cells, oct, seed, gain = 0.5) {
  const out = new Float32Array(N * N);
  let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    const f = tileValue(N, cells * (1 << o), seed + o * 17);
    for (let i = 0; i < out.length; i++) out[i] += f[i] * amp;
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
// tileable cellular noise: nearest / second-nearest feature distance (in cells) and a per-cell id
export function tileWorley(N, C, seed) {
  const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N), id = new Float32Array(N * N);
  const px = new Float32Array(C * C), py = new Float32Array(C * C);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { px[j * C + i] = hashI(i, j, seed); py[j * C + i] = hashI(i, j, seed + 99); }
  const k = C / N;
  for (let y = 0; y < N; y++) {
    const fy = y * k, cy = Math.floor(fy);
    for (let x = 0; x < N; x++) {
      const fx = x * k, cx = Math.floor(fx);
      let d1 = 9, d2 = 9, best = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const ci = cx + ox, cj = cy + oy;
        const wi = ((ci % C) + C) % C, wj = ((cj % C) + C) % C;
        const dx = ci + px[wj * C + wi] - fx, dy = cj + py[wj * C + wi] - fy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; best = hashI(wi, wj, seed + 7); } else if (d < d2) d2 = d;
      }
      const o = y * N + x; f1[o] = d1; f2[o] = d2; id[o] = best;
    }
  }
  return { f1, f2, id };
}

function dataTexture(N, rgba, srgb, repeat = true) {
  const t = new THREE.DataTexture(rgba, N, N, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// ground detail: R = mid-scale mottling, G = large-scale patches, B = blade-scale speckle
export function makeDetailTexture() {
  const N = 256;
  const r = tileFbm(N, 6, 4, 3), g = tileFbm(N, 3, 3, 11), b1 = tileValue(N, 64, 21), b2 = tileFbm(N, 32, 3, 29);
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const rr = Math.min(1, Math.max(0, (r[i] - 0.5) * 1.8 + 0.5));
    px[i * 4] = rr * 255; px[i * 4 + 1] = g[i] * 255; px[i * 4 + 2] = Math.min(1, (b1[i] * 0.4 + b2[i] * 0.6)) * 255; px[i * 4 + 3] = 255;
  }
  return dataTexture(N, px, false);
}

// ---- road surfaces ----
// returns { map, orm } textures; u across the ribbon (road + soft verges), v along 7.2 m
export const ROAD_TILE = 7.2;
export const ROAD_WIDTH_FACTOR = 1.14; // ribbon width relative to the road: 0.5 m verge each side

function pack(N, fn, srgbMap) {
  const col = new Uint8Array(N * N * 4), orm = new Uint8Array(N * N * 4);
  const o = [0, 0, 0, 0, 0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    fn(x, y, o);
    const i = (y * N + x) * 4;
    col[i] = Math.min(255, Math.max(0, o[0])); col[i + 1] = Math.min(255, Math.max(0, o[1])); col[i + 2] = Math.min(255, Math.max(0, o[2]));
    col[i + 3] = Math.min(255, Math.max(0, o[3]));
    orm[i] = Math.min(255, Math.max(0, o[4])); orm[i + 1] = Math.min(255, Math.max(0, o[5])); orm[i + 2] = 255; orm[i + 3] = 255;
  }
  return { map: dataTexture(N, col, true), orm: dataTexture(N, orm, false) };
}

// (step 121) stone streets, 7.2 m along and hw * 2.28 across: 'cobble' = old split fieldstone cobbles (Lossi, Oru, Lille in Tartu), rounded, uneven, dark joints;
// 'setts' = the flat cut paving of the pedestrian streets (Küütri, Rüütli, Raekoja plats, Küüni): rows of 20 x 12 cm stones, beige-grey with a pink cast
export function makeStoneTextures(kind, wTot) {
  const N = 512, fine = tileFbm(N, 64, 3, 5), big = tileFbm(N, 4, 3, 13), grain = tileValue(N, 256, 31), warp = tileFbm(N, 24, 3, 43), old = kind === 'cobble';
  const nr = old ? 40 : 60, nc = Math.round(wTot / (old ? 0.2 : 0.21)); // (rows along the 7.2 m tile, stones across)
  const h01 = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  return pack(N, (x, y, o) => {
    const i = y * N + x, w = old ? 0.34 : 0.05, yy = y / N * nr + (warp[i] - 0.5) * w, row = Math.floor(yy), r = ((row % nr) + nr) % nr;
    const xx = x / N * nc + (r % 2) * 0.5 + (old ? (h01(r, 0, 1) - 0.5) * 0.5 : 0) + (warp[(i + 9001) % (N * N)] - 0.5) * w, c = Math.floor(xx), id = h01(r, c, 2), id2 = h01(r, c, 3);
    const ex = Math.min(xx - c, 1 - xx + c), ey = Math.min(yy - row, 1 - yy + row); // (0 at the joint .. 0.5 in the middle, in stones)
    const jw = old ? 0.1 + 0.06 * id2 : 0.05, e = old ? Math.min(ex, ey, Math.hypot(ex, ey) * 0.72) : Math.min(ex, ey), st = Math.min(1, Math.max(0, (e - jw) / (old ? 0.13 : 0.05)));
    let l = (old ? 92 + 62 * id : 142 + 30 * id) * (0.86 + 0.28 * fine[i]) * (0.88 + 0.24 * big[i]) * (0.94 + 0.12 * grain[i]);
    let R = l * (old ? 1.02 + 0.1 * id2 : 1.05 + 0.05 * id2), G = l * (old ? 0.98 : 0.97), B = l * (old ? 0.97 - 0.07 * id2 : 0.9);
    const j = 1 - st, jl = old ? 46 + 20 * grain[i] : 92; R += (jl * 1.04 - R) * j; G += (jl - G) * j; B += (jl * 0.88 - B) * j;
    o[0] = R; o[1] = G; o[2] = B; o[3] = 255; o[4] = (old ? 0.2 + 0.62 * Math.sqrt(st) + 0.14 * (id - 0.5) : 0.45 + 0.2 * st) * 255; o[5] = (0.94 - (old ? 0.24 : 0.16) * st) * 255;
  });
}

export function makeRoadTextures(kind, noLines) { // noLines: a narrow village road without painted lines (rally stages)
  const N = 512, hw = 3.6, wTot = hw * 2 * ROAD_WIDTH_FACTOR;
  const fine = tileFbm(N, 64, 3, 5), mid = tileFbm(N, 16, 4, 9), big = tileFbm(N, 4, 3, 13), grain = tileValue(N, 256, 31);
  const warp = tileFbm(N, 8, 3, 41);
  const wor = kind === 'gravel' ? tileWorley(N, 150, 3) : kind === 'dirt' ? tileWorley(N, 36, 5) : kind === 'mud' ? tileWorley(N, 22, 7) : null;
  const clod = kind === 'dirt' || kind === 'mud' ? tileWorley(N, 9, 15) : null;
  // tarmac cracks: a few meandering lines drawn into a height mask
  const crack = new Float32Array(N * N);
  if (kind === 'tarmac') {
    let s = 77;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let c = 0; c < 9; c++) {
      let x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI * 2;
      const len = 60 + rnd() * 160;
      for (let t = 0; t < len; t++) {
        a += (rnd() - 0.5) * 0.5; x += Math.cos(a) * 1.2; y += Math.sin(a) * 1.2;
        const xi = ((Math.round(x) % N) + N) % N, yi = ((Math.round(y) % N) + N) % N;
        crack[yi * N + xi] = 1; crack[yi * N + ((xi + 1) % N)] = Math.max(crack[yi * N + ((xi + 1) % N)], 0.5);
      }
    }
  }
  const dashLen = 0.4; // fraction of the tile with centre dash
  return pack(N, (x, y, o) => {
    const i = y * N + x;
    const u = x / N, v = y / N;
    const xm = (u - 0.5) * wTot; // metres from the road centre
    const ax = Math.abs(xm);
    const f = fine[i], m = mid[i], bg = big[i], gr = grain[i];
    // ragged outer edge of the verge
    const edgeNoise = (warp[i] - 0.5) * 0.7 + (fine[i] - 0.5) * 0.25;
    const dEdge = (hw + 0.5 - ax) + edgeNoise; // metres inside the outer edge
    let a = Math.min(1, Math.max(0, dEdge / 0.28));
    let R, G, B, rough, h;
    // wheel tracks at +-0.95 m
    const tr = Math.exp(-(((ax - 0.95) / 0.38) ** 2));
    const berm = Math.exp(-(((ax - 0.0) / 0.45) ** 2)) + Math.exp(-(((ax - 2.55) / 0.55) ** 2));
    if (kind === 'tarmac') {
      const sp = 0.78 + 0.5 * gr * (0.6 + 0.4 * f);
      let l = 70 * sp * (0.9 + 0.2 * bg) * (1 - 0.1 * tr) + 6 * m;
      // patches
      const patch = smoothPatch(mid[(i + 7919) % (N * N)]);
      l *= 1 - 0.1 * patch;
      R = l * 1.0; G = l * 1.02; B = l * 1.06;
      rough = 0.82 - 0.12 * tr + 0.1 * gr; h = 0.5 + 0.35 * (gr - 0.5) + 0.1 * (f - 0.5);
      const ck = crack[i];
      if (ck > 0) { R *= 0.35; G *= 0.35; B *= 0.35; h -= 0.4 * ck; }
      // paint: edge lines at 3.15 m and a dashed centre line
      const wearP = Math.min(1, Math.max(0, (fine[(i + 131) % (N * N)] - 0.28) * 3.0));
      const edgeLine = Math.abs(ax - 3.12) < 0.07 ? 1 : 0;
      const dash = (v % 1) < dashLen && ax < 0.07 ? 1 : 0;
      const paint = noLines ? 0 : Math.max(edgeLine, dash) * wearP;
      if (paint > 0) { const p = 205 + 25 * f; R = R + (p - R) * paint; G = G + (p - G) * paint; B = B + (p - B * 1.0) * paint * 0.96; rough = rough + (0.7 - rough) * paint; h += 0.06 * paint; }
      // verge: dust and gravel spilling over the edge
      const out = Math.min(1, Math.max(0, (ax - 3.55) / 0.5));
      if (out > 0) { const k = out; R += (122 - R) * k; G += (108 - G) * k; B += (88 - B) * k; rough += (0.98 - rough) * k; h += 0.2 * k * (gr - 0.3); }
      const edgeDust = Math.min(1, Math.max(0, (ax - 3.3) / 0.35)) * 0.4;
      R += (110 - R) * edgeDust * 0.5; G += (98 - G) * edgeDust * 0.5; B += (80 - B) * edgeDust * 0.5;
    } else if (kind === 'gravel') {
      const w = wor, pebble = Math.min(1, w.f1[i] * 1.5), id = w.id[i];
      const tone = 0.8 + 0.34 * id;
      let l = 148 * tone * (0.8 + 0.4 * m) * (0.9 + 0.2 * f);
      const crev = 1 - Math.min(1, (w.f2[i] - w.f1[i]) * 3.2);
      l *= 1 - 0.22 * crev * crev;
      const comp = tr * 0.9;
      l *= 1 - 0.28 * comp + 0.12 * berm;
      R = l * (1.0 + 0.05 * (id - 0.5)); G = l * (0.955 + 0.04 * id); B = l * (0.85 + 0.06 * (1 - id));
      // dusty fines in the compacted tracks
      R += 14 * comp; G += 12 * comp; B += 8 * comp;
      rough = 0.97 - 0.12 * comp; h = 0.82 - pebble * 0.6 - 0.18 * comp + 0.12 * berm;
      const out = Math.min(1, Math.max(0, (ax - 3.45) / 0.6));
      if (out > 0) { R += (110 - R) * out * 0.6; G += (112 - G) * out * 0.6; B += (62 - B) * out * 0.6; }
    } else if (kind === 'dirt') {
      const w = wor, c = clod;
      const clodH = Math.min(1, w.f1[i] * 1.3), id = w.id[i];
      let l = 1 * (0.82 + 0.36 * m) * (0.85 + 0.3 * id);
      l *= 1 - 0.25 * Math.min(1, c.f1[i] * 1.4) * (1 - tr * 0.8);
      const rutDark = 1 - 0.38 * tr;
      R = 116 * l * rutDark; G = 88 * l * rutDark; B = 58 * l * rutDark;
      // sun-dried crust between the tracks
      R += 12 * berm; G += 9 * berm; B += 4 * berm;
      // weeds along the middle and edges
      const weed = Math.min(1, Math.max(0, (m - 0.55) * 4)) * (Math.exp(-((ax / 0.5) ** 2)) * 0.8 + Math.exp(-(((ax - 3.2) / 0.5) ** 2)));
      R += (70 - R) * weed * 0.7; G += (96 - G) * weed * 0.7; B += (36 - B) * weed * 0.7;
      rough = 0.9 - 0.22 * tr; h = 0.7 - 0.2 * tr - 0.2 * clodH * (1 - tr) + 0.08 * f;
    } else { // mud
      const w = wor, c = clod;
      const id = w.id[i];
      const ruts = Math.exp(-(((ax - 0.95) / 0.42) ** 2));
      const wet = Math.min(1, Math.max(0, (ruts * 1.15 + (bg - 0.5) * 0.9 + (m - 0.5) * 0.5 - 0.35) * 4));
      const lump = Math.min(1, w.f1[i] * 1.5);
      let l = (0.7 + 0.5 * m) * (0.85 + 0.3 * id);
      l *= 1 - 0.3 * Math.min(1, c.f1[i] * 1.3) * (1 - ruts);
      R = 70 * l; G = 52 * l; B = 38 * l;
      R *= 1 - 0.5 * wet; G *= 1 - 0.45 * wet; B *= 1 - 0.38 * wet;
      rough = 0.7 - 0.6 * wet; h = 0.65 - 0.4 * ruts * (1 - 0.5 * wet) - 0.18 * lump * (1 - wet) + 0.05 * f;
      // sheen of standing water
      if (wet > 0.6) { R += 8 * wet; G += 12 * wet; B += 16 * wet; }
    }
    o[0] = R; o[1] = G; o[2] = B; o[3] = a * 255;
    o[4] = h * 255; o[5] = rough * 255;
  });
}
function smoothPatch(v) { const t = Math.min(1, Math.max(0, (v - 0.6) * 6)); return t * t * (3 - 2 * t); }

// ---- foliage atlas (alpha cut-outs): 0 spruce twig, 1 leaf clump, 2 pine needle tuft, 3 fern/bush ----
// 4 x 2 grid of 512 px tiles: 0 spruce twig, 1 broadleaf clump, 2 pine needle tufts, 3 grass tuft,
// 4 fern, 5 bilberry shrub, 6 tall meadow grass, 7 spare
export const ATLAS_COLS = 4, ATLAS_ROWS = 3; // (20 Nov: a third row for the flowering verges, tiles 8-10)
export function makeFoliageAtlas() {
  const T = 512, cv = document.createElement('canvas');
  cv.width = T * ATLAS_COLS; cv.height = T * ATLAS_ROWS;
  const g = cv.getContext('2d');
  let s = 12345;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const rgb = (r, gg, b, k = 1) => `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(gg * k))},${Math.min(255, Math.round(b * k))})`;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const org = (i) => [(i % ATLAS_COLS) * T, Math.floor(i / ATLAS_COLS) * T];

  // ---- tile 0: spruce twig, hanging from the top centre. Dark inner needles, bright new growth at the tips.
  {
    const [ox, oy] = org(0);
    const branch = (x0, y0, ang, len, depth) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      g.strokeStyle = rgb(58, 42, 30); g.lineWidth = depth === 0 ? 7 : depth === 1 ? 3.6 : 1.8;
      g.beginPath(); g.moveTo(ox + x0, oy + y0); g.lineTo(ox + x1, oy + y1); g.stroke();
      const step = depth === 2 ? 3.4 : 3.8, nn = Math.floor(len / step);
      for (let k = 0; k < nn; k++) {
        const t = k / nn, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        for (const sd of [-1, 1]) {
          const a = ang + sd * (0.5 + rnd() * 0.75), nl = (10 + rnd() * 11) * (1 - 0.3 * t) * (depth === 0 ? 1.25 : 1);
          const tone = 0.5 + rnd() * 0.65, tip = depth === 0 ? 0.25 : 0.2 + 0.8 * t; // outer shoots are lighter
          g.strokeStyle = rgb(30 + 38 * tip, 62 + 52 * tip, 30 + 8 * tip, tone); g.lineWidth = 2.1;
          g.beginPath(); g.moveTo(ox + px, oy + py); g.lineTo(ox + px + Math.cos(a) * nl, oy + py + Math.sin(a) * nl); g.stroke();
        }
      }
      if (depth < 2) {
        const nb = depth === 0 ? 17 : 5;
        for (let k = 0; k < nb; k++) {
          const t = 0.12 + (k / nb) * 0.84, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
          for (const sd of [-1, 1]) branch(px, py, ang + sd * (0.78 + rnd() * 0.4) + (depth === 0 ? 0.0 : 0.12 * sd), len * (0.5 - 0.4 * t) * (depth === 0 ? 1 : 0.9) + 8, depth + 1);
        }
      }
    };
    branch(256, 6, Math.PI / 2, 490, 0);
  }
  // ---- tile 1: broadleaf clump (birch, alder, bushes)
  {
    const [ox, oy] = org(1);
    g.strokeStyle = rgb(70, 52, 34); g.lineWidth = 3;
    for (let k = 0; k < 9; k++) { const a = rnd() * 6.28, l = 120 + rnd() * 90; g.beginPath(); g.moveTo(ox + 256, oy + 256); g.lineTo(ox + 256 + Math.cos(a) * l, oy + 256 + Math.sin(a) * l * 0.9); g.stroke(); }
    for (let k = 0; k < 1500; k++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 238;
      const x = 256 + Math.cos(a) * rr * 1.04, y = 256 + Math.sin(a) * rr * 0.94;
      const tone = 0.72 + rnd() * 0.72, yel = rnd() * 0.35, rot = rnd() * Math.PI, lw = 7 + rnd() * 7, lh = 4.5 + rnd() * 3.5;
      g.save(); g.translate(ox + x, oy + y); g.rotate(rot);
      g.fillStyle = rgb((66 + 60 * yel) * tone, (116 + 18 * yel) * tone, 34 * tone);
      g.beginPath(); g.moveTo(-lw, 0); g.quadraticCurveTo(0, -lh * 1.2, lw, 0); g.quadraticCurveTo(0, lh * 1.2, -lw, 0); g.fill();
      g.strokeStyle = rgb(50 * tone, 90 * tone, 30 * tone, 0.8); g.lineWidth = 0.9; g.beginPath(); g.moveTo(-lw, 0); g.lineTo(lw, 0); g.stroke();
      g.restore();
    }
  }
  // ---- tile 2: Scots pine needle tufts: radial bursts of long paired needles on short twigs
  {
    const [ox, oy] = org(2);
    for (let b = 0; b < 85; b++) {
      const a = rnd() * Math.PI * 2, rr = Math.pow(rnd(), 0.6) * 205;
      const cx = 256 + Math.cos(a) * rr * 1.0, cy = 256 + Math.sin(a) * rr * 0.75;
      const nn = 34 + Math.floor(rnd() * 30), baseTone = 0.55 + rnd() * 0.6, spread = 1.7 + rnd() * 1.4, dir = rnd() * 6.28;
      for (let k = 0; k < nn; k++) {
        const na = dir + (rnd() - 0.5) * spread * 2, len = 38 + rnd() * 44, tone = baseTone * (0.8 + rnd() * 0.45);
        g.strokeStyle = rgb(44 * tone, 86 * tone, 60 * tone); g.lineWidth = 1.9;
        g.beginPath(); g.moveTo(ox + cx, oy + cy); g.quadraticCurveTo(ox + cx + Math.cos(na) * len * 0.5, oy + cy + Math.sin(na) * len * 0.5 - 4, ox + cx + Math.cos(na) * len, oy + cy + Math.sin(na) * len); g.stroke();
      }
      g.strokeStyle = rgb(70, 50, 34); g.lineWidth = 3;
      g.beginPath(); g.moveTo(ox + cx, oy + cy); g.lineTo(ox + cx - Math.cos(dir) * 16, oy + cy - Math.sin(dir) * 16); g.stroke();
    }
  }
  // ---- tile 3: grass tuft rising from the bottom centre (near-white: vertex colour supplies the hue)
  {
    const [ox, oy] = org(3);
    for (let k = 0; k < 170; k++) {
      const x0 = 256 + (rnd() - 0.5) * 230, h = 170 + rnd() * 320, lean = (rnd() - 0.5) * 230;
      const tone = 0.62 + rnd() * 0.5, w = 8.5 - 5 * rnd();
      const x1 = x0 + lean, y1 = 510 - h, cxp = x0 + lean * 0.15, cyp = 510 - h * 0.62;
      g.fillStyle = rgb(206 * tone, 222 * tone, 170 * tone);
      g.beginPath();
      g.moveTo(ox + x0 - w, oy + 511); g.quadraticCurveTo(ox + cxp - w * 0.45, oy + cyp, ox + x1, oy + y1);
      g.quadraticCurveTo(ox + cxp + w * 0.45, oy + cyp, ox + x0 + w, oy + 511);
      g.closePath(); g.fill();
    }
  }
  // ---- tile 4: fern: arching fronds with paired leaflets
  {
    const [ox, oy] = org(4);
    for (let f = 0; f < 9; f++) {
      const lean = (f / 8 - 0.5) * 2.5 + (rnd() - 0.5) * 0.3, L = 300 + rnd() * 180, curve = lean * 0.85 + (rnd() - 0.5) * 0.3;
      const bx = 256 + lean * 24, by = 508;
      const P = (t) => { const a = -Math.PI / 2 + lean * 0.55 + curve * t * t; return [bx + Math.cos(a) * L * t + curve * 90 * t * t, by + Math.sin(a) * L * t * (1 - 0.15 * t)]; };
      g.strokeStyle = rgb(150, 175, 110); g.lineWidth = 3.5;
      g.beginPath(); let p0 = P(0); g.moveTo(ox + p0[0], oy + p0[1]);
      for (let t = 0.05; t <= 1.001; t += 0.05) { const q = P(t); g.lineTo(ox + q[0], oy + q[1]); } g.stroke();
      for (let t = 0.1; t < 0.99; t += 0.02) {
        const q = P(t), q2 = P(Math.min(1, t + 0.02)), ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]);
        const ll = (84 * Math.pow(1 - t, 0.6) + 8) * (0.8 + 0.4 * rnd()), tone = 0.7 + rnd() * 0.45;
        for (const sd of [-1, 1]) {
          const a = ang + sd * (0.95 - 0.25 * t);
          g.fillStyle = rgb(200 * tone, 228 * tone, 164 * tone);
          g.save(); g.translate(ox + q[0], oy + q[1]); g.rotate(a);
          g.beginPath(); g.ellipse(ll * 0.5, 0, ll * 0.5, 5.2 * (1 - 0.4 * t) + 1.4, 0, 0, Math.PI * 2); g.fill(); g.restore();
        }
      }
    }
  }
  // ---- tile 5: bilberry / heather shrub: thin woody stems with many small leaves
  {
    const [ox, oy] = org(5);
    for (let st = 0; st < 22; st++) {
      let x = 256 + (rnd() - 0.5) * 120, y = 508, a = -Math.PI / 2 + (rnd() - 0.5) * 1.1;
      const len = 170 + rnd() * 270;
      g.strokeStyle = rgb(92, 70, 48); g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(ox + x, oy + y);
      const pts = [];
      for (let d = 0; d < len; d += 12) { a += (rnd() - 0.5) * 0.4; x += Math.cos(a) * 12; y += Math.sin(a) * 12; pts.push([x, y, a]); g.lineTo(ox + x, oy + y); }
      g.stroke();
      for (const [px, py, pa] of pts) {
        if (py > 470) continue;
        for (let k = 0; k < 3; k++) {
          const la = pa + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.9), tone = 0.7 + rnd() * 0.5, sz = 9 + rnd() * 8;
          g.fillStyle = rgb(200 * tone, 224 * tone, 150 * tone);
          g.save(); g.translate(ox + px, oy + py); g.rotate(la);
          g.beginPath(); g.ellipse(sz * 0.55, 0, sz * 0.6, sz * 0.34, 0, 0, Math.PI * 2); g.fill(); g.restore();
        }
      }
    }
  }
  // ---- tile 6: tall meadow grass with seed heads
  {
    const [ox, oy] = org(6);
    for (let k = 0; k < 110; k++) {
      const x0 = 256 + (rnd() - 0.5) * 300, h = 300 + rnd() * 200, lean = (rnd() - 0.5) * 140, tone = 0.6 + rnd() * 0.55, w = 5.4 - 3.4 * rnd();
      const x1 = x0 + lean, y1 = 510 - h;
      g.fillStyle = rgb(214 * tone, 224 * tone, 168 * tone);
      g.beginPath(); g.moveTo(ox + x0 - w, oy + 511); g.quadraticCurveTo(ox + x0 + lean * 0.1, oy + 510 - h * 0.6, ox + x1, oy + y1); g.quadraticCurveTo(ox + x0 + lean * 0.1 + w, oy + 510 - h * 0.6, ox + x0 + w, oy + 511); g.closePath(); g.fill();
      if (rnd() < 0.35) { // seed head
        g.fillStyle = rgb(226 * tone, 214 * tone, 150 * tone);
        for (let q = 0; q < 8; q++) { g.beginPath(); g.ellipse(ox + x1 + (rnd() - 0.5) * 8, oy + y1 + q * 8, 4, 8, (rnd() - 0.5) * 0.6, 0, Math.PI * 2); g.fill(); }
      }
    }
  }
  // ---- tile 7: opaque mottled canopy (needle clusters, dark gaps) for far tree cones; vertex colour supplies the hue
  {
    const [ox, oy] = org(7);
    g.fillStyle = rgb(150, 160, 140); g.fillRect(ox, oy, T, T);
    for (let k = 0; k < 2600; k++) {
      const x = rnd() * T, y = rnd() * T, a = rnd() * 6.28, l = 10 + rnd() * 26, tone = 0.45 + rnd() * 0.9;
      g.strokeStyle = rgb(196 * tone, 208 * tone, 176 * tone); g.lineWidth = 2 + rnd() * 2.4;
      g.beginPath(); g.moveTo(ox + x, oy + y); g.lineTo(ox + x + Math.cos(a) * l, oy + y + Math.sin(a) * l); g.stroke();
    }
  }
  // ---- tiles 8-10 (20 Nov): flowering verge plants, painted in their own colours (the vertex colour only shades them).
  // Stems and leaves are green here, unlike the near-white grass tiles above.
  const stem = (ox, oy, x0, h, lean, w, tone) => { // a green stalk from the bottom; returns its tip
    const x1 = x0 + lean, y1 = 510 - h;
    g.fillStyle = rgb(128 * tone, 158 * tone, 84 * tone); // (about as bright as the tinted grass tiles once shaded)
    g.beginPath(); g.moveTo(ox + x0 - w, oy + 511); g.quadraticCurveTo(ox + x0 + lean * 0.2, oy + 510 - h * 0.55, ox + x1, oy + y1); g.quadraticCurveTo(ox + x0 + lean * 0.2 + w, oy + 510 - h * 0.55, ox + x0 + w, oy + 511); g.closePath(); g.fill();
    return [x1, y1];
  };
  const blades = (ox, oy, n, hmax) => { for (let k = 0; k < n; k++) stem(ox, oy, 256 + (rnd() - 0.5) * 300, 80 + rnd() * hmax, (rnd() - 0.5) * 160, 5 - 3 * rnd(), 0.55 + rnd() * 0.5); };
  // tile 8: ox-eye daisies and buttercups among grass
  {
    const [ox, oy] = org(8);
    blades(ox, oy, 70, 220);
    for (let k = 0; k < 34; k++) {
      const daisy = rnd() < 0.55, [x, y] = stem(ox, oy, 256 + (rnd() - 0.5) * 320, (daisy ? 230 : 170) + rnd() * 200, (rnd() - 0.5) * 120, 2.6, 0.7 + rnd() * 0.4);
      if (daisy) {
        const r = 13 + rnd() * 7, tilt = 0.45 + rnd() * 0.5;
        g.fillStyle = rgb(246, 244, 232, 0.92 + rnd() * 0.08);
        for (let q = 0; q < 13; q++) { const a = q / 13 * Math.PI * 2; g.beginPath(); g.ellipse(ox + x + Math.cos(a) * r * 0.55, oy + y + Math.sin(a) * r * 0.55 * tilt, r * 0.5, r * 0.17, a, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = rgb(232, 182, 34); g.beginPath(); g.ellipse(ox + x, oy + y, r * 0.3, r * 0.3 * tilt, 0, 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = rgb(250, 214, 40, 0.9 + rnd() * 0.12);
        for (let q = 0; q < 5; q++) { const a = q / 5 * Math.PI * 2; g.beginPath(); g.arc(ox + x + Math.cos(a) * 4.5, oy + y + Math.sin(a) * 3.5, 5.2, 0, Math.PI * 2); g.fill(); }
      }
    }
  }
  // tile 9: lupine spikes, blue-violet, pink and a few white
  {
    const [ox, oy] = org(9);
    blades(ox, oy, 50, 200);
    for (let k = 0; k < 13; k++) {
      const [x, y] = stem(ox, oy, 256 + (rnd() - 0.5) * 300, 300 + rnd() * 190, (rnd() - 0.5) * 70, 4, 0.7 + rnd() * 0.3);
      const pk = rnd(), base = pk < 0.6 ? [96, 78, 196] : pk < 0.88 ? [214, 96, 168] : [236, 230, 240], L = 120 + rnd() * 70;
      for (let q = 0; q < 26; q++) { // florets packed into a cone, paler towards the tip
        const f = q / 26, yy = y + L * (1 - f), wd = 15 * (1 - f * 0.75), k2 = 0.75 + f * 0.45 + rnd() * 0.15;
        for (const sd of [-1, 1]) { g.fillStyle = rgb(base[0] * k2, base[1] * k2, base[2] * k2); g.beginPath(); g.ellipse(ox + x + sd * wd * (0.4 + rnd() * 0.4), oy + yy, 6.5 * (1 - f * 0.4), 4.5, sd * 0.4, 0, Math.PI * 2); g.fill(); }
      }
      g.fillStyle = rgb(112, 150, 74); // palmate leaves low on the stem
      for (let q = 0; q < 7; q++) { const a = -Math.PI / 2 + (q - 3) * 0.42; g.beginPath(); g.ellipse(ox + x - (x - 256) * 0.3 + Math.cos(a) * 16, oy + 420 + Math.sin(a) * 12, 16, 4, a, 0, Math.PI * 2); g.fill(); }
    }
  }
  // tile 10: cow parsley umbels (white) and tansy / hawkweed (yellow) over grass, a few red clover heads low down
  {
    const [ox, oy] = org(10);
    blades(ox, oy, 60, 230);
    for (let k = 0; k < 16; k++) {
      const [x, y] = stem(ox, oy, 256 + (rnd() - 0.5) * 320, 260 + rnd() * 220, (rnd() - 0.5) * 110, 3, 0.75 + rnd() * 0.3);
      const white = rnd() < 0.6;
      for (let q = 0; q < (white ? 30 : 14); q++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (white ? 30 : 18);
        g.fillStyle = white ? rgb(244, 242, 228, 0.9 + rnd() * 0.1) : rgb(236, 190, 30, 0.85 + rnd() * 0.15);
        g.beginPath(); g.arc(ox + x + Math.cos(a) * r, oy + y + Math.sin(a) * r * 0.35, white ? 4.2 : 6.5, 0, Math.PI * 2); g.fill();
      }
    }
    for (let k = 0; k < 10; k++) { const [x, y] = stem(ox, oy, 256 + (rnd() - 0.5) * 300, 110 + rnd() * 90, (rnd() - 0.5) * 60, 2.5, 0.8); g.fillStyle = rgb(196, 70, 112); g.beginPath(); g.arc(ox + x, oy + y, 9, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
export function makeBarkTexture() {
  const W = 256, H = 128, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const img = g.createImageData(W, H);
  const n1 = tileFbm(128, 8, 3, 61), n2 = tileValue(128, 64, 62);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const left = x < 128, xx = x % 128;
    const streak = n1[(y % 128) * 128 + ((xx * 3) % 128)]; // vertical streaks via stretched sampling
    const v = n1[((y * 5) % 128) * 128 + xx] * 0.6 + n2[(y % 128) * 128 + xx] * 0.4;
    let r, gg, b;
    if (left) { const k = 0.55 + 0.9 * v; r = 82 * k; gg = 60 * k; b = 44 * k; const crack = Math.sin(xx * 0.9 + streak * 6) > 0.8 ? 0.55 : 1; r *= crack; gg *= crack; b *= crack; }
    else { const k = 0.85 + 0.25 * v; r = 214 * k; gg = 210 * k; b = 198 * k; if (n2[((y * 3) % 128) * 128 + ((xx * 2) % 128)] > 0.78 && (y % 17) < 5) { r = 30; gg = 28; b = 26; } }
    const i = (y * W + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}


// blade-scale ground albedo multiplier (grey ~0.5 mean): thousands of strokes so the grass carpet reads at close range
export function makeGrassTexture() {
  const N = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const base = tileFbm(N, 8, 4, 77), fine = tileValue(N, 128, 3);
  const img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const l = 0.34 + 0.26 * base[i] + 0.1 * fine[i];
    img.data[i * 4] = l * 255 * 1.03; img.data[i * 4 + 1] = l * 255; img.data[i * 4 + 2] = l * 255 * 0.86; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * N, y = rnd() * N, a = -Math.PI / 2 + (rnd() - 0.5) * 1.5, len = 5 + rnd() * 17, w = 0.7 + rnd() * 1.1;
    const sh = rnd(), dry = rnd() < 0.22;
    const L = 0.1 + 0.85 * sh * sh + 0.08;
    const r = Math.round(255 * L * (dry ? 1.12 : 0.92)), gg = Math.round(255 * L), b = Math.round(255 * L * (dry ? 0.62 : 0.74));
    g.strokeStyle = `rgba(${Math.min(255, r)},${Math.min(255, gg)},${b},${0.55 + 0.4 * rnd()})`;
    g.lineWidth = w;
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, cx = x + Math.cos(a + 0.5) * len * 0.5, cy = y + Math.sin(a + 0.5) * len * 0.5;
    for (const ox of [0, x < 24 ? N : x > N - 24 ? -N : 0]) for (const oy of [0, y < 24 ? N : y > N - 24 ? -N : 0]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy); g.stroke();
      if (!ox && !oy) continue;
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

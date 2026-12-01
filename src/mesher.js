// Tiny helper for building low-poly geometry with flat-shaded vertex colours.
import * as THREE from 'three';

const colorCache = new Map();
export function lin(hex) {
  let c = colorCache.get(hex);
  if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; colorCache.set(hex, c); }
  return c;
}

export class Mesher {
  // opt.uv = [u, v]: also write texture coordinates (every ordinary triangle gets that one spot, a white patch of the atlas, so the
  // vertex colours show as they are; texQuad puts a picture from the atlas into the same mesh)
  constructor(opt) {
    this.pos = []; this.nrm = []; this.col = []; this.uv = opt && opt.uv ? [] : null; this.uvW = opt && opt.uv;
    // opt.anim: two more attributes for the people (people.js): aPiv = pivot xyz + kind (0 still, 1 body, 2 / 3 left / right arm),
    // aAn = phase + facing; `this.anim` holds the values given to the triangles written now
    this.an = opt && opt.anim ? [] : null; this.an2 = this.an ? [] : null; this.anim = [0, 0, 0, 0, 0, 0];
  }
  // a triangle with its own normals per corner (smooth shading)
  triN(a, b, c, na, nb, nc, color) {
    const col = typeof color === 'number' ? lin(color) : color;
    for (const [p, n] of [[a, na], [b, nb], [c, nc]]) {
      this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.col.push(col[0], col[1], col[2]);
      if (this.uv) this.uv.push(this.uvW[0], this.uvW[1]);
      if (this.an) { const A = this.anim; this.an.push(A[0], A[1], A[2], A[3]); this.an2.push(A[4], A[5]); }
    }
  }

  tri(a, b, c, color, jitter) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const k = jitter ? 1 + (Math.random() - 0.5) * jitter : 1;
    const col = typeof color === 'number' ? lin(color) : color;
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nrm.push(nx, ny, nz);
      this.col.push(col[0] * k, col[1] * k, col[2] * k);
      if (this.uv) this.uv.push(this.uvW[0], this.uvW[1]);
      if (this.an) { const A = this.anim; this.an.push(A[0], A[1], A[2], A[3]); this.an2.push(A[4], A[5]); }
    }
  }
  // a textured quad: a, b, c, d = bottom left, bottom right, top right, top left; r = [u0, v0, u1, v1]; tint multiplies the picture
  texQuad(a, b, c, d, r, tint) {
    const n0 = this.uv.length; this.quad(a, b, c, d, tint === undefined ? 0xffffff : tint);
    const U = this.uv; U.splice(n0, 12, r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[1], r[2], r[3], r[0], r[3]);
  }
  quad(a, b, c, d, color, jitter) { this.tri(a, b, c, color, jitter); this.tri(a, c, d, color, jitter); }

  // box centred at (cx, cy, cz), rotated about Y, optional taper (top scale)
  box(cx, cy, cz, sx, sy, sz, rotY, color, top) {
    const c = Math.cos(rotY || 0), s = Math.sin(rotY || 0);
    const t = top === undefined ? 1 : top;
    const P = (x, y, z) => {
      const k = y > 0 ? t : 1;
      const lx = x * k, lz = z * k;
      return [cx + lx * c + lz * s, cy + y, cz - lx * s + lz * c];
    };
    const hx = sx / 2, hz = sz / 2, y0 = -sy / 2, y1 = sy / 2;
    const p = [P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y0, hz), P(-hx, y0, hz), P(-hx, y1, -hz), P(hx, y1, -hz), P(hx, y1, hz), P(-hx, y1, hz)];
    this.quad(p[4], p[7], p[6], p[5], color); // top
    this.quad(p[0], p[1], p[2], p[3], color); // bottom
    this.quad(p[0], p[4], p[5], p[1], color); // -z
    this.quad(p[2], p[6], p[7], p[3], color); // +z
    this.quad(p[3], p[7], p[4], p[0], color); // -x
    this.quad(p[1], p[5], p[6], p[2], color); // +x
  }

  // cone / frustum with its base at y = cy
  cone(cx, cy, cz, r0, r1, h, seg, color, jitter, noCap) {
    const ring = (r, y, off) => {
      const out = [];
      for (let i = 0; i < seg; i++) {
        const a = ((i + off) / seg) * Math.PI * 2;
        out.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
      }
      return out;
    };
    const b = ring(r0, cy, 0), t = ring(r1, cy + h, 0);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      if (r1 < 1e-4) this.tri(b[j], b[i], [cx, cy + h, cz], color, jitter);
      else this.quad(b[j], b[i], t[i], t[j], color, jitter);
    }
    if (noCap) return;
    const apex = [cx, cy, cz];
    for (let i = 0; i < seg; i++) this.tri(apex, b[i], b[(i + 1) % seg], color);
  }

  // gable roof: base rectangle w x d at height cy, ridge along local x
  gable(cx, cy, cz, w, d, h, rotY, color, overhang) {
    const o = overhang || 0.3;
    const c = Math.cos(rotY || 0), s = Math.sin(rotY || 0);
    const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
    const hx = w / 2 + o, hz = d / 2 + o;
    const a = P(-hx, 0, -hz), b = P(hx, 0, -hz), cc = P(hx, 0, hz), dd = P(-hx, 0, hz);
    const r0 = P(-hx, h, 0), r1 = P(hx, h, 0);
    this.quad(a, r0, r1, b, color, 0.08);
    this.quad(cc, r1, r0, dd, color, 0.08);
    this.tri(a, dd, r0, 0xb9a88c);
    this.tri(cc, b, r1, 0xb9a88c);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.an) { g.setAttribute('aPiv', new THREE.Float32BufferAttribute(this.an, 4)); g.setAttribute('aAn', new THREE.Float32BufferAttribute(this.an2, 2)); }
    g.computeBoundingSphere();
    return g;
  }
  get empty() { return this.pos.length === 0; }
}

// Cut meshes / line sets that span the whole map into pieces on a grid (by triangle centre), so the renderer can skip the pieces
// that are out of view or outside the shadow box. Pieces with the same material and shadow flags share a mesh per grid cell, so the
// number of draw calls stays small. Same triangles, same materials, same shadow flags.
export function splitByGrid(obj, size) {
  const out = new THREE.Group();
  obj.updateMatrixWorld(true);
  const todo = [];
  obj.traverse((o) => { if (o.isMesh || o.isLineSegments) todo.push(o); });
  const bins = new Map();
  for (const o of todo) {
    const g = o.geometry, pos = g.attributes.position, per = o.isMesh ? 3 : 2;
    const identity = o.matrixWorld.elements.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-9);
    const n = (g.index ? g.index.count : pos.count) / per;
    if (!identity || n < 64 || Array.isArray(o.material)) { // small or placed by its own matrix (signs): keep as it is
      const c = o.clone(); c.matrix.copy(o.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); continue;
    }
    const sig = o.material.uuid + '|' + per + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + o.renderOrder + '|' + Object.keys(g.attributes).sort().join(',');
    const at = g.index ? (k) => g.index.getX(k) : (k) => k;
    for (let f = 0; f < n; f++) {
      let x = 0, z = 0;
      for (let k = 0; k < per; k++) { const v = at(f * per + k); x += pos.getX(v); z += pos.getZ(v); }
      const key = sig + '|' + Math.floor(x / per / size) + ',' + Math.floor(z / per / size);
      let b = bins.get(key); if (!b) bins.set(key, b = { o, per, parts: [] });
      let last = b.parts[b.parts.length - 1];
      if (!last || last.g !== g) b.parts.push(last = { g, at, faces: [] });
      last.faces.push(f);
    }
  }
  for (const b of bins.values()) {
    const { o, per } = b, g0 = b.parts[0].g, ng = new THREE.BufferGeometry();
    let cnt = 0; for (const p of b.parts) cnt += p.faces.length * per;
    for (const name in g0.attributes) {
      const a0 = g0.attributes[name], sz = a0.itemSize, arr = new a0.array.constructor(cnt * sz);
      let w = 0;
      for (const p of b.parts) { const src = p.g.attributes[name].array; for (const f of p.faces) for (let k = 0; k < per; k++) { const v = p.at(f * per + k) * sz; for (let c = 0; c < sz; c++) arr[w++] = src[v + c]; } }
      ng.setAttribute(name, new THREE.BufferAttribute(arr, sz, a0.normalized));
    }
    ng.computeBoundingSphere();
    const m = o.isMesh ? new THREE.Mesh(ng, o.material) : new THREE.LineSegments(ng, o.material);
    m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.frustumCulled = true;
    out.add(m);
  }
  return out;
}

// A much lighter copy of a geometry for views where it is only a few dozen pixels big (the rear-view mirror): vertices that fall in the
// same `cell`-sized box and face the same way become one (every attribute averaged), and triangles that collapse are dropped. Keeping
// the facing direction apart stops the two skins of a thin panel, or the two sides of a sharp edge, from being welded into one.
// Returns null when there is nothing to gain (fewer than `minTris` triangles, or less than a third saved). joinGeometries puts several
// geometries with the same attributes end to end first, so parts that share a material become one mesh.
export function joinGeometries(list) {
  const g0 = list[0], out = new THREE.BufferGeometry(); let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : 0; }
  for (const name in g0.attributes) {
    const s = g0.attributes[name].itemSize, arr = new Float32Array(nv * s); let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].count * s; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, s, g0.attributes[name].normalized));
  }
  if (g0.index) { const idx = new Uint32Array(ni); let o = 0, base = 0; for (const g of list) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[o++] = a[i] + base; base += g.attributes.position.count; } out.setIndex(new THREE.BufferAttribute(idx, 1)); }
  return out;
}
export function clusterGeometry(g, cell, minTris = 200) {
  const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, idx = g.index ? g.index.array : null, nt = (idx ? idx.length : n) / 3;
  if (nt < minTris || !nor) return null;
  const names = Object.keys(g.attributes), remap = new Uint32Array(n), map = new Map(), sums = names.map(() => []), cnt = [];
  const inv = 1 / cell;
  for (let i = 0; i < n; i++) {
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const oct = ax >= ay && ax >= az ? (nx < 0 ? 0 : 1) : ay >= az ? (ny < 0 ? 2 : 3) : (nz < 0 ? 4 : 5);
    const key = (((Math.round(pos.getX(i) * inv) + 512) * 1024 + (Math.round(pos.getY(i) * inv) + 512)) * 1024 + (Math.round(pos.getZ(i) * inv) + 512)) * 8 + oct;
    let c = map.get(key);
    if (c === undefined) { c = cnt.length; map.set(key, c); cnt.push(0); for (let a = 0; a < names.length; a++) { const s = g.attributes[names[a]].itemSize; for (let k = 0; k < s; k++) sums[a].push(0); } }
    cnt[c]++; remap[i] = c;
    for (let a = 0; a < names.length; a++) { const at = g.attributes[names[a]], s = at.itemSize, arr = at.array; for (let k = 0; k < s; k++) sums[a][c * s + k] += arr[i * s + k]; }
  }
  const out = [];
  for (let t = 0; t < nt; t++) {
    const a = remap[idx ? idx[t * 3] : t * 3], b = remap[idx ? idx[t * 3 + 1] : t * 3 + 1], c = remap[idx ? idx[t * 3 + 2] : t * 3 + 2];
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  if (out.length / 3 > nt * 0.67 || !out.length) return null;
  const ng = new THREE.BufferGeometry(), m = cnt.length;
  for (let a = 0; a < names.length; a++) {
    const s = g.attributes[names[a]].itemSize, arr = new Float32Array(m * s);
    for (let c = 0; c < m; c++) for (let k = 0; k < s; k++) arr[c * s + k] = sums[a][c * s + k] / cnt[c];
    if (names[a] === 'normal') for (let c = 0; c < m; c++) { const l = Math.hypot(arr[c * 3], arr[c * 3 + 1], arr[c * 3 + 2]) || 1; arr[c * 3] /= l; arr[c * 3 + 1] /= l; arr[c * 3 + 2] /= l; }
    ng.setAttribute(names[a], new THREE.BufferAttribute(arr, s, g.attributes[names[a]].normalized));
  }
  ng.setIndex(m > 65535 ? new THREE.BufferAttribute(new Uint32Array(out), 1) : new THREE.BufferAttribute(new Uint16Array(out), 1));
  ng.computeBoundingSphere();
  return ng;
}

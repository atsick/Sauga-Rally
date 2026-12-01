// (step 34) Real trees from 3D model packs for the rally stages: 38 prototypes (7 spruces, 4 pines, 3 birches, 5 other leafy trees,
// 5 big old ones (oak, maple, walnut, linden, elm), a fruit tree, 8 shrubs, 5 dead ones), packed by tools/glbtrees.py ->
// tools/treesimp.mjs -> tools/treepack.py into src/props/trees.js: one 2048 x 2048 texture atlas and two meshes per prototype
// (lod 0 near, lod 1 a third of the leaf cards and simpler wood), each ONE mesh with one material: leaves and wood together.
// Each vertex has its atlas tile (aTile: x, y, w, h; w < 0 = a leaf card) and the model's own uv (the wood repeats in its tile).
// foliage.js draws them; the open-world game keeps its own trees (the data stays out of gravel-road.html).
import * as THREE from 'three';
import { unzlibSync } from 'fflate';
import { H, G, T, CREDIT } from './props/trees.js';

const B64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
let MT = null;
// -> { protos: [{ name, cls, hw, y0, y1, geo: [lod0, lod1] }], tex, ready: Promise }, or null outside the rally build
export function treeModels() {
  if (MT) return MT;
  const D = __RALLY__ ? { H, G, T } : null;
  if (!D) return null;
  const buf = unzlibSync(B64(D.G)).buffer, q = D.H.q, uq = D.H.uq, tiles = D.H.tiles;
  const geo = (g) => {
    let o = g.o; const nv = g.nv, ni = g.ni;
    const P = new Int16Array(buf, o, nv * 3); o += nv * 6;
    const N = new Int8Array(buf, o, nv * 3); o += nv * 3;
    const U = new Int16Array(buf.slice(o, o + nv * 4)); o += nv * 4;
    const C = new Uint8Array(buf, o, nv * 3); o += nv * 3;
    const Ti = new Uint8Array(buf, o, nv); o += nv; if (o % 2) o++;
    const I = new Uint16Array(buf.slice(o, o + ni * 2));
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), tile = new Float32Array(nv * 4);
    for (let i = 0; i < nv * 3; i++) { pos[i] = P[i] / q; const c = C[i] / 255; col[i] = c * c; }
    for (let i = 0; i < nv * 2; i++) uv[i] = U[i] / uq;
    for (let i = 0; i < nv; i++) { const t = tiles[Ti[i]]; tile[i * 4] = t[0]; tile[i * 4 + 1] = t[1]; tile[i * 4 + 2] = t[4] ? -t[2] : t[2]; tile[i * 4 + 3] = t[3]; }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g2.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 3, true));
    g2.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g2.setAttribute('aTile', new THREE.BufferAttribute(tile, 4));
    g2.setIndex(new THREE.BufferAttribute(I, 1));
    g2.computeBoundingSphere();
    return g2;
  };
  const protos = D.H.protos.map((p) => ({ name: p.name, cls: p.cls, hw: p.hw, y0: p.y0, y1: p.y1, geo: p.g.map(geo), tris: p.g.map((g) => g.ni / 3) }));
  const img = new Image(), tex = new THREE.Texture(img);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
  const ready = new Promise((res) => { img.onload = () => { tex.needsUpdate = true; res(); }; img.onerror = () => res(); });
  img.src = D.T;
  return (MT = { protos, tex, ready, loaded: () => img.complete && img.naturalWidth > 0 });
}
export const treeCredit = __RALLY__ ? CREDIT : '';

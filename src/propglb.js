// (4 Dec, rally step 80) props and buildings made from downloaded GLBs by tools/glbprop.py (src/models/<name>.js: H, G, T, A): each
// piece as a BufferGeometry (standing on y = 0, centred), and its texture (an atlas JPEG, or one repeating texture) with the optional
// cut-out alpha map. Decoded once per model and shared.
import * as THREE from 'three';
import { unzlibSync } from 'fflate';

const B64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const cache = new Map();
export function propGeometries(model) {
  if (cache.has(model)) return cache.get(model);
  const { H, G } = model, buf = unzlibSync(B64(G)).buffer, out = {};
  for (const e of H.pieces) {
    const qp = new Uint16Array(buf, e.pos, e.nv * 3), qn = new Int8Array(buf, e.nrm, e.nv * 2), qu = new Uint16Array(buf, e.uv, e.nv * 2);
    const pos = new Float32Array(e.nv * 3), nrm = new Float32Array(e.nv * 3), uv = new Float32Array(e.nv * 2), [lo, hi] = e.q, [ulo, uhi] = e.uq;
    for (let i = 0; i < e.nv; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = lo[a] + qp[i * 3 + a] / 65535 * (hi[a] - lo[a]);
    for (let i = 0; i < e.nv; i++) { // octahedral normals
      let x = qn[i * 2] / 127, y = qn[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (ox >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); }
      const l = Math.hypot(x, y, z) || 1; nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
    }
    for (let i = 0; i < e.nv; i++) for (let a = 0; a < 2; a++) uv[i * 2 + a] = ulo[a] + qu[i * 2 + a] / 65535 * (uhi[a] - ulo[a]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(e.i32 ? new Uint32Array(buf.slice(e.idx, e.idx + e.ni * 4)) : new Uint16Array(buf.slice(e.idx, e.idx + e.ni * 2)), 1));
    g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.size = e.size; out[e.name] = g;
  }
  cache.set(model, out); return out;
}
// the colour texture (glTF uv: no flip); repeat = the uv run past 0-1 (the hay); the alpha map when the model has cut-outs
export function propTexture(model, repeat) {
  const t = new THREE.Texture(); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = model.T; }
  let a = null;
  if (model.A) { a = new THREE.Texture(); a.flipY = false; if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { a.image = im; a.needsUpdate = true; }; im.src = model.A; } }
  return { map: t, alphaMap: a };
}

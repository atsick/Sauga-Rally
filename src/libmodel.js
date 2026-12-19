// (19 Dec, rally step 93) his downloaded Sketchfab buildings and street things, made by tools/glblib.py (src/models/lib/<name>.js: H, G, T, A):
// each texture group as a BufferGeometry (standing on y = 0, centred in x / z, the model's front towards +z) with its own material
// (an atlas, or a repeating texture; the optional cut-out alpha map). Decoded once per model and shared; `libInstances` draws many
// copies of one model as InstancedMeshes (one per group: a whole stage's panel blocks are a few draw calls).
import * as THREE from 'three';
import { unzlibSync } from 'fflate';

const B64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const geoCache = new Map(), matCache = new Map();
export function libGeometries(model) {
  if (geoCache.has(model)) return geoCache.get(model);
  if (model.base) { const out = libGeometries(model.base).map((g) => cutGeometry(g, model.cut)); geoCache.set(model, out); return out; }
  const { H, G } = model, buf = unzlibSync(B64(G)).buffer, out = [];
  for (const e of H.groups) {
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
    g.computeBoundingBox(); g.computeBoundingSphere(); out.push(g);
  }
  geoCache.set(model, out); return out;
}
const loadTex = (src, color) => {
  const t = new THREE.Texture(); t.flipY = false; if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src; }
  return t;
};
// one material per group (glTF uv: no flip); the cut-out groups are alpha-tested and two-sided (railings, glass panes, leaves)
export function libMaterials(model) {
  if (model.base) return libMaterials(model.base);
  if (matCache.has(model)) return matCache.get(model);
  const out = model.H.groups.map((e, k) => {
    const map = loadTex(model.T[k], true); if (e.repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0 });
    if (e.alpha && model.A[k]) { m.alphaMap = loadTex(model.A[k], false); if (e.repeat) m.alphaMap.wrapS = m.alphaMap.wrapT = THREE.RepeatWrapping; m.alphaTest = 0.5; m.side = THREE.DoubleSide; }
    return m;
  });
  matCache.set(model, out); return out;
}
export const libSize = (model) => model.H.size; // [x, y, z] metres
// (step 93) a long block made shorter (and lower): whole repeating sections (`period` m along z, a section joint at z = `joint`) taken
// out of its middle, the rest untouched (vertices past the cut move back by it, the ones inside it close up onto the joint), then fitted
// to L exactly with a small stretch; the same with whole floors (`fp` m apart, a floor joint at y = `fj`) for the height Ht. Real blocks
// are built of the same entrance sections and storeys, so a 4- or 5-storey block of any length comes out of one model.
const cutCache = new Map();
const cutCount = (full, want, per, keep) => Math.max(0, Math.min(Math.floor((full - keep) / per), Math.round((full - want) / per)));
export function libCut(model, L, period, joint, Ht, fp, fj) {
  const [, H, full] = model.H.size, k = cutCount(full, L, period, 6), ky = Ht && fp ? cutCount(H, Ht, fp, 6) : 0;
  const Lr = Math.round(L * 2) / 2, Hr = Ht ? Math.round(Ht * 2) / 2 : H, key = model.H.name + k + '|' + ky + '|' + Lr + '|' + Hr;
  if (cutCache.has(key)) return cutCache.get(key);
  const cz = k * period, cy = ky * fp;
  const z0 = joint + Math.round((-cz / 2 - joint) / period) * period;
  const m = { base: model, cut: [{ a: 2, c0: z0, cut: cz, s: Lr / (full - cz), centre: true }, { a: 1, c0: fj, cut: cy, s: Hr / (H - cy) }], H: { ...model.H, size: [model.H.size[0], Hr, Lr] } };
  cutCache.set(key, m); return m;
}
function cutGeometry(g0, cuts) {
  const g = g0.clone(), p = g.attributes.position.array;
  for (const { a, c0, cut, s, centre } of cuts) { // (along z what is left spans -full/2 .. full/2 - cut: re-centred by + cut/2; along y it keeps its foot on 0)
    const c1 = c0 + cut, off = centre ? cut / 2 : 0;
    for (let i = a; i < p.length; i += 3) { const v = p[i], vc = v >= c1 ? v - cut : v > c0 ? c0 : v; p[i] = (vc + off) * s; }
  }
  g.attributes.position.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// many copies of one model: items = [{ x, y, z, rot, s }] (s a number, or [sx, sy, sz]); returns the InstancedMeshes (added to `group`)
export function libInstances(model, items, group, { shadows = true } = {}) {
  const geos = libGeometries(model), mats = libMaterials(model), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), out = [];
  geos.forEach((g, k) => {
    const im = new THREE.InstancedMesh(g, mats[k], items.length);
    items.forEach((it, i) => { const s = it.s == null ? 1 : it.s; Array.isArray(s) ? S.set(s[0], s[1], s[2]) : S.set(s, s, s); M.compose(V.set(it.x, it.y, it.z), Q.setFromAxisAngle(up, it.rot || 0), S); im.setMatrixAt(i, M); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = shadows; im.receiveShadow = true; group.add(im); out.push(im);
  });
  return out;
}

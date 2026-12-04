// (4 Dec, rally step 80, Ats: 'add some hay bales (crashing those don't damage the car but they break themselves and help braking like in
// real rally)') HAY BALES on the stages: FrodoUndead's round bale and small square bale (src/models/hayglb.js, CC BY 4.0), drawn as two
// instanced meshes holding only the bales within reach of the car (none near: nothing drawn, no draw call). Placed by stagefx.js; each
// bale (or each column of a stacked wall) is a breakable (breakables.js): the car drives through it, takes no damage and loses speed
// (main.js knock), the bale is taken out of the instances and a loose copy (a round bale bursts in two halves) flies off in a burst of straw.
import * as THREE from 'three';
import * as HAY from './models/hayglb.js';
import { propGeometries, propTexture } from './propglb.js';

export const hayCredit = HAY.H.credit;
export const BALE = { round: { r: 0.82, len: 1.26, h: 1.44 }, square: { r: 0.25, len: 1.03, h: 0.36, w: 0.49 } };
export function createHay(scene, items) {
  const G = propGeometries(HAY), tex = propTexture(HAY, true);
  const mat = new THREE.MeshStandardMaterial({ map: tex.map, roughness: 0.95, metalness: 0, color: 0xf2ead8 });
  const types = ['round', 'square'], mesh = {}, of = {};
  for (const t of types) {
    of[t] = items.map((it, k) => (it.type === t ? k : -1)).filter((k) => k >= 0);
    if (!of[t].length) continue;
    const m = new THREE.InstancedMesh(G[t], mat, of[t].length); m.count = 0; m.visible = false; m.frustumCulled = false; // (only the near ones are in it)
    m.castShadow = true; m.receiveShadow = true; m.name = 'hay_' + t; scene.add(m); mesh[t] = m;
  }
  for (const it of items) it.hidden = false;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  const matOf = (it) => { _e.set(it.tilt || 0, it.rot, 0, 'YXZ'); _q.setFromEuler(_e); return _m.compose(_p.set(it.x, it.y, it.z), _q, _s); };
  const NEAR = 200; let lx = 1e9, lz = 1e9, dirty = true;
  function update(cx, cz) {
    if (!dirty && Math.hypot(cx - lx, cz - lz) < 12) return;
    lx = cx; lz = cz; dirty = false;
    for (const t of types) {
      const m = mesh[t]; if (!m) continue; let n = 0;
      for (const k of of[t]) { const it = items[k]; if (it.hidden || Math.abs(it.x - cx) > NEAR || Math.abs(it.z - cz) > NEAR) continue; m.setMatrixAt(n++, matOf(it)); }
      m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true;
    }
  }
  function hide(k, on) { items[k].hidden = on; dirty = true; }
  // a loose copy for the debris: a round bale bursts into two halves, a square bale flies off whole
  function piece(k) {
    const it = items[k], grp = new THREE.Group(); grp.position.set(it.x, it.y, it.z); grp.rotation.set(it.tilt || 0, it.rot, 0, 'YXZ');
    if (it.type === 'round') for (const sz of [-1, 1]) { const h = new THREE.Mesh(G.round, mat); h.scale.set(1, 1, 0.48); h.position.z = sz * BALE.round.len * 0.27; h.castShadow = true; grp.add(h); }
    else { const b = new THREE.Mesh(G.square, mat); b.castShadow = true; grp.add(b); }
    return grp;
  }
  return { items, update, hide, piece, get drawn() { return types.reduce((a, t) => a + (mesh[t] ? mesh[t].count : 0), 0); } };
}

// (3 Dec, step 57, Ats: 'the small white road posts - can those break as the car hits them? and the little taped fences and stuff that
// normally do not damage the car, but break themselves') LIGHT THINGS THE CAR KNOCKS OVER: the delineator posts on the bends (foliage.js)
// and the yellow-black spectator tape with its posts (stagefx.js). They are not solid: the car drives through, they break. They are drawn
// inside big merged meshes (no extra draw calls), so a broken one is taken out of its mesh by folding its triangles to a point (found by
// its own small boxes), and a loose copy flies off (main.js spawnDebris). The car loses a little speed, takes no damage.
import * as THREE from 'three';

const G = 4; // grid cell (m) for finding them near the car
export function createBreakables() {
  const cells = new Map(), all = [];
  const key = (i, j) => i * 73856093 + j;
  // b: { x, z, r, boxes: [[cx, cy, cz, sx, sy, sz, rotY, color]] } (rotY as Mesher.box: the box's z along (sin rotY, cos rotY))
  function add(b) {
    b.hit = false; all.push(b);
    const k = key(Math.floor(b.x / G), Math.floor(b.z / G)); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(b);
  }
  // the car's footprint (half length, half width) against each one near it
  function hits(car, hl = 2.2, hw = 0.95) {
    const out = [], fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw), rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
    const ci = Math.floor(car.px / G), cj = Math.floor(car.pz / G);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const c = cells.get(key(i, j)); if (!c) continue;
      for (const b of c) {
        if (b.hit) continue;
        const dx = b.x - car.px, dz = b.z - car.pz, lon = dx * fx + dz * fz, lat = dx * rx + dz * rz;
        if (Math.abs(lon) < hl + b.r && Math.abs(lat) < hw + b.r) out.push(b);
      }
    }
    return out;
  }
  // fold the triangles of b's boxes in every merged mesh that holds them (meshes in world space: the merged props)
  let meshes = null;
  const _b = new THREE.Box3(), _v = new THREE.Vector3();
  function inBox(x, y, z, B) {
    const c = Math.cos(B[6]), s = Math.sin(B[6]), dx = x - B[0], dz = z - B[2];
    const lx = dx * c - dz * s, lz = dx * s + dz * c; // (into the box's own frame)
    return Math.abs(lx) <= B[3] / 2 + 0.012 && Math.abs(y - B[1]) <= B[4] / 2 + 0.012 && Math.abs(lz) <= B[5] / 2 + 0.012;
  }
  // (the replay stands a knocked one up again and knocks it over when the replayed car gets there: the folded triangles are kept)
  function unfold(b) { if (!b.folds) return; for (const F of b.folds) { F.p.array.set(F.orig, F.q); F.p.needsUpdate = true; } }
  function refold(b) {
    if (!b.folds) return;
    for (const F of b.folds) { const a = F.p.array, q = F.q; for (let k = 1; k < 3; k++) { a[q + k * 3] = a[q]; a[q + k * 3 + 1] = a[q + 1]; a[q + k * 3 + 2] = a[q + 2]; } F.p.needsUpdate = true; }
  }
  function fold(scene, b) {
    if (b.folds) { refold(b); return b.folds.length; }
    b.folds = [];
    if (!meshes) { meshes = []; scene.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.index && o.geometry.attributes.position && o.geometry.attributes.color && !o.isInstancedMesh && !o.isSkinnedMesh) meshes.push(o); }); }
    let n = 0;
    for (const B of b.boxes) {
      const R = Math.hypot(B[3], B[5]) / 2 + 0.05;
      _b.min.set(B[0] - R, B[1] - B[4] / 2 - 0.05, B[2] - R); _b.max.set(B[0] + R, B[1] + B[4] / 2 + 0.05, B[2] + R);
      for (const m of meshes) {
        const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
        if (!g.boundingBox.intersectsBox(_b) || !m.matrixWorld.equals(IDENT)) continue;
        const p = g.attributes.position, a = p.array;
        let changed = false;
        for (let t = 0; t < p.count; t += 3) {
          let inside = true;
          for (let k = 0; k < 3 && inside; k++) { const q = (t + k) * 3; if (!inBox(a[q], a[q + 1], a[q + 2], B)) inside = false; }
          if (!inside) continue;
          const q = t * 3; b.folds.push({ p, q, orig: a.slice(q, q + 9) }); for (let k = 1; k < 3; k++) { a[q + k * 3] = a[q]; a[q + k * 3 + 1] = a[q + 1]; a[q + k * 3 + 2] = a[q + 2]; }
          changed = true; n++;
        }
        if (changed) p.needsUpdate = true;
      }
    }
    return n;
  }
  const IDENT = new THREE.Matrix4();
  // a loose copy of b's boxes, for the debris (one small mesh, its own origin at b)
  const mats = new Map();
  function piece(b) {
    const grp = new THREE.Group(); grp.position.set(b.x, b.boxes[0][1], b.z);
    for (const B of b.boxes) {
      const ck = String(B[7]); let mat = mats.get(ck);
      if (!mat) mats.set(ck, (mat = new THREE.MeshStandardMaterial({ color: Array.isArray(B[7]) ? new THREE.Color(B[7][0], B[7][1], B[7][2]) : B[7], roughness: 0.7 })));
      const m = new THREE.Mesh(new THREE.BoxGeometry(B[3], B[4], B[5]), mat);
      m.position.set(B[0] - b.x, B[1] - b.boxes[0][1], B[2] - b.z); m.rotation.y = B[6]; m.castShadow = true; grp.add(m);
    }
    return grp;
  }
  return { add, hits, fold, unfold, piece, get count() { return all.length; }, get broken() { return all.filter((b) => b.hit).length; }, all };
}

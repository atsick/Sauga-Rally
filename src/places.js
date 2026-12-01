// Things to find while driving around: roadside sites, things hidden in the woods, jumps and crates. Where they are (and what the car
// can hit) is decided in world.js (pois / crates / bumps); this file only draws them. Low-poly, vertex-coloured, one material.
import * as THREE from 'three';
import { Mesher, lin, splitByGrid } from './mesher.js';
import { hash2 } from './noise.js';

export function createPlaces(world, propMat) {
  const mm = new Mesher();
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  for (const P of world.pois) {
    const c = Math.cos(P.rot), s = Math.sin(P.rot);
    const W = (lx, lz) => [P.x + lx * c + lz * s, P.z - lx * s + lz * c];
    // box standing on the ground at local (lx, lz), its underside y0 above the ground there
    const box = (lx, lz, y0, sx, sy, sz, col, rot, top) => { const [x, z] = W(lx, lz); mm.box(x, world.heightAt(x, z) + y0 + sy / 2, z, sx, sy, sz, P.rot + (rot || 0), typeof col === 'number' ? lin(col) : col, top); };
    const cyl = (lx, lz, y0, r0, r1, h, col, seg, jit) => { const [x, z] = W(lx, lz); mm.cone(x, world.heightAt(x, z) + y0, z, r0, r1, h, seg || 10, typeof col === 'number' ? lin(col) : col, jit || 0.08); };
    const rnd = (k) => hash2(Math.floor(P.x) + k * 7, Math.floor(P.z) - k * 3, 201);
    if (P.kind === 'gas') {
      for (const sx of [-3, 3]) for (const sz of [-4, 4]) box(sx, sz, 0, 0.3, 4.3, 0.3, 0xd8d8d2);
      box(0, 0, 4.3, 8.4, 0.45, 10.4, 0xe9e6dc); box(0, 0, 4.3, 8.5, 0.2, 10.5, 0xc0392b);
      for (const sx of [-3, 3]) { box(sx, 0, 0, 1.6, 0.18, 3.2, 0x9a9a94); box(sx, 0, 0.18, 0.7, 1.5, 1.0, 0xc0392b); box(sx, 0, 1.68, 0.74, 0.35, 1.04, 0xf2f0e8); }
      box(0, -10, 0, 9.5, 3.0, 5.0, 0xe4e0d2); box(0, -10, 3.0, 10.1, 0.3, 5.6, 0x4a4f55); box(0, -7.45, 2.2, 9.5, 0.5, 0.1, 0xc0392b);
      box(-1.5, -7.46, 0.2, 1.1, 2.1, 0.08, 0x3b2f24); box(2.2, -7.46, 1.0, 3.0, 1.3, 0.08, 0x5d7f95);
      box(6.5, 6.5, 0, 0.22, 6.5, 0.22, 0x8a8e92); box(6.5, 6.5, 5.0, 2.4, 1.5, 0.25, 0xf2c14e); box(6.5, 6.5, 4.1, 2.4, 0.8, 0.24, 0x2f6fb0);
      box(-6, -4, 0, 1.1, 1.3, 0.8, 0x2d6a4f); cyl(5.5, -6.5, 0, 0.45, 0.45, 1.0, 0x30506a, 9);
    } else if (P.kind === 'swing') {
      for (const sx of [-2.2, 2.2]) { box(sx, -0.9, 0, 0.22, 4.6, 0.22, 0x7a5a3a, 0, 1); box(sx, 0.9, 0, 0.22, 4.6, 0.22, 0x7a5a3a); box(sx, 0, 0, 0.3, 4.7, 0.3, 0x6b4c30); }
      box(0, 0, 4.5, 5.0, 0.26, 0.26, 0x6b4c30);
      for (const sx of [-1.7, 1.7]) box(sx, 0, 0.75, 0.1, 3.8, 0.1, 0x8a6a48);
      box(0, 0, 0.6, 3.7, 0.14, 1.0, 0x9b7650);
      box(4.5, 2.5, 0, 2.2, 0.45, 0.4, 0x7a5a3a); box(-4.8, -2.2, 0, 0.9, 0.9, 0.9, 0x8f8a80);
    } else if (P.kind === 'sawmill') {
      box(0, -8, 0, 15, 4.2, 6.5, 0x8c6a48); box(0, -8, 4.2, 16, 1.8, 7.4, 0x55504a, 0, 0.15);
      box(-3, -4.72, 0.1, 4.2, 3.4, 0.1, 0x2a221b); box(4.5, -4.72, 1.6, 2.2, 1.2, 0.1, 0x4f6878);
      for (const [lx, lz, r] of [[-9, 3, 0.3], [9, 2, -0.2]]) for (let k = 0; k < 3; k++) box(lx, lz, k * 0.62, 5.6 - k * 0.3, 0.6, 3.4 - k * 1.0, k % 2 ? 0x8b6039 : 0x9c7044, r);
      cyl(3.5, 3.5, -0.1, 2.6, 0.3, 1.4, 0xcdb27a, 12); cyl(-2.5, 4.5, -0.1, 1.5, 0.2, 0.8, 0xc4a86e, 10);
      box(1, -1.5, 0, 6, 0.5, 1.2, 0x6f6a62); box(1, -1.5, 0.5, 5.2, 0.45, 0.5, 0x9c7044);
      box(-7, -6, 0, 0.25, 7, 0.25, 0x77706a); box(-7, -6, 6.6, 0.8, 0.6, 0.8, 0x55504a);
    } else if (P.kind === 'junkyard') {
      const RUST = [0x8b4a2b, 0x6a737b, 0x9a3324, 0x3f6b8a, 0xb8a13c, 0x5a6b45, 0x7b6a5a];
      let k = 0;
      for (const [lx, lz] of [[-7, -6], [-2, -8], [4, -7], [8, -3]]) for (let h = 0; h < 2 + Math.floor(rnd(lx) * 2.2); h++) {
        box(lx, lz, h * 1.02, 4.1, 0.95, 1.8, shade(lin(RUST[k++ % RUST.length]), 0.75 + rnd(k) * 0.4), (rnd(k + 3) - 0.5) * 0.5);
      }
      cyl(-8, 2, 0, 1.3, 0.5, 1.3, 0x151515, 9, 0.2); cyl(6, 4, 0, 1.4, 0.4, 1.5, 0x181818, 9, 0.2);
      box(0, -12.5, 0, 26, 2.0, 0.12, 0x7f8a8c); for (let i = -12; i <= 12; i += 4) box(i, -12.6, 0, 0.14, 2.3, 0.14, 0x4a4a48);
      box(1, 1.5, 0, 1.9, 0.75, 4.0, 0x7a3b22, 0.5); box(1, 1.5, 0.75, 1.7, 0.6, 2.0, 0x6d341f, 0.5);
      box(10.5, -9, 0, 0.3, 6.5, 0.3, 0xc9a227); box(8.2, -9, 6.2, 5.2, 0.3, 0.3, 0xc9a227); box(6, -9, 4.4, 0.08, 1.8, 0.08, 0x333333); box(6, -9, 3.9, 1.2, 0.5, 1.2, 0x555555);
    } else if (P.kind === 'ramp') {
      // the mound itself, drawn finely from the same height function the wheels use (the terrain mesh is too coarse to show the lip)
      const dirt = lin(0x7a6248), st = 0.7;
      for (let a = -11; a < 2.6; a += st) for (let l = -5.6; l < 5.6; l += st) {
        const q = [[a, l], [a + st, l], [a + st, l + st], [a, l + st]].map(([aa, ll]) => { const [x, z] = W(-ll, aa); return [x, world.heightAt(x, z) + 0.06, z]; });
        mm.quad(q[0], q[3], q[2], q[1], shade(dirt, 0.85 + 0.3 * hash2(Math.round(a * 10), Math.round(l * 10), 77)));
      }
      for (const sx of [-4.3, 4.3]) { box(sx, 0, 0, 0.1, 2.0, 0.1, 0xe8e8e2); box(sx, 0, 1.5, 0.75, 0.5, 0.06, 0xd63a2f); box(sx, -9.5, 0, 0.1, 1.2, 0.1, 0xe8e8e2); }
    } else if (P.kind === 'hay') {
      for (const [lx, lz] of [[-4, 0], [0, 2], [3, -3], [5, 3], [-2, -5]]) cyl(lx, lz, -0.05, 1.1, 1.1, 1.35, 0xcdb45c, 12, 0.1);
      box(8, -1, 0, 2.2, 1.0, 5.0, 0x8a2f24); box(8, -1, 1.0, 2.0, 0.9, 2.0, 0x7b2a20); for (const sx of [7, 9]) for (const sz of [-2.6, 0.8]) cyl(sx, sz, 0, 0.5, 0.5, 0.3, 0x1c1c1c, 8);
    } else if (P.kind === 'tower') {
      for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) box(sx, sz, 0, 0.3, 8.2, 0.3, 0x6b4c30);
      for (let y = 1.5; y < 8; y += 2.2) { box(0, -1.6, y, 3.4, 0.14, 0.14, 0x7a5a3a); box(0, 1.6, y, 3.4, 0.14, 0.14, 0x7a5a3a); box(-1.6, 0, y, 0.14, 0.14, 3.4, 0x7a5a3a); box(1.6, 0, y, 0.14, 0.14, 3.4, 0x7a5a3a); }
      box(0, 0, 8.2, 4.4, 0.22, 4.4, 0x8c6a48);
      for (const [lx, lz, sx, sz] of [[0, -2.1, 4.4, 0.1], [0, 2.1, 4.4, 0.1], [-2.1, 0, 0.1, 4.4], [2.1, 0, 0.1, 4.4]]) box(lx, lz, 8.4, sx, 1.1, sz, 0x7a5a3a);
      for (const sx of [-2, 2]) for (const sz of [-2, 2]) box(sx, sz, 8.4, 0.16, 2.5, 0.16, 0x6b4c30);
      box(0, 0, 10.9, 5.2, 1.5, 5.2, 0x4f463c, 0, 0.08);
      for (let y = 0.4; y < 8.2; y += 0.45) box(0, 2.0, y, 0.7, 0.07, 0.07, 0x9b7650);
    } else if (P.kind === 'mast') {
      for (let k = 0; k < 10; k++) box(0, 0, k * 4.6, 1.1 - k * 0.07, 4.6, 1.1 - k * 0.07, k % 2 ? 0xe8e8e4 : 0xc8352b);
      box(0, 0, 46, 0.12, 4, 0.12, 0xdddddd); box(0, 0, 38, 2.6, 0.2, 0.2, 0xcfcfcf); box(0, 0, 33, 0.2, 0.2, 2.6, 0xcfcfcf);
      box(5, -4, 0, 4.2, 2.6, 3.2, 0x9aa39a); box(5, -4, 2.6, 4.6, 0.25, 3.6, 0x4a4f55); box(5, -2.38, 0.1, 0.9, 1.9, 0.06, 0x30383f);
      for (let a = 0; a < 6.28; a += 0.7) box(Math.cos(a) * 9, Math.sin(a) * 9, 0, 0.1, 1.6, 0.1, 0x77706a);
    } else if (P.kind === 'ruin') {
      const ST = lin(0x8d877c);
      const wall = (lx, lz, len, h, rot) => box(lx, lz, -0.2, len, h, 0.9, shade(ST, 0.8 + rnd(lx * 3 + lz) * 0.35), rot || 0, 0.92);
      [[-6, 4.6], [-3, 3.1], [0, 5.2], [3, 2.2], [6, 4.0]].forEach(([lx, h]) => wall(lx, -4, 3.05, h));
      wall(-6, -1, 3.05, 3.4, 1.5708); wall(-6, 2, 3.05, 1.6, 1.5708); wall(6, -1, 3.05, 4.4, 1.5708); wall(6, 3, 3.05, 2.0, 1.5708); wall(2, 4, 3.4, 1.2);
      box(0, -4, 2.4, 1.3, 1.6, 1.0, 0x1b1a18); box(-3, -4.05, 3.1, 3.0, 0.5, 1.0, shade(ST, 1.05));
      for (let k = 0; k < 9; k++) cyl(-5 + rnd(k) * 10, -2 + rnd(k + 20) * 5, -0.15, 0.4 + rnd(k + 5) * 0.5, 0.2, 0.4 + rnd(k + 9) * 0.4, shade(ST, 0.75 + rnd(k) * 0.3), 6, 0.2);
    } else if (P.kind === 'plane') {
      box(0, -1.5, 0.25, 1.7, 1.7, 10.5, 0xdfe3e6); box(0, 4.3, 0.45, 1.4, 1.3, 1.4, 0xcfd4d8, 0, 0.5); box(0, -1.5, 0.95, 1.74, 0.3, 10.6, 0x2f6fb0);
      box(0, 2.6, 1.55, 1.3, 0.6, 1.6, 0x24323c);
      box(-3.4, 1, 0.5, 5.4, 0.22, 2.1, 0xd5d9dc, 0.12); box(3.6, 0.6, 0.15, 5.0, 0.22, 2.1, 0xc9cdd0, -0.25);
      box(0, -6.4, 1.6, 0.22, 2.3, 1.7, 0xc0392b); box(0, -6.2, 1.3, 4.2, 0.18, 1.2, 0xd5d9dc);
      box(0.2, 5.3, 0.6, 0.2, 2.2, 0.12, 0x2a2a2a, 0.6); cyl(-5.5, 4, -0.1, 0.5, 0.45, 0.4, 0x1a1a1a, 9);
      for (let k = 0; k < 5; k++) box(-6 + rnd(k) * 12, -3 + rnd(k + 7) * 8, -0.05, 0.5 + rnd(k) * 0.8, 0.12, 0.4 + rnd(k + 2) * 0.6, 0xbfc5c9, rnd(k) * 3);
    } else if (P.kind === 'boulder') {
      const g = 0.33 + rnd(1) * 0.12, G = [g * 1.02, g, g * 0.95];
      cyl(0, 0, -0.6, 2.9, 2.5, 1.7, G, 9, 0.25); cyl(0.2, 0.1, 1.1, 2.5, 1.5, 1.5, shade(G, 1.08), 9, 0.25); cyl(0.3, 0.2, 2.6, 1.5, 0.5, 0.8, [g * 0.7, g * 0.95, g * 0.55], 8, 0.2);
      cyl(3.4, 1.2, -0.3, 0.9, 0.5, 0.9, shade(G, 0.9), 7, 0.2); cyl(-2.8, -2.4, -0.2, 0.6, 0.3, 0.6, shade(G, 0.95), 6, 0.2);
    } else if (P.kind === 'circle') {
      for (let k = 0; k < 8; k++) { const a = k * 0.7854; box(Math.cos(a) * 7, Math.sin(a) * 7, -0.2, 1.3, 2.2 + rnd(k) * 1.4, 0.7, shade(lin(0x7f7a70), 0.8 + rnd(k + 4) * 0.35), -a + 1.5708 + (rnd(k) - 0.5) * 0.4, 0.7); }
      cyl(0, 0, -0.1, 1.6, 1.4, 0.5, 0x8a857a, 8, 0.15); cyl(0, 0, 0.4, 0.5, 0.35, 0.25, 0x2a2622, 7);
    } else if (P.kind === 'bunker') {
      box(0, -2, -0.3, 9.4, 2.7, 5.2, 0x7d8274, 0, 0.93); box(0, -2, 2.4, 9.8, 0.35, 5.6, 0x6c7164);
      box(0, 0.62, 0, 1.3, 1.9, 0.12, 0x14140f); box(-2.8, 0.6, 1.3, 1.8, 0.3, 0.12, 0x14140f); box(2.8, 0.6, 1.3, 1.8, 0.3, 0.12, 0x14140f);
      cyl(-5.6, -2, -0.3, 3.2, 0.8, 2.4, 0x4c6a34, 9, 0.15); cyl(5.6, -2, -0.3, 3.2, 0.8, 2.4, 0x4c6a34, 9, 0.15); cyl(0, -5, -0.3, 4.2, 1.2, 2.5, 0x48652f, 10, 0.15);
      cyl(2.5, -3, 2.7, 0.2, 0.2, 1.1, 0x55584f, 7); box(-1.5, 2.5, 0, 0.9, 0.6, 0.9, 0x5c5f55, 0.4);
    } else if (P.kind === 'camp') {
      box(-3.5, -2, 0, 3.0, 1.8, 3.6, 0xd9742b, 0.2, 0.04); box(3.5, -2.5, 0, 2.8, 1.7, 3.4, 0x2f7fa8, -0.3, 0.04);
      for (let k = 0; k < 7; k++) cyl(Math.cos(k * 0.9) * 0.75, 2 + Math.sin(k * 0.9) * 0.75, -0.05, 0.22, 0.16, 0.25, 0x77736b, 6, 0.2);
      cyl(0, 2, 0, 0.45, 0.1, 0.35, 0x1d1a17, 7); box(-2.2, 3.2, 0, 2.2, 0.4, 0.4, 0x7a5a3a, 0.5); box(2.2, 3.4, 0, 2.2, 0.4, 0.4, 0x7a5a3a, -0.5);
      box(-0.5, -4.5, 0, 0.9, 0.9, 0.6, 0x6b4c30); box(5.5, 1.5, 0, 0.5, 0.35, 0.5, 0xc0392b);
    }
  }
  // turn-offs: a dirt strip from the road or track to each place out in the country, and a signpost where it leaves the road
  const pm = new Mesher();
  for (const P of world.pois) {
    if (!P.path) continue;
    const { x0, z0, x1, z1 } = P.path, len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, n = Math.ceil(len / 2), hw = 1.7;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const d = len * i / n, wob = Math.sin(d * 0.05 + P.x) * Math.min(1, d / 20) * Math.min(1, (len - d) / 20) * 2.2; // (a slight wander, straight at both ends)
      const cx = x0 + ux * d - uz * wob, cz = z0 + uz * d + ux * wob;
      const L = [cx - uz * hw, 0, cz + ux * hw], R = [cx + uz * hw, 0, cz - ux * hw];
      L[1] = world.heightAt(L[0], L[2]) + 0.1; R[1] = world.heightAt(R[0], R[2]) + 0.1;
      if (prev) pm.quad(prev[0], L, R, prev[1], shade(lin(0x6b5640), 0.85 + 0.3 * hash2(i, Math.floor(P.x), 78)));
      prev = [L, R];
    }
    const sx = x0 + uz * 3.2 + ux * 1.5, sz = z0 - ux * 3.2 + uz * 1.5, sy = world.heightAt(sx, sz), rot = Math.atan2(ux, uz);
    mm.box(sx, sy + 1.3, sz, 0.14, 2.6, 0.14, rot, lin(0x6b4c30));
    mm.box(sx, sy + 2.25, sz, 1.5, 0.42, 0.08, rot, lin(0xf2c14e)); mm.box(sx, sy + 2.25, sz, 1.6, 0.52, 0.05, rot, lin(0x2b2a26)); // (the board faces the road)
  }
  const group = new THREE.Group();
  if (!pm.empty) { // (drawn just above the ground, pulled toward the camera a little so the coarse terrain never shows through)
    const m = new THREE.Mesh(pm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.receiveShadow = true; group.add(splitByGrid(m, 256));
  }
  if (!mm.empty) { const m = new THREE.Mesh(mm.build(), propMat); m.castShadow = true; m.receiveShadow = true; group.add(splitByGrid(m, 256)); }
  // crates: a small glowing box that turns; drive through it
  const cg = new THREE.BoxGeometry(0.85, 0.85, 0.85), cmat = new THREE.MeshStandardMaterial({ color: 0xffc533, emissive: 0xff9a00, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.2 });
  const crates = world.crates.map((c) => { const m = new THREE.Mesh(cg, cmat); m.position.set(c.x, c.y + 1.0, c.z); m.rotation.set(0.6, c.id, 0.3); m.castShadow = true; group.add(m); return m; });
  let t = 0;
  return { group, crates,
    update(dt) { t += dt; for (let i = 0; i < crates.length; i++) if (crates[i].visible) { crates[i].rotation.y = t * 1.4 + i; crates[i].position.y = world.crates[i].y + 1.0 + Math.sin(t * 2 + i) * 0.12; } },
  };
}

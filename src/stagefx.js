// What a rally stage adds to the scene on top of the ordinary world: the river and the bridge rails over it, the wooden gate at the
// end of the start drive, and the stage furniture for timing (start line and board, split boards, finish boards and line, stop board).
import * as THREE from 'three';
import { Mesher, splitByGrid } from './mesher.js';
import { ADS, drawAd } from './adverts.js';
import { human, randomLook, animateHumans, humanUniforms } from './people.js';
import { figure, figureTex, figureNames } from './figures.js';
import { createTartu } from './tartu.js';
import { createHay, BALE, hayCredit } from './hay.js';
import * as BARN from './models/barnold.js';
import * as BRICK from './models/brickhouse.js';
import { propGeometries, propTexture } from './propglb.js';
import { mulberry32 } from './noise.js';
import { libInstances, libCut } from './libmodel.js';
import * as PANEL5 from './models/lib/panel5.js';
import * as OBSERVATORY from './models/lib/observatory.js';
import * as BUSSTOP from './models/lib/busstop.js';
import * as BUSMODERN from './models/lib/busmodern.js';
import * as LAMP from './models/lib/lamp.js';

// (step 80 / 81) the credit lines of the downloaded models on the stages (CC BY: shown in the menu's Credits)
export const stageCredits = () => ((typeof __RALLY__ === 'undefined' || __RALLY__) ? [hayCredit + ' (the hay bales)', BARN.H.credit + ' (on SS2)', BRICK.H.credit + ' (on SS4)', BUSSTOP.H.credit + ' (the bus shelters, Rally Tartu)', PANEL5.H.credit + ' (the five-storey blocks, Rally Tartu)', OBSERVATORY.H.credit + ' (Tõravere observatory, Rally Tartu SS5)', BUSMODERN.H.credit + ' (the town bus shelters, Rally Tartu SS6)', LAMP.H.credit + ' (the street lamps, Rally Tartu SS6)'] : []);
export function createStageFx(world, scene) {
  const R = world.road, DS = world.DS, M = world.M, hw = world.halfW;
  const at = (s) => Math.max(0, Math.min(M - 1, Math.round(s / DS)));
  const group = new THREE.Group();
  const mm = new Mesher();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  const uT = { value: 0 };
  let furniture = null;

  const WATER = world.stage && world.stage.geo ? 0x36433d : 0x6a8a7e; // (step 121: the rivers, lakes and ponds here are dark, peaty water on every photo; the sky's reflection makes them lighter)
  // the flat view across water mirrors the sky by the horizon (the fog's colour), also on Low; looking down into it stays dark
  const SKYW = world.stage && world.stage.geo ? '#ifdef USE_FOG\n{ float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 4.0); outgoingLight = mix(outgoingLight, fogColor * 0.82, 0.62 * fr); }\n#endif\n' : '';
  const skyWater = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', SKYW + '#include <opaque_fragment>'); };
  // ---------- river: a ribbon of water along its line, wider than the channel so the banks hide the edges ----------
  for (const rv of world.rivers || []) {
    if (rv.rail) { // a railway in the cut under a road viaduct: a ballast bed with two rails, instead of water
      const P = rv.pts;
      for (let k = 0; k < P.length - 1; k++) {
        const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(b[0] - a[0], b[1] - a[1]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
        mm.box(cx, rv.waterY - 0.1, cz, 3.6, 0.5, l + 0.05, rot, 0x6e6a62);
        for (const o of [-0.76, 0.76]) mm.box(cx + nx * o, rv.waterY + 0.2, cz + nz * o, 0.08, 0.14, l + 0.05, rot, 0x5a4a40);
      }
      continue;
    }
    const wm = new THREE.MeshStandardMaterial({ color: WATER, roughness: world.stage && world.stage.geo ? 0.16 : 0.28, metalness: 0, envMapIntensity: 1.2, transparent: true, opacity: 0.92, side: THREE.DoubleSide }); // (double-sided: the ribbon's winding is not checked)
    wm.onBeforeCompile = (sh) => {
      skyWater(sh); sh.uniforms.uT = uT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uT;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p = vWP.xz; float a = sin(p.x * 1.1 + uT * 1.6) * cos(p.y * 0.9 - uT * 1.2) + 0.5 * sin(p.x * 2.6 - p.y * 2.1 + uT * 2.4); float b2 = cos(p.x * 0.9 - uT * 1.3) * sin(p.y * 1.2 + uT * 1.1); normal = normalize(normal + vec3(a, 0.0, b2) * 0.06); }');
    };
    const P = rv.pts, n = P.length, w = rv.w / 2 + 5, pos = new Float32Array(n * 6), idx = [], inLake = P.map(([x, z]) => (world.lakes || []).some((L) => L.sd(x, z) < -3)); // (step 121: no second water surface where the river runs through a mill lake)
    for (let k = 0; k < n; k++) {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      pos.set([P[k][0] - nx * w, rv.waterY, P[k][1] - nz * w, P[k][0] + nx * w, rv.waterY, P[k][1] + nz * w], k * 6);
      if (k < n - 1 && !(inLake[k] && inLake[k + 1])) { const q = k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6).map((v, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const water = new THREE.Mesh(g, wm); water.renderOrder = 2; group.add(water);
  }

  // ---------- ponds (a flat disc) and lakes traced as polygons (a flat shape at the water level): all in ONE mesh of the same water ----------
  // (27 Nov: a stage from map data has dozens of ponds and several lakes; one draw call, cut in 384 m pieces)
  {
    const wm = group.children.find((c) => c.renderOrder === 2), geos = [];
    for (const p of world.ponds || []) { const g = new THREE.CircleGeometry(p.r + 3, 40); g.rotateX(-Math.PI / 2); g.translate(p.x, p.waterY, p.z); geos.push(g); }
    for (const LK of world.lakes && world.lakes.length ? world.lakes : world.lake ? [world.lake] : []) {
      let P = LK.P; if (LK.pond) { // (step 121) a pond's water reaches 1.5 m under its bank, so the coarse ground never leaves a gap at the shore
        const n = P.length, ar = P.reduce((s, p, k) => s + p[0] * P[(k + 1) % n][1] - P[(k + 1) % n][0] * p[1], 0) > 0 ? 1 : -1;
        P = P.map((p, k) => { const a = P[(k + n - 1) % n], b = P[(k + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ar * (b[1] - a[1]) / l * 1.5, p[1] - ar * (b[0] - a[0]) / l * 1.5]; });
      }
      const sh = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ShapeGeometry(sh, 2); g.rotateX(-Math.PI / 2); g.translate(0, LK.waterY, 0); geos.push(g);
    }
    for (const S of world.streams || []) { // (step 121) the wider streams and ditches: a ribbon with its own falling level
      const P = S.pts, n = P.length, w = S.w / 2 + 1.2, pos = new Float32Array(n * 6), idx = [];
      for (let k = 0; k < n; k++) {
        const a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        pos.set([P[k][0] - nx * w, P[k][2], P[k][1] - nz * w, P[k][0] + nx * w, P[k][2], P[k][1] + nz * w], k * 6);
        if (k < n - 1) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); geos.push(g);
    }
    if (geos.length) {
      let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), idx = new Uint32Array(ni); let ov = 0, oi = 0;
      for (const g of geos) { const pa = g.attributes.position.array, c = g.attributes.position.count; pos.set(pa, ov * 3); for (let k = 0; k < c; k++) nrm[(ov + k) * 3 + 1] = 1; const ix = g.index ? g.index.array : Array.from({ length: c }, (_, k) => k); for (let k = 0; k < ix.length; k++) idx[oi + k] = ix[k] + ov; ov += c; oi += ix.length; g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
      const water = new THREE.Mesh(g, wm ? wm.material : new THREE.MeshStandardMaterial({ color: WATER, roughness: world.stage && world.stage.geo ? 0.16 : 0.28, envMapIntensity: 1.2 })); water.renderOrder = 2; if (!wm) water.material.onBeforeCompile = skyWater;
      group.add(water); // (one mesh: a few thousand triangles, cheaper whole than in pieces)
    }
  }

  // ---------- the water tower in Tohvri: a concrete shaft with a wider tank on top, a little roof, a door and slit windows ----------
  if (world.stage && world.stage.tower) {
    const T = world.stage.tower, i = at(T.s), sd = T.side || 1, x = R.rx[i] + R.tz[i] * sd * T.off, z = R.rz[i] - R.tx[i] * sd * T.off, y = world.heightAt(x, z);
    const conc = new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.92 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.9 });
    const add = (g, m, py) => { const o = new THREE.Mesh(g, m); o.position.set(x, y + py, z); o.castShadow = true; o.receiveShadow = true; group.add(o); return o; };
    add(new THREE.CylinderGeometry(1.9, 2.1, 19, 20), conc, 9.5);                // shaft
    add(new THREE.CylinderGeometry(3.4, 2.2, 1.6, 24), conc, 19.6);              // flare under the tank
    add(new THREE.CylinderGeometry(3.5, 3.5, 5.2, 24), conc, 23);                // tank
    add(new THREE.CylinderGeometry(0.4, 3.8, 1.4, 24), dark, 26.3);              // roof
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; const w = add(new THREE.BoxGeometry(0.35, 1.4, 0.1), dark, 6 + k * 3.5); w.position.x += Math.cos(a) * 2.02; w.position.z += Math.sin(a) * 2.02; w.rotation.y = -a + Math.PI / 2; }
    const door = add(new THREE.BoxGeometry(1.1, 2.1, 0.12), dark, 1.05); const fa = Math.atan2(R.rx[i] - x, R.rz[i] - z); door.position.x += Math.sin(fa) * 2.08; door.position.z += Math.cos(fa) * 2.08; door.rotation.y = fa;
  }

  // ---------- bridges: concrete edge beams with posts and two steel rails on each side ----------
  for (const b of world.bridges || []) {
    for (let i = at(b.s0); i < at(b.s1); i++) {
      const tx = R.tx[i], tz = R.tz[i], nx = -tz, nz = tx, rot = Math.atan2(tx, tz);
      for (const sd of [-1, 1]) {
        const x = R.rx[i] + nx * sd * (hw + 0.35), z = R.rz[i] + nz * sd * (hw + 0.35), y = R.ry[i];
        mm.box(x, y - 0.25, z, 0.5, 0.9, DS + 0.02, rot, 0x9a9890);              // edge beam
        if (i % 1 === 0) mm.box(x, y + 0.55, z, 0.09, 0.9, 0.09, rot, 0x8a9096); // post
        for (const ry2 of [0.62, 0.95]) mm.box(x, y + ry2, z, 0.06, 0.1, DS + 0.02, rot, 0xb4bac0);
      }
    }
    for (const sd of [-1, 1]) for (let i = at(b.s0); i < at(b.s1); i++) { // solid: the car cannot leave the deck through the rails
      const j = i + 1, o = sd * (hw + 0.35); world.addWall(R.rx[i] - R.tz[i] * o, R.rz[i] + R.tx[i] * o, R.rx[j] - R.tz[j] * o, R.rz[j] + R.tx[j] * o, 0.22);
    }
    // wing walls at the four corners
    for (const s of [b.s0, b.s1]) { const i = at(s), nx = -R.tz[i], nz = R.tx[i]; for (const sd of [-1, 1]) world.addWall(R.rx[i] + nx * sd * (hw + 0.5), R.rz[i] + nz * sd * (hw + 0.5), R.rx[i] + nx * sd * (hw + 2.0), R.rz[i] + nz * sd * (hw + 2.0), 0.25); }
    for (const s of [b.s0, b.s1]) { const i = at(s), nx = -R.tz[i], nz = R.tx[i]; for (const sd of [-1, 1]) mm.box(R.rx[i] + nx * sd * (hw + 1.2), R.ry[i] - 0.8, R.rz[i] + nz * sd * (hw + 1.2), 1.6, 1.8, 0.5, Math.atan2(R.tx[i], R.tz[i]), 0x8f8d86); }
  }

  // ---------- the wooden gate at the end of the drive, both leaves swung open against the fence ----------
  // (step 73) or where the stage gives it in map coordinates (gateXZ: SS6 turns off the drive 10 m before SS1's gate, so the gate stands
  // beside its road, on the branch into the forest); the fence then keeps off the stage road
  const G0 = world.stage && (world.stage.gateXZ || (world.stage.gate ? (() => { const i = at(world.stage.gate); return { x: R.rx[i], z: R.rz[i], tx: R.tx[i], tz: R.tz[i], y: R.ry[i] }; })() : null));
  if (G0) {
    const tx = G0.tx, tz = G0.tz, nx = -tz, nz = tx, y0 = G0.y, off = world.stage.gateXZ ? 2.4 : hw + 0.4, cx = G0.x, cz = G0.z;
    const post = 0x6e5a44, board = 0x8a7458;
    for (const sd of [-1, 1]) {
      const px = cx + nx * sd * off, pz = cz + nz * sd * off;
      mm.box(px, y0 + 0.75, pz, 0.2, 1.7, 0.2, 0, post);
      // the leaf, opened back along the fence line, away from the road
      for (const yy of [0.35, 0.8, 1.25]) mm.box(px + nx * sd * 1.4 - tx * 0.12, y0 + yy, pz + nz * sd * 1.4 - tz * 0.12, 0.06, 0.12, 2.6, Math.atan2(nx, nz), board);
      mm.box(px + nx * sd * 1.4 - tx * 0.12, y0 + 0.8, pz + nz * sd * 1.4 - tz * 0.12, 0.06, 1.1, 0.12, Math.atan2(nx, nz) + 0.5, board);
      world.addCollider(px, pz, 0.14); // solid: the post, the open leaf and the fence
      world.addWall(px + nx * sd * 0.15 - tx * 0.12, pz + nz * sd * 0.15 - tz * 0.12, px + nx * sd * 2.7 - tx * 0.12, pz + nz * sd * 2.7 - tz * 0.12, 0.07);
      let nf = 9; if (world.stage.gateXZ) { nf = 0; while (nf < 9 && !world.nearestRoad(px + nx * sd * (3 + nf * 2.4), pz + nz * sd * (3 + nf * 2.4), hw + 1.2)) nf++; } // (never across the stage road)
      if (nf > 1) world.addWall(px + nx * sd * 3, pz + nz * sd * 3, px + nx * sd * (3 + (nf - 1) * 2.4), pz + nz * sd * (3 + (nf - 1) * 2.4), 0.08);
      // a run of fence along the field edge
      for (let k = 0; k < nf; k++) {
        const fx = px + nx * sd * (3 + k * 2.4), fz = pz + nz * sd * (3 + k * 2.4), fy = world.heightAt(fx, fz);
        mm.box(fx, fy + 0.6, fz, 0.12, 1.3, 0.12, 0, post);
        if (k < nf - 1) for (const yy of [0.5, 0.95]) mm.box(fx + nx * sd * 1.2, fy + yy, fz + nz * sd * 1.2, 0.05, 0.1, 2.4, Math.atan2(nx, nz), board);
      }
    }
  }

  // ---------- stage furniture: boards on posts beside the road and painted lines across it ----------
  const boardTex = (lines, bg, fg) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(12, 12, 488, 232);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, k) => { g.font = `bold ${k ? 50 : 92}px "Arial Narrow","Roboto Condensed",Arial,sans-serif`; g.fillText(t, 256, lines.length === 1 ? 128 : 92 + k * 92); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const board = (s, side, lines, bg, fg, both) => {
    const i = at(s), tx = R.tx[i], tz = R.tz[i], nx = tz * side, nz = -tx * side; // (side +1 = left of travel)
    const x = R.rx[i] + nx * (hw + 1.6), z = R.rz[i] + nz * (hw + 1.6), y = world.heightAt(x, z);
    const m = new THREE.MeshStandardMaterial({ map: boardTex(lines, bg, fg), roughness: 0.5, side: both ? THREE.DoubleSide : THREE.FrontSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), m);
    p.position.set(x, y + 1.9, z); p.rotation.y = Math.atan2(-tx, -tz); p.castShadow = true; group.add(p); // faces the oncoming driver
    mm.box(x + tx * 0.03, y + 1.9, z + tz * 0.03, 1.66, 0.86, 0.04, Math.atan2(tx, tz), 0x2a2a2a);
    for (const o of [-0.65, 0.65]) mm.box(x + -nz * 0 + nx * 0 + (-tz * o) * side, y + 0.75, z + (tx * o) * side, 0.07, 1.5, 0.07, 0, 0x8a8a8a);
  };
  const line = (s, col) => { const i = at(s), nx = -R.tz[i], nz = R.tx[i]; for (let k = -4; k <= 4; k++) { const o = (k / 4) * (hw - 0.2); mm.box(R.rx[i] + nx * o, R.ry[i] + 0.027 + (world.crownA ? world.crownA[i] * (1 - Math.abs(o) / hw) + 0.012 : 0), R.rz[i] + nz * o, hw * 0.25, 0.012, 0.45, Math.atan2(R.tx[i], R.tz[i]), col); } };
  const st = world.stage;
  if (st) {
    line(st.startS + 1.5, 0xe8e6de);
    board(st.startS + 4, -1, [st.short + ' START', st.name.toUpperCase()], '#c8102e', '#ffffff');
    st.splits.forEach((s, k) => board(s, -1, ['SPLIT ' + (k + 1)], '#f2c14e', '#111111'));
    board(st.finishS - 150, -1, ['FINISH', '150 m'], '#ffd400', '#111111');
    // (the two FINISH boards that stood at the line were inside the legs of the finish arch, which came later: gone, the arch says FINISH)
    line(st.finishS, 0xe8e6de);
    board(st.finishS + 150, -1, ['STOP'], '#c8102e', '#ffffff');
  }

  // ---------- rally furniture (built in one mesh, cut into 384 m pieces so only the near ones are drawn) ----------
  // the furniture mesh also carries the sign plates and the advert boards: it samples the sign atlas (below), every plain box at its
  // white patch, so all of them together are still one draw call per 384 m piece
  const WHITE = [1792 / 2048, 1 - 64 / 1536];
  const fm = new Mesher({ uv: WHITE, anim: true });
  const hu = humanUniforms();
  const L = (i) => [R.tz[i], -R.tx[i]]; // left of travel (x east, z south)
  const rotAt = (i) => Math.atan2(R.tx[i], R.tz[i]);
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const JACKETS = [0xc8102e, 0x1f5fb0, 0x2f6b3a, 0xe8913a, 0x222222, 0xd8d4c8, 0x7a2a8a, 0xf2c14e, 0x3a4a5a, 0x8a5a3a];
  // (step 30) people (people.js): each one different in height, build, clothes, hair and pose; one mesh with the rest of the furniture
  // (its material animates them: they cheer and bounce as the car comes past)
  const spotMap = new Map(); // (29 Nov) where the people stand, in 20 m cells: the crowd sound comes from these
  const person = (x, z, face, jacket, pose) => {
    { const k = Math.round(x / 20) + ',' + Math.round(z / 20); const c = spotMap.get(k); if (c) { c.x += x; c.z += z; c.n++; } else spotMap.set(k, { x, z, n: 1 }); }
    const look = randomLook(rnd, { jacket, pose: pose || (jacket ? (rnd() < 0.5 ? 'hips' : 'down') : null) });
    human(fm, Object.assign(look, { x, y: world.heightAt(x, z), z, face }));
  };
  // (step 33) the model-pack people (figures.js): marshals, photographers, cameramen; texture in the sign atlas at FIG_AT
  const FIG_AT = { x: 256, y: 1024, w: 512, h: 512, AW: 2048, AH: 1536 };
  const MARSHALS = figureNames('m').filter((n) => n !== 'armsOut'), SNAPPERS = figureNames('p'), VIDEO = figureNames('v');
  let packN = 0, packTris = 0; const packList = [];
  const pack = (x, z, face, name, kind, what) => {
    { const k = Math.round(x / 20) + ',' + Math.round(z / 20); const c = spotMap.get(k); if (c) { c.x += x; c.z += z; c.n++; } else spotMap.set(k, { x, z, n: 1 }); }
    const b = 0.9 + rnd() * 0.14, tint = [b * (0.97 + rnd() * 0.06), b * (0.97 + rnd() * 0.06), b * (0.97 + rnd() * 0.06)];
    packTris += figure(fm, name, { x, y: world.heightAt(x, z) - 0.03, z, face: face + (rnd() - 0.5) * 0.3, scale: 0.94 + rnd() * 0.11, tint, kind, phase: rnd() * 6.28 }, FIG_AT);
    packN++; packList.push({ x, z, name, what });
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const tapeRun = (i0, i1, side, off, h) => { // posts every 6 m with yellow and black tape between them
    let prev = null;
    for (let i = Math.max(1, i0); i <= Math.min(M - 2, i1); i += 2) {
      if (nearArch(i)) { prev = null; continue; }
      const [lx, lz] = L(i), x = R.rx[i] + lx * side * off, z = R.rz[i] + lz * side * off, y = world.heightAt(x, z);
      fm.box(x, y + 0.55, z, 0.07, 1.1, 0.07, 0, 0x8a8a84);
      if (prev) {
        const mx = (x + prev[0]) / 2, mz = (z + prev[1]) / 2, my = (y + prev[2]) / 2, len = Math.hypot(x - prev[0], z - prev[1]), rot = Math.atan2(x - prev[0], z - prev[1]), col = (i >> 1) % 2 ? 0xf2c400 : 0x1a1a1a;
        fm.box(mx, my + (h || 0.95), mz, 0.02, 0.08, len, rot, col);
        // (step 57) the car tears the tape and knocks its post over: no damage to the car
        if (world.breakables) world.breakables.add({ x: mx, z: mz, r: len * 0.4, kind: 'tape', boxes: [[x, y + 0.55, z, 0.07, 1.1, 0.07, 0, 0x8a8a84], [mx, my + (h || 0.95), mz, 0.02, 0.08, len, rot, col]] });
      }
      prev = [x, z, y];
    }
  };
  // ---------- sign plates and adverts: ONE texture (2048 x 1024) drawn into the furniture mesh, so no draw call of their own ----------
  // top row: tiles 0 arrow board left, 1 arrow board right (red arrow on white, like the junction boards on a real stage), 2 / 3 red and
  // white chevrons (256 x 256 each); then three name banners (512 x 128) and the white patch; below, twelve advert boards of 512 x 256
  const AW = 2048, AH = 1536, rect = (x, y, w, h) => [(x + 2) / AW, 1 - (y + h - 2) / AH, (x + w - 2) / AW, 1 - (y + 2) / AH];
  const BOARDS = ['sillaehitus', 'summuti', 'moisamotor', 'saeveski', 'uuskruus', 'kartul', 'veetorn', 'podrakindlustus', 'lembitu', 'vastemoisa', 'kraaviabi', 'saun'];
  const BANNERS = { pankB: [1024, 0], uruB: [1024, 128], raudnaB: [1536, 128] };
  const adRect = (key) => { const k = BOARDS.indexOf(key); if (k >= 0) return rect((k % 4) * 512, 256 * (1 + (k >> 2)), 512, 256); const b = BANNERS[key]; return rect(b[0], b[1], 512, 128); };
  const RS = (st && st.signs) || [], plateRect = {};
  const PLATE = { village: ['#1d4f9c', '#ffffff', '#ffffff'], asula: ['#ffffff', '#111111', '#111111'], asulaEnd: ['#ffffff', '#111111', '#111111'], bus: ['#ffffff', '#111111', '#111111'] };
  function roadSignPlates(g) {
    let n = 0;
    for (const [, , kind, text] of RS) {
      const key = kind + '|' + text; if (!PLATE[kind] || plateRect[key] || n >= 40) continue;
      const x = 768 + (n % 5) * 256, y = 1024 + Math.floor(n / 5) * 64, [bg, fg, bd] = PLATE[kind]; n++;
      g.fillStyle = bg; g.fillRect(x, y, 256, 64); g.strokeStyle = bd; g.lineWidth = 5; g.strokeRect(x + 5, y + 5, 246, 54);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = 40; g.font = `bold ${fs}px "Arial Narrow","Roboto Condensed",Arial,sans-serif`; while (g.measureText(text).width > 228 && fs > 18) { fs -= 2; g.font = `bold ${fs}px "Arial Narrow","Roboto Condensed",Arial,sans-serif`; }
      g.fillText(text, x + 128, y + 34);
      if (kind === 'asulaEnd') { g.strokeStyle = '#c8102e'; g.lineWidth = 9; g.beginPath(); g.moveTo(x + 14, y + 56); g.lineTo(x + 242, y + 8); g.stroke(); }
      plateRect[key] = rect(x, y, 256, 64);
    }
    g.save(); g.translate(0, 1280); // 541a: blue square, white field, the bus
    g.fillStyle = '#1d4f9c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffffff'; g.fillRect(14, 14, 100, 100); g.fillStyle = '#111111';
    g.fillRect(26, 40, 76, 40); g.fillStyle = '#ffffff'; for (const wx of [32, 50, 68]) g.fillRect(wx, 46, 14, 14); g.fillStyle = '#111111'; g.beginPath(); g.arc(40, 84, 8, 0, 6.3); g.arc(88, 84, 8, 0, 6.3); g.fill();
    g.translate(128, 0); // 206 give way: red-bordered white triangle, point down
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(6, 10); g.lineTo(122, 10); g.lineTo(64, 118); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(28, 24); g.lineTo(100, 24); g.lineTo(64, 92); g.closePath(); g.fill();
    g.translate(-128, 128); // 412 keep right: blue disc, white arrow
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1d4f9c'; g.beginPath(); g.arc(64, 64, 60, 0, 6.3); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.beginPath(); g.moveTo(40, 40); g.lineTo(84, 84); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(96, 96); g.lineTo(62, 92); g.lineTo(92, 62); g.closePath(); g.fill();
    g.restore();
  }
  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(1536, 0, 512, 128);
    BOARDS.forEach((k, n) => drawAd(g, k, (n % 4) * 512, 256 * (1 + (n >> 2)), 512, 256));
    for (const k in BANNERS) drawAd(g, k, BANNERS[k][0], BANNERS[k][1], 512, 128);
    { // (step 31) the JUMP warning board at 0, 1024: a red triangle with a car in the air over a crest, 'HÜPE' under it
      g.save(); g.translate(0, 1024); g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#c8102e';
      g.beginPath(); g.moveTo(128, 10); g.lineTo(246, 196); g.lineTo(10, 196); g.closePath(); g.fill(); g.fillStyle = '#f4f2ea';
      g.beginPath(); g.moveTo(128, 46); g.lineTo(214, 182); g.lineTo(42, 182); g.closePath(); g.fill(); g.fillStyle = '#141414';
      g.beginPath(); g.moveTo(60, 178); g.quadraticCurveTo(128, 120, 196, 178); g.lineTo(196, 182); g.lineTo(60, 182); g.closePath(); g.fill(); // the crest
      g.save(); g.translate(124, 124); g.rotate(-0.25); g.fillRect(-30, -10, 60, 14); g.fillRect(-16, -22, 32, 14); g.beginPath(); g.arc(-17, 6, 7, 0, 6.3); g.arc(17, 6, 7, 0, 6.3); g.fill(); g.restore(); // the car, nose up
      g.font = '900 44px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HÜPE', 128, 228); g.restore();
    }
    for (let t = 0; t < 4; t++) {
      const dir = t % 2 ? 1 : -1, x0 = t * 256;
      g.save(); g.translate(x0 + 128, 128); g.scale(dir, 1);
      if (t < 2) {
        g.fillStyle = '#c8102e'; g.fillRect(-128, -128, 256, 256); g.fillStyle = '#f4f2ea'; g.fillRect(-114, -114, 228, 228);
        g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(-92, -30); g.lineTo(10, -30); g.lineTo(10, -78); g.lineTo(98, 0); g.lineTo(10, 78); g.lineTo(10, 30); g.lineTo(-92, 30); g.closePath(); g.fill();
      } else {
        g.fillStyle = '#f4f2ea'; g.fillRect(-128, -128, 256, 256); g.fillStyle = '#c8102e';
        for (const o of [-112, -22, 68]) { g.beginPath(); g.moveTo(o, -128); g.lineTo(o + 50, -128); g.lineTo(o + 110, 0); g.lineTo(o + 50, 128); g.lineTo(o, 128); g.lineTo(o + 60, 0); g.closePath(); g.fill(); }
      }
      g.restore();
    }
    // (step 73) the stage's road signs (stage note `signs`, tools/stagegeo/signs.py): name plates 256 x 64 in the free corner at 768, 1024
    // (5 x 8), symbols 128 x 128 at 0, 1280: 541a bus stop, 206 give way, 412 keep right
    roadSignPlates(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    // (step 33) the model-pack people's texture (512 x 512 JPEG) at 256, 1024 (the atlas grew from 1280 to 1536 rows for it)
    const im = new Image(); im.onload = () => { g.drawImage(im, 256, 1024, 512, 512); t.needsUpdate = true; }; im.src = figureTex;
    return t;
  })();
  let signCount = 0, adCount = 0; const adList = [];
  // the arches stand at these road samples: no sign plate or tape post may share the spot with a leg (a plate that would is moved 12 m on)
  const archI = st ? [at(st.startS + 9), at(st.finishS)] : [];
  const nearArch = (i) => archI.some((a) => Math.abs(i - a) <= 2);
  const plate = (i, side, off, w, h, y0, tile) => { // a board on a post at road sample i, facing the oncoming driver
    if (nearArch(i)) i = Math.min(M - 2, i + 4);
    const [lx, lz] = L(i), x = R.rx[i] + lx * side * off, z = R.rz[i] + lz * side * off, y = world.heightAt(x, z), tx = R.tx[i], tz = R.tz[i];
    if (world.nearestRoad(x, z, hw + 0.6)) return; // (never on the road, also where it doubles back)
    const ax = -lx * w / 2, az = -lz * w / 2, yb = y + y0 - h / 2, yt = y + y0 + h / 2;
    fm.texQuad([x - ax, yb, z - az], [x + ax, yb, z + az], [x + ax, yt, z + az], [x - ax, yt, z - az], tile === 'jump' ? rect(0, 1024, 256, 256) : rect(tile * 256, 0, 256, 256)); signCount++;
    fm.box(x + tx * 0.03, y + y0, z + tz * 0.03, w + 0.06, h + 0.06, 0.035, rotAt(i), 0x2a2a2a); // dark back
    fm.box(x + tx * 0.06, y + (y0 - h / 2) / 2, z + tz * 0.06, 0.07, y0 - h / 2, 0.07, 0, 0x8a8a8a);
  };
  const onPad = (i) => !!(world.pavedAt && world.stage.pavedStyle !== 'street' && world.pavedAt(R.rx[i], R.rz[i])); // (step 98) the course is on airfield concrete here
  // ---------- (step 73) road signs: village / town name signs, bus stops, give way (stage note `signs`: [s, side, kind, text]) ----------
  // on a grey steel post 2.2 m off the road edge, square to the traffic they are for: a sign on the left serves the other direction, so
  // the driver sees its grey back (as on the real road)
  const roadSign = (i, side, off, items) => { // items: [w, h, y0, uv] from the top down
    const [lx, lz] = L(i); let x = R.rx[i] + lx * side * off, z = R.rz[i] + lz * side * off;
    for (let k = 0; k < 4 && world.nearestRoad(x, z, hw + 0.8); k++) { x += lx * side * 0.8; z += lz * side * 0.8; } // (clear of a side road)
    const y = world.heightAt(x, z), tx = R.tx[i], tz = R.tz[i], away = side > 0 ? -1 : 1, fx = -lx * away, fz = -lz * away;
    let top = 0;
    for (const [w, h, y0, uv] of items) {
      const ax = fx * w / 2, az = fz * w / 2, yb = y + y0 - h / 2, yt = y + y0 + h / 2; top = Math.max(top, y0 + h / 2);
      fm.texQuad([x - ax + tx * -0.02 * away, yb, z - az + tz * -0.02 * away], [x + ax + tx * -0.02 * away, yb, z + az + tz * -0.02 * away], [x + ax + tx * -0.02 * away, yt, z + az + tz * -0.02 * away], [x - ax + tx * -0.02 * away, yt, z - az + tz * -0.02 * away], uv);
      fm.box(x + tx * 0.02 * away, y + y0, z + tz * 0.02 * away, w + 0.03, h + 0.03, 0.03, rotAt(i), 0x9a9c9e); // the grey back
    }
    fm.box(x + tx * 0.05 * away, y + top / 2, z + tz * 0.05 * away, 0.07, top, 0.07, 0, 0x8a8a8a); signCount++;
  };
  // (step 93, Rally Tartu: stage `shelters`) the town's bus shelter beside the stop sign, 5 m on, open side to the road (his Sketchfab model, libmodel.js)
  const shelters = [];
  const shelterAt = (i, side) => {
    const j = Math.min(M - 3, i + Math.round(5 / DS)), [lx, lz] = L(j), off = hw + 3.4;
    let x = R.rx[j] + lx * side * off, z = R.rz[j] + lz * side * off;
    for (let k = 0; k < 4 && world.nearestRoad(x, z, hw + 1.6); k++) { x += lx * side * 0.8; z += lz * side * 0.8; }
    const rot = Math.atan2(-lx * side, -lz * side), c = Math.cos(rot), sn = Math.sin(rot), w = 1.3, b = -0.45; // (back wall: 0.45 m behind the centre)
    shelters.push({ x, y: world.heightAt(x, z) - 0.05, z, rot });
    world.addWall(x - c * w + sn * b, z + sn * w + c * b, x + c * w + sn * b, z - sn * w + c * b, 0.12);
  };
  for (const [s, side0, kind, text] of RS) {
    const i = at(s); if (i < 2 || i > M - 3 || nearArch(i)) continue;
    const side = side0 > 0 ? 1 : -1, pr = plateRect[kind + '|' + text];
    const nw = Math.min(2.0, 0.5 + 0.085 * text.length);
    if (kind === 'bus') roadSign(i, side, hw + 2.2, [[0.6, 0.6, 2.15, rect(0, 1280, 128, 128)]].concat(pr ? [[Math.min(1.2, nw * 0.6), 0.22, 1.7, pr]] : []));
    if (kind === 'bus' && world.stage.shelters) shelterAt(i, side);
    else if (kind === 'giveway') roadSign(i, side, hw + 2.0, [[0.8, 0.8, 1.9, rect(128, 1280, 128, 128)]]);
    else if (kind === 'keepright') roadSign(i, side, hw + 1.4, [[0.5, 0.5, 1.2, rect(0, 1408, 128, 128)]]);
    else if (pr) roadSign(i, side, hw + 2.3, [[nw, 0.5, 2.0, pr]]);
  }
  if (shelters.length && (typeof __RALLY__ === 'undefined' || __RALLY__)) for (let k = 0; k < shelters.length; k += 3) libInstances(world.stage.shelters === 'busmodern' ? BUSMODERN : BUSSTOP, shelters.slice(k, k + 3), group); // (in threes along the road: the far ones are not drawn)
  const lampRuns = []; // (step 115: a run over 450 m away is not drawn: a 10 cm post is a quarter of a pixel there)
  // (step 97, stage `streetLamps`: spacing m) the old cast-iron street lamp (his Sketchfab model) along a town stage, both sides in turn,
  // 1.6 m past the road edge, not on a side road's mouth or a bridge; a thin collider each (a post you can hit)
  if (world.stage.streetLamps && (typeof __RALLY__ === 'undefined' || __RALLY__)) {
    const lamps = [], sp = world.stage.streetLamps; let side = 1;
    for (let s = 20; s < world.L - 20; s += sp, side = -side) {
      const i = at(s); if (i < 2 || i > M - 3 || nearArch(i)) continue;
      const [lx, lz] = L(i), off = hw + 1.6, x = R.rx[i] + lx * side * off, z = R.rz[i] + lz * side * off;
      if (world.nearestTrack(x, z, 4) || world.nearestRoad(x, z, hw + 0.9)) continue; // (a side street's mouth, or the stage road coming back past)
      if (world.collideCircle(x, z, 0.6)) continue; // (a wall or a house there)
      lamps.push({ x, y: world.heightAt(x, z) - 0.05, z, rot: Math.atan2(-lx * side, -lz * side) });
      world.addWall(x - 0.12, z, x + 0.12, z, 0.14);
    }
    for (let k = 0; k < lamps.length; k += 8) lampRuns.push(...libInstances(LAMP, lamps.slice(k, k + 8), group)); // (in runs of 8, ~300 m: only the runs in view are drawn)
  }
  // ---------- advert boards (stage note `ads`: [s, side, key], side +1 left / -1 right) ----------
  // Real ones stand well off the road, past the ditch, square to the oncoming traffic and turned a little towards the road so they can be
  // read. Each kind is built the way that kind is in the country: old painted plank boards on two wooden posts, a plywood sign wired to a
  // farm-gate post pair, newer printed boards on steel legs, and the yellow warning-style board on one steel post.
  const SHAPE = { wood: [3.0, 1.5, 1.95, 0x5e4a38, 0.12], ply: [1.9, 0.95, 1.25, 0x7a6a58, 0.1], print: [3.4, 1.7, 2.35, 0x8a8a8a, 0.09], warn: [2.4, 1.2, 1.95, 0x9a9a9a, 0.08] };
  const treeNear = (x, z, r) => { // a trunk (and its crown: spruces and pines reach out further than birches) within r m of (x, z)
    const TC = world.TC, c0 = Math.floor((x - r - 4) / TC), c1 = Math.floor((x + r + 4) / TC), d0 = Math.floor((z - r - 4) / TC), d1 = Math.floor((z + r + 4) / TC);
    for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) for (const t of world.treesInCell(cx, cz)) if (Math.hypot(t.x - x, t.z - z) < r + (t.kind === 2 ? 1.2 : 2.6)) return true;
    return false;
  };
  // can the driver see it? from the middle of the road 20 and 40 m before, the line to the board must miss every tree crown and map fence
  const segX = (ax, az, bx, bz, cx, cz, dx, dz) => { const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(d) < 1e-9) return false; const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d; return t > 0 && t < 1 && u > 0 && u < 1; };
  const seen = (i, x, z) => {
    for (const back of [20, 40]) { // (from 20 m and from 40 m before it)
      const v = Math.max(0, i - Math.round(back / DS)), vx = R.rx[v], vz = R.rz[v], len = Math.hypot(x - vx, z - vz);
      for (let d = 4; d < len - 2; d += 2) if (treeNear(vx + (x - vx) * d / len, vz + (z - vz) * d / len, 0.2)) return false;
      for (const W of world.geoWalls || []) { const P = W.pts; for (let k = 0; k + 3 < P.length; k += 2) if (segX(vx, vz, x, z, P[k], P[k + 1], P[k + 2], P[k + 3])) return false; }
    }
    return true;
  };
  const adBoard = (s, side, key) => {
    const A = ADS[key], [w, h, y0, postCol, pw] = SHAPE[A.style];
    // the spot: out past the ditch, clear of every bit of road (also where it doubles back), of the trees and the houses; first as asked,
    // then up to 40 m along the road either way
    let i, tx, tz, lx, lz, fx, fz, ex, ez, x, z, off, ok = false;
    for (const ds of [0, 8, -8, 16, -16, 24, -24, 32, -32, 40, -40]) {
      i = at(s + ds); if (nearArch(i) || i < 2 || i > M - 3) continue;
      tx = R.tx[i]; tz = R.tz[i]; [lx, lz] = L(i);
      // the board's facing: back towards the oncoming car, turned 20 degrees to the road
      const tw = 0.35; fx = -tx * Math.cos(tw) - lx * side * Math.sin(tw); fz = -tz * Math.cos(tw) - lz * side * Math.sin(tw);
      ex = fz; ez = -fx; // along the board, to its left as seen from the road
      for (off = hw + 5.2; off < hw + 12; off += 1) {
        x = R.rx[i] + lx * side * off; z = R.rz[i] + lz * side * off;
        const e0 = [x - ex * w / 2, z - ez * w / 2], e1 = [x + ex * w / 2, z + ez * w / 2];
        if (world.nearestRoad(x, z, hw + 4.4) || world.nearestRoad(e0[0], e0[1], hw + 4.4) || world.nearestRoad(e1[0], e1[1], hw + 4.4)) continue;
        if (treeNear(x, z, w / 2 + 0.4) || world.inHouse(x, z, w / 2 + 1.5) || world.waterAt(x, z) > -1e8 || !seen(i, x, z)) continue;
        ok = true; break;
      }
      if (ok) break;
    }
    if (!ok) { adList.push({ key, s, failed: true }); return; }
    const y = world.heightAt(x, z), rot = Math.atan2(fx, fz), yb = y + y0 - h / 2, yt = y + y0 + h / 2;
    const ax = ex * w / 2, az = ez * w / 2;
    fm.texQuad([x - ax, yb, z - az], [x + ax, yb, z + az], [x + ax, yt, z + az], [x - ax, yt, z - az], adRect(key));
    fm.box(x - fx * 0.03, y + y0, z - fz * 0.03, w + 0.08, h + 0.08, 0.04, rot, A.style === 'wood' ? 0x6a5a44 : A.style === 'ply' ? 0xa08860 : 0x3a3a3a); // the back
    const posts = A.style === 'warn' ? [0] : [-0.36, 0.36];
    for (const o of posts) {
      const px = x + ex * w * o - fx * 0.08, pz = z + ez * w * o - fz * 0.08, py = world.heightAt(px, pz), top = y + y0 + (A.style === 'wood' ? h / 2 + 0.08 : 0);
      fm.box(px, (py - 0.2 + top) / 2, pz, pw, top - py + 0.2, pw, rot, postCol);
      world.addCollider(px, pz, pw * 0.8);
    }
    adList.push({ key, s: i * DS, side, off: +(off - hw).toFixed(1), x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1) });
    if (A.style === 'ply') fm.box(x - fx * 0.08, y + 0.75, z - fz * 0.08, w * 0.95, 0.09, 0.05, rot, 0x7a6a58); // the gate rail it is wired to
    adCount++;
  };
  // LÕHAVERE KRAAVIABI at the tightest bend of the stage, on its outside, before it (where the cars go off into the ditch)
  let kraavi = null;
  const kraaviBend = () => {
    let best = null; kraavi = { bends: 0, maxDitch: 0 };
    for (const b of findBends(1 / 45)) {
      if (b.i1 - b.i0 < 2 || b.i0 * DS < (st.startS || 0) + 300 || b.i0 > finI - Math.round(300 / DS)) continue; // (not among the start and finish crowds)
      if ((st.ads || []).some((a) => Math.abs(a[0] - b.i0 * DS) < 200)) continue; // (nor next to another advert)
      const out = b.dir > 0 ? 1 : -1; let dz = 0;
      if (world.ditchA) for (let j = b.i0; j <= b.i1; j++) dz = Math.max(dz, world.ditchA[j * 2 + (out > 0 ? 0 : 1)]);
      kraavi.bends++; kraavi.maxDitch = Math.max(kraavi.maxDitch, dz);
      if (!best || b.maxK + dz * 0.02 > best.b.maxK + best.dz * 0.02) best = { b, out, dz }; // (every road here falls away into a shallow ditch at its edge; a noted deep ditch wins a tie)
    }
    if (best) { kraavi.s = best.b.i0 * DS; kraavi.r = Math.round(1 / best.b.maxK); adBoard((best.b.i0 - 8) * DS, best.out, 'kraaviabi'); }
  };
  // bends, found from the road curvature. Anything that turns at least 23 degrees on a radius under 90 m gets ARROW BOARDS: one on the
  // right-hand verge 70 m before, one on the outside of the bend at its entry, straight ahead of the driver. Tight bends (radius under
  // 45 m) also get tape on the outside; very tight ones (under 20 m) three chevron boards round the outside.
  const findBends = (kMin) => { const out = []; for (let i = 2, cur = null; i < M - 2; i++) { const k = R.curv[i]; if (Math.abs(k) > kMin) { if (cur && i - cur.i1 < 6 && Math.sign(k) === cur.dir) { cur.i1 = i; cur.maxK = Math.max(cur.maxK, Math.abs(k)); cur.ang += Math.abs(k) * DS; } else { cur = { i0: i, i1: i, dir: Math.sign(k), maxK: Math.abs(k), ang: Math.abs(k) * DS }; out.push(cur); } } } return out; };
  const finI = at(world.stage ? world.stage.finishS : (M - 1) * DS), startI = at(world.stage ? world.stage.startS + 20 : 20);
  const bends = findBends(1 / 45).filter((b) => b.i1 - b.i0 >= 2 && b.i0 <= finI);
  for (const b of bends) {
    const outside = b.dir > 0 ? 1 : -1; // (curv > 0 = a right-hand bend, so the outside is on the left)
    if (onPad(Math.round((b.i0 + b.i1) / 2))) continue; // (step 98: on the airfield concrete the barrier lines and the big boards below mark it)
    tapeRun(b.i0 - 4, b.i1 + 4, outside, hw + 2.6);
    if (b.maxK > 1 / 20) for (let k = 0; k < 3; k++) { const ci = Math.round(b.i0 + (b.i1 - b.i0) * (k + 0.5) / 3); plate(ci, outside, hw + 2.2, 0.7, 0.7, 1.15, b.dir > 0 ? 3 : 2); }
  }
  const arrows = findBends(1 / 90).filter((b) => b.ang > 0.4 && b.i0 <= finI && b.i0 > startI);
  // (step 98, Ats on Tartu SS1: 'very difficult to understand where to turn and go, the arrows and fences are too small and narrow')
  // ON THE AIRFIELD CONCRETE: both edges of the course are lines of red and white plastic barriers (1.2 m, every 3 m, 2.6 m past the
  // course's edge, knocked over like the tape: no damage, a little speed lost), and every bend gets BIG arrow boards (2.6 x 1.5 m on
  // 2 m legs) round its outside, one per ~12 m of the bend, plus one 70 m before; the course can only be read one way.
  if (world.pavedAt && world.stage.pavedStyle !== 'street') {
    const stepB = Math.max(1, Math.round(3 / DS)), off = hw + 2.6;
    for (let i = startI; i <= Math.min(finI + Math.round(40 / DS), M - 3); i += stepB) {
      if (!onPad(i) || nearArch(i)) continue;
      const [lx, lz] = L(i), rot = Math.atan2(R.tx[i], R.tz[i]);
      for (const side of [1, -1]) {
        const x = R.rx[i] + lx * side * off, z = R.rz[i] + lz * side * off;
        if (!world.pavedAt(x, z) || world.nearestRoad(x, z, hw + 1.5)) continue; // (off the concrete, or the course coming back past)
        const y = world.heightAt(x, z), col = ((i / stepB) | 0) % 2 ? 0xc72a24 : 0xeeede6, bx = [x, y + 0.42, z, 0.45, 0.84, 1.2, rot, col];
        fm.box(...bx);
        if (world.breakables) world.breakables.add({ x, z, r: 0.75, kind: 'barrier', boxes: [bx] });
      }
    }
    for (const b of findBends(1 / 120).filter((b) => b.ang > 0.25 && onPad(Math.round((b.i0 + b.i1) / 2)))) {
      const outside = b.dir > 0 ? 1 : -1, tile = b.dir > 0 ? 1 : 0, n = Math.max(2, Math.min(6, Math.round((b.i1 - b.i0) * DS / 12) + 1));
      for (let k = 0; k < n; k++) plate(Math.round(b.i0 + (b.i1 - b.i0) * k / Math.max(1, n - 1)), outside, hw + 4.2, 2.6, 1.5, 2.0, tile);
      const wi = b.i0 - Math.round(70 / DS); if (wi > startI) plate(wi, -1, hw + 4.2, 2.6, 1.5, 2.0, tile);
    }
  }
  for (const b of arrows) {
    if (world.pavedAt && world.stage.pavedStyle !== 'street' && onPad(b.i0)) continue; // (step 98: the big boards above)
    const tile = b.dir > 0 ? 1 : 0, outside = b.dir > 0 ? 1 : -1;
    const wi = b.i0 - Math.round(70 / DS); if (wi > startI) plate(wi, -1, hw + 1.5, 1.0, 0.8, 1.55, tile);
    plate(Math.min(M - 2, b.i0 + 2), outside, hw + 2.0, 1.0, 0.8, 1.55, tile);
  }
  if (st) { for (const a of st.ads || []) adBoard(a[0], a[1], a[2]); kraaviBend(); }
  // spectators: in groups on open ground, WELL BACK behind their own tape. Nobody (and no tape post) is ever stood within reach of any
  // part of the road: every spot is tested against the real distance to the nearest piece of road, which matters at the hairpins and
  // junctions where the road comes back round (the first version measured only from the piece of road the group belonged to).
  const TAPE_OFF = hw + 7.5, PEOPLE_MIN = hw + 9.5; let people = 0, minPersonRoad = 1e9;
  let crowdN = 0;
  const BAN = ['pankB', 'uruB', 'raudnaB'];
  const crowdAt = (s, side, n) => {
    const i = at(s), [lx, lz] = L(i), tx = R.tx[i], tz = R.tz[i], face = Math.atan2(-lx * side, -lz * side);
    const cx = R.rx[i], cz = R.rz[i];
    // a sponsor banner tied to the tape posts at every other crowd (cloth, 2.4 x 0.6 m, its face to the road)
    if (crowdN++ % 2 === 0) {
      const bx = cx + lx * side * (TAPE_OFF - 0.05), bz = cz + lz * side * (TAPE_OFF - 0.05);
      if (!world.nearestRoad(bx, bz, hw + 4.5)) {
        const by = world.heightAt(bx, bz), ex = tx * side, ez = tz * side; // to the right as seen from the road
        fm.texQuad([bx - ex * 1.2, by + 0.3, bz - ez * 1.2], [bx + ex * 1.2, by + 0.3, bz + ez * 1.2], [bx + ex * 1.2, by + 0.9, bz + ez * 1.2], [bx - ex * 1.2, by + 0.9, bz - ez * 1.2], adRect(BAN[(crowdN >> 1) % 3]));
        adCount++;
      }
    }
    let prev = null;
    for (let a = -15; a <= 15.01; a += 5) { // the tape: a straight run between the people and the road
      const x = cx + tx * a + lx * side * TAPE_OFF, z = cz + tz * a + lz * side * TAPE_OFF;
      if (world.nearestRoad(x, z, hw + 4.5)) { prev = null; continue; }
      const y = world.heightAt(x, z); fm.box(x, y + 0.55, z, 0.07, 1.1, 0.07, 0, 0x8a8a84);
      if (prev) {
        const mx = (x + prev[0]) / 2, my = (y + prev[2]) / 2 + 0.9, mz = (z + prev[1]) / 2, len = Math.hypot(x - prev[0], z - prev[1]), rot = Math.atan2(x - prev[0], z - prev[1]), col = Math.round(a / 5) % 2 ? 0xf2c400 : 0x1a1a1a;
        fm.box(mx, my, mz, 0.02, 0.08, len, rot, col);
        if (world.breakables) world.breakables.add({ x: mx, z: mz, r: len * 0.4, kind: 'tape', boxes: [[x, y + 0.55, z, 0.07, 1.1, 0.07, 0, 0x8a8a84], [mx, my, mz, 0.02, 0.08, len, rot, col]] }); // (step 57)
      }
      prev = [x, z, y];
    }
    for (let k = 0, tries = 0; k < n && tries < n * 6; tries++) {
      const a = (rnd() - 0.5) * 28, d = PEOPLE_MIN + 0.8 + rnd() * 7, x = cx + tx * a + lx * side * d, z = cz + tz * a + lz * side * d;
      if (world.nearestRoad(x, z, PEOPLE_MIN)) continue; // too close to some part of the road: not here
      const nr = world.nearestRoad(x, z, 23); if (nr) minPersonRoad = Math.min(minPersonRoad, nr.d !== undefined ? nr.d : Math.hypot(nr.x - x, nr.z - z));
      person(x, z, face + (rnd() - 0.5) * 0.6); k++; people++;
    }
    // (step 33) at every other crowd a photographer (model pack) at its front edge, by the tape
    if (crowdN % 2 === 0) for (let tries = 0; tries < 8; tries++) {
      const a = (rnd() < 0.5 ? -1 : 1) * (9 + rnd() * 5), d = PEOPLE_MIN + 0.3 + rnd() * 1.2, x = cx + tx * a + lx * side * d, z = cz + tz * a + lz * side * d;
      if (world.nearestRoad(x, z, PEOPLE_MIN) || world.nearestTrack(x, z, (world.TW || 2.4) + 2)) continue;
      pack(x, z, face, pick(SNAPPERS), 5, 'crowd'); break;
    }
  };
  if (world.stage && world.stage.crowds) for (const c of world.stage.crowds) crowdAt(c.s, c.side, c.n || 12);
  // marshal posts: a small white gazebo, a flag pole with an orange flag and a marshal in an orange vest
  if (world.stage && world.stage.marshals) for (const s of world.stage.marshals) {
    let i = at(s); const [lx, lz] = L(i); let mo = hw + 7; while (mo < hw + 20 && world.nearestRoad(R.rx[i] - lx * mo, R.rz[i] - lz * mo, hw + 5.5)) mo += 2; // (clear of every part of the road)
    const x = R.rx[i] - lx * mo, z = R.rz[i] - lz * mo, y = world.heightAt(x, z), r = rotAt(i);
    if (world.nearestRoad(x, z, hw + 5.5)) continue;
    for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) fm.box(x + ox * Math.cos(r) + oz * Math.sin(r), y + 1.15, z - ox * Math.sin(r) + oz * Math.cos(r), 0.07, 2.3, 0.07, r, 0xd8d8d8);
    fm.box(x, y + 2.35, z, 2.9, 0.12, 2.9, r, 0xf2f2f0); fm.box(x, y + 2.6, z, 1.9, 0.4, 1.9, r, 0xe8913a, 0.2);
    fm.box(x, y + 0.75, z, 1.2, 0.06, 0.6, r, 0x8a8a8a);
    const fx = x - lx * 2.2, fz = z - lz * 2.2, fy = world.heightAt(fx, fz); fm.box(fx, fy + 1.6, fz, 0.06, 3.2, 0.06, 0, 0xaaaaaa); fm.box(fx + R.tx[i] * 0.45, fy + 2.9, fz + R.tz[i] * 0.45, 0.02, 0.5, 0.8, r, 0xff6a00);
    pack(x + lx * 1.8, z + lz * 1.8, Math.atan2(lx, lz), pick(MARSHALS), 4, 'post'); // (step 33) the marshal: a model-pack figure in a SAFETY vest
  }
  // start and finish arches over the road, with banners
  const arch = (s, text, col, sub) => {
    const i = at(s), [lx, lz] = L(i), r = rotAt(i), y = R.ry[i], half = hw + 1.4;
    for (const sg of [-1, 1]) fm.box(R.rx[i] + lx * sg * half, y + 2.45, R.rz[i] + lz * sg * half, 0.9, 4.9, 0.9, r, col);
    fm.box(R.rx[i], y + 5.1, R.rz[i], 2 * half + 0.9, 1.0, 0.7, r, col);
    const t = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#' + col.toString(16).padStart(6, '0'); g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = 'bold 84px "Arial Narrow","Roboto Condensed",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 60); if (sub) { g.font = 'bold 26px Arial'; g.fillText(sub, 512, 112); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx; })();
    // the two sponsor banners under the beam (Mulgi Pank left, RAADIO URU right), on the side the cars come from
    for (const [sg, key] of [[1, 'pankB'], [-1, 'uruB']]) {
      const bw = Math.min(2.4, half - 0.7), c0 = (half - 0.45 - bw / 2) * sg, ox = R.rx[i] - R.tx[i] * 0.4 + lx * c0, oz = R.rz[i] - R.tz[i] * 0.4 + lz * c0, yt = y + 4.62, yb = yt - bw / 4;
      fm.texQuad([ox + lx * bw / 2, yb, oz + lz * bw / 2], [ox - lx * bw / 2, yb, oz - lz * bw / 2], [ox - lx * bw / 2, yt, oz - lz * bw / 2], [ox + lx * bw / 2, yt, oz + lz * bw / 2], adRect(key));
      adCount++;
    }
    for (const back of [0, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2 * half + 0.8, 0.95), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); p.position.set(R.rx[i] - R.tx[i] * (back ? -0.37 : 0.37), y + 5.1, R.rz[i] - R.tz[i] * (back ? -0.37 : 0.37)); p.rotation.y = Math.atan2(-R.tx[i], -R.tz[i]) + (back ? Math.PI : 0); group.add(p); }
  };
  if (st) { arch(st.startS + 9, st.short + ' ' + st.name.toUpperCase(), 0xc8102e, 'START'); arch(st.finishS, 'FINISH', 0x1f5fb0, st.short + ' ' + st.name.toUpperCase()); crowdAt(st.finishS - 40, -1, 10); }
  // (step 31) the jumps (world.js): a HÜPE board on both verges 150 m before, the crowd gathered on both sides just after the take-off
  for (const J of world.jumps || []) { const i = at(J.s - 150); plate(i, -1, hw + 1.6, 1.0, 1.0, 1.6, 'jump'); plate(i, 1, hw + 1.6, 1.0, 1.0, 1.6, 'jump'); crowdAt(J.s + 10, 1, 18); crowdAt(J.s + 22, -1, 12); }
  // (step 33) photographers and cameramen (model pack) where the pictures are: on the outside of the bigger bends, just past the apex and
  // looking back at the cars coming in, and beside every jump's landing looking back at the crest. Clear of every bit of road (as far
  // back as the spectators), of trees, houses and water, and in view from the road; at least 350 m between two bend spots.
  const offTrack = (x, z) => !!world.nearestTrack(x, z, (world.TW || 2.4) + 2); // (not on a side road either)
  const snapSpot = (i, side, look, offs) => {
    for (const ds of [0, 3, -3, 6, -6, 9]) for (const off of offs) {
      const j = Math.max(2, Math.min(M - 3, i + ds)), [lx, lz] = L(j), x = R.rx[j] + lx * side * off, z = R.rz[j] + lz * side * off;
      if (world.nearestRoad(x, z, PEOPLE_MIN - 0.5) || offTrack(x, z) || treeNear(x, z, 1.6) || world.inHouse(x, z, 2) || world.waterAt(x, z) > -1e8 || !seen(j, x, z)) continue;
      return { x, z, j, face: Math.atan2(R.rx[look] - x, R.rz[look] - z) };
    }
    return null;
  };
  const snap = (sp, what) => {
    const r = rnd();
    if (r < 0.22) { // the pair: one standing, one crouched beside him
      pack(sp.x, sp.z, sp.face, 'tall', 5, what);
      const qx = sp.x + R.tx[sp.j] * 1.4, qz = sp.z + R.tz[sp.j] * 1.4; if (!world.nearestRoad(qx, qz, PEOPLE_MIN - 0.5)) pack(qx, qz, sp.face, 'crouch', 5, what);
    } else pack(sp.x, sp.z, sp.face, r < 0.4 ? pick(VIDEO) : pick(SNAPPERS.filter((n) => n !== 'tall' && n !== 'crouch')), 5, what);
  };
  { let last = -1e9;
    for (const b of bends.concat(arrows).sort((p, q) => p.i0 - q.i0)) {
      if (b.i0 <= startI || b.i1 >= finI || b.ang < 0.5 || (b.i0 - last) * DS < 350) continue;
      const ex = Math.min(M - 3, b.i1 + 2), look = Math.max(2, b.i0 - Math.round(30 / DS));
      const sp = snapSpot(ex, b.dir > 0 ? 1 : -1, look, [PEOPLE_MIN + 1.5, PEOPLE_MIN + 3.5, PEOPLE_MIN + 5.5, PEOPLE_MIN + 7.5]); if (!sp) continue;
      snap(sp, 'bend'); last = b.i0;
    }
    for (const J of world.jumps || []) for (const side of [1, -1]) {
      const sp = snapSpot(at(J.s + (side > 0 ? 45 : 50)), side, at(J.s), [PEOPLE_MIN + 1, PEOPLE_MIN + 3, PEOPLE_MIN + 5]); if (sp) snap(sp, 'jump');
    }
  }
  // (step 28) the START CLOCK at the line: a dark board on two posts on the driver's left, five lamps on it (their own small unlit mesh: one
  // draw call, only near the start) and the start marshal beside it. At the STOP control past the finish: a marshal at a small table.
  let lampMesh = null; const lampCol = [];
  if (st) {
    const i = at(st.startS + 3), [lx, lz] = L(i), tx = R.tx[i], tz = R.tz[i], off = hw + 1.9, r = rotAt(i);
    const x = R.rx[i] + lx * off, z = R.rz[i] + lz * off, y = world.heightAt(x, z);
    if (!world.nearestRoad(x, z, hw + 0.9)) {
      fm.box(x, y + 2.15, z, 1.5, 0.75, 0.12, r, 0x16181c); fm.box(x, y + 2.62, z, 1.5, 0.16, 0.13, r, 0xc8102e); // the board, a red top band
      for (const o of [-0.6, 0.6]) fm.box(x + lx * o, y + 0.9, z + lz * o, 0.08, 1.8, 0.08, 0, 0x8a8a8a);
      world.addCollider(x, z, 0.5);
      const lm = new Mesher();
      for (let k = 0; k < 5; k++) { const o = (2 - k) * 0.27; lm.box(x + lx * o - tx * 0.08, y + 2.12, z + lz * o - tz * 0.08, 0.17, 0.17, 0.04, r, 0x101010); }
      lampMesh = new THREE.Mesh(lm.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); lampMesh.name = 'startClock'; group.add(lampMesh);
      pack(x + lx * 1.1 - tx * 0.4, z + lz * 1.1 - tz * 0.4, Math.atan2(-lx, -lz), 'clipboard', 4, 'start'); // the start marshal (timekeeper, with the clipboard)
      // (step 33) the media at the start: a cameraman on a tripod and a photographer, behind the clock and clear of the road
      for (const [ds, o, nm] of [[-9, 4.5, 'videoTripod'], [-14, 3.2, pick(SNAPPERS)]]) {
        const px = x + tx * ds + lx * o, pz = z + tz * ds + lz * o;
        if (!world.nearestRoad(px, pz, hw + 2.5) && !world.nearestTrack(px, pz, (world.TW || 2.4) + 1.5)) pack(px, pz, Math.atan2(R.rx[i] + tx * 25 - px, R.rz[i] + tz * 25 - pz), nm, 5, 'start');
      }
    }
    const j = at(st.finishS + 150), [mx, mz] = L(j), so = hw + 3.2, sx = R.rx[j] - mx * so, sz = R.rz[j] - mz * so; // (the STOP board stands on the right)
    if (!world.nearestRoad(sx, sz, hw + 2)) { const sy = world.heightAt(sx, sz); fm.box(sx, sy + 0.74, sz, 0.8, 0.05, 0.6, rotAt(j), 0xd8d8d0); for (const o of [-0.3, 0.3]) fm.box(sx + R.tx[j] * o, sy + 0.37, sz + R.tz[j] * o, 0.05, 0.74, 0.05, 0, 0x8a8a8a); pack(sx - mx * 0.7, sz - mz * 0.7, Math.atan2(mx, mz), 'armsOut', 4, 'stop'); } // (step 33) the stop marshal, arms out
  }
  const startLights = (n, go) => { // n red lamps lit from the left, or all green
    if (!lampMesh) return; const c = lampMesh.geometry.attributes.color, per = c.count / 5;
    for (let k = 0; k < 5; k++) { const col = go ? [0.15, 2.4, 0.45] : k < n ? [2.6, 0.12, 0.06] : [0.05, 0.05, 0.05]; for (let v = 0; v < per; v++) c.setXYZ(k * per + v, col[0], col[1], col[2]); }
    c.needsUpdate = true;
  };
  startLights(0, false);
  // painted lines on the main-road asphalt (stage note `lines`): dashed centre line and two edge lines, flat strips just above the road
  if (st && st.lines && st.lines.length) {
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const strip = (pos, idx, i, o, w) => { const n = pos.length / 3; for (const j of [i, i + 1]) { const nx = -R.tz[j], nz = R.tx[j]; pos.push(R.rx[j] + nx * (o - w), R.ry[j] + 0.037, R.rz[j] + nz * (o - w), R.rx[j] + nx * (o + w), R.ry[j] + 0.037, R.rz[j] + nz * (o + w)); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
    for (const [s0, s1] of st.lines) for (let c0 = at(s0); c0 < Math.min(M - 2, at(s1)); c0 += 128) {
      const pos = [], idx = [];
      for (let i = c0; i < Math.min(M - 2, at(s1), c0 + 128); i++) { strip(pos, idx, i, -(hw - 0.22), 0.05); strip(pos, idx, i, hw - 0.22, 0.05); if (i % 4 < 2) strip(pos, idx, i, 0, 0.05); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((v, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, lineMat); m.receiveShadow = true; m.renderOrder = 2; m.name = 'roadlines'; group.add(m);
    }
  }
  // road 92 across the end of the stage (world.js `cross`, a tarmac track): edge lines and a dashed centre line, the edge line broken where the
  // stage road comes in, a stop line across the stage road's last metres, tape along its last 60 m
  for (const T of world.tracks) {
    if (!T.lines) continue;
    const lm = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }), pos = [], idx = [], hwT = world.TW, ex = R.rx[M - 1], ez = R.rz[M - 1];
    const dirAt = (k) => { const a = Math.max(0, k - 1), b = Math.min(T.n - 1, k + 1), dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const stripT = (i, o, w) => { const n = pos.length / 3; for (const j of [i, i + 1]) { const [dx, dz] = dirAt(j), nx = -dz, nz = dx; pos.push(T.x[j] + nx * (o - w), T.y[j] + 0.072, T.z[j] + nz * (o - w), T.x[j] + nx * (o + w), T.y[j] + 0.072, T.z[j] + nz * (o + w)); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
    for (let i = 0; i < T.n - 1; i++) {
      for (const o of [-(hwT - 0.22), hwT - 0.22]) { const [dx, dz] = dirAt(i); if (Math.hypot(T.x[i] - dz * o - ex, T.z[i] + dx * o - ez) < hw + 3.2) continue; stripT(i, o, 0.05); }
      if (i % 4 < 2) stripT(i, 0, 0.05);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((v, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, lm); m.receiveShadow = true; m.renderOrder = 2; m.name = 'roadlines'; group.add(m);
    line((M - 1) * DS - 2.2, 0xe8e6de);
    tapeRun(M - 22, M - 3, 1, hw + 2.6); tapeRun(M - 22, M - 3, -1, hw + 2.6);
  }
  // the tall brick chimney of an old farmstead (stage note `chimney`)
  if (st && st.chimney) {
    const C = st.chimney, i = at(C.s), [lx, lz] = L(i), x = R.rx[i] + lx * (C.side || 1) * C.off, z = R.rz[i] + lz * (C.side || 1) * C.off, y = world.heightAt(x, z);
    fm.box(x, y + 1.2, z, 2.6, 2.4, 2.6, 0.3, 0x8a4a3a); fm.box(x, y + 2.4 + (C.h - 2.4) / 2, z, 1.5, C.h - 2.4, 1.5, 0.3, 0x9a5240, 0.62); fm.box(x, y + C.h + 0.15, z, 1.1, 0.3, 1.1, 0.3, 0x6a3a30);
  }
  // a church tower with its spire (stage note `spire`: s, side, off, h = top of the spire); the nave is an ordinary building in `buildings`
  if (st && st.spire) {
    const C = st.spire, i = at(C.s || 0), [lx, lz] = L(i), x = C.x !== undefined ? C.x : R.rx[i] + lx * (C.side || 1) * C.off, z = C.z !== undefined ? C.z : R.rz[i] + lz * (C.side || 1) * C.off, y = world.heightAt(x, z) - 0.3; // (step 73: or at C.x, C.z from `spireEN`)
    const rot = Math.atan2(R.tx[i], R.tz[i]), tw = 6, th = C.h * 0.5, sh = C.h - th - 2.4;
    fm.box(x, y + th / 2, z, tw, th, tw, rot, 0xeeeee8);                       // white tower
    fm.box(x, y + th + 0.15, z, tw + 0.5, 0.3, tw + 0.5, rot, 0xd8d8d0);        // cornice
    fm.box(x, y + th + 1.2, z, tw * 0.7, 2.1, tw * 0.7, rot, 0xeeeee8);         // belfry
    fm.cone(x, y + th + 2.25, z, tw * 0.42, 0.06, sh, 8, 0x8e3b2c);             // spire (step 120: red, seen on the slanted aerial photo of 4 Oct 2021)
    fm.box(x, y + C.h + 0.4, z, 0.12, 1.4, 0.12, rot, 0xc8a850); fm.box(x, y + C.h + 0.6, z, 0.12, 0.12, 0.7, rot, 0xc8a850); // cross
    world.addCollider(x, z, tw * 0.7);
  }
  // (step 120) the towers the map has near the stage (STAGE_OBJECTS towers): church towers, small domes, chimneys, a water tower; the naves are ordinary buildings
  for (const T of (st && st.mapObj && st.mapObj.towers) || []) {
    const y = world.heightAt(T.x, T.z) - 0.3, H = T.h, x = T.x, z = T.z, rot = 0.3;
    if (T.kind === 'chimney') { fm.box(x, y + H / 2, z, 1.5, H, 1.5, rot, T.wall, 0.62); fm.box(x, y + H, z, 1.1, 0.3, 1.1, rot, T.roof); world.addCollider(x, z, 1.0); }
    else if (T.kind === 'water') { fm.cone(x, y, z, 2.6, 2.4, H * 0.68, 8, T.wall); fm.cone(x, y + H * 0.68, z, 2.4, 3.5, 1.2, 8, T.wall); fm.cone(x, y + H * 0.68 + 1.2, z, 3.5, 3.5, H * 0.32 - 3, 8, T.wall); fm.cone(x, y + H - 1.8, z, 3.8, 0.1, 1.8, 8, T.roof); world.addCollider(x, z, 2.7); }
    else {
      const tw = T.kind === 'church' ? 6.5 : 4.6, th = H * (T.kind === 'church' ? 0.52 : 0.66), up = H - th;
      fm.box(x, y + th / 2, z, tw, th, tw, rot, T.wall); fm.box(x, y + th, z, tw + 0.5, 0.35, tw + 0.5, rot, 0xd8d2c4);
      for (const sd of [-1, 1]) for (const q of [0, 1]) { const a = rot + q * Math.PI / 2, ox = Math.sin(a) * sd * (tw / 2 + 0.02), oz = Math.cos(a) * sd * (tw / 2 + 0.02); fm.box(x + ox, y + th - 2.6, z + oz, 1.5, 2.8, 0.1, a, 0x2c2a28); } // the belfry openings
      if (T.kind === 'church') fm.cone(x, y + th + 0.2, z, tw * 0.62, 0.06, up - 1.2, 8, T.roof);
      else { fm.cone(x, y + th + 0.2, z, tw * 0.34, tw * 0.34, up * 0.3, 8, T.wall); fm.cone(x, y + th + 0.2 + up * 0.3, z, tw * 0.44, tw * 0.3, up * 0.25, 8, T.roof); fm.cone(x, y + th + 0.2 + up * 0.55, z, tw * 0.3, 0.05, up * 0.3, 8, T.roof); }
      fm.box(x, y + H - 0.2, z, 0.12, 1.5, 0.12, rot, 0xc8a850); fm.box(x, y + H + 0.1, z, 0.12, 0.12, 0.8, rot, 0xc8a850); // the cross
      world.addCollider(x, z, tw * 0.6);
    }
  }
  // fences and walls along the road (stage note `walls`: s0, s1, side, off from the road centre, h, kind 'plank' | 'stone' | 'dark'): drawn and solid
  let wallRuns = 0;
  // (27 Nov) map data: fences and stone walls as they stand (a polyline each: kind 'stone' | 'plank' | 'wall')
  // (27 Nov, SS3) one piece of a run: the sides and the top; no bottom (it stands 10 cm in the ground) and an end only where the run starts / stops
  // (the pieces of a run overlap, so the ends between them never show): half the triangles of a box, nothing visible lost
  const wallSeg = (cx, cy, cz, sx, sy, sz, rot, col, endA, endB) => {
    const c = Math.cos(rot), sn = Math.sin(rot), P = (x, y, z) => [cx + x * c + z * sn, cy + y, cz - x * sn + z * c], hx = sx / 2, hz = sz / 2, y0 = -sy / 2, y1 = sy / 2;
    const p = [P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y0, hz), P(-hx, y0, hz), P(-hx, y1, -hz), P(hx, y1, -hz), P(hx, y1, hz), P(-hx, y1, hz)];
    fm.quad(p[4], p[7], p[6], p[5], col); fm.quad(p[3], p[7], p[4], p[0], col); fm.quad(p[1], p[5], p[6], p[2], col);
    if (endA) fm.quad(p[0], p[4], p[5], p[1], col);
    if (endB) fm.quad(p[2], p[6], p[7], p[3], col);
  };
  for (const W of (world.geoWalls) || []) {
    const stone = W.kind !== 'plank', col = W.kind === 'stone' ? 0x8d8a82 : W.kind === 'wall' ? 0x9c968c : 0x8a6a4c, th = stone ? 0.5 : 0.08, h = W.kind === 'stone' ? 1.0 : W.kind === 'wall' ? 1.6 : 1.2;
    const P = W.pts, pts = [];
    for (let k = 0; k + 3 < P.length; k += 2) { const ax = P[k], az = P[k + 1], bx = P[k + 2], bz = P[k + 3], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / (stone ? 1.5 : 2.5))); for (let j = 0; j < n; j++) pts.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
    pts.push([P[P.length - 2], P[P.length - 1]]);
    let prev = null, open = true;
    for (let q = 0; q < pts.length; q++) {
      const [x, z] = pts[q];
      if (world.nearestRoad(x, z, hw + 1.0) || world.nearestTrack(x, z, world.TW + 0.6)) { prev = null; open = true; continue; }
      const y = world.heightAt(x, z);
      if (prev) {
        const len = Math.hypot(x - prev[0], z - prev[1]), rot = Math.atan2(x - prev[0], z - prev[1]), my = (y + prev[2]) / 2;
        const last = q === pts.length - 1 || !!(world.nearestRoad(pts[q + 1][0], pts[q + 1][1], hw + 1.0) || world.nearestTrack(pts[q + 1][0], pts[q + 1][1], world.TW + 0.6));
        wallSeg((x + prev[0]) / 2, my + h / 2 - 0.1, (z + prev[1]) / 2, th, h + 0.2, len + 0.03, rot, (wallRuns % 3 === 1) ? col - 0x060606 : col, open, last);
        world.addWall(prev[0], prev[1], x, z, th / 2 + 0.04); wallRuns++; open = false;
      }
      if (!stone) wallSeg(x, y + h / 2, z, 0.12, h + 0.15, 0.12, 0, 0x5e4a38, true, true);
      prev = [x, z, y];
    }
  }
  for (const W of (st && st.walls) || []) {
    const stone = W.kind === 'stone', col = stone ? 0x8d8a82 : W.kind === 'dark' ? 0x35363a : 0x8a6a4c, th = stone ? 0.5 : 0.08, h = W.h || (stone ? 1.2 : 1.8), step = stone ? 1 : 2;
    let prev = null;
    for (let i = at(W.s0); i <= at(W.s1); i += step) {
      const [lx, lz] = L(i), x = R.rx[i] + lx * W.side * W.off, z = R.rz[i] + lz * W.side * W.off;
      if (world.nearestRoad(x, z, hw + 1.2)) { prev = null; continue; }
      const y = world.heightAt(x, z);
      if (prev) {
        const len = Math.hypot(x - prev[0], z - prev[1]), rot = Math.atan2(x - prev[0], z - prev[1]), my = (y + prev[2]) / 2;
        fm.box((x + prev[0]) / 2, my + h / 2 - 0.1, (z + prev[1]) / 2, th, h + 0.2, len + 0.03, rot, (wallRuns % 3 === 1) ? col - 0x060606 : col);
        if (stone) fm.box((x + prev[0]) / 2, my + h + 0.05, (z + prev[1]) / 2, th + 0.14, 0.12, len + 0.03, rot, 0x9a5a48); // brick capping
        world.addWall(prev[0], prev[1], x, z, th / 2 + 0.04); wallRuns++;
      }
      if (!stone) fm.box(x, y + h / 2, z, 0.12, h + 0.15, 0.12, Math.atan2(R.tx[i], R.tz[i]), 0x5e4a38);
      prev = [x, z, y];
    }
  }
  // a level crossing (stage note `railx`): the track across the road, flush with it, and a cross on a post each side
  if (st && st.railx) {
    const i = at(st.railx), tx = R.tx[i], tz = R.tz[i], [lx, lz] = L(i), y = R.ry[i], rot = Math.atan2(lx, lz);
    fm.box(R.rx[i], y - 0.12, R.rz[i], 3.4, 0.3, 90, rot, 0x6e6a62);
    for (const o of [-0.76, 0.76]) fm.box(R.rx[i] + tx * o, y + 0.07, R.rz[i] + tz * o, 0.08, 0.1, 90, rot, 0x5a4a40);
    for (const sg of [-1, 1]) { const x = R.rx[i] - tx * 7 * sg + lx * sg * -(hw + 1.6), z = R.rz[i] - tz * 7 * sg + lz * sg * -(hw + 1.6), gy = world.heightAt(x, z); fm.box(x, gy + 1.3, z, 0.09, 2.6, 0.09, 0, 0x9a9a9a); fm.box(x, gy + 2.45, z, 1.15, 0.13, 0.04, rotAt(i), 0xe8e6de); fm.box(x, gy + 2.15, z, 0.8, 0.13, 0.04, rotAt(i), 0xc8102e); }
  }
  // ---------- (step 74) map objects (ETAK, src/geo/objects.js): boulders and field-stone piles, pole-mounted transformers, culvert ends.
  // Into the furniture mesh (they cast shadows like the rest of it); their own random numbers, so nothing else on the stage moves ----------
  const MO = st && st.mapObj, tgt = () => fm;
  let s74 = 740274; const r74 = () => ((s74 = (s74 * 16807) % 2147483647) - 1) / 2147483646;
  // a field-stone pile is a heap of 5-8 smaller stones (the ones cleared off the fields), a lone boulder one big stone
  if (MO) for (const sn of MO.stones) {
    if (world.nearestRoad(sn.x, sn.z, hw + 1.6)) continue;
    const parts = sn.pile ? 5 + Math.floor(r74() * 4) : 1, T = tgt(sn.x, sn.z);
    for (let q = 0; q < parts; q++) {
      const sz = sn.pile ? 0.3 + r74() * 0.45 : 0.75 + r74() * 0.35, ang = r74() * 6.283, rr = sn.pile ? r74() * 1.6 : 0;
      const x = sn.x + Math.cos(ang) * rr, z = sn.z + Math.sin(ang) * rr, y = world.heightAt(x, z) + (sn.pile && q > 3 ? 0.35 : 0);
      const ico = new THREE.IcosahedronGeometry(1, 1), pa = ico.attributes.position, ix = ico.index, grey = 0.3 + r74() * 0.16, warm = r74() * 0.06, V = [];
      for (let v = 0; v < pa.count; v++) { const px = pa.getX(v), py = pa.getY(v), pz = pa.getZ(v), k = 1 + 0.28 * Math.sin(px * 3.1 + pz * 2.3 + q) * Math.cos(py * 2.7 - px * 1.9); V.push([x + px * k * sz * 1.25, y + Math.max(py, -0.35) * k * sz * 0.8 + sz * 0.15, z + pz * k * sz * 1.05]); }
      const nf = ix ? ix.count : pa.count, I = (f) => (ix ? ix.getX(f) : f);
      for (let f = 0; f < nf; f += 3) { const j = 0.85 + r74() * 0.3; T.tri(V[I(f)], V[I(f + 1)], V[I(f + 2)], [grey * j + warm, grey * j, grey * j - warm * 0.5]); }
      ico.dispose();
    }
    if (world.addCollider) world.addCollider(sn.x, sn.z, sn.pile ? 1.6 : 1.0, sn.pile ? 0.7 : 1.0);
  }
  // pole-mounted transformers (two wooden poles, the tank on a platform) and the concrete culvert ends in the ditches
  if (MO) {
    for (const P of MO.trafo) { // two wooden poles 1.6 m apart, a steel platform at 3.4 m, the grey tank and its three bushings on it
      if (world.nearestRoad(P.x, P.z, hw + 2)) continue;
      const T = tgt(P.x, P.z), y = world.heightAt(P.x, P.z), q = world.nearestRoad(P.x, P.z, 80), rot = q ? Math.atan2(R.tx[q.idx], R.tz[q.idx]) : 0, ux = Math.sin(rot) * 0.8, uz = Math.cos(rot) * 0.8;
      for (const sd of [-1, 1]) { T.box(P.x + ux * sd, y + 4.5, P.z + uz * sd, 0.24, 9, 0.24, 0, 0x5e4c3a); world.addCollider(P.x + ux * sd, P.z + uz * sd, 0.16); }
      T.box(P.x, y + 3.4, P.z, 2.1, 0.12, 0.9, rot, 0x6f716f);
      T.box(P.x, y + 4.15, P.z, 1.2, 1.4, 0.8, rot, 0x8c908c); T.box(P.x, y + 4.9, P.z, 1.25, 0.1, 0.85, rot, 0x7c807c);
      for (const o2 of [-0.35, 0, 0.35]) T.box(P.x + ux * o2 / 0.8, y + 5.15, P.z + uz * o2 / 0.8, 0.09, 0.4, 0.09, 0, 0x6a4a3a);
      T.box(P.x, y + 8.6, P.z, 2.4, 0.12, 0.12, rot, 0x5e4c3a); // the cross-arm with the line
    }
    for (const C of MO.culverts) { // a concrete headwall with the pipe's dark mouth, sunk into the ditch at each end near the road
      const dx = C.x2 - C.x1, dz = C.z2 - C.z1, l = Math.hypot(dx, dz) || 1, rot = Math.atan2(dx, dz);
      for (const [x, z, sg] of [[C.x1, C.z1, -1], [C.x2, C.z2, 1]]) {
        const q = world.nearestRoad(x, z, 16); if (!q || q.d < hw + 0.9) continue;
        const ex = x + (dx / l) * sg * 0.1, ez = z + (dz / l) * sg * 0.1, y = world.heightAt(ex, ez), T = tgt(ex, ez);
        T.box(ex, y + 0.15, ez, 1.3, 0.75, 0.22, rot, 0x9a988f);                                           // the headwall
        const mx = ex + (dx / l) * sg * 0.115, mz = ez + (dz / l) * sg * 0.115, px = (dz / l) * 0.31, pz = -(dx / l) * 0.31;
        const A = [mx - px, y - 0.15, mz - pz], B = [mx + px, y - 0.15, mz + pz], Cc = [mx + px, y + 0.35, mz + pz], D = [mx - px, y + 0.35, mz - pz];
        if (sg > 0) T.quad(A, B, Cc, D, 0x1c1c1a); else T.quad(B, A, D, Cc, 0x1c1c1a); // the pipe's dark mouth, facing out
      }
    }
  }
  if (!fm.empty) { const fmat = new THREE.MeshStandardMaterial({ vertexColors: true, map: signTex, roughness: 0.75, metalness: 0 }); animateHumans(fmat, hu); const m = new THREE.Mesh(fm.build(), fmat); m.castShadow = true; m.receiveShadow = true; group.add(splitByGrid(m, 384)); }
  furniture = { walls: wallRuns, colliders: world.extraColliders, bends: bends.length, arrows: arrows.length, signs: signCount, ads: adCount, adList, kraavi, people, minPersonRoad: minPersonRoad - hw, pack: packN, packTris, packList, tris: fm.empty ? 0 : fm.pos.length / 9 };

  if (!mm.empty) { const m = new THREE.Mesh(mm.build(), mat); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  scene.add(group);
  // ---------- (2 Dec, step 51, his list item 8) HERO MOMENTS: the tracks stay exactly as they are ----------
  // (1) THE HAIRPIN CROWD: the tightest bend of the stage (away from the start, the finish, the jumps and the stage's own crowds) gets a
  //     big crowd on its outside and another on the inside, past the apex: the crowd sound comes from them (spotMap) like the others.
  // (2) THE WATER SPLASH: the deepest dip of the stage (the road at least 0.3 m below the line between 24 m before and after, no bend
  //     tighter than R 40, no bridge or jump near, 100 m from the hairpin crowd) holds a puddle over its lowest metres (27 cm over the centre line): one ribbon of muddy water (all splashes of a
  //     stage in one draw call); main.js sprays and slows the car through it, the pace notes call it, a crowd watches.
  const heroes = { hairpin: null, fords: [], crest: null };
  { const near = (s, list, d) => list.some((x) => Math.abs(x - s) < d), busy = (world.jumps || []).map((J) => J.s).concat((world.stage && world.stage.crowds || []).map((c) => c.s));
    const ok = (s) => s > (st ? st.startS : 0) + 300 && s < (st ? st.finishS : M * DS) - 300;
    let best = null;
    for (const b of bends) { const s = ((b.i0 + b.i1) / 2) * DS; if (!ok(s) || near(s, (world.jumps || []).map((J) => J.s), 150)) continue; if (!best || b.maxK > best.maxK) best = b; } // (a stage crowd already there: it just gets bigger)
    if (best && best.maxK > 1 / 30) {
      const s = ((best.i0 + best.i1) / 2) * DS, out = best.dir > 0 ? 1 : -1;
      crowdAt(s + 6, out, 34); crowdAt(s + 18, -out, 18); heroes.hairpin = { s, r: Math.round(1 / best.maxK) };
    }
    let ford = null;
    for (let i = startI + 100; i < finI - 100; i++) {
      const s = i * DS; if (!ok(s) || near(s, (world.jumps || []).map((J) => J.s), 150) || (heroes.hairpin && Math.abs(s - heroes.hairpin.s) < 100) || (world.bridges || []).some((b) => s > b.s0 - 60 && s < b.s1 + 60)) continue;
      const y = R.ry[i]; let lowest = true; for (let j = i - 6; j <= i + 6; j++) if (R.ry[j] < y) { lowest = false; break; }
      if (!lowest) continue;
      const depth = (R.ry[i - 8] + R.ry[i + 8]) / 2 - y; let bend = 0; for (let j = i - 6; j <= i + 6; j++) bend = Math.max(bend, Math.abs(R.curv[j]));
      if (depth < 0.3 || bend > 1 / 40) continue;
      if (!ford || depth > ford.depth) ford = { i, depth };
    }
    if (ford) {
      const i = ford.i, wy = R.ry[i] + 0.27; let a = i, b = i; // (27 cm over the centre line: the road ribbon sits a little above it)
      while (a > i - 4 && R.ry[a - 1] < wy + 0.03) a--; while (b < i + 4 && R.ry[b + 1] < wy + 0.03) b++;
      a = Math.min(a, i - 2); b = Math.max(b, i + 2);
      const w = hw + 1.2, n = b - a + 1, pos = new Float32Array(n * 6), idx = [];
      for (let k = 0; k < n; k++) { const j = a + k, [lx, lz] = L(j); pos.set([R.rx[j] + lx * w, wy, R.rz[j] + lz * w, R.rx[j] - lx * w, wy, R.rz[j] - lz * w], k * 6); if (k < n - 1) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6).map((v, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); g.computeBoundingSphere();
      const fm = new THREE.MeshStandardMaterial({ color: 0x7d8c86, roughness: 0.03, metalness: 0.15, envMapIntensity: 1.6, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const o = new THREE.Mesh(g, fm); o.renderOrder = 2; group.add(o);
      heroes.fords.push({ s0: a * DS, s1: b * DS, s: i * DS, y: wy, i0: a, i1: b });
      crowdAt(i * DS + 14, rnd() < 0.5 ? 1 : -1, 16);
    }
  }
  // (3) THE HIDDEN CREST, on a stage without a water splash: the biggest crest (not a jump) gets a crowd on both sides just over it, and the
  //     pace notes call it 'caution hidden crest'
  if (!heroes.fords.length) {
    let bc = null;
    for (let i = startI + 100; i < finI - 100; i++) {
      const s = i * DS; if ((world.jumps || []).some((J) => Math.abs(J.s - s) < 150) || (heroes.hairpin && Math.abs(s - heroes.hairpin.s) < 150)) continue;
      const c = R.ry[i] - (R.ry[i - 7] + R.ry[i + 7]) / 2; if (c > 0.18 && (!bc || c > bc.c)) bc = { i, c };
    }
    if (bc) { const s = bc.i * DS; crowdAt(s + 12, 1, 14); crowdAt(s + 16, -1, 14); heroes.crest = { s, h: +bc.c.toFixed(2) }; }
  }
  const crowdSpots = [...spotMap.values()].map((c) => ({ x: c.x / c.n, z: c.z / c.n, n: c.n }));
  // ---------- (4 Dec, step 81) HIS TWO DOWNLOADED BUILDINGS (world.js puts one of them on SS2 and SS4: houses with `glb`): Luthor Gameart's
  // old wooden field barn and Vitalii.Sandula's brick farmhouse with barn (CC BY 4.0, tools/glbprop.py), one mesh each (one draw call),
  // drawn only within 700 m (none near: no draw call). The open-world build leaves the models out.
  const landmarks = [];
  if (typeof __RALLY__ === 'undefined' || __RALLY__) for (const h of world.houses) {
    if (!h.glb) continue;
    const model = h.glb === 'brick' ? BRICK : BARN, geo = propGeometries(model)[h.glb === 'brick' ? 'brickhouse' : 'barn'], t = propTexture(model, false);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t.map, alphaMap: t.alphaMap, alphaTest: t.alphaMap ? 0.5 : 0, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
    m.position.set(h.x, h.y - 0.05, h.z); m.rotation.y = h.rot; m.castShadow = true; m.receiveShadow = true; m.name = 'landmark_' + h.glb; m.visible = false;
    group.add(m); landmarks.push(m);
  }
  // ---------- (step 93, Rally Tartu) the Soviet panel blocks (houses with `lib`, stagegeo.js): his Sketchfab 5-storey block cut to each one's
  // length and storeys (libCut: sections and floors taken out), as many InstancedMeshes as there are different cuts x the model's 4 parts
  if (typeof __RALLY__ === 'undefined' || __RALLY__) {
    const byCut = new Map();
    const obs = [], domes = [];
    for (const h of world.houses) {
      if (!h.lib) continue;
      if (h.lib.m === 'observatory') { obs.push({ x: h.x, y: h.y - 0.2, z: h.z, rot: h.lib.rot, s: 1.15 }); continue; } // (29.5 x 25.3 m model on the 38 x 25 m wing)
      if (h.lib.m === 'dome') { domes.push(h); continue; }
      if (h.lib.m !== 'panel5') continue; // (step 115: tartu.js)
      const m = libCut(PANEL5, h.lib.L, 13.4, 0, h.lib.Ht, 2.4, 7.4);
      if (!byCut.has(m)) byCut.set(m, []);
      byCut.get(m).push({ x: h.x, y: h.y - 0.3, z: h.z, rot: h.lib.rot, s: [h.lib.D / PANEL5.H.size[0], 1, 1] });
    }
    for (const [m, items] of byCut) libInstances(m, items, group);
    if (obs.length) libInstances(OBSERVATORY, obs, group);
    if (world.stage && world.stage.toome) for (const o of createTartu(world)) { group.add(o); landmarks.push(o); } // (step 115)
    // the small telescope domes of Tõravere (ETAK huts of ~30 m2): a white drum with a silver hemisphere and its dark slit, ONE mesh for all
    if (domes.length) {
      const parts = [];
      for (const h of domes) {
        const r = Math.max(2.2, Math.min(3.4, Math.sqrt(h.w * h.d / Math.PI))), y = h.y - 0.1;
        const drum = new THREE.CylinderGeometry(r, r, 2.6, 24, 1, true); drum.translate(h.x, y + 1.3, h.z); parts.push([drum, 0]);
        const top = new THREE.SphereGeometry(r * 1.02, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); top.translate(h.x, y + 2.6, h.z); parts.push([top, 1]);
        const slit = new THREE.BoxGeometry(0.7, r * 0.9, r * 1.06); slit.rotateZ(-0.6); slit.rotateY(h.rot); slit.translate(h.x + Math.sin(h.rot) * r * 0.45, y + 2.6 + r * 0.55, h.z + Math.cos(h.rot) * r * 0.45); parts.push([slit, 2]);
      }
      const mats = [new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.35, metalness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.7 })];
      for (let k = 0; k < 3; k++) { const gs = parts.filter((p) => p[1] === k).map((p) => p[0].toNonIndexed()); if (!gs.length) continue;
        let n = 0; for (const g of gs) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let o = 0;
        for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, mats[k]); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); }
    }
  }
  // ---------- (4 Dec, step 80) HAY BALES where a real rally puts them: on the OUTSIDE of the bends you come into fast (a straight-ish run of
  // 80 m, nothing under R 80, before a bend under R 90 turning at least 23 degrees), along the exit from the apex on, a row of 4-6 big round bales lying on their sides, their flat ends
  // touching; at the very tight bends (under R 22: the junction turns, the hairpins) a wall of small square bales two high instead. At
  // least 350 m apart, 7 at most a stage, none at the start or finish, a jump or the water splash; a bale never on the road, a side road,
  // in water, in a house or a tree (that bale is left out). Its own random numbers (the crowds and boards stay where they were).
  let hay = null;
  { let hs = 80 + (world.seed || 0); const hr = () => (hs = (hs * 16807) % 2147483647) / 2147483647;
    const items = [], groups = [];
    const posAt = (s, side, off) => { const f = Math.max(0, Math.min(M - 1.001, s / DS)), i = Math.floor(f), t = f - i, [lx, lz] = L(i);
      const x = R.rx[i] + (R.rx[i + 1] - R.rx[i]) * t + lx * side * off, z = R.rz[i] + (R.rz[i + 1] - R.rz[i]) * t + lz * side * off; return { x, z, rot: Math.atan2(R.tx[i], R.tz[i]) }; };
    const DBG = { road: 0, track: 0, water: 0, house: 0, tree: 0, ok: 0, bends: 0, slow: 0, busy: 0 };
    const clear = (x, z, r) => { if (world.nearestRoad(x, z, hw + r + 0.25)) { DBG.road++; return false; } if (world.nearestTrack(x, z, (world.TW || 2.4) + r)) { DBG.track++; return false; } if (world.waterAt(x, z) > -1e8) { DBG.water++; return false; } if (world.inHouse(x, z, r)) { DBG.house++; return false; } if (treeNear(x, z, r + 0.2)) { DBG.tree++; return false; } DBG.ok++; return true; };
    const busy = (s) => (world.jumps || []).some((J) => Math.abs(J.s - s) < 120) || heroes.fords.some((f) => Math.abs(f.s - s) < 80) || (world.bridges || []).some((b) => s > b.s0 - 30 && s < b.s1 + 30);
    const roundRow = (s0, side, n) => { const g = []; for (let k = 0; k < n; k++) { const p = posAt(s0 + k * (BALE.round.len + 0.04), side, hw + 1.0 + BALE.round.r);
      if (!clear(p.x, p.z, BALE.round.r)) continue; items.push({ type: 'round', x: p.x, y: world.heightAt(p.x, p.z) - 0.04, z: p.z, rot: p.rot + (hr() - 0.5) * 0.08 }); g.push([items.length - 1]); } return g; };
    const squareWall = (s0, side, n) => { const g = []; for (let k = 0; k < n; k++) { const p = posAt(s0 + k * (BALE.square.len + 0.03), side, hw + 1.1 + BALE.square.w / 2);
      if (!clear(p.x, p.z, 0.6)) continue; const y = world.heightAt(p.x, p.z) - 0.02, col = [];
      items.push({ type: 'square', x: p.x, y, z: p.z, rot: p.rot + (hr() - 0.5) * 0.05 }); col.push(items.length - 1);
      if (k < n - 1 || n < 3) { const q = posAt(s0 + (k + 0.5) * (BALE.square.len + 0.03), side, hw + 1.1 + BALE.square.w / 2); items.push({ type: 'square', x: q.x, y: y + BALE.square.h, z: q.z, rot: q.rot + (hr() - 0.5) * 0.08 }); col.push(items.length - 1); }
      g.push(col); } return g; };
    const used = []; let sites = 0;
    if (heroes.hairpin) { const b = bends.find((q) => Math.abs((q.i0 + q.i1) / 2 * DS - heroes.hairpin.s) < 3); if (b) { const side = b.dir > 0 ? 1 : -1; groups.push(...squareWall(((b.i0 + b.i1) / 2) * DS - 2, side, 5)); used.push(heroes.hairpin.s); sites++; } }
    const cands = bends.concat(arrows.filter((a) => !bends.some((q) => a.i1 >= q.i0 && a.i0 <= q.i1))).sort((p, q) => p.i0 - q.i0); // (the tight bends and the fast ones under R 90)
    DBG.cands = cands.length;
    for (const b of cands) {
      if (sites >= 7) break;
      const s = ((b.i0 + b.i1) / 2) * DS; if (b.i0 <= startI + Math.round(150 / DS) || b.i1 >= finI - Math.round(150 / DS) || used.some((u) => Math.abs(s - u) < 350) || busy(s)) { DBG.busy++; continue; }
      if (onPad(Math.round((b.i0 + b.i1) / 2))) { DBG.busy++; continue; } // (step 98, Ats: 'hay bales everywhere in the middle of an airfield': none on the concrete, the barriers mark it)
      let fast = true; for (let j = Math.max(0, b.i0 - Math.round(80 / DS)); j < b.i0 - 2; j++) if (Math.abs(R.curv[j]) > 1 / 80) { fast = false; break; }
      if (!fast) { DBG.slow++; continue; }
      DBG.bends++;
      const side = b.dir > 0 ? 1 : -1, g = b.maxK > 1 / 22 ? squareWall(s - 2, side, 4 + Math.floor(hr() * 2)) : roundRow(s, side, 4 + Math.floor(hr() * 3));
      if (g.length >= 2) { groups.push(...g); used.push(s); sites++; }
    }
    // (step 92's round bales staggered across the runway concrete are gone: step 98 marks the course there with barrier lines)
    if (items.length && (typeof __RALLY__ === 'undefined' || __RALLY__)) { // (the open-world build leaves the hay model out)
      hay = createHay(group, items); hay.sites = sites; hay.dbg = DBG;
      if (world.breakables) for (const col of groups) { const it = items[col[0]];
        world.breakables.add({ x: it.x, z: it.z, r: it.type === 'round' ? 0.7 : 0.45, kind: 'bale', big: it.type === 'round', boxes: [],
          hide: (on) => { for (const k of col) hay.hide(k, on); }, piece: () => { const p = hay.piece(col[0]); for (const k of col.slice(1)) p.add(hay.piece(k)); return fixPiece(p, col); } }); }
    }
    function fixPiece(p, col) { // the top bale of a column rides along with the bottom one (its own place relative to it)
      const b0 = items[col[0]]; for (let n = 1; n < col.length; n++) { const c = p.children[p.children.length - col.length + n], it = items[col[n]];
        const dx = it.x - b0.x, dz = it.z - b0.z, cr = Math.cos(-b0.rot), sr = Math.sin(-b0.rot); c.position.set(dx * cr + dz * sr, it.y - b0.y, -dx * sr + dz * cr); c.rotation.set(0, it.rot - b0.rot, 0); } return p; }
  }
  // ---------- (step 92) wide concrete beside the road: Tartu SS1's runway (80 m), old runway (70 m) and taxiways (world.pavedTri) ----------
  // Cast-in-place slabs 7.5 m square with dark joints, tyre marks and patches; one mesh, drawn over the ground and the road ribbon
  // (polygonOffset -6 beats the ribbon's -4: the runway is one surface, the road is only the line the stage takes across it).
  if (world.pavedTri && world.stage.pavedStyle !== 'street') { // (step 97: a town's paved streets: no slabs)
    const T = world.pavedTri, n = T.length / 2, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nrm = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const x = T[k * 2], z = T[k * 2 + 1]; pos[k * 3] = x; pos[k * 3 + 1] = world.heightAt(x, z) + 0.025; pos[k * 3 + 2] = z; uv[k * 2] = x / 15; uv[k * 2 + 1] = z / 15; nrm[k * 3 + 1] = 1; }
    for (let k = 0; k < n; k += 3) { // (wind every triangle face-up)
      const ax = pos[k * 3], az = pos[k * 3 + 2], bx = pos[k * 3 + 3], bz = pos[k * 3 + 5], cx = pos[k * 3 + 6], cz = pos[k * 3 + 8];
      if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0) for (const a of [pos, uv]) { const w = a === pos ? 3 : 2; for (let c = 0; c < w; c++) { const t = a[(k + 1) * w + c]; a[(k + 1) * w + c] = a[(k + 2) * w + c]; a[(k + 2) * w + c] = t; } }
    }
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'), pr = mulberry32(91);
    g.fillStyle = '#9a9790'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 9000; k++) { const v = 120 + Math.floor(pr() * 60); g.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.05 + pr() * 0.08})`; g.fillRect(pr() * 512, pr() * 512, 1 + pr() * 3, 1 + pr() * 3); } // grit
    for (let k = 0; k < 4; k++) { const sx = (k % 2) * 256, sy = (k >> 1) * 256, v = -8 + pr() * 16; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 250 : 0},${Math.abs(v) / 120})`; g.fillRect(sx, sy, 256, 256); } // each slab its own shade
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(40,38,34,${0.03 + pr() * 0.06})`; g.beginPath(); g.ellipse(pr() * 512, pr() * 512, 8 + pr() * 40, 4 + pr() * 20, pr() * 3, 0, 6.283); g.fill(); } // oil and water stains
    // (step 98: the long dark tyre streaks that were drawn here read as dirt running along the car on the concrete: gone)
    g.strokeStyle = 'rgba(40,38,35,0.42)'; g.lineWidth = 2; for (const o of [1, 256, 511]) /* (step 98: thinner, lighter joints: the dark ones read as dirt streaks along the car) */ { g.beginPath(); g.moveTo(o, 0); g.lineTo(o, 512); g.moveTo(0, o); g.lineTo(512, o); g.stroke(); } // the joints (tar-filled)
    g.strokeStyle = 'rgba(35,33,30,0.35)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); let x = pr() * 512, y = pr() * 512; g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (pr() - 0.5) * 40; y += (pr() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } // hairline cracks
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gm.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); gm.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); gm.computeBoundingSphere();
    const slab = new THREE.Mesh(gm, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, metalness: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    slab.receiveShadow = true; slab.name = 'paved'; group.add(slab);
  }
  // ---------- (step 121) solar parks: long rows of dark panels tilted south on steel posts (world.stage.solar); one mesh ----------
  if (st && st.solar) {
    const pos = [], nrm = [], uv = [], idx = [], T = 12, tilt = 0.5, ch = 4.6, cy = Math.sin(tilt) * ch, cz = Math.cos(tilt) * ch;
    const quad = (a, b, c, d, n, u) => { const q = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) nrm.push(...n); uv.push(...u); idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
    for (const [x0, z0, x1, z1] of st.solar) {
      const l = Math.hypot(x1 - x0, z1 - z0), ax = (x1 - x0) / l, az = (z1 - z0) / l, sx = -az, sz = ax, n = Math.max(1, Math.round(l / T)), w = l / n; // (s = towards the south)
      for (let k = 0; k < n; k++) {
        const a = k * w + 0.12, b = (k + 1) * w - 0.12, p = (u, v, y) => [x0 + ax * u + sx * v, y, z0 + az * u + sz * v], y = Math.max(world.heightAt(x0 + ax * a, z0 + az * a), world.heightAt(x0 + ax * b, z0 + az * b)) + 0.8;
        const A = p(a, cz / 2, y), B = p(b, cz / 2, y), C = p(b, -cz / 2, y + cy), D = p(a, -cz / 2, y + cy), nn = [sx * Math.sin(tilt), Math.cos(tilt), sz * Math.sin(tilt)], ub = (b - a) / 6;
        quad(A, B, C, D, nn, [0, 0.02, ub, 0.02, ub, 0.88, 0, 0.88]); quad(B, A, D, C, nn.map((v) => -v), [0, 0.96, 0.1, 0.96, 0.1, 0.99, 0, 0.99]);
        for (const u of [a + 1.6, b - 1.6]) { const q0 = p(u - 0.07, -0.3, y - 1.4), q1 = p(u + 0.07, -0.3, y - 1.4), q2 = p(u + 0.07, -0.3, y + cy * 0.56), q3 = p(u - 0.07, -0.3, y + cy * 0.56); for (const f of [1, -1]) quad(...(f > 0 ? [q0, q1, q2, q3] : [q1, q0, q3, q2]), [sx * f, 0, sz * f], [0, 0.96, 0.1, 0.96, 0.1, 0.99, 0, 0.99]); }
      }
    }
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#16233f'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(120,140,175,0.35)'; g.lineWidth = 1; for (let k = 0; k <= 36; k++) { g.beginPath(); g.moveTo(k * 256 / 36, 0); g.lineTo(k * 256 / 36, 256); g.stroke(); } for (let k = 0; k < 28; k++) { g.beginPath(); g.moveTo(0, 30 + k * 8.1); g.lineTo(256, 30 + k * 8.1); g.stroke(); }
    g.strokeStyle = '#aab2bb'; g.lineWidth = 2.5; for (let k = 0; k <= 6; k++) { g.beginPath(); g.moveTo(k * 256 / 6, 28); g.lineTo(k * 256 / 6, 256); g.stroke(); } for (const y of [31, 142, 251]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.fillStyle = '#8d9196'; g.fillRect(0, 0, 256, 14); // (the steel posts and the panels' backs)
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gm.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); gm.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gm.setIndex(idx); gm.computeBoundingSphere();
    const m = new THREE.Mesh(gm, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.1 })); m.name = 'solar'; group.add(m);
  }
  // ---------- (step 92) the Estonian National Museum (ERM) at Raadi, at the finish of Tartu SS1 (world.stage.erm, from `ermEN`) ----------
  // 356 x 71 m: the roof is the old runway rising out of the ground, from its low end (where the runway meets it) to 15 m over the glass
  // front at the far end, with a canopy over it; long glass sides printed with a pale pattern, a dark metal roof. ETAK's footprint (the
  // generic house is dropped, cfg 'drop'); solid along its outline.
  if (st && st.erm) {
    const E = st.erm, ux = E.hx - E.lx, uz = E.hz - E.lz, L = Math.hypot(ux, uz), ax = ux / L, az = uz / L, nx = -az, nz = ax, hw2 = E.w / 2;
    let y0 = 1e9; for (const f of [0, 0.5, 1]) for (const sd of [-1, 1]) y0 = Math.min(y0, world.heightAt(E.lx + ux * f + nx * hw2 * sd, E.lz + uz * f + nz * hw2 * sd));
    const H = (f) => 0.4 + (E.h - 0.4) * Math.pow(f, 0.85), SEG = 12, over = 7;
    const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const glassT = mk(256, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#8fa3ad'); gr.addColorStop(1, '#4e5f69'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(235,240,240,0.16)'; for (let y = 8; y < 256; y += 16) for (let x = (y / 16 % 2) * 8; x < 256; x += 16) g.fillRect(x, y, 5, 5); // the printed pattern on the glass
      g.fillStyle = '#c9cdcf'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 4, 256); g.fillRect(0, 0, 256, 5); g.fillRect(0, 128, 256, 4); }); // mullions every 1.5 m, transoms
    const roofT = mk(256, 256, (g) => { g.fillStyle = '#80868a'; g.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(20,22,24,0.45)'; g.fillRect(x, 0, 2, 256); g.fillStyle = 'rgba(190,195,198,0.12)'; g.fillRect(x + 2, 0, 1, 256); } // standing seams
      g.fillStyle = 'rgba(160,185,200,0.55)'; g.fillRect(96, 0, 40, 256); }); // a skylight strip along the roof
    const gp = [], guv = [], rp = [], ruv = [];
    const gy = (f) => Math.max(world.heightAt(E.lx + ux * f + nx * hw2, E.lz + uz * f + nz * hw2), world.heightAt(E.lx + ux * f - nx * hw2, E.lz + uz * f - nz * hw2), world.heightAt(E.lx + ux * f, E.lz + uz * f));
    const P = (f, sd, h) => [E.lx + ux * f + nx * hw2 * sd, (h < 0 ? y0 : gy(Math.min(1, f))) + h, E.lz + uz * f + nz * hw2 * sd]; // (the roof rises from the ground under it; the walls go down to the lowest ground)
    const quad = (A, B, C, D, arr, uvs, u0, v0, u1, v1) => { arr.push(...A, ...B, ...C, ...A, ...C, ...D); uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
    for (let k = 0; k < SEG; k++) {
      const f0 = k / SEG, f1 = (k + 1) / SEG, d0 = f0 * L / 6, d1 = f1 * L / 6;
      quad(P(f0, -1, -1), P(f1, -1, -1), P(f1, -1, H(f1)), P(f0, -1, H(f0)), gp, guv, d0, -1 / 6, d1, H(f1) / 6); // the glass sides (6 m a texture tile)
      quad(P(f1, 1, -1), P(f0, 1, -1), P(f0, 1, H(f0)), P(f1, 1, H(f1)), gp, guv, d1, -1 / 6, d0, H(f0) / 6);
      quad(P(f0, -1, H(f0) + 0.4), P(f1, -1, H(f1) + 0.4), P(f1, 1, H(f1) + 0.4), P(f0, 1, H(f0) + 0.4), rp, ruv, 0, d0 * 6 / 16, E.w / 16, d1 * 6 / 16); // the roof
    }
    const fe = 1 + over / L; // the canopy past the glass front, and the front itself
    quad(P(1, -1, H(1) + 0.4), P(fe, -1, H(1) + 0.8), P(fe, 1, H(1) + 0.8), P(1, 1, H(1) + 0.4), rp, ruv, 0, 0, E.w / 16, over / 16);
    quad(P(1, -1, -1), P(1, 1, -1), P(1, 1, H(1)), P(1, -1, H(1)), gp, guv, 0, -1 / 6, E.w / 6, H(1) / 6);
    quad(P(1, -1, H(1)), P(1, 1, H(1)), P(1, 1, H(1) + 0.4), P(1, -1, H(1) + 0.4), rp, ruv, 0, 0, E.w / 16, 0.03); // (the roof's edge)
    const mesh = (arr, uvs, mt) => { const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); gm.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); gm.computeVertexNormals(); const m = new THREE.Mesh(gm, mt); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
    mesh(gp, guv, new THREE.MeshStandardMaterial({ map: glassT, roughness: 0.18, metalness: 0.35, envMapIntensity: 1.4, side: THREE.DoubleSide }));
    mesh(rp, ruv, new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.55, metalness: 0.5, side: THREE.DoubleSide }));
    const C = [P(0, -1, 0), P(1, -1, 0), P(1, 1, 0), P(0, 1, 0)];
    if (world.addWall) for (let k = 0; k < 4; k++) { const a = C[k], b = C[(k + 1) % 4]; world.addWall(a[0], a[2], b[0], b[2], 0.6); }
  }
  return { group, startLights, crowdSpots, heroes, hay, landmarks, get furniture() { return furniture; }, update(dt, cx, cz, vx, vz) { if (hay && cx !== undefined) hay.update(cx, cz); if (cx !== undefined) for (const m of landmarks) m.visible = Math.hypot(m.position.x - cx, m.position.z - cz) < (m.userData.far || 700); if (cx !== undefined) for (const m of lampRuns) { const b = m.boundingSphere; m.visible = Math.hypot(b.center.x - cx, b.center.z - cz) < 450 + b.radius; } uT.value += dt; hu.uTime.value += dt; if (cx !== undefined) hu.uCar.value.set(cx, 0, cz); if (vx !== undefined) hu.uCarV.value.set(vx, 0, vz); } };
}

// The rally game's menu background (20 Nov): a service garage with the chosen car on a turntable, instead of the stage behind the menus.
// It is drawn on its own camera LAYER (GARAGE_LAYER): while a garage page of the menu is open the main camera sees only that layer, so
// the stage (terrain, trees, sky, rain) is not drawn at all; on the stage the camera sees layer 0 and the garage costs nothing. The car
// meshes and every light are on this layer too (main.js), so the same shader programs serve both views (no recompiling when it opens).
// The garage stands around the car wherever the car is (the floor at the car's wheels); the car itself is only turned for the picture.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { drawAd } from './adverts.js';
import { human, randomLook, animateHumans, humanUniforms } from './people.js';

export const GARAGE_LAYER = 3;
const W = 26, D = 20, H = 6.6; // inside size of the hall (m)

function bannerTex(lines, bg, fg, stripe) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
  if (stripe) { g.fillStyle = stripe; for (let k = 0; k < 3; k++) g.fillRect(0, 196 + k * 18, 1024, 9); g.fillRect(0, 22, 1024, 9); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, k) => { g.font = `bold ${k ? 54 : 120}px "Arial Narrow","Roboto Condensed",Arial,sans-serif`; g.fillText(t, 512, lines.length === 1 ? 128 : 104 + k * 84); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function createGarage(eventName) {
  const group = new THREE.Group(); group.name = 'garage';
  const m = new Mesher();
  const R = (a, b) => a + Math.random() * (b - a);
  // floor: polished concrete in slabs, painted bay lines, the turntable
  for (let ix = -W / 2; ix < W / 2; ix += 2) for (let iz = -D / 2; iz < D / 2; iz += 2) m.box(ix + 1, -0.05, iz + 1, 1.98, 0.1, 1.98, 0, (Math.abs(ix + iz) % 4 < 2) ? 0x6b6d70 : 0x67696c);
  for (const sx of [-1, 1]) m.box(sx * 4.2, 0.005, 0, 0.12, 0.01, 9, 0, 0xe0b23a);
  m.box(0, 0.005, -4.5, 8.52, 0.01, 0.12, 0, 0xe0b23a);
  m.cone(0, 0.012, 0, 3.15, 0, 0.0005, 64, 0xe0b23a); m.cone(0, 0.02, 0, 3.0, 0, 0.0005, 64, 0x2b2d31); // (flat discs: the yellow rim and the turntable)
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; m.box(Math.cos(a) * 2.2, 0.026, Math.sin(a) * 2.2, 0.06, 0.004, 1.2, -a, 0x3a3d42); }
  // walls: corrugated grey-blue steel above a dark wainscot, all four sides (the camera turns all the way round)
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, n = Math.round(len / 0.5);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f;
      m.box(x, 1.6 + (H - 1.6) / 2, z, len / n + 0.01, H - 1.6, k % 2 ? 0.16 : 0.24, rot, k % 2 ? 0x5d6872 : 0x66727d);
    }
    m.box((x0 + x1) / 2, 0.8, (z0 + z1) / 2, len, 1.6, 0.3, rot, 0x2c3036);
    m.box((x0 + x1) / 2, 1.62, (z0 + z1) / 2, len, 0.06, 0.34, rot, 0xd8a43a);
  };
  wall(-W / 2, -D / 2, W / 2, -D / 2); wall(W / 2, D / 2, -W / 2, D / 2); wall(-W / 2, D / 2, -W / 2, -D / 2); wall(W / 2, -D / 2, W / 2, D / 2);
  // roof: dark ceiling and steel trusses
  m.box(0, H + 0.1, 0, W + 1, 0.2, D + 1, 0, 0x24272b);
  for (let x = -W / 2 + 2; x < W / 2; x += 4) { m.box(x, H - 0.25, 0, 0.25, 0.5, D, 0, 0x3c4148); for (let z = -D / 2 + 1.5; z < D / 2; z += 3) m.box(x, H - 0.55, z, 0.08, 0.12, 2.6, 0, 0x4a5058); }
  // the roller door on the back wall (closed), a side door
  m.box(0, 2.6, -D / 2 + 0.2, 8, 5.2, 0.08, 0, 0x8a939c);
  for (let y = 0.3; y < 5.2; y += 0.3) m.box(0, y, -D / 2 + 0.26, 8, 0.04, 0.04, 0, 0x6f7880);
  m.box(-W / 2 + 0.2, 1.1, 5, 0.08, 2.2, 1.0, 0, 0x3a4e66);
  // tyre stacks, a rack of wheels, tool chests, a workbench with shelves, jerry cans, a jack, cones
  const tyre = (x, y, z) => { m.cone(x, y, z, 0.34, 0.34, 0.26, 18, 0x1c1d1f); m.cone(x, y + 0.26, z, 0.34, 0.16, 0.0005, 18, 0x111213); };
  for (const [x, z, n] of [[-10.5, -8, 5], [-9.6, -8.3, 4], [-10.2, -7.2, 3], [9.8, 7.8, 5], [10.6, 8.2, 4], [-10.8, 7.6, 2]]) for (let k = 0; k < n; k++) tyre(x, k * 0.27, z);
  for (let k = 0; k < 6; k++) { m.box(8.5 + k * 0.62 - 1.5, 1.6, -9.3, 0.24, 0.66, 0.66, 0, 0x1c1d1f); m.box(8.5 + k * 0.62 - 1.5, 1.6, -9.3, 0.25, 0.36, 0.36, 0, 0xd8d6d0); }
  m.box(8.5, 1.18, -9.3, 4.2, 0.08, 0.8, 0, 0x50565e); m.box(8.5, 2.02, -9.3, 4.2, 0.08, 0.8, 0, 0x50565e);
  for (const x of [6.5, 10.5]) m.box(x, 1.1, -9.3, 0.08, 2.2, 0.8, 0, 0x50565e);
  for (const [x, z, r] of [[-11.6, -3, 0], [-11.6, -1.6, 0], [11.6, 2.5, 0], [11.6, 3.9, 0]]) { m.box(x, 0.5, z, 0.7, 1.0, 1.2, r, 0xb02a24); for (let k = 0; k < 4; k++) m.box(x + (x < 0 ? 0.36 : -0.36), 0.2 + k * 0.22, z, 0.02, 0.03, 1.0, r, 0x2a2a2c); m.box(x, 1.02, z, 0.72, 0.04, 1.22, r, 0x2a2a2c); }
  m.box(-6, 0.92, -9.4, 4.6, 0.08, 1.0, 0, 0x8a6a48); for (const x of [-8.1, -3.9]) m.box(x, 0.45, -9.4, 0.08, 0.9, 0.9, 0, 0x50565e);
  for (const y of [2.0, 2.9]) m.box(-6, y, -9.65, 4.6, 0.05, 0.5, 0, 0x50565e);
  for (let k = 0; k < 6; k++) m.box(-7.8 + k * 0.7, 2.25, -9.65, 0.3, 0.45, 0.4, 0, k % 3 === 1 ? 0x3c6a3a : 0xb8302a);
  for (let k = 0; k < 5; k++) m.box(-7.6 + k * 0.9, 3.15, -9.65, R(0.3, 0.6), R(0.25, 0.4), 0.4, 0, [0x2f5a9a, 0xd8a43a, 0x6a6e74, 0xc04030, 0x3a3e44][k]);
  m.box(4.6, 0.12, 4.4, 0.5, 0.18, 1.4, 0.4, 0xc0302a); m.box(4.42, 0.5, 5.0, 0.06, 0.8, 0.06, 0.4, 0x2a2a2c);
  for (const [x, z] of [[-4.6, 4.8], [-5.2, 3.6], [5.4, -4.6]]) { m.cone(x, 0, z, 0.2, 0.03, 0.55, 10, 0xff6a1a); m.box(x, 0.02, z, 0.42, 0.04, 0.42, 0, 0x1c1d1f); }
  // pennants on a line across the hall (team colours)
  for (let k = 0; k < 22; k++) { const x = -W / 2 + 1 + k * 1.12, y = H - 0.55 - Math.sin(k / 21 * Math.PI) * 0.35, cols = [0xd83a2a, 0xf2c14e, 0x2f6ad0, 0xf0f0ea]; m.tri([x - 0.35, y, 3], [x + 0.35, y, 3], [x, y - 0.6, 3], cols[k % 4]); m.tri([x + 0.35, y, 3], [x - 0.35, y, 3], [x, y - 0.6, 3], cols[k % 4]); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 });
  const mesh = new THREE.Mesh(m.build(), mat); mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'garageHall';
  group.add(mesh);
  // light strips under the roof (unlit material: they glow, and bloom on Medium and above)
  const lm = new Mesher();
  for (let x = -W / 2 + 4; x < W / 2 - 1; x += 4) for (const z of [-6, 0, 6]) lm.box(x, H - 0.9, z, 0.22, 0.08, 3.2, 0, 0xfff6e2);
  const lights = new THREE.Mesh(lm.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  lights.material.color.setScalar(2.2); lights.name = 'garageLights'; group.add(lights);
  // banners on the walls
  const bn = (tex, w, h, x, y, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); p.position.set(x, y, z); p.rotation.y = ry; group.add(p); return p; };
  bn(bannerTex([eventName.toUpperCase(), 'SERVICE PARK'], '#141a22', '#f2c14e', '#c8352a'), 8, 2, 0, 5.6, -D / 2 + 0.3, 0);
  bn(bannerTex(['GRAVEL ROAD', 'RALLY TEAM'], '#c8352a', '#ffffff'), 6, 1.5, W / 2 - 0.25, 3.6, -2, -Math.PI / 2);
  bn(bannerTex(['ESTONIA', 'REAL ROADS · AGAINST THE CLOCK'], '#f2f0ea', '#1b232d', '#2f6ad0'), 6, 1.5, -W / 2 + 0.25, 3.6, 2, Math.PI / 2);
  // (28 Nov) the sponsors' vinyl banners and wall signs (adverts.js): all of them in one picture and one mesh, so one draw call
  const SP = { rehvivahetus: [0, 0, 1024], pank: [1024, 0, 1024], kraaviabiG: [0, 256, 1024], podrakindlustusG: [1024, 256, 1024], lembituG: [0, 512, 512], vastemoisaG: [512, 512, 512], saeveskiG: [1024, 512, 512], saunG: [1536, 512, 512] };
  const atlas = (() => {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(1536, 768, 512, 256); // (the white patch the frames and ties use)
    for (const k in SP) drawAd(g, k, SP[k][0], SP[k][1], SP[k][2], 256);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
  })();
  const sm = new Mesher({ uv: [1792 / 2048, 1 - 896 / 1024] });
  // key, centre x y z, facing (ry: 0 = towards +z), height; rigid = a board in a frame on the wall, otherwise a vinyl banner tied on
  const sign = (key, x, y, z, ry, h, rigid) => {
    const [px, py, pw] = SP[key], w = h * pw / 256, c = Math.cos(ry), sn = Math.sin(ry), rx = c, rz = -sn, nx = sn, nz = c;
    const P = (u, v, d) => [x + rx * u + nx * d, y + v, z + rz * u + nz * d];
    sm.texQuad(P(-w / 2, -h / 2, 0.02), P(w / 2, -h / 2, 0.02), P(w / 2, h / 2, 0.02), P(-w / 2, h / 2, 0.02), [(px + 2) / 2048, 1 - (py + 254) / 1024, (px + pw - 2) / 2048, 1 - (py + 2) / 1024]);
    if (rigid) sm.box(x - nx * 0.01, y, z - nz * 0.01, w + 0.1, h + 0.1, 0.05, ry, 0x2a2c30); // the board's edge and back
    else for (const u of [-0.47, 0.47]) for (const v of [-0.42, 0.42]) { const q = P(u * w, v * h, 0.0); sm.box(q[0] - nx * 0.04, q[1] + 0.02, q[2] - nz * 0.04, 0.03, 0.03, 0.1, ry, 0xd8d6d0); } // the ties at its eyelets
  };
  sign('pank', -8.5, 4.4, -D / 2 + 0.32, 0, 1.6);                  // back wall, over the workbench
  sign('rehvivahetus', 8.5, 3.95, -D / 2 + 0.32, 0, 1.5);           // back wall, over the wheel rack
  sign('kraaviabiG', 0, 4.25, D / 2 - 0.32, Math.PI, 1.8);          // front wall, the big one in the middle
  sign('vastemoisaG', -8.5, 2.9, D / 2 - 0.32, Math.PI, 2.0, true); // front wall, a printed board
  sign('podrakindlustusG', 8.5, 4.35, D / 2 - 0.32, Math.PI, 1.4);  // front wall, over the tyre stacks
  sign('lembituG', W / 2 - 0.3, 3.2, 6.2, -Math.PI / 2, 2.0, true);  // right wall, past the tool chests
  sign('saeveskiG', -W / 2 + 0.3, 3.0, -6.0, Math.PI / 2, 1.8, true); // left wall, the sawmill's plywood sign
  sign('saunG', -W / 2 + 0.3, 3.3, 8.0, Math.PI / 2, 1.3, true);     // left wall, by the side door
  const sMesh = new THREE.Mesh(sm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.7, metalness: 0 }));
  sMesh.name = 'garageSponsors'; group.add(sMesh);
  group.traverse((o) => o.layers.set(GARAGE_LAYER));
  group.visible = true;

  // (step 30) THE PODIUM after the rally when you finish in the top 3: three steps by the right wall (the team banner behind them), the
  // three crews on them (driver and co-driver, medals, the winners with a trophy) cheering, gold and white confetti; the camera looks at
  // it from beside the turntable. setPodium(rows) builds it ([{ name, suit, me }] 1st..3rd), setPodium(null) takes it away.
  const pod = new THREE.Group(); pod.visible = false; group.add(pod);
  const podU = humanUniforms(); podU.uCheer.value = 1;
  let podMesh = null, podKey = '', conf = null;
  const PX = 8.4, STEP = [[0, 1.0, 0xf2c14e], [-1.75, 0.68, 0xc8ccd2], [1.75, 0.44, 0xc8823a]]; // (z, height, medal colour) for 1st, 2nd, 3rd
  function setPodium(rows) {
    const key = rows ? rows.map((r) => r.name + r.suit).join('|') : '';
    if (key === podKey) return; podKey = key; pod.visible = !!rows;
    if (podMesh) { pod.remove(podMesh); podMesh.geometry.dispose(); podMesh = null; }
    if (!rows) return;
    const m = new Mesher({ anim: true }); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    STEP.forEach(([z, h, medal], k) => {
      m.box(PX, h / 2, z, 1.4, h, 1.7, 0, 0x1b2a44); m.box(PX - 0.71, h * 0.55, z, 0.02, h * 0.5, 0.7, 0, medal); // the step and its plate
      m.box(PX - 0.72, h * 0.55, z, 0.02, h * 0.22, 0.14, 0, 0x101418); // (the number's dark centre)
      const r = rows[k]; if (!r) return;
      for (const [dz, co] of [[-0.38, false], [0.38, true]]) {
        const look = randomLook(rnd, { pose: 'down' }); look.kid = false; look.H = 1.72 + rnd() * 0.16; look.b = 0.95 + rnd() * 0.15; look.hair = rnd() < 0.5 ? 'short' : 'cap';
        look.cols.jacket = r.suit; look.cols.trousers = r.suit; look.cols.hat = r.suit; look.shorts = false;
        human(m, Object.assign(look, { x: PX, y: h, z: z + dz, face: -Math.PI / 2, medal, ph: k * 2 + (co ? 1 : 0) }));
      }
      if (k === 0) { m.cone(PX - 0.35, h + 1.1, z, 0.06, 0.13, 0.2, 10, 0xf2c14e); m.cone(PX - 0.35, h + 0.95, z, 0.03, 0.03, 0.15, 8, 0xd8b040); } // the trophy
    });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }); animateHumans(mat, podU);
    podMesh = new THREE.Mesh(m.build(), mat); podMesh.layers.set(GARAGE_LAYER); pod.add(podMesh);
    if (!conf) { // confetti: 260 flakes falling and swirling over the podium (one small Points draw)
      const n = 260, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { P[i * 3] = PX + (Math.random() - 0.5) * 3; P[i * 3 + 1] = Math.random() * 5; P[i * 3 + 2] = (Math.random() - 0.5) * 5.5; const c = [[1, 0.82, 0.3], [1, 1, 1], [0.9, 0.2, 0.2], [0.3, 0.5, 1]][i % 4]; C.set(c, i * 3); }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      conf = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.07, vertexColors: true })); conf.layers.set(GARAGE_LAYER); conf.frustumCulled = false; pod.add(conf);
    }
  }

  // the camera: slowly round the car, a little above it; the car turns on its table
  let t = Math.random() * 10;
  function update(dt, A, camera, floorY) {
    t += dt;
    group.position.set(A.px, floorY, A.pz);
    if (pod.visible) { // the podium: the camera beside the turntable looking at the steps, drifting slowly; confetti falls
      podU.uTime.value += dt;
      const P = conf.geometry.attributes.position; for (let i = 0; i < P.count; i++) { let y = P.getY(i) - dt * (0.5 + (i % 7) * 0.08); if (y < 0) y += 5; P.setY(i, y); P.setX(i, P.getX(i) + Math.sin(t * 2 + i) * dt * 0.15); } P.needsUpdate = true;
      const a = Math.sin(t * 0.18) * 0.35;
      camera.position.set(A.px + PX - 5.2 * Math.cos(a), floorY + 1.75, A.pz - 5.2 * Math.sin(a) + 0.4);
      camera.lookAt(A.px + PX, floorY + 1.55, A.pz);
      return;
    }
    const a = 0.6 + t * 0.07, r = 7.4, cx = A.px + Math.sin(a) * r, cz = A.pz + Math.cos(a) * r;
    camera.position.set(cx, floorY + 1.55 + Math.sin(t * 0.21) * 0.25, cz);
    camera.lookAt(A.px, floorY + 0.7, A.pz);
  } // (the picture is shifted right by main.js, which knows where the menu panel is)
  return { group, update, setPodium, get yaw() { return -t * 0.22; } };
}

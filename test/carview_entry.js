// Stand-alone car viewer for checking body shapes (used by test/carview.mjs): every asked body in a row of three views.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createCarMesh, BODY_NAMES } from '../src/carmesh.js';
import { createGlbCarMesh, isGlbCar } from '../src/carglb.js';
const q = new URLSearchParams(location.search), names = (q.get('cars') || BODY_NAMES.join(',')).split(','), dirt = Number(q.get('dirt') || 0.15);
const VW = Number(q.get('w') || 520), VH = Number(q.get('h') || 300), VIEWS = q.get('views') ? JSON.parse(q.get('views')) : [[-3.7, 1.25, -5.2], [6.6, 0.9, 0.2], [3.5, 1.45, 5.4], [-3.4, 3.4, 4.6]];
const cv = document.createElement('canvas'); document.body.style.margin = '0'; document.body.appendChild(cv);
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setSize(VW * VIEWS.length, VH * names.length); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fa3b5);
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight(0xfff0dd, 2.6); sun.position.set(-6, 9, -4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); scene.add(sun, new THREE.HemisphereLight(0xbfd4ff, 0x4a4436, 0.9));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x6b6a63, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, VW / VH, 0.1, 100);
const A = { px: 0, y: 0.55 + 0.02, pz: 0, yaw: 0, pitch: 0, roll: 0, dents: [], parts: Object.fromEntries((q.get('open') || '').split(',').filter(Boolean).map((k) => [k, 1])), brk: 0, P: { lfree: 0.34, wheelR: 0.31 }, wheels: [] };
// dent=1: a hit on the right front door and one on the left rear corner (to check that the parts and stickers dent with the body)
if (q.get('dent')) A.dents = [{ lon: 0.1, lat: 0.95, y: 0.6, radius: 0.55, depth: 0.12, nx: 1, nz: 0 }, { lon: -1.7, lat: -0.95, y: 0.5, radius: 0.5, depth: 0.12, nx: -1, nz: 0 }];
for (let n = 0; n < 4; n++) A.wheels.push({ x: (n % 2 ? 1 : -1) * 0.75, y: 0.311, z: n < 2 ? -1.1 : 1.5, front: n < 2, steer: n < 2 ? 0.25 : 0, spin: 0, dmg: 0 });
const buildMs = [];
const LIFT = Number(q.get('crewlift') || 0); // (step 30: lift the crew out through the roof to see where they sit)
const meshes = names.map((name) => { const t0 = performance.now(); const m = (isGlbCar(name) ? createGlbCarMesh : createCarMesh)({ body: name, rallyKit: q.get('kit') === '1', clay: q.get('clay') === '1' }); buildMs.push(Math.round(performance.now() - t0)); m.setDirt(dirt); if (q.get('hi') && m.setLivery) m.setLivery(true); if (q.get('paint')) m.paintMat.color.setHex(parseInt(q.get('paint'), 16)); scene.add(m.root); for (const w of m.wheels) scene.add(w.group); m.sync(A); m.update(A, 0.016, q.get('night') ? 1 : 0); return m; });
if (LIFT) for (const m of meshes) if (m.crew) m.crew.position.y = LIFT;
// (step 32) crewstat=1: how far the crew's legs go below the car's floor (the highest body surface under each leg point, below 0.5 m)
window.__crew = q.get('crewstat') ? meshes.map((m, k) => { if (!m.crew) return null; const cp = m.crew.geometry.attributes.position.array, cell = new Map();
  m.body.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(m.body.matrixWorld).invert(), v = new THREE.Vector3();
  m.body.traverse((o) => { if (!o.isMesh || o === m.crew) return; const pa = o.geometry.attributes.position.array, mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pa.length; i += 3) { v.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(mw); if (v.y > 0.55 || Math.abs(v.x) > 0.8) continue; const key = Math.round(v.x / 0.06) + ',' + Math.round(v.z / 0.06); const c = cell.get(key); if (c === undefined || v.y > c) cell.set(key, v.y); } });
  let minY = 9, below = 0, worst = 0, n = 0, wx = 0, wz = 0; for (let i = 0; i < cp.length; i += 3) { const y = cp[i + 1]; if (y < minY) minY = y; const f = cell.get(Math.round(cp[i] / 0.06) + ',' + Math.round(cp[i + 2] / 0.06)); if (f !== undefined && y < 0.5) { n++; if (y < f - 0.01) { below++; if (f - y > worst) { worst = f - y; wx = cp[i]; wz = cp[i + 2]; } } } }
  const bb = new THREE.Box3(); m.body.traverse((o) => { if (o.isMesh && o !== m.crew && o.name !== 'crew') { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox); } });
  return { bodyMinY: +bb.min.y.toFixed(3), bodyMaxY: +bb.max.y.toFixed(3), name: names[k], minY: +minY.toFixed(3), legPts: n, below, worst: +worst.toFixed(3), at: [+wx.toFixed(2), +wz.toFixed(2)] }; }) : null;
setTimeout(() => {
R.setScissorTest(true);
names.forEach((name, i) => {
  meshes.forEach((m, k) => { m.root.visible = k === i; for (const w of m.wheels) w.group.visible = k === i; });
  VIEWS.forEach((v, j) => { const x = j * VW, y = (names.length - 1 - i) * VH; R.setViewport(x, y, VW, VH); R.setScissor(x, y, VW, VH); cam.position.set(v[0], v[1], v[2]); cam.lookAt(0, 0.55, -0.2); R.render(scene, cam); });
});
window.__done = { crewInfo: window.__crewInfo, crew: window.__crew, names, buildMs, tris: meshes.map((m) => { let t = 0; const c = (o) => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }; m.root.traverse(c); for (const w of m.wheels) w.group.traverse(c); return Math.round(t); }) };
}, 600);

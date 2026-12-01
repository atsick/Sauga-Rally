// Close-up of the four rally tyre compounds (used by test/tyreview.mjs): one row per tyre, three views of the front-left wheel.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createCarMesh, TYRE_LOOK } from '../src/carmesh.js';
import { TYRES } from '../src/weather.js';
const q = new URLSearchParams(location.search), body = q.get('car') || 'ridge';
const VW = 420, VH = 300, VIEWS = [[-2.2, 0.45, -1.4], [-0.95, 0.2, -2.6], [-2.6, 1.3, 0.4]];
const cv = document.createElement('canvas'); document.body.style.margin = '0'; document.body.appendChild(cv);
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setSize(VW * VIEWS.length, VH * TYRES.length); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fa3b5);
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight(0xfff0dd, 2.6); sun.position.set(-6, 9, -4); scene.add(sun, new THREE.HemisphereLight(0xbfd4ff, 0x4a4436, 0.9));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x6b6a63, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, VW / VH, 0.05, 100);
const A = { px: 0, y: 0.57, pz: 0, yaw: 0, pitch: 0, roll: 0, dents: [], parts: {}, brk: 0, P: { lfree: 0.34, wheelR: 0.31 }, wheels: [] };
for (let n = 0; n < 4; n++) A.wheels.push({ x: (n % 2 ? 1 : -1) * 0.75, y: 0.311, z: n < 2 ? -1.1 : 1.5, front: n < 2, steer: n < 2 ? 0.35 : 0, spin: 0, dmg: 0 });
const m = createCarMesh({ body, rallyKit: true }); m.setDirt(0.1); scene.add(m.root); for (const w of m.wheels) scene.add(w.group); m.sync(A); m.update(A, 0.016, 0);
R.setScissorTest(true);
TYRES.forEach((T, i) => {
  TYRE_LOOK.uTread.value = T.tread; TYRE_LOOK.uBand.value.set(T.col);
  VIEWS.forEach((v, j) => { const x = j * VW, y = (TYRES.length - 1 - i) * VH; R.setViewport(x, y, VW, VH); R.setScissor(x, y, VW, VH); cam.position.set(v[0], v[1], v[2]); cam.lookAt(-0.8, 0.3, -1.1); R.render(scene, cam); });
});
window.__done = { tyres: TYRES.map((T) => T.id) };

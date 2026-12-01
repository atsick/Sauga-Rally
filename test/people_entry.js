// (step 30) a line-up of people from src/people.js on a plain floor (used by test/peopleview.mjs)
import * as THREE from 'three';
import { Mesher } from '../src/mesher.js';
import { human, randomLook, animateHumans, humanUniforms } from '../src/people.js';
const q = new URLSearchParams(location.search), N = Number(q.get('n') || 12), cheer = Number(q.get('cheer') || 0), seed0 = Number(q.get('seed') || 3);
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.outputColorSpace = THREE.SRGBColorSpace; document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb6c8);
scene.add(new THREE.HemisphereLight(0xdfe8f0, 0x6a6050, 1.6)); const sun = new THREE.DirectionalLight(0xfff2e0, 2.2); sun.position.set(3, 6, 5); scene.add(sun);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x6a7a50 })); fl.rotation.x = -Math.PI / 2; scene.add(fl);
let sd = seed0; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const m = new Mesher({ anim: true });
const poses = q.get('pose') ? q.get('pose').split(',') : null;
for (let k = 0; k < N; k++) { const look = randomLook(rnd, poses ? { pose: poses[k % poses.length] } : null); if (q.get('helmet')) { look.hair = 'helmet'; look.cols.hat = 0xe8e6de; } human(m, Object.assign(look, { x: (k - (N - 1) / 2) * 0.9, y: 0, z: 0, face: Number(q.get('face') || 0), still: cheer < 0 })); }
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), hu = humanUniforms(); hu.uCheer.value = Math.max(0, cheer); hu.uTime.value = 0.3; animateHumans(mat, hu);
scene.add(new THREE.Mesh(m.build(), mat));
const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100); const v = JSON.parse(q.get('view') || '[0,1.3,9.5]'); cam.position.set(v[0], v[1], v[2]); cam.lookAt(0, 0.95, 0);
r.render(scene, cam); window.__tris = m.pos.length / 9 / N; window.__done = true;

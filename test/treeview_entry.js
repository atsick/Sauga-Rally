// Stand-alone tree model viewer (test/treeview.mjs): every prototype of treemodels.js side on, in a grid, lod 0 or 1.
import * as THREE from 'three';
import { treeModels } from '../src/treemodels.js';
const q = new URLSearchParams(location.search), lod = Number(q.get('lod') || 0), CW = Number(q.get('cw') || 200), CH = Number(q.get('ch') || 260), COLS = Number(q.get('cols') || 10);
const only = q.get('only') ? q.get('only').split(',') : null;
const MT = treeModels(), list = MT.protos.filter((p) => !only || only.includes(p.name)), rows = Math.ceil(list.length / COLS);
const cv = document.createElement('canvas'); document.body.style.margin = '0'; document.body.appendChild(cv);
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setSize(CW * Math.min(COLS, list.length), CH * rows); R.toneMapping = THREE.ACESFilmicToneMapping; R.setScissorTest(true);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9db4c8);
const sun = new THREE.DirectionalLight(0xfff0dd, 2.4); sun.position.set(-8, 10, 6); scene.add(sun, new THREE.HemisphereLight(0xbfd4ff, 0x4a4436, 1.0));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x5d6b3e, roughness: 1 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const mat = new THREE.MeshStandardMaterial({ map: MT.tex, vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42 });
mat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTile; varying vec4 vTile;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTile = aTile;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTile;')
    .replace('#include <map_fragment>', '{ vec2 tg = abs(vTile.zw); diffuseColor *= textureGrad(map, vTile.xy + fract(vMapUv) * tg, dFdx(vMapUv) * tg, dFdy(vMapUv) * tg); }')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
};
const meshes = list.map((p) => { const m = new THREE.Mesh(p.geo[lod], mat); m.visible = false; scene.add(m); return m; });
const label = [];
MT.ready.then(() => {
  const cam = new THREE.PerspectiveCamera(30, CW / CH, 0.5, 200);
  list.forEach((p, i) => {
    const c = i % COLS, r = Math.floor(i / COLS);
    meshes.forEach((m, j) => (m.visible = j === i));
    const d = Math.max(14 / Math.tan((15 * Math.PI) / 180) / 2, (p.hw * 2.3) / (2 * Math.tan((15 * Math.PI) / 180) * (CW / CH)));
    cam.position.set(d * 0.5, 6.5, d * 0.87); cam.lookAt(0, 6, 0);
    const y = (rows - 1 - r) * CH;
    R.setViewport(c * CW, y, CW, CH); R.setScissor(c * CW, y, CW, CH); R.render(scene, cam);
    label.push(p.name + ' ' + p.tris[lod]);
  });
  window.__done = label;
});

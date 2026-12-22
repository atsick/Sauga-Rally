// (19 Dec, step 90, Ats: 'ghost car thing') THE GHOST CAR of your best run on this stage, rally game only. Every timed run is recorded
// (10 times a second: position and the body's angles, against the time since the green light, so a penalty added to the clock does not
// shift it). A run that finishes faster than the ghost kept for that stage becomes the new ghost (localStorage 'rally_ghost_v1_<stage>',
// about 18 bytes a sample: 290 kB for the 28 km SS6). On the next run of that stage it drives beside you from the green light: a pale,
// see-through copy of the car that set it, one mesh and one draw call (carglb.js ghostGeometry), no shadow, nothing to hit. It fades when
// it is right on top of you and is not drawn beyond 350 m. Esc > Settings > Camera turns it off ('rally_ghost' = '0').
import * as THREE from 'three';

const HZ = 10, KEY = 'rally_ghost_v1_', FAR = 350;
const VERT = `varying vec3 vN; varying vec3 vV;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FRAG = `uniform float uFade; uniform vec3 uCol; varying vec3 vN; varying vec3 vV;
void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); f = f * f;
  gl_FragColor = vec4(mix(uCol, vec3(1.0), f * 0.6), (0.07 + 0.5 * f) * uFade); }`;
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function encode(pos, ang, n) {
  const b = new Uint8Array(n * 18), f = new Float32Array(b.buffer, 0, n * 3), s = new Int16Array(b.buffer, n * 12, n * 3);
  f.set(pos.subarray(0, n * 3)); for (let i = 0; i < n * 3; i++) s[i] = Math.round(wrap(ang[i]) * 10000);
  let str = ''; for (let i = 0; i < b.length; i += 8192) str += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
  return btoa(str);
}
function decode(b64, n) {
  const str = atob(b64), b = new Uint8Array(str.length); for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i);
  const pos = new Float32Array(b.buffer, 0, n * 3).slice(), s = new Int16Array(b.buffer, n * 12, n * 3), ang = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) ang[i] = s[i] / 10000;
  return { pos, ang };
}

export function createGhost({ scene, shapeFor }) {
  const mat = new THREE.ShaderMaterial({ uniforms: { uFade: { value: 1 }, uCol: { value: new THREE.Color(0xa8dcff) } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 5; mesh.rotation.order = 'YXZ';
  scene.add(mesh);
  const shapes = {};
  let on = true; try { on = localStorage.getItem('rally_ghost') !== '0'; } catch (e) { /* private mode */ }
  let was = '', stageId = '', recT = 0, acc = 0, n = 0, pos = new Float32Array(3 * 4096), ang = new Float32Array(3 * 4096);
  let G = null, playT = 0; // the ghost being driven: { t, car, name, n, pos, ang }
  function load(id) {
    try { const o = JSON.parse(localStorage.getItem(KEY + id) || 'null'); if (!o || o.v !== 1 || !o.n) return null; return { ...o, ...decode(o.d, o.n) }; } catch (e) { return null; }
  }
  function push(car) {
    if ((n + 1) * 3 > pos.length) { const p = new Float32Array(pos.length * 2), a = new Float32Array(ang.length * 2); p.set(pos); a.set(ang); pos = p; ang = a; }
    pos[n * 3] = car.px; pos[n * 3 + 1] = car.y; pos[n * 3 + 2] = car.pz; ang[n * 3] = car.yaw; ang[n * 3 + 1] = car.pitch; ang[n * 3 + 2] = car.roll; n++;
  }
  function save(run) {
    if (!run || run.su === 'boost' || n < HZ * 3 || (G && G.t <= run.t)) return false;
    const o = { v: 1, t: run.t, car: run.car, name: run.name, date: run.date, n, d: encode(pos, ang, n) };
    try { localStorage.setItem(KEY + stageId, JSON.stringify(o)); return true; } catch (e) { return false; } // (storage full: the old ghost stays)
  }
  const cr = (p0, p1, p2, p3, f) => p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); // (Catmull-Rom: the line between samples curves as the car did)
  function pose(T) {
    const x = Math.min(T * HZ, G.n - 1.001), i = Math.floor(x), f = x - i, P = G.pos, A = G.ang;
    const a = Math.max(0, i - 1) * 3, b = i * 3, c = Math.min(G.n - 1, i + 1) * 3, d = Math.min(G.n - 1, i + 2) * 3;
    mesh.position.set(cr(P[a], P[b], P[c], P[d], f), cr(P[a + 1], P[b + 1], P[c + 1], P[d + 1], f), cr(P[a + 2], P[b + 2], P[c + 2], P[d + 2], f));
    mesh.rotation.set(A[b + 1] + wrap(A[c + 1] - A[b + 1]) * f, A[b] + wrap(A[c] - A[b]) * f, A[b + 2] + wrap(A[c + 2] - A[b + 2]) * f);
  }
  // every frame, after rally.update (dt = the physics time that passed); hide: the replay is playing or the map is open
  function update(rally, dt, car, stage, hide) {
    const st = rally ? rally.state : '';
    if (st === 'count' && was !== 'count') { // the countdown: a fresh recording, the stage's ghost loaded
      stageId = stage ? stage.id + (rally.recKind === 'dry' ? '' : '_' + rally.recKind) : ''; // (step 104: a ghost of its own for rain and for winter)
      n = 0; recT = 0; acc = 0; playT = 0; G = stageId ? load(stageId) : null;
      if (G) { if (!shapes[G.car]) shapes[G.car] = shapeFor(G.car); mesh.geometry = shapes[G.car]; }
    }
    if (st === 'run') {
      if (was !== 'run') { recT = 0; acc = 1; playT = 0; }
      recT += dt; playT += dt; acc += dt * HZ;
      if (acc >= 1) { acc = Math.min(acc - 1, 1); push(car); }
    }
    if (st === 'done' && was === 'run' && !rally.retired) save(rally.lastRun);
    was = st;
    const show = on && !hide && !!G && shapes[G.car] && (st === 'run' || st === 'count') && playT < G.n / HZ + 1.5;
    if (show) {
      pose(playT);
      const d = Math.hypot(mesh.position.x - car.px, mesh.position.z - car.pz);
      mat.uniforms.uFade.value = Math.min(1, Math.max(0.15, (d - 2.5) / 6)) * Math.min(1, Math.max(0, (FAR - d) / 50)); // (faint when right on top of you, gone far ahead)
      mesh.visible = d < FAR;
    } else mesh.visible = false;
  }
  return {
    update,
    get on() { return on; }, setOn(v) { on = v; try { localStorage.setItem('rally_ghost', v ? '1' : '0'); } catch (e) { /* private mode */ } },
    get ghost() { return G ? { t: G.t, car: G.car, name: G.name, n: G.n } : null }, mesh,
  };
}

// Particles (dust, smoke, mud, sparks) and tyre skid marks.
import * as THREE from 'three';

function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// billowy dust / smoke puff: soft blobs with an irregular edge
function puffTexture() {
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  let s = 91; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, rad = 14 + rnd() * 24;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.5)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.2)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, N, N);
  }
  // fade the rim so the sprite never shows a square edge
  const m = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SUN = { dir: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Vector3(0, 0, 0) } }; // (step 75: the forward glow)
class Pool {
  constructor(scene, count, additive, tex, lit) {
    this.n = count;
    this.alive = new Uint8Array(count);
    this.p = new Float32Array(count * 3); this.v = new Float32Array(count * 3);
    this.life = new Float32Array(count); this.max = new Float32Array(count);
    this.s0 = new Float32Array(count); this.s1 = new Float32Array(count);
    this.col = new Float32Array(count * 3); this.a0 = new Float32Array(count);
    this.grav = new Float32Array(count); this.drag = new Float32Array(count);
    this.next = 0; this.live = 0;
    this.lightU = { value: new THREE.Vector3(1, 1, 1) };
    const geo = new THREE.PlaneGeometry(1, 1);
    this.colorAttr = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aColor', this.colorAttr);
    const rot = new Float32Array(count); for (let i = 0; i < count; i++) rot[i] = Math.random() * 6.283;
    geo.setAttribute('aRot', new THREE.InstancedBufferAttribute(rot, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: tex }, uLight: this.lightU, uLit: { value: lit ? 1 : 0 }, uSun: SUN.dir, uSunCol: SUN.col },
      // (step 75) dust, spray and snow powder seen against a low sun glow: light scattered forward through the cloud (strongest looking
      // straight at the sun, and in the thin edges of a puff); uSunCol is 0 at night, under cloud and with the sun high
      vertexShader: 'uniform vec3 uSun; uniform float uLit; attribute vec4 aColor; attribute float aRot; varying vec4 vC; varying vec2 vUv; varying float vGlow; void main(){ vC = aColor; vec2 q = uv - 0.5; float cs = cos(aRot), sn = sin(aRot); vUv = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y) + 0.5; vec3 wp = instanceMatrix[3].xyz; vec4 vc = viewMatrix * vec4(wp, 1.0); float sz = length(instanceMatrix[0].xyz); vC.a *= smoothstep(0.5 + 0.5 * sz, 2.8 + 1.7 * sz, -vc.z); float ph = max(dot(normalize(wp - cameraPosition), uSun), 0.0); vGlow = uLit * (0.9 * pow(ph, 4.0) + 1.8 * pow(ph, 24.0)); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 uLight, uSunCol; uniform float uLit; varying vec4 vC; varying vec2 vUv; varying float vGlow; void main(){ float ta = texture2D(map, vUv).a, a = ta * vC.a; if (a < 0.01) discard; vec3 c = vC.rgb; c = mix(c, pow(c, vec3(2.2)) * uLight * 1.6, uLit); c += uSunCol * vGlow * (0.55 + 0.9 * (1.0 - ta)); gl_FragColor = vec4(c, a); }',
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = count;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, m);
    this.mesh.visible = false; // (step 75: drawn only while it has live particles: no draw call for an empty pool)
    scene.add(this.mesh);
    this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.pp = new THREE.Vector3(); this.sc = new THREE.Vector3();
  }
  emit(x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, grav, drag) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    if (!this.alive[i]) this.live++;
    this.alive[i] = 1;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b;
    this.a0[i] = a; this.s0[i] = s0; this.s1[i] = s1; this.life[i] = 0; this.max[i] = life;
    this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt, camQuat) {
    this.mesh.visible = this.live > 0;
    if (!this.live) return;
    for (let i = 0; i < this.n; i++) {
      if (!this.alive[i]) continue;
      const l = (this.life[i] += dt);
      if (l >= this.max[i]) {
        this.alive[i] = 0; this.live--;
        this.m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this.m);
        continue;
      }
      const k = Math.exp(-this.drag[i] * dt);
      this.v[i * 3] *= k; this.v[i * 3 + 1] = this.v[i * 3 + 1] * k - this.grav[i] * dt; this.v[i * 3 + 2] *= k;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      const t = l / this.max[i];
      const s = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.pp.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]);
      this.sc.set(s, s, s);
      this.m.compose(this.pp, camQuat, this.sc);
      this.mesh.setMatrixAt(i, this.m);
      const fade = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      this.colorAttr.setXYZW(i, this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2], this.a0[i] * fade);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
  }
}

export function createFx(scene) {
  const tex = softTexture();
  const smoke = new Pool(scene, 1100, false, puffTexture(), true);
  const sparks = new Pool(scene, 260, true, tex, false);
  const drops = new Pool(scene, 600, false, tex, true); // (step 75: water drops and snow crumbs: small, round, catching the light)

  // ----- skid marks -----
  const MAXSEG = 3200;
  const pos = new Float32Array(MAXSEG * 12), colr = new Float32Array(MAXSEG * 16);
  const idx = new Uint32Array(MAXSEG * 6);
  for (let i = 0; i < MAXSEG; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  const sg = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3), ca = new THREE.BufferAttribute(colr, 4);
  pa.setUsage(THREE.DynamicDrawUsage); ca.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', pa); sg.setAttribute('color', ca); sg.setIndex(new THREE.BufferAttribute(idx, 1));
  const skidMesh = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  skidMesh.frustumCulled = false; skidMesh.renderOrder = 2;
  scene.add(skidMesh);
  let seg = 0, dirty = false;
  const tracks = [null, null, null, null];
  const SK = [[0.03, 0.03, 0.03, 0.6], [0.2, 0.17, 0.13, 0.4], [0.17, 0.11, 0.07, 0.5], [0.13, 0.17, 0.06, 0.28], [0.09, 0.06, 0.04, 0.55], [0.42, 0.47, 0.55, 0.32]]; // (step 75: [5] = tracks in snow)
  function skid(i, x, y, z, dirx, dirz, intensity, surf, half) {
    const prev = tracks[i];
    const c = SK[surf];
    const w = half || 0.11;
    const nx = -dirz * w, nz = dirx * w;
    const L = [x + nx, y, z + nz], R = [x - nx, y, z - nz];
    if (prev) {
      if (Math.hypot(x - prev.x, z - prev.z) > 4) { tracks[i] = { x, z, L, R }; return; }
      if (Math.hypot(x - prev.x, z - prev.z) < 0.25) return;
      const o = seg * 12, oc = seg * 16;
      pos.set([prev.L[0], prev.L[1], prev.L[2], prev.R[0], prev.R[1], prev.R[2], R[0], R[1], R[2], L[0], L[1], L[2]], o);
      const a = c[3] * Math.min(1, intensity);
      for (let k = 0; k < 4; k++) { colr[oc + k * 4] = c[0]; colr[oc + k * 4 + 1] = c[1]; colr[oc + k * 4 + 2] = c[2]; colr[oc + k * 4 + 3] = a; }
      seg = (seg + 1) % MAXSEG;
      dirty = true;
    }
    tracks[i] = { x, z, L, R };
  }
  function endSkid(i) { tracks[i] = null; }

  const tmpQ = new THREE.Quaternion();
  function update(dt, camera) {
    camera.getWorldQuaternion(tmpQ);
    smoke.update(dt, tmpQ);
    sparks.update(dt, tmpQ);
    drops.update(dt, tmpQ);
    if (dirty) { pa.needsUpdate = true; ca.needsUpdate = true; dirty = false; }
  }
  function clearSkids() { pos.fill(0); colr.fill(0); pa.needsUpdate = true; ca.needsUpdate = true; for (let i = 0; i < 4; i++) tracks[i] = null; }

  const R = Math.random;
  return {
    update, skid, endSkid, clearSkids,
    setLight(r, g, b) { smoke.lightU.value.set(r, g, b); drops.lightU.value.set(r, g, b); },
    // (step 75) the sun for the forward glow: its direction and colour x strength (0 = none)
    setSun(dir, col, k) { SUN.dir.value.copy(dir); SUN.col.value.set(col.r * k, col.g * k, col.b * k); },
    // (step 75) the rising plume behind a wheel on dry gravel: kicked up and back, it climbs and spreads as it slows
    plume(x, y, z, vx, vy, vz, c, size, life, alpha) { smoke.emit(x, y, z, vx, vy, vz, c[0], c[1], c[2], alpha, size * 0.6, size * 2.4, life, -0.45, 1.05); },
    // wet road: the fine mist thrown up behind the tyres (it hangs, then thins out) and the drops in it (they fall)
    mist(x, y, z, vx, vy, vz, size, life, alpha, c) { smoke.emit(x, y, z, vx, vy, vz, c ? c[0] : 0.8, c ? c[1] : 0.82, c ? c[2] : 0.85, alpha, size * 0.5, size * 2.2, life, -0.12, 1.7); },
    drop(x, y, z, vx, vy, vz, c, a) { const s = 0.035 + R() * 0.05; drops.emit(x, y, z, vx, vy, vz, c ? c[0] : 0.72, c ? c[1] : 0.78, c ? c[2] : 0.84, a || 0.75, s, s * 0.7, 0.45 + R() * 0.4, 9.8, 0.35); },
    // snow: a crumb of packed snow flung off a tyre (falls), and the powder it leaves (white, glittering in the sun)
    crumb(x, y, z, vx, vy, vz) { const s = 0.05 + R() * 0.08; drops.emit(x, y, z, vx, vy, vz, 0.95, 0.97, 1.0, 0.95, s, s * 0.6, 0.5 + R() * 0.5, 9.8, 0.25); },
    // (step 80) a wisp of straw from a burst hay bale: light, it flutters down slowly
    straw(x, y, z, vx, vy, vz) { const s = 0.06 + R() * 0.07, k = 0.85 + R() * 0.3; smoke.emit(x, y, z, vx, vy, vz, 0.8 * k, 0.68 * k, 0.4 * k, 1, s, s * 0.8, 1.2 + R() * 1.2, 2.2, 1.4); },
    dust(x, y, z, vx, vy, vz, c, size, life, alpha) { smoke.emit(x, y, z, vx, vy, vz, c[0], c[1], c[2], alpha * 1.15, size * 0.6, size * 2.1, life, -0.15, 1.1); },
    smoke(x, y, z, c, size, life, alpha, up) { smoke.emit(x + (R() - 0.5) * 0.3, y, z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.6, up || 1.4, (R() - 0.5) * 0.6, c[0], c[1], c[2], alpha, size * 0.4, size * 2.2, life, -0.4, 0.6); },
    // (20 Nov) the big dust cloud that hangs over a gravel road behind a fast car: grows slowly, barely rises, lingers for seconds.
    // Puffs close to the camera fade out in the shader (no flat sprite slicing through the lens, and no full-screen overdraw); since step 28
    // the fade distance grows with the puff's size, so the big old puffs the chase camera drives into are gone before they fill the screen.
    cloud(x, y, z, vx, vy, vz, c, size, life, alpha) { smoke.emit(x, y, z, vx, vy, vz, c[0], c[1], c[2], alpha, size * 0.7, size * 2.6, life, -0.05, 0.75); },
    // small stones flicked up by the tyres: a hard little speck that falls back to the road
    stone(x, y, z, vx, vy, vz, c) { const s = 0.07 + R() * 0.07; smoke.emit(x, y, z, vx, vy, vz, c[0], c[1], c[2], 1, s, s, 0.45 + R() * 0.3, 9.8, 0.05); },
    clod(x, y, z, vx, vy, vz, c) { smoke.emit(x, y, z, vx, vy, vz, c[0], c[1], c[2], 0.95, 0.16, 0.12, 0.7, 9.8, 0.2); },
    // (step 63) a bit of broken glass: a small cold glint that tumbles to the road (the additive pool: it catches the light)
    glass(x, y, z, vx, vy, vz) { const s = 0.025 + R() * 0.035; sparks.emit(x, y, z, vx, vy, vz, 0.58, 0.72, 0.9, 0.7, s, s * 0.8, 0.5 + R() * 0.7, 9.8, 0.35); },
    spark(x, y, z, vx, vy, vz) { sparks.emit(x, y, z, vx, vy, vz, 1, 0.75 + R() * 0.2, 0.3, 1, 0.1, 0.03, 0.35 + R() * 0.4, 9.8, 0.3); },
  };
}

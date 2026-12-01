// Rear-view mirror: a small second view looking back from the car, shown at the top centre of the screen.
// Built to cost as little as possible:
//  - it only draws what carries MIRROR_LAYER: land, roads, water, buildings, props, places, traffic and police (small car parts by
//    size), the sky, and every tree as its two-triangle billboard. No grass, no full-detail trees, no particles, not the player's car
//  - a small target (256 x 64 on Low), a short view distance hidden by fog, no shadow pass (it reads the main view's shadow map as it
//    is), no post effects: the picture is tone mapped where it is copied to the screen
//  - it is redrawn every 2nd or 3rd frame only; the copy to the screen (a few thousand pixels) is done every frame
// The lights are on the mirror's layer too, so both views use the same shader programs (nothing is compiled twice).
import * as THREE from 'three';
import { FLAGS, MIRROR_LAYER } from './flags.js';

const SPEC = { low: { w: 256, far: 200, every: 3 }, medium: { w: 320, far: 260, every: 2 }, high: { w: 384, far: 320, every: 2 }, ultra: { w: 512, far: 400, every: 2 } };
const ASPECT = 4, FOV = 20; // 20 degrees up-down = about 70 degrees side to side
const VS = 'precision highp float; attribute vec3 position; varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FS = `precision highp float; varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize; uniform float uPx;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  void main(){
    vec2 p = (vUv - 0.5) * uSize, b = uSize * 0.5 - vec2(9.0 * uPx);
    float d = length(max(abs(p) - b, 0.0)) - 9.0 * uPx; // rounded rectangle: under 0 inside
    float a = 1.0 - smoothstep(-uPx, 0.0, d);
    vec3 col = texture2D(tMap, vec2(1.0 - vUv.x, vUv.y)).rgb; // left and right swapped, as in a real mirror
    col = sRGBTransferOETF(vec4(ACESFilmicToneMapping(col), 1.0)).rgb * vec3(0.93, 0.96, 1.0);
    col *= 1.0 - 0.35 * smoothstep(0.55, 1.0, length((vUv - 0.5) * vec2(1.0, 0.6)) * 2.0);
    float frame = smoothstep(-4.0 * uPx, -3.0 * uPx, d); // dark housing round the glass
    col = mix(col, vec3(0.035, 0.04, 0.05), frame);
    gl_FragColor = vec4(col, a);
  }`;

export function createMirror({ renderer, scene, sc, car }) {
  const cam = new THREE.PerspectiveCamera(FOV, ASPECT, 0.5, 200);
  cam.layers.set(MIRROR_LAYER);
  let spec = SPEC.medium, rt = null, n = 0, stale = true, pitch = 0;
  const U = { tMap: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, toneMappingExposure: { value: 1 } };
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(tri, new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
  quad.frustumCulled = false;
  const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const look = new THREE.Vector3(), vp = new THREE.Vector4();

  function setQuality(name) {
    spec = SPEC[name] || SPEC.medium;
    if (!rt || rt.width !== spec.w) {
      if (rt) rt.dispose();
      rt = new THREE.WebGLRenderTarget(spec.w, spec.w / ASPECT, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      rt.resolveDepthBuffer = false; rt.resolveStencilBuffer = false;
      U.tMap.value = rt.texture;
    }
    cam.far = spec.far; cam.updateProjectionMatrix();
    stale = true;
  }
  // every light also shines in the mirror's layer: the same number of lights in both views = the same shader programs
  function tagLights() { scene.traverse((o) => { if (o.isLight) o.layers.enable(MIRROR_LAYER); }); }

  function place(dt) {
    // from about head height inside the car, straight back (the car itself is not drawn in the mirror), tipped with the car on slopes
    pitch += (car.pitch - pitch) * (1 - Math.exp(-dt * 5));
    const bx = Math.sin(car.yaw), bz = Math.cos(car.yaw);
    cam.position.set(car.px + bx * 0.8, car.y + 1.0, car.pz + bz * 0.8);
    look.set(cam.position.x + bx * 10, cam.position.y - 10 * Math.tan(pitch * 0.8) - 0.45, cam.position.z + bz * 10);
    cam.lookAt(look);
  }
  function renderView() {
    const sm = renderer.shadowMap, au = sm.autoUpdate, nu = sm.needsUpdate, fog = scene.fog, fn = fog.near, ff = fog.far, lod = sc.treeLodU, lx = lod.value.x, ly = lod.value.y;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
    sm.autoUpdate = false; sm.needsUpdate = false; // no shadow pass for the mirror
    fog.near = Math.min(fn, spec.far * 0.3); fog.far = Math.min(ff, spec.far * 0.96); // the haze closes just before the short view distance ends
    lod.value.set(0, 0.5); // every tree as its billboard
    renderer.autoClear = true;
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    renderer.autoClear = ac; lod.value.set(lx, ly); fog.near = fn; fog.far = ff; sm.autoUpdate = au; sm.needsUpdate = nu;
  }
  const api = {
    enabled: true, camera: cam, renders: 0,
    get target() { return rt; }, get spec() { return spec; }, get every() { return FLAGS.mirrorN || spec.every; },
    setQuality, tagLights,
    renderNow() { place(0); renderView(); }, // (for the measuring scripts)
    // called once behind the loading screen
    warm() {
      tagLights(); if (!rt) setQuality(sc.quality); place(0);
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt);
      try { renderer.compile(scene, cam); } catch (e) { /* the first picture compiles instead */ }
      renderer.setRenderTarget(prev); renderView(); stale = true;
    },
    // before the main view is drawn: redraw the mirror picture when it is its turn (live = the game is running, not paused)
    update(dt, live) {
      if (!api.enabled || !rt) return;
      if (!live && !stale) return;
      n++;
      if (!stale && n % api.every !== 0) return;
      place(live ? dt * api.every : 0);
      renderView(); api.renders++; stale = false;
    },
    // after the main view: copy the picture to the top centre of the screen
    draw() {
      if (!api.enabled || !rt || stale) return;
      const w = Math.round(Math.max(220, Math.min(480, innerWidth * 0.26))), h = Math.round(w / ASPECT), x = Math.round((innerWidth - w) / 2), top = 10, pr = renderer.getPixelRatio();
      U.uSize.value.set(w * pr, h * pr); U.uPx.value = pr; U.toneMappingExposure.value = renderer.toneMappingExposure;
      const ac = renderer.autoClear;
      renderer.getViewport(vp);
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      renderer.setViewport(x, innerHeight - top - h, w, h);
      renderer.render(quad, qcam);
      renderer.setViewport(vp);
      renderer.autoClear = ac;
    },
    setEnabled(v) { api.enabled = !!v; stale = true; },
    hide() { stale = true; }, // (photo mode, map: the next time it shows it starts from a fresh picture)
  };
  return api;
}

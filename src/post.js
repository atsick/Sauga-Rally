// Post-processing: multisampled HDR render, bloom, filmic tone mapping, speed blur, sun rays,
// colour grade, vignette and grain. Quality levels trade cost for looks.
// Two implementations: createPostOld is the original EffectComposer chain (?post=0); createPostNew gives the same picture
// with far fewer full-resolution passes and an adaptive render resolution.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FLAGS } from './flags.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uBlur: { value: 0 }, uVignette: { value: 0.32 },
    uGrain: { value: 0.018 }, uContrast: { value: 1.13 }, uSat: { value: 1.06 }, uTone: { value: 1.0 },
    uTaps: { value: 6 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uRays: { value: 0 }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) }, uRayTaps: { value: 16 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uBlur, uVignette, uGrain, uContrast, uSat, uTone, uRays; uniform int uTaps, uRayTaps; uniform vec2 uSun; uniform vec3 uSunCol;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r = length(c * vec2(1.25, 1.0));
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (uBlur > 0.002) {
        float edge = smoothstep(0.12, 0.75, r);
        vec3 acc = col; float ws = 1.0;
        for (int i = 1; i <= 10; i++) {
          if (i > uTaps) break;
          float t = float(i) / float(uTaps);
          float w = 1.0 - t * 0.75;
          acc += texture2D(tDiffuse, vUv - c * uBlur * t * edge).rgb * w; ws += w;
        }
        col = acc / ws;
      }
      if (uRays > 0.002) { // light shafts: march toward the sun and gather bright sky seen through gaps in trees and roofs
        vec2 d = (uSun - vUv) / float(uRayTaps);
        float jit = hash(vUv * 731.0);
        vec2 p = vUv + d * jit; float acc = 0.0, w = 1.0;
        for (int i = 0; i < 32; i++) {
          if (i >= uRayTaps) break;
          vec3 s = texture2D(tDiffuse, p).rgb;
          acc += max(dot(s, vec3(0.3, 0.5, 0.2)) - 0.82, 0.0) * w;
          w *= 0.94; p += d;
        }
        float fall = 1.0 - smoothstep(0.0, 0.85, length((vUv - uSun) * vec2(1.6, 1.0)));
        col += uSunCol * acc / float(uRayTaps) * uRays * 2.0 * fall;
      }
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = (col - 0.5) * uContrast + 0.5;
      col = mix(vec3(lum), col, uSat);
      col += (vec3(-0.010, 0.002, 0.016) * (1.0 - lum) + vec3(0.022, 0.010, -0.022) * lum) * uTone;
      col *= 1.0 - uVignette * smoothstep(0.30, 0.95, r);
      col += (hash(vUv * 1000.0) - 0.5) * uGrain;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

function createPostOld(renderer, scene, camera) {
  const api = { composer: null, enabled: false, quality: 'medium', grade: null, bloom: null, size: [innerWidth, innerHeight], pr: 1 };

  function build(quality, pr) {
    api.quality = quality; api.pr = pr;
    if (api.composer) { api.composer.dispose(); api.composer = null; }
    api.enabled = quality !== 'low';
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight);
    if (!api.enabled) return;
    const w = Math.floor(innerWidth * pr), h = Math.floor(innerHeight * pr);
    const msaa = quality === 'high' || quality === 'ultra' ? 4 : 2;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: msaa });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(1);
    composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(Math.floor(w / 2), Math.floor(h / 2)), quality === 'high' || quality === 'ultra' ? 0.2 : 0.16, 0.5, 1.6);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(GradeShader);
    grade.uniforms.uTaps.value = quality === 'high' || quality === 'ultra' ? 10 : 6;
    grade.uniforms.uRayTaps.value = quality === 'ultra' ? 32 : quality === 'high' ? 28 : 16;
    composer.addPass(grade);
    api.composer = composer; api.grade = grade; api.bloom = bloom;
  }

  const sv = new THREE.Vector3(), fw = new THREE.Vector3();
  // sun direction (world), colour and how strong the shafts should be (0 = none)
  api.setSun = (dir, color, strength) => {
    if (!api.grade) return;
    const u = api.grade.uniforms;
    camera.getWorldDirection(fw);
    const facing = fw.dot(dir);
    sv.copy(camera.position).addScaledVector(dir, 1000).project(camera);
    const on = facing > 0.05 ? strength * Math.min(1, (facing - 0.05) * 3) : 0;
    u.uSun.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5);
    u.uRays.value = on;
    u.uSunCol.value.copy(color);
  };
  api.adapt = () => {}; api.adaptive = false; api.scale = 1; // (adaptive resolution lives in the new chain)
  api.setQuality = build;
  api.resize = () => {
    if (!api.enabled || !api.composer) { renderer.setSize(innerWidth, innerHeight); return; }
    const w = Math.floor(innerWidth * api.pr), h = Math.floor(innerHeight * api.pr);
    renderer.setSize(innerWidth, innerHeight);
    api.composer.setSize(w, h);
    api.bloom.setSize(Math.floor(w / 2), Math.floor(h / 2));
  };
  api.render = (dt, speed01) => {
    if (api.enabled && api.composer) {
      api.grade.uniforms.uTime.value = (api.grade.uniforms.uTime.value + dt) % 100;
      api.grade.uniforms.uBlur.value = speed01 * 0.075;
      api.composer.render(dt);
    } else renderer.render(scene, camera);
  };
  return api;
}


// ---------------------------------------------------------------------------------------------------------------------
// New chain. What changed, and why it is cheaper for the same picture:
//  - the scene is drawn into ONE multisampled HDR target (11/11/10-bit floats, half the memory traffic of 16-bit RGBA; the
//    canvas itself is no longer multisampled) and only the colour is resolved, not the depth
//  - bloom + tone mapping + colour space + speed blur + sun rays + grade are ONE full-resolution pass instead of three
//    (four with the bloom blend); everything else runs at half resolution or below
//  - sun rays are marched at quarter resolution (1/16 of the pixels) from a mask made at full detail; the speed-blur taps
//    read a half-resolution copy
//  - the scene target can be smaller than the canvas (adaptive resolution, see adapt()); the final pass scales it up
// The bloom maths is the UnrealBloomPass recipe (5 Gaussian levels, radius 0.5, threshold 1.6), so it looks the same.
const VS = 'precision highp float; attribute vec3 position; varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const HEAD = 'precision highp float; varying vec2 vUv;\n';
const TONE = '#include <tonemapping_pars_fragment>\n#include <colorspace_pars_fragment>\nvec3 toDisplay(vec3 c){ return sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.0)).rgb; }\n';
// half-resolution copy of the scene (rgb) + the sun-ray mask (a): how far each pixel is above the "bright sky" level on screen
const HALF_FS = HEAD + 'uniform sampler2D tScene; uniform vec2 uTexel; uniform float uRays;\n' + TONE + `
  void main(){
    if (uRays > 0.002) {
      vec3 a = texture2D(tScene, vUv + uTexel * vec2(-0.5, -0.5)).rgb, b = texture2D(tScene, vUv + uTexel * vec2(0.5, -0.5)).rgb;
      vec3 c = texture2D(tScene, vUv + uTexel * vec2(-0.5, 0.5)).rgb, d = texture2D(tScene, vUv + uTexel * vec2(0.5, 0.5)).rgb;
      const vec3 L = vec3(0.3, 0.5, 0.2);
      float m = max(dot(toDisplay(a), L) - 0.82, 0.0) + max(dot(toDisplay(b), L) - 0.82, 0.0) + max(dot(toDisplay(c), L) - 0.82, 0.0) + max(dot(toDisplay(d), L) - 0.82, 0.0);
      gl_FragColor = vec4((a + b + c + d) * 0.25, m * 0.25);
    } else gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 0.0);
  }`;
// separable Gaussian (sigma = KERNEL_RADIUS texels of the target, like UnrealBloomPass); the first level also applies the threshold
const BLUR_FS = HEAD + `uniform sampler2D tMap; uniform vec2 uDir; uniform float uThreshold;
  float pdf(float x, float s){ return 0.39894 * exp(-0.5 * x * x / (s * s)) / s; }
  vec3 tap(vec2 uv){
    vec3 c = texture2D(tMap, uv).rgb;
    #ifdef THRESHOLD
      c *= smoothstep(uThreshold, uThreshold + 0.01, dot(c, vec3(0.299, 0.587, 0.114)));
    #endif
    return c;
  }
  void main(){
    float s = float(KERNEL_RADIUS), ws = pdf(0.0, s);
    vec3 sum = tap(vUv) * ws;
    for (int i = 1; i < KERNEL_RADIUS; i++) { float x = float(i), w = pdf(x, s); sum += (tap(vUv + uDir * x) + tap(vUv - uDir * x)) * w; ws += 2.0 * w; }
    gl_FragColor = vec4(sum / ws, 1.0);
  }`;
// light shafts: march toward the sun through the mask, at quarter resolution
const RAYS_FS = HEAD + `uniform sampler2D tHalf; uniform vec2 uSun;
  void main(){
    vec2 d = (uSun - vUv) / float(RAY_TAPS);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec2 p = vUv + d * jit; float acc = 0.0, w = 1.0;
    for (int i = 0; i < RAY_TAPS; i++) { acc += texture2D(tHalf, p).a * w; w *= 0.94; p += d; }
    gl_FragColor = vec4(acc / float(RAY_TAPS) * 5.0);
  }`;
const FINAL_FS = HEAD + `uniform sampler2D tScene, tHalf, tRays, tB0, tB1, tB2, tB3, tB4;
  uniform float uTime, uBlur, uVignette, uGrain, uContrast, uSat, uTone, uRays, uBloom; uniform vec2 uSun; uniform vec3 uSunCol;
  ` + TONE + `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
  void main(){
    vec3 col = texture2D(tScene, vUv).rgb;
    #ifdef FULL
      vec2 c = vUv - 0.5;
      float r = length(c * vec2(1.25, 1.0));
      if (uBlur > 0.002) {
        float edge = smoothstep(0.12, 0.75, r);
        vec3 acc = col; float ws = 1.0;
        for (int i = 1; i <= BLUR_TAPS; i++) {
          float t = float(i) / float(BLUR_TAPS);
          float w = 1.0 - t * 0.75;
          acc += texture2D(tHalf, vUv - c * uBlur * t * edge).rgb * w; ws += w;
        }
        col = mix(col, acc / ws, smoothstep(0.0, 0.02, edge * uBlur));
      }
      col += (texture2D(tB0, vUv).rgb + texture2D(tB1, vUv).rgb + texture2D(tB2, vUv).rgb + texture2D(tB3, vUv).rgb + texture2D(tB4, vUv).rgb) * uBloom;
    #endif
    col = toDisplay(col);
    #ifdef FULL
      if (uRays > 0.002) {
        float fall = 1.0 - smoothstep(0.0, 0.85, length((vUv - uSun) * vec2(1.6, 1.0)));
        col += uSunCol * (texture2D(tRays, vUv).r * 0.2) * uRays * 2.0 * fall;
      }
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = (col - 0.5) * uContrast + 0.5;
      col = mix(vec3(lum), col, uSat);
      col += (vec3(-0.010, 0.002, 0.016) * (1.0 - lum) + vec3(0.022, 0.010, -0.022) * lum) * uTone;
      col *= 1.0 - uVignette * smoothstep(0.30, 0.95, r);
      col += (hash(vUv * 1000.0) - 0.5) * uGrain;
    #endif
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }`;

function createPostNew(renderer, scene, camera) {
  const api = { composer: null, enabled: true, quality: 'medium', grade: null, bloom: null, size: [innerWidth, innerHeight], pr: 1, scale: 1, hdr: 'rgba16f' };
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(tri, null); quad.frustumCulled = false;
  const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = (fs, uniforms, defines) => new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
  const exposure = { value: renderer.toneMappingExposure };
  const KR = [3, 5, 7, 9, 11];
  const U = {
    tScene: { value: null }, tHalf: { value: null }, tRays: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tB4: { value: null },
    uTime: { value: 0 }, uBlur: { value: 0 }, uVignette: { value: 0.32 }, uGrain: { value: 0.018 }, uContrast: { value: 1.13 }, uSat: { value: 1.06 }, uTone: { value: 1.0 },
    uRays: { value: 0 }, uBloom: { value: 0.1 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) }, toneMappingExposure: exposure,
  };
  api.grade = { uniforms: U }; // (same handle the old chain exposed)
  const halfMat = mat(HALF_FS, { tScene: U.tScene, uTexel: { value: new THREE.Vector2() }, uRays: U.uRays, toneMappingExposure: exposure });
  const blurMats = KR.map((k, i) => mat(BLUR_FS, { tMap: { value: null }, uDir: { value: new THREE.Vector2() }, uThreshold: { value: 1.6 } }, i === 0 ? { KERNEL_RADIUS: k, THRESHOLD: 1 } : { KERNEL_RADIUS: k }));
  let raysMat = null, finalMat = null; const finalLow = mat(FINAL_FS, U, {}), variants = {};
  let sceneRT = null, halfRT = null, raysRT = null; const H = [], V = [];
  let W = 1, Hh = 1, curW = 0, curH = 0;

  // packed 11/11/10-bit float colour: is it something this GPU can render into (multisampled)? If not, 16-bit RGBA as before.
  let hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat };
  if (FLAGS.hdr11) {
    try {
      const t = new THREE.WebGLRenderTarget(8, 8, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, samples: 2 });
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(t);
      const gl = renderer.getContext();
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError();
      renderer.setRenderTarget(prev); t.dispose();
      if (ok) { hdr = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }; api.hdr = 'r11g11b10f'; }
    } catch (e) { /* keep 16-bit */ }
  }
  const rtOpts = (extra) => Object.assign({ type: hdr.type, format: hdr.format, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, extra);

  function freeTargets() {
    for (const t of [sceneRT, halfRT, raysRT, ...H, ...V]) if (t) t.dispose();
    sceneRT = halfRT = raysRT = null; H.length = 0; V.length = 0;
  }
  function allocTargets(w, h) {
    freeTargets();
    curW = w; curH = h;
    const q = api.quality, msaa = q === 'low' || q === 'high' || q === 'ultra' ? 4 : 2;
    sceneRT = new THREE.WebGLRenderTarget(w, h, rtOpts({ depthBuffer: true, samples: msaa }));
    sceneRT.resolveDepthBuffer = false; sceneRT.resolveStencilBuffer = false; // only the colour is needed afterwards
    U.tScene.value = sceneRT.texture;
    if (q === 'low') return;
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
    halfRT = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    halfMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    raysRT = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    for (let i = 0; i < 5; i++) {
      const lw = Math.max(1, w >> (i + 1)), lh = Math.max(1, h >> (i + 1));
      H.push(new THREE.WebGLRenderTarget(lw, lh, rtOpts())); V.push(new THREE.WebGLRenderTarget(lw, lh, rtOpts()));
    }
    U.tHalf.value = halfRT.texture; U.tRays.value = raysRT.texture;
    for (let i = 0; i < 5; i++) U['tB' + i].value = V[i].texture;
  }
  function targetSize() { return [Math.max(16, Math.round(W * api.scale / 2) * 2), Math.max(16, Math.round(Hh * api.scale / 2) * 2)]; }

  function build(quality, pr) {
    api.quality = quality; api.pr = pr;
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight);
    W = Math.floor(innerWidth * pr); Hh = Math.floor(innerHeight * pr);
    const hi = quality === 'high' || quality === 'ultra';
    U.uBloom.value = (hi ? 0.2 : 0.16) * 0.6; // strength x the level weight UnrealBloomPass ends up with at radius 0.5
    const rt = quality === 'ultra' ? 32 : hi ? 28 : 16, bt = hi ? 10 : 6; // (made once per variant: a window resize must not recompile shaders)
    if (!variants['r' + rt]) variants['r' + rt] = mat(RAYS_FS, { tHalf: U.tHalf, uSun: U.uSun }, { RAY_TAPS: rt });
    if (!variants['f' + bt]) variants['f' + bt] = mat(FINAL_FS, U, { FULL: 1, BLUR_TAPS: bt });
    raysMat = variants['r' + rt]; finalMat = variants['f' + bt];
    const [w, h] = targetSize();
    allocTargets(w, h);
    dr.acc = 0; dr.n = 0; dr.hold = 2;
  }

  // ---- adaptive resolution: the scene target shrinks (never the canvas, so the HUD stays sharp) while the frame rate is under
  // the floor (?fps=, default 30) and grows back in small steps when there is room. Steps are a few percent, so no visible jump.
  const dr = { acc: 0, n: 0, hold: 2, wait: 4, probing: false, worst: 0 };
  api.adaptive = FLAGS.dres;
  api.adapt = (dt) => {
    if (!api.adaptive) return;
    if (dt > 0.25) { dr.acc = 0; dr.n = 0; return; } // (tab was in the background, or a long stall: not a measurement)
    if (dr.hold > 0) { dr.hold -= dt; dr.acc = 0; dr.n = 0; return; }
    dr.acc += dt; dr.n++;
    if (dr.acc < 0.6) return;
    const fps = dr.n / dr.acc, T = FLAGS.fps;
    dr.acc = 0; dr.n = 0;
    let s = api.scale;
    if (fps < T * 0.92) {
      if (dr.probing) dr.wait = Math.min(45, dr.wait * 2); // the last step up did not hold: take it back and wait longer before the next try
      dr.probing = false;
      if (s > FLAGS.minRes) { s = Math.max(FLAGS.minRes, s * Math.max(0.86, Math.min(0.97, Math.sqrt(fps / T)))); dr.hold = 0.8; dr.cool = dr.wait; }
    } else {
      if (dr.probing) { dr.probing = false; dr.wait = Math.max(4, dr.wait * 0.6); }
      dr.cool = (dr.cool || 0) - 0.6;
      if (s < 1 && dr.cool <= 0 && fps > T * 1.02) { s = Math.min(1, s * 1.06); dr.probing = true; dr.hold = 0.8; dr.cool = 1.2; }
    }
    if (s !== api.scale) api.setScale(s);
  };
  api.setScale = (s) => {
    api.scale = Math.min(1, Math.max(0.3, s));
    const [w, h] = targetSize();
    if (w !== curW || h !== curH) allocTargets(w, h);
  };

  const sv = new THREE.Vector3(), fw = new THREE.Vector3();
  api.setSun = (dir, color, strength) => {
    camera.getWorldDirection(fw);
    const facing = fw.dot(dir);
    sv.copy(camera.position).addScaledVector(dir, 1000).project(camera);
    const on = facing > 0.05 ? strength * Math.min(1, (facing - 0.05) * 3) : 0;
    U.uSun.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5);
    U.uRays.value = on;
    U.uSunCol.value.copy(color);
  };
  api.setQuality = build;
  api.resize = () => build(api.quality, api.pr);
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, qcam); };
  api.render = (dt, speed01) => {
    exposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(sceneRT);
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false; // the passes below cover every pixel
    if (api.quality === 'low') { draw(finalLow, null); renderer.autoClear = true; return; }
    U.uTime.value = (U.uTime.value + dt) % 100;
    U.uBlur.value = speed01 * 0.075;
    draw(halfMat, halfRT);
    let src = halfRT;
    for (let i = 0; i < 5; i++) {
      const m = blurMats[i];
      m.uniforms.tMap.value = src.texture; m.uniforms.uDir.value.set(1 / H[i].width, 0); draw(m, H[i]);
      m.uniforms.tMap.value = H[i].texture; m.uniforms.uDir.value.set(0, 1 / H[i].height); draw(m, V[i]);
      src = V[i];
    }
    if (U.uRays.value > 0.002) draw(raysMat, raysRT);
    draw(finalMat, null);
    renderer.autoClear = true;
  };
  return api;
}

export function createPost(renderer, scene, camera) { return FLAGS.post ? createPostNew(renderer, scene, camera) : createPostOld(renderer, scene, camera); }

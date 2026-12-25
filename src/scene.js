// Everything you look at except the car: streamed terrain chunks, road ribbon, forests,
// villages, telegraph poles, sky, sun, fog and day/night.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Mesher, lin } from './mesher.js';
import { SURF } from './world.js';
import { hash2 } from './noise.js';
import { createFoliage, foliageFill } from './foliage.js';
import { createHouses } from './houses.js';
import { makeDetailTexture, makeRoadTextures, makeStoneTextures, makeGrassTexture, ROAD_TILE, ROAD_WIDTH_FACTOR } from './textures.js';
import { FLAGS, MIRROR_LAYER } from './flags.js';
import { createPlaces } from './places.js';
import { splitByGrid } from './mesher.js';
import { roadEvo } from './roadevo.js';

// haze that stays clear in the mid distance and builds up towards the horizon
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );', 'float fogFactor = pow( smoothstep( fogNear, fogFar, vFogDepth ), 1.55 );');

const CS = 256; // chunk size in metres
const SEGS = [64, 32, 16, 8]; // grid segments per chunk for each level of detail
const LOD_DIST = [1.2, 2.4, 4.2]; // chunk distances where the level of detail drops

export const QUALITY = {
  low: { drawDist: 700, treeDist: 220, grassDist: 0, shadows: false, treeShadows: false, pixelRatio: 1, shadowSize: 1024 },
  medium: { drawDist: 1100, treeDist: 380, grassDist: 40, shadows: true, treeShadows: false, pixelRatio: 1, shadowSize: 2048 },
  high: { drawDist: 1600, treeDist: 600, grassDist: 70, shadows: true, treeShadows: true, pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5), shadowSize: 2048 },
  // no compromises: far forests at full detail, thick grass, 4k shadows over a wide area, native resolution
  ultra: { drawDist: 2600, treeDist: 1100, grassDist: 120, shadows: true, treeShadows: true, pixelRatio: Math.min(window.devicePixelRatio || 1, 2), shadowSize: 4096, grassDensity: 1.6, shadowRange: 95 },
};

// New trees: lod0 = where the full-detail instanced trees dissolve into billboards, dist = how far the forest is drawn.
// Full detail now reaches further than it did (there is no thinner mid level any more), and so does the forest itself, because a
// distant tree costs two triangles; the vertex load is still a quarter to a third lower than before on every preset.
// lodM, lod0M (step 34, rally tree models only): where the full model hands over to its lighter copy (a fifth of the leaf cards),
// and where that one dissolves into the billboard (a little nearer than for the old trees: a model tree has more triangles).
// imp (step 122, tree models only): [pictures of each tree round the half circle, pixels a picture, strips in the billboard's outline].
const TREES = {
  low: { lod0: 64, dist: 300, lodM: 16, lod0M: 52, imp: [2, 192, 2] },
  medium: { lod0: 100, dist: 520, lodM: 30, lod0M: 86, imp: [4, 192, 3] },
  high: { lod0: 128, dist: 800, lodM: 48, lod0M: 116, imp: [6, 192, 3] },
  ultra: { lod0: 230, dist: 1300, lodM: 90, lod0M: 210, imp: [8, 192, 3] },
};

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------- shader injection: world-space detail so surfaces never look like flat colour ----------
const GROUND_DETAIL = `{
  vec2 p = vWPos.xz;
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p + vec2(37.2, -11.7);
  float dist = length(vViewPosition);
  float nearF = 1.0 - smoothstep(18.0, 150.0, dist);
  float midF = 1.0 - smoothstep(90.0, 520.0, dist);
  // every layer is sampled twice at different scales and angles so no tile repeat shows up as a grid
  vec3 a = texture2D(detailMap, p * 0.31).rgb * 0.55 + texture2D(detailMap, q * 0.173 + vec2(0.41, 0.13)).rgb * 0.45;
  vec3 b = texture2D(detailMap, p * 0.047 + vec2(0.31, 0.77)).rgb * 0.55 + texture2D(detailMap, q * 0.029 + vec2(0.7, 0.2)).rgb * 0.45;
  vec3 g1 = texture2D(grassMap, p * 0.72).rgb * 0.58 + texture2D(grassMap, q * 0.47 + vec2(0.23, 0.61)).rgb * 0.42;
  vec3 g2 = texture2D(grassMap, p * 0.13 + vec2(0.37, 0.11)).rgb * 0.5 + texture2D(grassMap, q * 0.085).rgb * 0.5;
  float v = (0.74 + 0.52 * a.r) * (0.8 + 0.4 * b.g);
  vec3 blade = mix(vec3(1.0), g1 * 2.0, 0.85 * nearF) * mix(vec3(1.0), g2 * 2.0, 0.5 * midF);
  float rows = 0.5 + 0.5 * sin(dot(p, vec2(0.9, 0.43)) * 3.1 + b.r * 2.0);
  float fieldRows = mix(1.0, 0.8 + 0.3 * rows, vMask.x * nearF);
  diffuseColor.rgb *= v * blade * fieldRows;
  // forest floor: needle litter, moss and bare patches
  float moss = smoothstep(0.38, 0.62, b.g * 0.6 + a.g * 0.4);
  vec3 floorCol = mix(vec3(0.20, 0.135, 0.075), vec3(0.075, 0.15, 0.05), moss) * (0.55 + 0.9 * g1.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, floorCol, vMask.y * 0.62);
}`;
// (step 121) a town's ground (stage pavedStyle 'street'): vMask.x 2 = asphalt pavement, 3 = stone paving, instead of the grass blades it used to get there
const PAVE_DETAIL = `{
  float pv = smoothstep(1.15, 1.7, vMask.x), st = smoothstep(2.2, 2.7, vMask.x);
  if (pv > 0.001) {
    vec2 p = vWPos.xz; float a = texture2D(detailMap, p * 0.31).r, b = texture2D(detailMap, p * 0.047).g, d = length(vViewPosition);
    vec3 c = vColor.rgb * (0.8 + 0.4 * b) * (0.88 + 0.24 * a);
    vec2 q = vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34) / vec2(0.42, 0.21); q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 f = min(fract(q), 1.0 - fract(q)) * vec2(0.42, 0.21), w = fwidth(p) + 0.004; vec2 id = floor(q);
    float jt = 1.0 - smoothstep(0.004, 0.012 + w.x + w.y, min(f.x, f.y)), nr = 1.0 - smoothstep(14.0, 42.0, d);
    c *= 1.0 + st * nr * (0.2 * (fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5) - 0.5) - 0.4 * jt);
    diffuseColor.rgb = mix(diffuseColor.rgb, c, pv);
  }
}`;
const ROAD_DETAIL = `{
  vec2 p = vWPos.xz;
  float b = texture2D(detailMap, p * 0.047 + vec2(0.31, 0.77)).g;
  float a = texture2D(detailMap, p * 0.31).r;
  diffuseColor.rgb *= (0.82 + 0.36 * b) * (0.92 + 0.16 * a);
  // puddles gather where the road dips: broad blotches, flat and mirror-like (step 75: real water: a flat surface over the bumps, dark,
  // a damp rim round it, rings when it rains; main.js splashes through the same blotches: scene.puddleAt)
  float pn = texture2D(detailMap, p * 0.085 + vec2(0.13, 0.58)).g * 0.55 + texture2D(detailMap, p * 0.19 + vec2(0.7, 0.3)).r * 0.45;
  float pLo = 0.71 - 0.07 * uWet; // (more and bigger puddles the wetter it is: ~6 % of the road in light rain, ~13 % in a downpour)
  pudK = smoothstep(pLo, pLo + 0.06, pn) * min(1.0, uWet * 1.5);
  float pudE = smoothstep(pLo - 0.05, pLo + 0.01, pn) * uWet;
  // (step 76) ROAD EVOLUTION (roadevo.js): vEvo = (the line's lateral offset m, asphalt corner cut signed 0..1, dirt carried out of gravel
  // 0..1, 1 on the stage road); uRE = (ruts, dirt, the dried line, wet ruts) by your place in the start order
  float lat = (vRuv.x - 0.5) * 2.0 * uHWR, adl = abs(lat - vEvo.x), ev = vEvo.w;
  float tr = exp(-pow((adl - 0.78) / 0.3, 2.0)) * (0.75 + 0.5 * texture2D(detailMap, vec2(lat * 1.3, vRuv.y * 0.21)).g);
  float rut = uRE.x * ev;
  evoTr = rut * tr;
  wLoc = uWet * (1.0 - uRE.z * ev * (1.0 - smoothstep(0.9, 1.6, adl)));
  if (uTarmac < 0.5) { // gravel / dirt / mud: two packed tracks, the loose stones pushed between and outside them; in the wet, water in the ruts
    float marb = smoothstep(1.15, 1.6, adl) * (1.0 - smoothstep(2.3, 3.1, adl)) + 0.5 * (1.0 - smoothstep(0.25, 0.5, adl));
    diffuseColor.rgb *= (1.0 - 0.3 * min(evoTr, 1.0)) * (1.0 + 0.15 * rut * marb * (1.0 - uWet));
    pudK = max(pudK, evoTr * smoothstep(0.3, 0.62, texture2D(detailMap, vec2(lat * 0.7 + 0.37, vRuv.y * 0.09)).r) * uWet * uRE.w * 0.95);
    evoFlat = 0.75 * min(evoTr, 1.0);
  } else { // asphalt: rubber on the line; dirt on the inside of cut corners and in the wheel tracks after a gravel section
    diffuseColor.rgb *= 1.0 - 0.06 * evoTr;
    float sg = vEvo.y >= 0.0 ? 1.0 : -1.0, ei = uHW - lat * sg;
    float st1 = texture2D(detailMap, vec2(lat * 0.8, vRuv.y * 0.05)).r, st2 = texture2D(detailMap, vec2(lat * 2.1 + 0.3, vRuv.y * 0.13)).g;
    float cm = abs(vEvo.y) * (1.0 - smoothstep(0.2, 1.8, ei + (st1 - 0.5) * 1.6));
    float tw = exp(-pow((adl - 0.78) / 0.45, 2.0));
    evoDirt = clamp(cm + vEvo.z * (0.35 + 0.65 * tw) * smoothstep(0.25, 0.7, st2 + 0.15), 0.0, 1.0) * uRE.y * ev;
    vec3 dc = mix(vec3(0.2, 0.15, 0.1), vec3(0.1, 0.075, 0.05), uWet) * (0.8 + 0.4 * a);
    diffuseColor.rgb = mix(diffuseColor.rgb, dc, evoDirt * (0.55 + 0.35 * st1));
  }
  diffuseColor.rgb *= (1.0 - 0.3 * pudK) * (1.0 - 0.1 * pudE);
}`;
const PROP_DETAIL = `{
  vec3 fn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
  vec3 w = pow(abs(fn), vec3(4.0)); w /= (w.x + w.y + w.z);
  float t = texture2D(detailMap, vWPos.zy * 0.8).r * w.x + texture2D(detailMap, vWPos.xz * 0.8).r * w.y + texture2D(detailMap, vWPos.xy * 0.8).r * w.z;
  float t2 = texture2D(detailMap, vWPos.zy * 0.11).g * w.x + texture2D(detailMap, vWPos.xz * 0.11).g * w.y + texture2D(detailMap, vWPos.xy * 0.11).g * w.z;
  diffuseColor.rgb *= (0.72 + 0.56 * t) * (0.86 + 0.28 * t2);
}`;
const grassTex = makeGrassTexture();
const wetU = { value: 0 };
// (step 75) rain falling now (puddle rings), the clock; (step 76) the road's evolution (uRE: ruts, dirt on asphalt, the dried line, wet ruts)
const roadHW = { value: 2.7 }, roadHWR = { value: 3.1 }; // (the stage road's half width, and its ribbon's: set in createScene)
const rainU = { value: 0 }, timeU = { value: 0 }, evoU = { value: new THREE.Vector4(0, 0, 0, 0) };
// rings of raindrops on a puddle: the slope of the little waves (world x, z)
const RIPPLE = `vec2 rainRipple(vec2 p, float t) {
  vec2 acc = vec2(0.0);
  for (int L = 0; L < 2; L++) {
    vec2 q = p * (L == 0 ? 2.2 : 3.6) + float(L) * 17.3, c0 = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = c0 + vec2(float(i), float(j));
      vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
      float ph = fract(t * (0.8 + 0.4 * h.y) + h.x);
      vec2 d = q - c - 0.2 - 0.6 * h.yx; float r = length(d), x = r - ph * 0.9;
      acc += d / max(r, 1e-3) * sin(x * 34.0) * exp(-x * x * 90.0) * (1.0 - ph) * (1.0 - ph);
    }
  }
  return acc * 0.4;
}`;
const snowU = { value: new THREE.Vector2(1, 1) }; // (28 Nov) how much snow lies on the land (x) and on the road (y): winter's frozen / slush stages have less
// SNOW (16 Nov): the weather is picked once at load, so the snow lines are put into the ground / road / prop shaders only when it snows
// (main.js calls setSnowShaders(true) before the scene is made): the other weathers compile the very same shaders as before.
let SNOW = false;
export function setSnowShaders(v) { SNOW = !!v; }
const SNOW_CODE = {
  ground: `{ vec3 fnS = normalize(cross(dFdx(vWPos), dFdy(vWPos))); float nS = texture2D(detailMap, vWPos.xz * 0.31).r, nL = texture2D(detailMap, vWPos.xz * 0.04 + vec2(0.2, 0.6)).g;
    float cov = smoothstep(0.42, 0.78, fnS.y) * (0.86 + 0.14 * nL) * clamp((nL - (1.0 - uSnow.x)) * 4.0 + 0.5, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.91, 0.96) * (0.92 + 0.1 * nS), cov); }`,
  road: `{ float nR = texture2D(detailMap, vWPos.xz * 0.11 + vec2(0.3, 0.1)).g, nR2 = texture2D(detailMap, vWPos.xz * 0.9).r;
    float cvr = (smoothstep(0.46, 0.64, nR) * 0.6 + 0.1 * nR2) * uSnow.y * (1.0 - 0.6 * evoTr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.87, 0.92), cvr); }`,
  prop: `{ vec3 fnP = normalize(cross(dFdx(vWPos), dFdy(vWPos))); float cvp = smoothstep(0.62, 0.92, fnP.y) * uSnow.x; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.96), cvp * 0.85); }`,
};
function injectDetail(mat, tex, kind, code, tarmac) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detailMap = { value: tex };
    sh.uniforms.uWet = wetU; if (SNOW) sh.uniforms.uSnow = snowU;
    const ground = kind === 'ground', road = kind === 'road';
    if (ground) sh.uniforms.grassMap = { value: grassTex };
    if (road) Object.assign(sh.uniforms, { uRain: rainU, uTime: timeU, uRE: evoU, uHW: roadHW, uHWR: roadHWR, uTarmac: { value: tarmac ? 1 : 0 } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;' + (ground ? '\nattribute vec3 aMask; varying vec3 vMask;' : '') + (road ? '\nattribute vec4 aEvo; varying vec4 vEvo; varying vec2 vRuv;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;' + (ground ? '\nvMask = aMask;' : '') + (road ? '\nvEvo = aEvo; vRuv = uv;' : ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform sampler2D detailMap; uniform float uWet; float pudK, wLoc, evoTr, evoFlat, evoDirt;' + (SNOW ? '\nuniform vec2 uSnow;' : '') + (ground ? '\nuniform sampler2D grassMap; varying vec3 vMask;' : '')
        + (road ? '\nuniform float uRain, uTime, uHW, uHWR, uTarmac; uniform vec4 uRE; varying vec4 vEvo; varying vec2 vRuv;\n' + RIPPLE : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\npudK = 0.0; wLoc = uWet; evoTr = 0.0; evoFlat = 0.0; evoDirt = 0.0;\n' + code + (SNOW ? SNOW_CODE[kind] || '' : '') + '\ndiffuseColor.rgb *= 1.0 - wLoc * ' + (road ? '(0.2 + 0.24 * uTarmac)' : ground ? '0.24' : '0.14') + ';')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, wLoc * 0.75); roughnessFactor = mix(roughnessFactor, 0.94, evoDirt * (1.0 - wLoc)); roughnessFactor = mix(roughnessFactor, ' + (road ? '0.02' : '0.035') + ', pudK);');
    if (road) sh.fragmentShader = sh.fragmentShader // (step 75) the water lies flat over the road's bumps; rings when it rains. (76) the packed tracks are smoother
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 nGeo = normal;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectSpecular )\n#ifdef USE_FOG\nradiance = mix(radiance, max(radiance, fogColor * 1.15), max(pudK, 0.75 * wLoc)); // (low over the water: it mirrors the bright haze at the horizon; a wet road a little of it)\n#endif\n#endif')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float fl = max(pudK, evoFlat); if (fl > 0.001) normal = normalize(mix(normal, nGeo, fl));\n  if (uRain > 0.01 && pudK > 0.02) { vec2 rp = rainRipple(vWPos.xz, uTime); normal = normalize(normal + (viewMatrix * vec4(rp.x, 0.0, rp.y, 0.0)).xyz * pudK * uRain); } }');
  };
  mat.customProgramCacheKey = () => 'detail-' + kind + (SNOW ? '-snow' : '') + (kind === 'road' ? '-75' : '');
}

export function createScene(world, renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 2000);
  let Q = QUALITY.medium;
  let qualityName = 'medium';

  // ---------- lights and sky ----------
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b6a4a, 0.4);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffffff, 0.3); // sky fill so shaded ground, road and walls never fall to black
  scene.add(ambient);
  let houseFx = null; // village buildings (assigned once the world props are built)
  const housePieces = []; // [mesh, [x0, z0, x1, z1], 1 = full / 2 = plain] of a map-data stage's building pieces, switched by distance in update()
  const HOUSE_LOD_D = 200; // (m) past this the trim boards, porches, firewood... are under a pixel or two: the plain copy is drawn
  const sun = new THREE.DirectionalLight(0xfff2d8, 3.2);
  sun.castShadow = true;
  sun.shadow.camera.left = -55; sun.shadow.camera.right = 55; sun.shadow.camera.top = 55; sun.shadow.camera.bottom = -55;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 300;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(sun); scene.add(sun.target);
  const fog = new THREE.Fog(0xbcd4ea, 200, 1000);
  scene.fog = fog;
  // what the rear-view mirror shows as well (land, roads, water, buildings, props, places, sky; never grass, wires, rain or near-tree detail)
  const inMirror = (o) => { o.traverse((n) => { if (!n.isLine) n.layers.enable(MIRROR_LAYER); }); return o; };


  // ---------- rain streaks: a box of falling lines that follows the camera, animated entirely in the shader ----------
  const rain = (() => {
    const N = 2600, P = new Float32Array(N * 2 * 3), E = new Float32Array(N * 2), S = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const a = Math.random(), b = Math.random(), c = Math.random(), sd = Math.random();
      for (let k = 0; k < 2; k++) { P.set([a, b, c], (i * 2 + k) * 3); E[i * 2 + k] = k; S[i * 2 + k] = sd; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    g.setAttribute('aP', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(E, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(S, 1));
    const uni = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWet: wetU, uLight: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute vec3 aP; attribute float aEnd; attribute float aSeed; uniform float uTime; uniform vec3 uCam; uniform float uWet; varying float vA;
        void main() {
          vec3 box = vec3(36.0, 24.0, 36.0);
          vec3 p = aP * box; p.y -= uTime * (15.0 + aSeed * 7.0);
          vec3 q = mod(p - uCam + vec3(0.0, 8.0, 0.0), box) - vec3(box.x * 0.5, 8.0, box.z * 0.5);
          vec3 w = uCam + q + aEnd * vec3(0.9, 2.6, 0.2) * (0.55 + aSeed * 0.35);
          vA = (1.0 - smoothstep(9.0, 20.0, length(q))) * (0.45 + 0.55 * aSeed) * smoothstep(0.1, 0.5, uWet);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: 'uniform float uLight; varying float vA; void main() { gl_FragColor = vec4(vec3(0.74, 0.79, 0.86) * uLight, vA * 0.3); }',
    });
    const l = new THREE.LineSegments(g, m);
    l.frustumCulled = false; l.renderOrder = 5; l.visible = false;
    scene.add(l);
    return { mesh: l, uni };
  })();

  // ---------- snow: flakes falling slowly in a box that follows the camera, animated in the shader (only drawn when it snows) ----------
  const snowFall = (() => {
    const N = 2600, P = new Float32Array(N * 3), S = new Float32Array(N);
    for (let i = 0; i < N; i++) { P.set([Math.random(), Math.random(), Math.random()], i * 3); S[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aP', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(S, 1));
    const uni = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uPx: { value: 540 }, uLight: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute vec3 aP; attribute float aSeed; uniform float uTime, uPx; uniform vec3 uCam; varying float vA;
        void main() {
          vec3 box = vec3(44.0, 26.0, 44.0);
          vec3 p = aP * box; p.y -= uTime * (1.0 + aSeed * 1.3); p.x += sin(uTime * 0.7 + aSeed * 40.0) * 0.7; p.z += cos(uTime * 0.6 + aSeed * 31.0) * 0.7;
          vec3 q = mod(p - uCam + vec3(0.0, 8.0, 0.0), box) - vec3(box.x * 0.5, 8.0, box.z * 0.5);
          vec4 mv = viewMatrix * vec4(uCam + q, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uPx * (0.02 + aSeed * 0.016) / max(0.5, -mv.z), 2.2, 12.0);
          vA = (1.0 - smoothstep(14.0, 24.0, length(q))) * (0.5 + 0.5 * aSeed);
        }`,
      fragmentShader: 'uniform float uLight; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(0.94, 0.96, 1.0) * uLight, vA * smoothstep(0.5, 0.1, d) * 1.0); }',
    });
    const pt = new THREE.Points(g, m);
    pt.frustumCulled = false; pt.renderOrder = 5; pt.visible = false;
    scene.add(pt);
    return { mesh: pt, uni };
  })();

  // physically based sky with clouds; it also lights the scene (reflections, ambient) and sets the fog colour
  const sky = new Sky();
  // The sky sits exactly on the far plane. Drawn after the land instead of before it, its costly shader (atmosphere + cloud noise) only
  // runs on the pixels where sky is actually seen, typically well under half the screen.
  sky.scale.setScalar(2000); sky.frustumCulled = false; sky.renderOrder = FLAGS.sky ? 3 : -10;
  scene.add(inMirror(sky));
  const su = sky.material.uniforms;
  // the stock sky shader outputs radiance several times above 1; scale it into the range our exposure expects
  su.skyScale = { value: 0.22 }; su.uOver = { value: 0 }; su.uNight = { value: 0 };
  sky.material.onBeforeCompile = (sh) => {
    sh.uniforms.skyScale = su.skyScale; sh.uniforms.uOver = su.uOver; sh.uniforms.uNight = su.uNight;
    sh.fragmentShader = 'uniform float skyScale; uniform float uOver; uniform float uNight;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'vec3 skyC = texColor * skyScale; float skyL = dot(skyC, vec3(0.3, 0.55, 0.15)); skyC = mix(skyC, vec3(0.86, 0.9, 0.96) * min(skyL * 0.9 + 0.12 * (1.0 - uNight), 1.4), uOver); if (uNight > 0.0) { float up = pow(clamp(1.0 - direction.y, 0.0, 1.0), 4.0); skyC += uNight * mix(mix(vec3(0.0035, 0.0065, 0.017), vec3(0.021, 0.031, 0.05), up), mix(vec3(0.005, 0.006, 0.009), vec3(0.017, 0.019, 0.023), up), uOver); } gl_FragColor = vec4( min( skyC, vec3( 3.2 ) ), 1.0 );');
  };
  su.turbidity.value = 1.7; su.rayleigh.value = 2.3; su.mieCoefficient.value = 0.0012; su.mieDirectionalG.value = 0.86;
  su.cloudCoverage.value = 0.45; su.cloudDensity.value = 0.55; su.cloudScale.value = 0.00022;
  const skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(sky.geometry, sky.material));
  // a ground disc below the horizon so reflections and ambient light from below are not black
  const envGroundMat = new THREE.MeshBasicMaterial({ color: 0x1c2410 });
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(1500, 24), envGroundMat);
  envGround.rotation.x = -Math.PI / 2; envGround.position.y = -3;
  skyScene.add(envGround);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null, envDirty = true, envTimer = 0;
  const probeRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType });
  const probeCam = new THREE.PerspectiveCamera(8, 1, 0.1, 5000);
  const probe = new Float32Array(16);
  function refreshEnvironment() {
    su.showSunDisc.value = 0;
    envGround.visible = true;
    envGroundMat.color.setRGB(0.115, 0.11, 0.085).multiplyScalar(0.12 + 0.88 * (1 - state.night));
    const rt = pmrem.fromScene(skyScene, 0, 1, 3000);
    if (envTarget) envTarget.dispose();
    envTarget = rt;
    scene.environment = rt.texture;
    // fog colour = the sky just above the horizon, away from the sun
    const sd = state.sunDir;
    const ax = -sd.z, az = sd.x, l = Math.hypot(ax, az) || 1;
    probeCam.position.set(0, 0, 0);
    probeCam.lookAt(ax / l, 0.05, az / l);
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(probeRT);
    renderer.render(skyScene, probeCam);
    renderer.readRenderTargetPixels(probeRT, 1, 1, 1, 1, probe);
    renderer.setRenderTarget(prevRT);
    envGround.visible = false;
    su.showSunDisc.value = ovNow > 0.35 ? 0 : 1;
    // aerial perspective: a little bluer and deeper than the bright horizon sky
    fog.color.setRGB(probe[0] * 0.82, probe[1] * 0.88, probe[2] * 0.97);
    state.horizon.copy(fog.color);
    envDirty = false;
  }
  // stars for the night
  const stars = (() => {
    const n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3); // (step 113, the stages: few bright stars, many faint ones)
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos.set([Math.cos(a) * r * 900, Math.abs(u) * 900 + 20, Math.sin(a) * r * 900], i * 3);
      const b = 0.1 + 0.9 * Math.pow(Math.random(), 5), w = Math.random() * 0.25; col.set([b * (1 - w), b * (1 - w * 0.5), b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (world.stage) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ color: 0xffffff, vertexColors: !!world.stage, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false; pts.renderOrder = -9;
    scene.add(pts);
    return pts;
  })();

  let starOp = 0, wet = 0, wetTarget = 0, lastEnvWet = 0, sunBase = 3, ambBase = 0.3, skyBase = 0.2;
  let slowDry = false; // (step 76: the rally game's road dries slowly once the rain stops: main.js setSlowDry)
  let mist = 0; // (29 Nov) morning mist of a stage: shorter, paler fog
  let over = 0, overTarget = 0, ovNow = 0, snowOn = false, weatherKind = 'sun', snowOver = 0.9, snowFallK = 1; // (16 Nov) cloud cover, how overcast it is now, snow, which weather
  const state = { hour: 14, night: 0, sunDir: new THREE.Vector3(), lightDir: new THREE.Vector3(0, 1, 0), horizon: new THREE.Color() };
  function setTimeOfDay(h) {
    state.hour = h;
    const alt = Math.sin(((h - 6) / 24) * Math.PI * 2);
    const el = Math.asin(Math.max(-1, Math.min(1, alt))) * 0.9;
    const az = (h / 24) * Math.PI * 2 + 0.6;
    state.sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
    su.sunPosition.value.copy(state.sunDir);
    const day = smooth((alt + 0.08) / 0.4);
    const dusk = Math.exp(-(((alt - 0.04) / 0.2) ** 2));
    const moon = Math.max(0, smooth(-alt / 0.25));
    state.night = 1 - day;
    skyBase = 0.235 - 0.1 * Math.max(0, Math.min(1, alt)); su.skyScale.value = skyBase * (1 - 0.3 * wet); // a high sun makes the Preetham sky far brighter than a low one
    state.lightDir.copy(alt > 0 ? state.sunDir : new THREE.Vector3(-state.sunDir.x, -state.sunDir.y, -state.sunDir.z));
    const warm = alt > 0 ? Math.max(dusk * 0.85, 0.75 * smooth((0.55 - alt) / 0.5)) : 0;
    sun.color.set(0xfff4e6).lerp(new THREE.Color(0xff9348), warm).lerp(new THREE.Color(0x8aa0d8), moon);
    sun.intensity = 3.2 * Math.max(0, smooth((alt + 0.01) / 0.28)) + 0.9 * moon; sunBase = sun.intensity;
    hemi.intensity = 0.22 + 0.14 * day;
    hemi.color.set(0x2b3a66).lerp(new THREE.Color(0xcfe3ff), day);
    hemi.groundColor.set(0x0e100c).lerp(new THREE.Color(0x6b6a4a), day);
    scene.environmentIntensity = 0.6 + 0.5 * day;
    ambient.color.copy(hemi.color); ambient.intensity = ambBase = 0.16 + 0.62 * day * (0.55 + 0.45 * Math.min(1, alt * 2.5));
    if (houseFx) houseFx.setNight(state.night);
    foliageFill.value.copy(hemi.color).multiplyScalar(0.08 + 0.4 * day * (0.55 + 0.45 * Math.min(1, alt * 2.5)));
    stars.material.opacity = starOp = Math.max(0, 1 - day * 1.6) * 0.9;
    su.uNight.value = world.stage ? smooth((state.night - 0.8) / 0.2) : 0; // (step 113) a night stage: a deep blue sky, darker than anything the lamps light; the cloud cover no longer glows grey
    envDirty = true;
  }

  // ---------- materials ----------
  const detailTex = makeDetailTexture();
  roadHW.value = world.halfW; roadHWR.value = world.halfW * ROAD_WIDTH_FACTOR;
  // (step 75) the puddles of the road shader (pudK) at a wetness w, 0..1: main.js splashes the wheels through them
  const DD = detailTex.image.data, DN = detailTex.image.width;
  const texel = (u, v, ch) => { // bilinear, repeating, like the GPU at full size
    const x = u * DN - 0.5, y = v * DN - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const X0 = ((x0 % DN) + DN) % DN, X1 = (X0 + 1) % DN, Y0 = ((y0 % DN) + DN) % DN, Y1 = (Y0 + 1) % DN;
    const t = (X, Y) => DD[(Y * DN + X) * 4 + ch];
    return ((t(X0, Y0) * (1 - fx) + t(X1, Y0) * fx) * (1 - fy) + (t(X0, Y1) * (1 - fx) + t(X1, Y1) * fx) * fy) / 255;
  };
  function puddleAt(x, z, w) { const pn = texel(x * 0.085 + 0.13, z * 0.085 + 0.58, 1) * 0.55 + texel(x * 0.19 + 0.7, z * 0.19 + 0.3, 0) * 0.45, lo = 0.71 - 0.07 * w; return smooth((pn - lo) / 0.06) * Math.min(1, w * 1.5); }
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  injectDetail(terrainMat, detailTex, 'ground', GROUND_DETAIL + (world.stage && (world.stage.pavedStyle === 'street' || world.stage.yards) ? PAVE_DETAIL : '')); terrainMat.name = 'terrain';
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  injectDetail(propMat, detailTex, 'prop', PROP_DETAIL); propMat.name = 'prop';
  const roadMats = {};
  for (const k of ['tarmac', 'gravel', 'dirt', 'mud']) {
    const t = makeRoadTextures(k, !!world.stage);
    roadMats[k] = new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, bumpMap: t.orm, bumpScale: k === 'tarmac' ? 1.2 : k === 'gravel' ? 3.0 : 2.5, roughness: 1.0, metalness: 0, alphaTest: 0.5, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    injectDetail(roadMats[k], detailTex, 'road', ROAD_DETAIL, k === 'tarmac'); roadMats[k].name = 'road';
  }

  // (step 121) stage note `cobbles` [[s0, s1, 'cobble' | 'setts'], ...]: those stretches of asphalt are drawn as stone (the car drives them as asphalt)
  const COB = (world.stage && world.stage.cobbles) || [], cobAt = (s) => { for (const c of COB) if (s >= c[0] && s < c[1]) return c[2]; return null; };
  for (const k of new Set(COB.map((c) => c[2]))) {
    const t = makeStoneTextures(k, 2 * world.halfW * ROAD_WIDTH_FACTOR);
    roadMats[k] = new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, bumpMap: t.orm, bumpScale: k === 'cobble' ? 3.2 : 1.2, roughness: 1.0, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    injectDetail(roadMats[k], detailTex, 'road', ROAD_DETAIL, true); roadMats[k].name = 'road';
  }

  // ---------- terrain colour ----------
  const GRASS_A = lin(0x5b7a37), GRASS_B = lin(0x7c9650), HAY = lin(0xa39c62), FOREST = lin(0x2e4a25);
  const ROCK = lin(0x74685a), MUD = lin(0x4f3d2b);
  const FIELD = [lin(0xb9a55c), lin(0x6f8a41), lin(0xd1b94f), lin(0x5a4533), lin(0x8b9f52)];
  const N = world.N;
  // (27 Nov) a stage from map data: the land cover decides (crop fields, meadows, mown yards, gardens, bush, wetland) instead of chance
  const LAWN = lin(0x6f9a3e), GARDEN = lin(0x5b6a38), BUSH = lin(0x48602c), WET = lin(0x5a6438);
  function coverColor(x, z, cv, ny) {
    const n = N.n2(x / 37 + 5, z / 37 - 9) * 0.5 + 0.5;
    if (cv === 1) { // a crop field: one crop per field patch (the colour follows 90 m cells along the field), the rows in it from the shader
      const cp = world.cropAt ? world.cropAt(x, z) : -1; if (cp >= 0) return [mix(FIELD[cp], GRASS_B, 0.12 * n), 0.85]; // (step 121) the real fields and what grew there on the aerial photo
      const hh = hash2(Math.floor((x * 0.9 + z * 0.43) / 90), Math.floor((-x * 0.43 + z * 0.9) / 90), 5);
      return [mix(FIELD[Math.floor(hh * 7) % FIELD.length], GRASS_B, 0.1 * n), 0.85];
    }
    if (cv === 3 || cv === 9) return [mix(LAWN, GRASS_B, 0.35 * n), 0];
    if (cv === 4) return [mix(GARDEN, LAWN, 0.4 * n), 0.3];
    if (cv === 6) return [mix(BUSH, GRASS_A, 0.4 * n), 0];
    if (cv === 7) return [mix(WET, HAY, 0.3 * n), 0];
    return [mix(mix(GRASS_A, GRASS_B, n), HAY, smooth((N.n2(x / 130 + 40, z / 130 + 10) - 0.15) / 0.4) * 0.55), 0];
  }
  const YARD = !!(world.stage && world.stage.yards && world.yardAt);
  const STREET = !!(world.stage && world.stage.pavedStyle === 'street'), STREET_C = lin(0x7d7d7e) /* (step 121: plain grey, PAVE_DETAIL draws it) */;
  const STONE_C = lin(0x9c9087), PAVED_C = lin(0x8d8b86), SAND_C = [lin(0xc9b48a), lin(0xa58f68)], GRAVEL_C = lin(0x978c7c);
  function terrainColor(x, z, ny, mud, forest) {
    if (STREET && world.stoneAt && world.stoneAt(x, z)) return [STONE_C[0], STONE_C[1], STONE_C[2], 3]; // (step 121: squares and stone streets)
    if (YARD && world.yardAt(x, z)) { const k = world.courtAt(x, z), c = k >= 0 ? lin(k) : STREET_C; return [c[0], c[1], c[2], 2]; }
    if (world.pavedAt && world.pavedAt(x, z)) return STREET ? [STREET_C[0], STREET_C[1], STREET_C[2], 2] : [PAVED_C[0], PAVED_C[1], PAVED_C[2], 0]; // (step 97: a town's pavements and squares, asphalt grey) // (step 92) the runway's concrete (the slabs on top: stagefx.js)
    if (STREET && world.sandAt && world.sandAt(x, z)) return [GRAVEL_C[0], GRAVEL_C[1], GRAVEL_C[2], 2]; // (step 121: gravel yards: no grass blades)
    if (world.sandAt && world.sandAt(x, z)) { const c = SAND_C[(Math.floor(x * 0.3) + Math.floor(z * 0.37)) & 1]; return [c[0], c[1], c[2], 0]; } // its sand and gravel heaps
    let fieldAmt = 0;
    let c = mix(GRASS_A, GRASS_B, N.n2(x / 37 + 5, z / 37 - 9) * 0.5 + 0.5);
    const cv = world.coverAt ? world.coverAt(x, z) : -1;
    if (cv >= 0) { const r = coverColor(x, z, cv, ny); c = mix(r[0], FOREST, forest * 0.85); if (ny < 0.9) c = mix(c, ROCK, Math.min(1, (0.9 - ny) / 0.15)); if (mud) c = mix(c, MUD, 0.85); return [c[0], c[1], c[2], r[1]]; }
    c = mix(c, HAY, smooth((N.n2(x / 130 + 40, z / 130 + 10) - 0.15) / 0.4) * 0.55);
    if (forest < 0.5 && ny > 0.96 && N.n2(x / 420 + 7, z / 420 - 3) > 0.1) {
      const fx = Math.floor((x * 0.9 + z * 0.43) / 110), fz = Math.floor((-x * 0.43 + z * 0.9) / 110);
      const hh = hash2(fx, fz, 5);
      if (hh < 0.72) {
        const f = FIELD[Math.floor(hh * 7) % FIELD.length];
        c = mix(c, f, 0.85); fieldAmt = 0.85;
      }
    }
    c = mix(c, FOREST, forest * 0.85);
    if (ny < 0.9) c = mix(c, ROCK, Math.min(1, (0.9 - ny) / 0.15));
    for (const f of world.features) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d > f.R * 1.3) continue;
      if (f.kind === 'quarry') {
        const k = smooth((f.R * 1.08 - d) / (f.R * 0.15));
        const q = mix(lin(0x9a907e), lin(0x6f685e), smooth((N.n2(x / 9, z / 9) + 0.2) / 0.6));
        c = mix(c, ny < 0.8 ? mix(q, lin(0x5d564d), 0.5) : q, k); fieldAmt *= 1 - k;
      } else {
        const h = world.heightAt(x, z), wl = f.waterY;
        const shore = smooth(1 - Math.abs(h - wl - 0.3) / 0.9);
        c = mix(c, lin(0x8a7a5a), shore * 0.8);
        if (h < wl) c = mix(c, lin(0x3a3226), 0.9);
        fieldAmt *= 1 - smooth((f.R * 1.2 - d) / 10);
      }
    }
    if (mud) c = mix(c, MUD, 0.85);
    return [c[0], c[1], c[2], fieldAmt];
  }

  // ---------- terrain chunks ----------
  const chunks = new Map();
  // (step 35) the roadside strip (buildVerge) leaves out the bridges and 22 m either side (the river banks)
  const vergeGap = (i) => { const sx = i * world.DS; for (const b of world.bridges || []) if (sx > b.s0 - 22 && sx < b.s1 + 22) return true; return false; };
  // Building a near chunk takes tens of milliseconds, which used to be one long frame. It is a generator now: it hands control back
  // between rows once the frame's time slice (sliceEnd) is used up and carries on in the next frame.
  let sliceEnd = Infinity;
  function buildTerrain(cx, cz, lod) { const g = buildTerrainGen(cx, cz, lod); const keep = sliceEnd; sliceEnd = Infinity; const r = g.next(); sliceEnd = keep; return r.value; }
  function* buildTerrainGen(cx, cz, lod) {
    const segs = SEGS[lod], step = CS / segs, n = segs + 1, m = n + 2;
    const x0 = cx * CS, z0 = cz * CS;
    const H = new Float32Array(m * m);
    for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) H[j * m + i] = world.heightAt(x0 + (i - 1) * step, z0 + (j - 1) * step); if (performance.now() > sliceEnd) yield; }
    const skirt = n * 4;
    const pos = new Float32Array((n * n + skirt) * 3), nrm = new Float32Array((n * n + skirt) * 3), col = new Float32Array((n * n + skirt) * 3), msk = new Float32Array((n * n + skirt) * 3), uvs = new Float32Array((n * n + skirt) * 2);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step, z = z0 + j * step;
        const k = j * n + i;
        let y = H[(j + 1) * m + i + 1];
        const dx = (H[(j + 1) * m + i + 2] - H[(j + 1) * m + i]) / (2 * step);
        const dz = (H[(j + 2) * m + i + 1] - H[j * m + i + 1]) / (2 * step);
        const il = 1 / Math.hypot(dx, 1, dz);
        const ny = il;
        if (world.ditchA) { // (20 Nov) under the ditch strip: the terrain goes below the bottom of the ditch so it never covers it
          // (step 35: the strip now runs along the whole stage road, ditch or not, so the near 4 m terrain grid never pokes up through the
          // road where it runs in a cutting or along a slope - his 'random box in the middle of the road')
          const r = world.nearestRoad(x, z, world.halfW + 9.5);
          if (r && !vergeGap(r.idx)) {
            const dd = world.ditchAt(r.idx, r.t, r.side);
            // (step 65) and below the strip's OWN ground: the lowest of this point and its 8 neighbours, 30 cm down (fading to the old 12 cm
            // from 4 m to 8 m past the edge). Before, the near part only went under the ROAD's height: where the ground falls away below
            // the road (an embankment) the 4 m triangles stayed at the ground and cut up through the strip on a curved bank, 20-45 cm
            // in places (his 'tyres going through the ground'). The strip's outer 1.5 m keeps the old 12 cm, so its edge meets the terrain.
            let lo = y; for (let dj = 0; dj <= 2; dj++) for (let di = 0; di <= 2; di++) lo = Math.min(lo, H[(j + dj) * m + i + di]);
            const ee = r.d - world.halfW;
            if (ee < 4.2) y = Math.min(y, lo - 0.3, world.roadYAt(r.idx, r.t) - 0.3 - (0.2 + world.DITCH) * dd);
            else y = Math.min(y - 0.12, lo - 0.12 - 0.18 * (1 - smooth((ee - 4.2) / 4))); // (under the outer part of the strip)
          }
        }
        if (lod >= 1) { // keep coarse terrain under the road ribbon: big triangles would otherwise cut through it
          const reach = step * 1.6;
          const r = world.nearestRoad(x, z, reach + world.halfW);
          if (r) {
            y -= (0.25 + 0.04 * step) * (1 - Math.max(0, r.d - world.halfW) / reach);
            // far away, 16-32 m triangles cannot follow a road cut: sink the corridor under the ribbon
            if (lod >= 2 && r.d < step * 1.1 + world.halfW) y = Math.min(y, world.roadYAt(r.idx, r.t) - 0.4);
          } else {
            const tr = world.nearestTrack(x, z, reach + world.TW);
            if (tr) {
              y -= (0.25 + 0.04 * step) * (1 - Math.max(0, tr.d - world.TW) / reach);
              if (lod >= 2 && tr.d < step * 1.1 + world.TW) y = Math.min(y, tr.y - 0.4);
            }
          }
        }
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        uvs[k * 2] = x * 0.9; uvs[k * 2 + 1] = z * 0.9;
        nrm[k * 3] = -dx * il; nrm[k * 3 + 1] = il; nrm[k * 3 + 2] = -dz * il;
        const mud = world.surfaceAt(x, z) === SURF.MUD;
        const fo = world.forestAt(x, z);
        const c = terrainColor(x, z, ny, mud, fo);
        col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
        msk[k * 3] = c[3]; msk[k * 3 + 1] = mud ? 0 : fo; msk[k * 3 + 2] = mud ? 1 : 0;
      }
      if (performance.now() > sliceEnd) yield;
    }
    // skirts hide cracks between neighbouring levels of detail
    const edge = [];
    for (let i = 0; i < n; i++) edge.push(i);
    for (let j = 1; j < n; j++) edge.push(j * n + n - 1);
    for (let i = n - 2; i >= 0; i--) edge.push((n - 1) * n + i);
    for (let j = n - 2; j > 0; j--) edge.push(j * n);
    const idx = [];
    for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    let s = n * n;
    const first = s;
    for (let e = 0; e < edge.length; e++) {
      const src = edge[e];
      pos[s * 3] = pos[src * 3]; pos[s * 3 + 1] = pos[src * 3 + 1] - 6; pos[s * 3 + 2] = pos[src * 3 + 2];
      nrm[s * 3] = nrm[src * 3]; nrm[s * 3 + 1] = nrm[src * 3 + 1]; nrm[s * 3 + 2] = nrm[src * 3 + 2];
      col[s * 3] = col[src * 3]; col[s * 3 + 1] = col[src * 3 + 1]; col[s * 3 + 2] = col[src * 3 + 2];
      msk[s * 3] = msk[src * 3]; msk[s * 3 + 1] = msk[src * 3 + 1]; msk[s * 3 + 2] = msk[src * 3 + 2];
      uvs[s * 2] = uvs[src * 2]; uvs[s * 2 + 1] = uvs[src * 2 + 1];
      s++;
    }
    const E = edge.length;
    for (let e = 0; e < E; e++) {
      const a = edge[e], b = edge[(e + 1) % E], a2 = first + e, b2 = first + ((e + 1) % E);
      idx.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2); // both windings: visible from either side
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, s * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm.subarray(0, s * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, s * 3), 3));
    g.setAttribute('aMask', new THREE.BufferAttribute(msk.subarray(0, s * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs.subarray(0, s * 2), 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, terrainMat);
    mesh.receiveShadow = true;
    return mesh;
  }

  // ---------- trees, grass, roadside props ----------
  const foliage = createFoliage(world, (x, z) => terrainColor(x, z, 1, false, world.forestAt(x, z)), renderer);
  scene.add(foliage.grassGroup);
  scene.add(foliage.treeGroup);
  // (the roadside used to be three meshes covering the whole map, drawn and shadowed in full every frame; in pieces, only what is near gets drawn)
  const propBag = new THREE.Group(); // roadside bushes, rocks, posts and the poles: cut up together further down (buildProps)
  { const rs = foliage.buildRoadside(propMat); if (FLAGS.cull) propBag.add(rs); else scene.add(inMirror(rs)); }
  let TQ = { lod0: 100, dist: 520, shadows: false };
  function disposeTrees(g) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }

  // trees stream in their own 96 m cells so detail can drop quickly with distance
  const TS = 96, TREE_LOD = [80, 200, 340];
  const lodScale = () => (qualityName === 'low' ? 0.55 : qualityName === 'medium' ? 0.85 : qualityName === 'ultra' ? 1.9 : 1);
  const treeCells = new Map();
  const treeGroup = new THREE.Group();
  scene.add(treeGroup);
  const treeLodAt = (d, cur) => {
    const k = lodScale(); let l = 3; for (let i = 0; i < 3; i++) if (d < TREE_LOD[i] * k) { l = i; break; }
    if (cur !== undefined && cur !== l) { const lo = cur === 0 ? -1 : TREE_LOD[cur - 1] * k - 16, hi = cur === 3 ? 1e9 : TREE_LOD[cur] * k + 16; if (d >= lo && d <= hi) return cur; }
    return l;
  };
  function dropTreeCell(key) {
    const c = treeCells.get(key);
    if (!c) return;
    if (c.g) { treeGroup.remove(c.g); disposeTrees(c.g); }
    treeCells.delete(key);
  }
  function clearTrees() { for (const k of [...treeCells.keys()]) dropTreeCell(k); foliage.clearTrees(); }
  function updateTrees(camX, camZ, budgetMs) {
    if (FLAGS.trees) return foliage.updateTrees(camX, camZ, TQ, budgetMs, su.time.value);
    const t0 = performance.now();
    const R = Math.ceil((Q.treeDist + TS) / TS) + 1;
    const ccx = Math.floor(camX / TS), ccz = Math.floor(camZ / TS);
    const todo = [];
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        const cx = ccx + dx, cz = ccz + dz;
        const d = Math.hypot((cx + 0.5) * TS - camX, (cz + 0.5) * TS - camZ);
        if (d > Q.treeDist + TS * 0.4) continue;
        const key = cx + ',' + cz, c = treeCells.get(key);
        const want = treeLodAt(d, c ? c.lod : undefined);
        if (!c || c.lod !== want) todo.push({ cx, cz, key, d, want });
      }
    }
    todo.sort((a, b) => a.d - b.d);
    let built = 0;
    for (const t of todo) {
      if (built > 0 && performance.now() - t0 > budgetMs) break;
      dropTreeCell(t.key);
      const g = foliage.buildTrees(t.cx, t.cz, TS, t.want);
      if (g) { g.traverse((o) => { if (o.isMesh) o.castShadow = Q.treeShadows && t.want <= 1; }); treeGroup.add(g); }
      treeCells.set(t.key, { lod: t.want, g });
      built++;
    }
    for (const [key] of treeCells) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.hypot((cx + 0.5) * TS - camX, (cz + 0.5) * TS - camZ) > Q.treeDist + TS * 1.2) dropTreeCell(key);
    }
    return built;
  }

  function lodFor(dist, cur) {
    if (cur !== undefined) {
      const lo = cur === 0 ? 0 : LOD_DIST[cur - 1] - 0.35;
      const hi = cur === 3 ? 1e9 : LOD_DIST[cur] + 0.35;
      if (dist >= lo && dist <= hi) return cur;
    }
    for (let l = 0; l < 3; l++) if (dist < LOD_DIST[l]) return l;
    return 3;
  }

  const group = new THREE.Group();
  scene.add(group);
  function dropChunk(key) {
    const c = chunks.get(key);
    if (!c) return;
    group.remove(c.terrain);
    c.terrain.geometry.dispose();
    chunks.delete(key);
  }
  function clearChunks() { for (const k of [...chunks.keys()]) dropChunk(k); chunkJob = null; chunkTodo = []; chunkScanX = 1e9; }

  // new streaming: look for work only after the camera has moved a little, and build chunks a time slice at a time
  let chunkJob = null, chunkTodo = [], chunkScanX = 1e9, chunkScanZ = 1e9;
  function updateChunksSliced(camX, camZ, budgetMs) {
    const t0 = performance.now();
    if (Math.hypot(camX - chunkScanX, camZ - chunkScanZ) > 12) {
      chunkScanX = camX; chunkScanZ = camZ; chunkTodo = [];
      const R = Math.ceil(Q.drawDist / CS) + 1, ccx = Math.floor(camX / CS), ccz = Math.floor(camZ / CS);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const cx = ccx + dx, cz = ccz + dz, dist = Math.hypot((cx + 0.5) * CS - camX, (cz + 0.5) * CS - camZ) / CS;
        if (dist * CS > Q.drawDist + CS) continue;
        if (world.inCorridor && !world.inCorridor((cx + 0.5) * CS, (cz + 0.5) * CS, CS * 0.75)) continue; // (stage: only the land along the road)
        const key = cx + ',' + cz, c = chunks.get(key), want = lodFor(dist, c ? c.lod : undefined);
        if (!c || c.lod !== want) chunkTodo.push({ cx, cz, key, dist, want });
      }
      chunkTodo.sort((a, b) => b.dist - a.dist); // nearest last: taken with pop()
      for (const [key, c] of chunks) if (Math.hypot((c.cx + 0.5) * CS - camX, (c.cz + 0.5) * CS - camZ) > Q.drawDist + CS * 2.2) dropChunk(key);
    }
    let built = 0;
    sliceEnd = t0 + budgetMs;
    for (;;) {
      if (!chunkJob) {
        const t = chunkTodo.pop();
        if (!t) break;
        const c = chunks.get(t.key);
        if (c && c.lod === t.want) continue;
        chunkJob = { t, gen: buildTerrainGen(t.cx, t.cz, t.want) };
      }
      const r = chunkJob.gen.next();
      if (!r.done) { built++; break; } // out of time: the rest of this chunk next frame
      const t = chunkJob.t;
      chunkJob = null;
      if (chunks.has(t.key)) dropChunk(t.key);
      const c = { lod: t.want, terrain: r.value, cx: t.cx, cz: t.cz };
      group.add(inMirror(c.terrain)); chunks.set(t.key, c);
      built++;
      if (performance.now() >= sliceEnd) break;
    }
    sliceEnd = Infinity;
    return built;
  }
  let lastCamChunk = [1e9, 1e9];
  function updateChunks(camX, camZ, budgetMs) {
    if (FLAGS.stream) return updateChunksSliced(camX, camZ, budgetMs);
    const t0 = performance.now();
    const R = Math.ceil(Q.drawDist / CS) + 1;
    const ccx = Math.floor(camX / CS), ccz = Math.floor(camZ / CS);
    const todo = [];
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        const cx = ccx + dx, cz = ccz + dz;
        const dist = Math.hypot((cx + 0.5) * CS - camX, (cz + 0.5) * CS - camZ) / CS;
        if (dist * CS > Q.drawDist + CS) continue;
        if (world.inCorridor && !world.inCorridor((cx + 0.5) * CS, (cz + 0.5) * CS, CS * 0.75)) continue; // (stage: only the land along the road)
        const key = cx + ',' + cz;
        const c = chunks.get(key);
        const want = lodFor(dist, c ? c.lod : undefined);
        if (!c || c.lod !== want) todo.push({ cx, cz, key, dist, want });
      }
    }
    todo.sort((a, b) => a.dist - b.dist);
    let built = 0;
    for (const t of todo) {
      if (built > 0 && performance.now() - t0 > budgetMs) break;
      let c = chunks.get(t.key);
      if (!c || c.lod !== t.want) {
        if (c) dropChunk(t.key);
        c = { lod: t.want, terrain: buildTerrain(t.cx, t.cz, t.want) };
        group.add(inMirror(c.terrain));
        chunks.set(t.key, c);
      }
      built++;
    }
    // drop chunks that are out of range
    for (const [key, c] of chunks) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.hypot((cx + 0.5) * CS - camX, (cz + 0.5) * CS - camZ) > Q.drawDist + CS * 2.2) dropChunk(key);
    }
    return built;
  }

  // ---------- road ribbon ----------
  const roadGroup = new THREE.Group();
  scene.add(roadGroup);
  const PAVED = world.pavedAt && !(world.stage && world.stage.pavedStyle === 'street') ? world.pavedAt : null; // (step 92) Tartu SS1's runway concrete (stagefx.js draws it); (step 97) a town's streets keep the road ribbon
  (function buildRoad() {
    const { rx, rz, ry, tx, tz } = world.road;
    const M = world.M, DS = world.DS, hw = world.halfW * ROAD_WIDTH_FACTOR;
    const EV = roadEvo(world); // (step 76: the line, the cut corners, the dirt carried onto asphalt; null off a rally stage)
    const kindOf = (s) => ({ [SURF.TARMAC]: 'tarmac', [SURF.GRAVEL]: 'gravel', [SURF.DIRT]: 'dirt', [SURF.MUD]: 'mud' }[world.roadSurfAt(s)]);
    let start = 0;
    const flush = (a, b) => { // samples a..b inclusive (b may equal M, meaning sample 0)
      const kind = cobAt(((a + b) / 2) * DS) || kindOf(((a + b) / 2) * DS);
      const cnt = b - a + 1;
      // (20 Nov) gravel and dirt stretches of a stage have a crown: a third row of vertices down the middle, raised by world.crownA
      const cr = world.crownA && (kind === 'gravel' || kind === 'dirt') ? world.crownA : null, V = cr ? 3 : 2;
      const pos = new Float32Array(cnt * V * 3), nrm = new Float32Array(cnt * V * 3), uv = new Float32Array(cnt * V * 2), evo = new Float32Array(cnt * V * 4);
      const idx = [];
      for (let k = 0; k < cnt; k++) {
        const i = (a + k) % M;
        const nx = -tz[i], nz = tx[i];
        const y = ry[i] + 0.012; // (28 Nov, step 25: was + 0.06, which drew the road 6 cm above the ground the car drives on, so the tyres sank into it)
        const v = (a + k) * DS / ROAD_TILE;
        if (EV) for (let q = 0; q < V; q++) evo.set([EV.line[i], EV.cut[i], EV.carry[i], 1], (k * V + q) * 4);
        if (cr) {
          const c = cr[i], sl = c / hw, il = 1 / Math.hypot(sl, 1);
          pos.set([rx[i] - nx * hw, y, rz[i] - nz * hw, rx[i], y + c, rz[i], rx[i] + nx * hw, y, rz[i] + nz * hw], k * 9);
          nrm.set([-nx * sl * il, il, -nz * sl * il, 0, 1, 0, nx * sl * il, il, nz * sl * il], k * 9);
          uv.set([0, v, 0.5, v, 1, v], k * 6);
          if (k < cnt - 1) { const p = k * 3; idx.push(p, p + 1, p + 3, p + 1, p + 4, p + 3, p + 1, p + 2, p + 4, p + 2, p + 5, p + 4); }
          continue;
        }
        pos.set([rx[i] - nx * hw, y, rz[i] - nz * hw, rx[i] + nx * hw, y, rz[i] + nz * hw], k * 6);
        nrm.set([0, 1, 0, 0, 1, 0], k * 6);
        uv.set([0, v, 1, v], k * 4);
        const j = (i + 1) % M, onSlab = PAVED && PAVED(rx[i], rz[i]) && PAVED(rx[j], rz[j]); // (step 92) over the runway concrete the slab is the road: no ribbon
        if (k < cnt - 1 && !onSlab) { const p = k * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('aEvo', new THREE.BufferAttribute(evo, 4));
      g.setIndex(idx);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, roadMats[kind]);
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      roadGroup.add(mesh);
    };
    const END = world.closed === false ? M - 1 : M; // (an open stage road ends at its last sample; the loop joins back to sample 0)
    for (let i = 1; i <= END; i++) {
      // (step 72) a long stretch of one surface is cut every ~1.2 km, so only the pieces in view are drawn (a 28 km stage drew
      // 17 km of asphalt ribbon wherever it was: 40k triangles for the road alone)
      if (i === END || i - start >= 400 || world.roadSurfAt(i * DS + DS * 0.5) !== world.roadSurfAt(start * DS + DS * 0.5) || (COB.length && cobAt(i * DS + DS * 0.5) !== cobAt(start * DS + DS * 0.5))) {
        flush(start, i);
        start = i;
      }
    }
  })();

  // ---------- (20 Nov) roadside ditches on the stage's gravel roads ----------
  // The terrain grid (4 m and coarser) cannot show a ditch two metres wide, so a strip of ground follows the road on each side (step 35:
  // along the whole stage road but the bridges; before, only where world.ditchA says there is a ditch): 8 vertices across, from under the ribbon's edge out to 9.5 m, every road sample, heights from
  // world.heightAt (the same ground the car drives on) and the terrain's own material and colours. The terrain under the strip is pushed
  // down (buildTerrainGen) so it never covers the ditch. One mesh, one draw call: only the part from 80 m behind to 240 m ahead of the
  // camera is drawn (a draw range over an index buffer laid out along the road).
  const verge = (function buildVerge() {
    if (!world.ditchA) return null;
    const { rx, rz, tx, tz } = world.road, M = world.M, DS = world.DS, D = world.ditchA, edge = world.halfW + 0.4;
    const E = [-0.25, 0.5, 1.5, 2.1, 3.0, 4.2, 6.5, 9.5], NE = E.length;
    const pos = [], col = [], msk = [], uvs = [], idx = [], start = new Uint32Array(M + 1);
    const row = new Int32Array(M * 2).fill(-1);
    for (let i = 0; i < M; i++) for (let sd = 0; sd < 2; sd++) {
      if (vergeGap(i)) continue;
      row[i * 2 + sd] = pos.length / 3;
      const sg = sd === 0 ? 1 : -1, nx = -tz[i] * sg, nz = tx[i] * sg;
      for (let k = 0; k < NE; k++) {
        const o = edge + E[k], x = rx[i] + nx * o, z = rz[i] + nz * o, y = world.heightAt(x, z);
        pos.push(x, y, z); uvs.push(x * 0.9, z * 0.9);
        const mud = world.surfaceAt(x, z) === SURF.MUD, fo = world.forestAt(x, z), c = terrainColor(x, z, 1, mud, fo);
        // the foreslope is scraped bare (soil and washed-down gravel), the bottom of the ditch stays damp and dark
        const dk = D[i * 2 + sd], soil = (E[k] === 0.5 ? 0.6 : E[k] === 1.5 ? 0.3 : 0) * dk, damp = E[k] > 1.2 && E[k] < 2.6 ? 1 - 0.25 * dk : 1;
        col.push((c[0] + (0.34 - c[0]) * soil) * damp, (c[1] + (0.28 - c[1]) * soil) * damp, (c[2] + (0.2 - c[2]) * soil) * damp);
        const inD = E[k] > 0.3 && E[k] < 2.6 ? 1 - dk : 1; // (no ploughed-field rows or forest litter drawn across the ditch itself)
        msk.push(c[3] * inD, (mud ? 0 : fo) * inD, mud ? 1 : 0);
      }
    }
    for (let i = 0; i < M; i++) {
      start[i] = idx.length;
      if (i + 1 >= M) continue;
      for (let sd = 0; sd < 2; sd++) {
        const a = row[i * 2 + sd], b = row[(i + 1) * 2 + sd];
        if (a < 0 || b < 0) continue;
        for (let k = 0; k < NE - 1; k++) {
          // (left side: outward is +normal; the right side mirrors it, so its winding is flipped to keep the faces up)
          if (sd === 0) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
          else idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
        }
      }
    }
    start[M] = idx.length;
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aMask', new THREE.Float32BufferAttribute(msk, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.computeVertexNormals();
    g.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(g, terrainMat);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 0;
    scene.add(inMirror(mesh));
    let i0 = -1, i1 = -1;
    return {
      mesh,
      // (step 65) the strip's height AS DRAWN at x, z (its vertices, between two road samples and two columns), or null off it
      heightAt(x, z) {
        const r = world.nearestRoad(x, z, edge + 9.5); if (!r) return null;
        const e = r.d - edge, sd = r.side > 0 ? 0 : 1, i = r.idx, t = r.t; if (e < E[0] || e > E[NE - 1] || i + 1 >= M) return null;
        const a = row[i * 2 + sd], b = row[(i + 1) * 2 + sd]; if (a < 0 || b < 0) return null;
        let k = 0; while (k < NE - 2 && e > E[k + 1]) k++;
        const u = (e - E[k]) / (E[k + 1] - E[k]), Y = (n) => pos[n * 3 + 1];
        return (Y(a + k) * (1 - u) + Y(a + k + 1) * u) * (1 - t) + (Y(b + k) * (1 - u) + Y(b + k + 1) * u) * t;
      },
      update(x, z) { // camera position: draw the stretch near it
        const r = world.nearestRoad(x, z, 120);
        let a = 0, b = 0;
        if (r) { const i = r.idx; a = Math.max(0, i - Math.round(80 / DS)); b = Math.min(M, i + Math.round(240 / DS)); }
        if (a === i0 && b === i1) return;
        i0 = a; i1 = b; g.setDrawRange(start[a], start[b] - start[a]);
      },
    };
  })();


  // (step 65) THE GROUND AS DRAWN at x, z (main.js stands the model cars' tyres on it): the road ribbon and the side tracks 1.2 cm over
  // world.heightAt; beside the road the roadside strip or the terrain chunk, whichever is on top (their own vertices, so a tyre never
  // goes into what is drawn even where the straight lines between them miss the real ground); heightAt where neither is built.
  function terrainAt(x, z) {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS), c = chunks.get(cx + ',' + cz); if (!c || !c.terrain || !c.terrain.geometry) return null;
    const segs = SEGS[c.lod], step = CS / segs, n = segs + 1, P = c.terrain.geometry.attributes.position.array;
    const fx = (x - cx * CS) / step, fz = (z - cz * CS) / step, i = Math.min(segs - 1, Math.floor(fx)), j = Math.min(segs - 1, Math.floor(fz)), u = fx - i, v = fz - j;
    const Y = (ii, jj) => P[(jj * n + ii) * 3 + 1], ya = Y(i, j), yb = Y(i + 1, j), yc = Y(i, j + 1), yd = Y(i + 1, j + 1);
    return u + v <= 1 ? ya + (yb - ya) * u + (yc - ya) * v : yd + (yc - yd) * (1 - u) + (yb - yd) * (1 - v); // (the grid's triangles: a c b, b c d)
  }
  function groundAt(x, z) {
    const h = world.heightAt(x, z);
    if (world.nearestRoad(x, z, world.halfW * ROAD_WIDTH_FACTOR) || (world.openTrack || world.nearestTrack)(x, z, world.TW)) return h + 0.012;
    const sv = verge ? verge.heightAt(x, z) : null, tv = terrainAt(x, z);
    if (sv === null && tv === null) return h;
    return Math.max(sv === null ? -1e9 : sv, tv === null ? -1e9 : tv);
  }

  // ---------- side tracks, the lake and the quarry ----------
  (function buildTracks() {
    const merged = { tarmac: [], gravel: [], dirt: [] };
    for (const T of world.tracks) {
      const kind = T.surf === SURF.TARMAC ? 'tarmac' : T.surf === SURF.GRAVEL ? 'gravel' : 'dirt', hw = world.TW * ROAD_WIDTH_FACTOR * 1.05;
      const n = T.n, pos = new Float32Array(n * 6), nrm = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
      const k0 = T.hidden ? Math.ceil(world.HIDE_IN / world.DS) : 0; // (step 67: a hidden path is not drawn from the road: it starts in the grass)
      for (let k = 0; k < n; k++) {
        const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
        let dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const nx = -dz, nz = dx, y = (T.bump ? world.heightAt(T.x[k], T.z[k]) : T.y[k]) + 0.012; // (was + 0.05, see the road ribbon; step 61: a hidden jump's path goes over its kicker)
        const hk = T.wk ? hw * T.wk[k] : hw; // (step 32: wider where it meets the stage road: the junction's rounded corners)
        pos.set([T.x[k] - nx * hk, y, T.z[k] - nz * hk, T.x[k] + nx * hk, y, T.z[k] + nz * hk], k * 6);
        nrm.set([0, 1, 0, 0, 1, 0], k * 6);
        const v = k * world.DS / ROAD_TILE;
        uv.set([0.08, v, 0.92, v], k * 4);
        if (k < n - 1 && k >= k0 && !(PAVED && PAVED(T.x[k], T.z[k]) && PAVED(T.x[k + 1], T.z[k + 1]))) { const p = k * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('aEvo', new THREE.BufferAttribute(new Float32Array(n * 8), 4)); // (step 76: the side roads do not evolve)
      g.setIndex(idx); g.computeBoundingSphere();
      if (world.tracks.length > 6 || T.hidden) { merged[kind].push(g); continue; } // (27 Nov: a map-data stage has ~150 side roads: merge them)
      const m = new THREE.Mesh(g, roadMats[kind]); m.receiveShadow = true; m.renderOrder = 1;
      roadGroup.add(m);
    }
    for (const kind in merged) {
      const L = merged[kind]; if (!L.length) continue;
      let nv = 0, ni = 0; for (const g of L) { nv += g.attributes.position.count; ni += g.index.count; }
      const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let ov = 0, oi = 0;
      for (const g of L) { pos.set(g.attributes.position.array, ov * 3); nrm.set(g.attributes.normal.array, ov * 3); uv.set(g.attributes.uv.array, ov * 2); const ix = g.index.array; for (let k = 0; k < ix.length; k++) idx[oi + k] = ix[k] + ov; ov += g.attributes.position.count; oi += ix.length; g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aEvo', new THREE.BufferAttribute(new Float32Array(nv * 4), 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, roadMats[kind]); m.receiveShadow = true; m.renderOrder = 1;
      roadGroup.add(m); // (one mesh per surface: a few thousand triangles in all, cheaper whole than cut into pieces)
    }
    // lake water: dark, glossy, gently rippled
    for (const f of world.features) {
      if (f.kind !== 'lake') continue;
      const wm = new THREE.MeshStandardMaterial({ color: 0x18303a, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.3, transparent: true, opacity: 0.9 });
      wm.onBeforeCompile = (sh) => {
        sh.uniforms.uT = su.time;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uT;')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p = vWP.xz; float a = sin(p.x * 0.9 + uT * 1.3) * cos(p.y * 0.7 - uT * 0.9) + 0.5 * sin(p.x * 2.3 - p.y * 1.9 + uT * 2.1); float b2 = cos(p.x * 0.8 - uT) * sin(p.y * 1.1 + uT * 1.2) + 0.5 * cos(p.y * 2.7 + p.x * 1.3 - uT * 1.7); normal = normalize(normal + (viewMatrix * vec4(a * 0.035, 0.0, b2 * 0.035, 0.0)).xyz); }');
      };
      const water = new THREE.Mesh(new THREE.CircleGeometry(f.R * 1.12, 64), wm);
      water.rotation.x = -Math.PI / 2; water.position.set(f.x, f.waterY, f.z); water.renderOrder = 2;
      scene.add(inMirror(water));
    }
    // quarry: boulders on the floor and benches cut into the walls
    const mm = new Mesher();
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const f of world.features) {
      if (f.kind !== 'quarry') continue;
      for (let k = 0; k < 70; k++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * f.R * 0.95, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
        if (world.nearestTrack(x, z, world.TW + 2)) continue;
        const y = world.heightAt(x, z), sz = 0.25 + r() * r() * 1.1, g = 0.42 + r() * 0.2;
        mm.cone(x, y - sz * 0.25, z, sz, sz * (0.45 + r() * 0.3), sz * (0.55 + r() * 0.4), 7, [g, g * 0.96, g * 0.9], 0.15);
      }
      // a rusty conveyor and a site hut on the floor
      const hx = f.x + f.R * 0.35, hz = f.z - f.R * 0.2, hy = world.heightAt(hx, hz);
      mm.box(hx, hy + 1.3, hz, 6, 2.6, 2.6, 0.4, 0x7a6a3a); mm.box(hx, hy + 2.7, hz, 6.4, 0.2, 3, 0.4, 0x3a3a3a);
      // gravel heaps
      for (let k = 0; k < 3; k++) { const gx = f.x - 20 + k * 14, gz = f.z + 22, gy = world.heightAt(gx, gz); mm.cone(gx, gy - 0.3, gz, 5 + k, 0.4, 3.5 + k * 0.6, 10, [0.6, 0.57, 0.5], 0.08); }
    }
    // lakeside: a wooden jetty and an upturned boat
    for (const f of world.features) {
      if (f.kind !== 'lake') continue;
      const T = world.tracks.find((t) => t.name === 'Järve tee');
      if (!T) continue;
      const ex = T.x[T.n - 1], ez = T.z[T.n - 1], dx = f.x - ex, dz = f.z - ez, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, rot = Math.atan2(ux, uz);
      for (let k = 0; k < 9; k++) mm.box(ex + ux * (3 + k * 1.6), f.waterY + 0.45, ez + uz * (3 + k * 1.6), 2.2, 0.12, 1.5, rot, 0x7a6a52);
      for (let k = 0; k < 6; k++) for (const sgn of [-1, 1]) mm.box(ex + ux * (3.5 + k * 2.6) - uz * sgn * 1.0, f.waterY - 0.4, ez + uz * (3.5 + k * 2.6) + ux * sgn * 1.0, 0.16, 1.8, 0.16, 0, 0x4a3e30);
      mm.box(ex - uz * 5 + ux * 1, world.heightAt(ex - uz * 5 + ux, ez + ux * 5 + uz) + 0.35, ez + ux * 5 + uz * 1, 1.2, 0.5, 3.6, rot + 0.3, 0x2e5a6a, 0.7);
    }
    if (!mm.empty) { const m = new THREE.Mesh(mm.build(), propMat); m.castShadow = true; m.receiveShadow = true; scene.add(inMirror(FLAGS.cull ? splitByGrid(m, 384) : m)); }
  })();

  // ---------- villages and poles ----------
  (function buildProps() {
    const mm = new Mesher();
    houseFx = createHouses(world);
    for (const m of houseFx.mats) m.name = 'house';
    const cell = (world.stage && world.stage.houseCell) || 256, hg = FLAGS.cull ? splitByGrid(houseFx.group, cell) : houseFx.group;
    scene.add(inMirror(hg));
    // (27 Nov) a map-data stage (a thousand buildings): each piece comes twice, with the small parts (near) and without them (past LOD_D);
    // both copies of a piece switch on the same box, and pieces wholly past the fog are left out (fully fogged, nothing to see)
    if (FLAGS.cull && houseFx.lite) {
      const hl = splitByGrid(houseFx.lite, cell); scene.add(inMirror(hl));
      const box = new Map(), keyOf = (c) => { const p = c.geometry.attributes.position.array; return Math.floor((p[0] + p[3] + p[6]) / 3 / cell) + ',' + Math.floor((p[2] + p[5] + p[8]) / 3 / cell); };
      const reg = (grp, kind) => { for (const c of grp.children) { const b = new THREE.Box3().setFromObject(c), k = c.isMesh && c.geometry.attributes.position.count >= 3 && !c.geometry.index ? keyOf(c) : 'o' + housePieces.length;
        const B = box.get(k) || [1e9, 1e9, -1e9, -1e9]; B[0] = Math.min(B[0], b.min.x); B[1] = Math.min(B[1], b.min.z); B[2] = Math.max(B[2], b.max.x); B[3] = Math.max(B[3], b.max.z); box.set(k, B); housePieces.push([c, B, kind]); } };
      reg(hg, 1); reg(hl, 2);
      // the originals are not drawn: let them go (they held as much memory as the pieces)
      houseFx.group = houseFx.lite = null;
    } else if (hg !== houseFx.group) houseFx.group = null; // (villages in pieces, so only the ones near by are drawn and shadowed; a stage with a whole town in view uses bigger pieces: `houseCell`)
    // poles
    for (const p of world.poles) {
      mm.box(p.x, p.y + 3.4, p.z, 0.22, 7.0, 0.22, 0, 0x6b5b4a);
      mm.box(p.x, p.y + 6.5, p.z, 1.7, 0.12, 0.12, 0, 0x594a3c);
    }
    { const pm = new THREE.Mesh(mm.build(), propMat); if (FLAGS.cull) { propBag.add(pm); scene.add(inMirror(splitByGrid(propBag, 384))); } else scene.add(inMirror(pm)); }
    // wires
    const pts = [];
    const P = world.poles;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 80 || b.brk) continue; // (brk: the first pole of another line)
      for (const off of [-0.75, 0, 0.75]) {
        let prev = null;
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const sag = Math.sin(t * Math.PI) * 0.7;
          const q = [a.x + (b.x - a.x) * t + off * 0.3, a.y + 6.5 + (b.y - a.y) * t - sag, a.z + (b.z - a.z) * t];
          if (prev) pts.push(prev[0], prev[1], prev[2], q[0], q[1], q[2]);
          prev = q;
        }
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    { const wires = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1c1c1c })); scene.add(FLAGS.cull ? splitByGrid(wires, 384) : wires); }
  })();

  // ---------- places to find (sites, jumps, crates): positions come from world.js ----------
  const places = createPlaces(world, propMat);
  scene.add(inMirror(places.group));
  inMirror(roadGroup);

  const fogDir = new THREE.Vector3(), fogWarm = new THREE.Color(), shR = new THREE.Vector3(), shU = new THREE.Vector3();
  // ---------- quality, resize, update ----------
  function setQuality(name) {
    qualityName = name;
    Q = QUALITY[name];
    renderer.shadowMap.enabled = Q.shadows;
    sun.castShadow = Q.shadows;
    sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
    { const r = Q.shadowRange || 55; const c = sun.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix(); }
    foliage.setDensity(Q.grassDensity || 1);
    { const t = TREES[name]; TQ = { lod0: t.lod0, dist: t.dist, lodM: t.lodM, lod0M: t.lod0M, imp: t.imp, shadows: Q.treeShadows }; }
    foliage.refreshMats();
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    camera.far = Q.drawDist * 1.25;
    camera.updateProjectionMatrix();
    fog.near = Q.drawDist * 0.1; fog.far = Q.drawDist * 1.05;
    terrainMat.needsUpdate = true; propMat.needsUpdate = true; foliage.leafMat.needsUpdate = true; foliage.barkMat.needsUpdate = true; foliage.grassMat.needsUpdate = true; if (houseFx) for (const m of houseFx.mats) m.needsUpdate = true;
    for (const k in roadMats) roadMats[k].needsUpdate = true;
    clearChunks(); clearTrees();
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  function applyWeather(dt) {
    if (slowDry && wetTarget < wet) wet = Math.max(wetTarget, wet - dt * 0.012); // (step 76, rally: after the rain the road dries as slowly as the tyres feel it)
    else wet += (wetTarget - wet) * Math.min(1, dt * 0.35);
    if (Math.abs(wet - wetTarget) < 0.002) wet = wetTarget;
    over += (overTarget - over) * Math.min(1, dt * 0.35);
    if (Math.abs(over - overTarget) < 0.002) over = overTarget;
    wetU.value = wet;
    rainU.value += ((wetTarget > 0.02 ? Math.max(wet, 0.3) : 0) - rainU.value) * Math.min(1, dt * 0.5); timeU.value += dt; // (step 75: the rings on the puddles while it rains)
    const ov = ovNow = Math.max(wet, over, snowOn ? snowOver : 0), fogK = Math.max(wet, over * 0.4, snowOn ? 0.75 * snowFallK + 0.2 * snowU.value.x : 0);
    sun.intensity = sunBase * (1 - 0.8 * ov);
    ambient.intensity = ambBase * (1 + 0.45 * ov);
    su.skyScale.value = skyBase * (1 - 0.3 * ov);
    su.cloudCoverage.value = 0.45 + 0.55 * ov; su.cloudDensity.value = 0.55 + 0.45 * ov;
    su.uOver.value = Math.min(1, ov * 1.15); if (world.stage) stars.material.opacity = starOp * Math.max(0, 1 - ov * 1.8); // (step 113: no stars through the clouds)
    if (Math.abs(ov - lastEnvWet) > 0.04) { lastEnvWet = ov; envDirty = true; }
    fog.near = Q.drawDist * 0.1 * (1 - 0.65 * fogK) * (1 - 0.92 * mist); fog.far = Q.drawDist * 1.05 * (1 - 0.5 * fogK) * (1 - 0.8 * mist);
    const lm = 1 - 0.18 * wet;
    foliage.leafMat.color.setScalar(lm); foliage.grassMat.color.setScalar(lm); foliage.barkMat.color.setScalar(1 - 0.25 * wet); foliage.setTint(lm, 1 - 0.25 * wet);
    for (const k in roadMats) roadMats[k].bumpScale = (k === 'tarmac' || k === 'setts' ? 1.2 : k === 'cobble' ? 3.2 : k === 'gravel' ? 3.0 : 2.5) * (1 - 0.55 * wet);
    rain.mesh.visible = slowDry ? wetTarget > 0.02 && wet > 0.02 : wet > 0.02;
    rain.uni.uTime.value += dt; rain.uni.uCam.value.copy(camera.position);
    rain.uni.uLight.value = 0.35 + 0.65 * (1 - state.night);
    if (snowOn && snowFallK > 0) {
      snowFall.mesh.visible = true; snowFall.uni.uTime.value += dt; snowFall.uni.uCam.value.copy(camera.position);
      snowFall.uni.uLight.value = 0.4 + 0.6 * (1 - state.night); snowFall.uni.uPx.value = renderer.domElement.height || 540;
    } else snowFall.mesh.visible = false;
  }
  // the weather of a stage, set once at the start: 'sun' (clear, the look the game always had), 'cloud' (overcast and dry), 'rain' (with its
  // strength 0.45-1), 'snow' (white land, flakes, a dull sky; main.js has to call setSnowShaders(true) before the scene is made for this)
  // (28 Nov) winter stages: 'frozen' (snow on the land, a little on the road, crisp and clear) and 'slush' (snow in patches, wet road, sleet)
  // use the same snow shaders with less snow (snowU); opt = { snowG, snowR, over, fall } from weather.js WINTER and the plan
  function setWeather(kind, rainK, opt) {
    weatherKind = kind; snowOn = kind === 'snow' || kind === 'frozen' || kind === 'slush';
    const o = opt || {};
    snowU.value.set(o.snowG !== undefined ? o.snowG : 1, o.snowR !== undefined ? o.snowR : 1);
    snowOver = o.over !== undefined ? o.over : 0.9; snowFallK = o.fall !== undefined ? o.fall : kind === 'snow' ? 1 : 0;
    overTarget = kind === 'cloud' ? 0.6 : kind === 'slush' ? 0.8 : 0; over = overTarget;
    wetTarget = wet = kind === 'rain' || kind === 'slush' ? Math.max(0.3, Math.min(1, rainK || 0.8)) : 0;
    if (snowOn && snowU.value.x > 0.6) foliage.grassGroup.visible = false; // (the verge grass is under the snow)
    envDirty = true;
  }
  function update(camX, camZ, focus, dt, budgetMs, shadowAt) { // (shadowAt: where the shadows are, if not at focus: the quarry, step 62)
    applyWeather(dt);
    places.update(dt);
    updateChunks(camX, camZ, budgetMs === undefined ? 4 : budgetMs);
    updateTrees(camX, camZ, budgetMs === undefined ? 3 : budgetMs);
    foliage.updateGrass(focus, Q.grassDist, su.time.value, budgetMs === undefined ? 2 : 40);
    if (verge) verge.update(camX, camZ);
    if (housePieces.length) { const far = Q.drawDist * 1.05; for (const [m, B, kind] of housePieces) { const d = Math.hypot(Math.max(B[0] - camX, 0, camX - B[2]), Math.max(B[1] - camZ, 0, camZ - B[3])); m.visible = d < far && (kind === 1 ? d < HOUSE_LOD_D : d >= HOUSE_LOD_D); } }
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    su.time.value += dt;
    envTimer += dt;
    if (envDirty && envTimer > 0.3) { envTimer = 0; refreshEnvironment(); }
    const SF = shadowAt || focus; let sfx = SF.x, sfy = SF.y, sfz = SF.z;
    if (FLAGS.shadow && Q.shadows) { // move the shadow box in whole shadow-map texels, so shadow edges do not crawl as the car moves
      const L = state.lightDir, tex = 2 * (Q.shadowRange || 55) / Q.shadowSize;
      shR.set(L.z, 0, -L.x); if (shR.lengthSq() < 1e-6) shR.set(1, 0, 0); shR.normalize(); shU.crossVectors(L, shR).normalize();
      const a = sfx * shR.x + sfy * shR.y + sfz * shR.z, b = sfx * shU.x + sfy * shU.y + sfz * shU.z;
      const da = a - Math.round(a / tex) * tex, db = b - Math.round(b / tex) * tex;
      sfx -= shR.x * da + shU.x * db; sfy -= shR.y * da + shU.y * db; sfz -= shR.z * da + shU.z * db;
    }
    sun.position.set(sfx + state.lightDir.x * 100, sfy + state.lightDir.y * 100, sfz + state.lightDir.z * 100);
    sun.target.position.set(sfx, sfy, sfz);
    // haze turns warm and bright when looking towards a low sun
    camera.getWorldDirection(fogDir);
    const facing = Math.max(0, fogDir.dot(state.sunDir)), lowSun = THREE.MathUtils.clamp(1 - state.sunDir.y * 1.6, 0, 1);
    const k = Math.pow(facing, 3.5) * (0.35 + 0.65 * lowSun) * (1 - state.night);
    fog.color.copy(state.horizon).lerp(fogWarm.copy(sun.color).multiplyScalar(0.75).lerp(state.horizon, 0.35), k);
    if (mist) fog.color.lerp(fogWarm.setRGB(0.9, 0.89, 0.85).multiplyScalar(0.35 + 0.65 * (1 - state.night)), 0.7 * mist); // the mist glows pale
  }
  function prime(camX, camZ) {
    let guard = 0;
    while ((updateChunks(camX, camZ, 1e9) + updateTrees(camX, camZ, 1e9)) > 0 && guard++ < 6);
  }
  setTimeOfDay(14);
  setQuality('medium');
  return { scene, camera, foliage, state, update, prime, groundAt, setWeather, puddleAt, setSlowDry(v) { slowDry = !!v; }, setRoadEvo(r, d, dry, wetRuts) { evoU.value.set(r, d, dry, wetRuts); }, get roadEvo() { return evoU.value; }, get rain() { return rainU.value; }, get weather() { return weatherKind; }, get snowy() { return snowOn; }, get overcast() { return ovNow; }, setWet(v, now) { wetTarget = Math.max(0, Math.min(1, v)); if (now) wet = wetTarget; }, setOver(v, now) { overTarget = v; if (now) over = v; }, /* (15 Nov: cloud cover that drifts in or out during a rally stage) */ get wet() { return wet; }, get wetTarget() { return wetTarget; }, refreshEnvironment, setQuality, setTimeOfDay, setMist(v) { mist = Math.max(0, Math.min(1, v || 0)); }, get mist() { return mist; }, get quality() { return qualityName; }, get chunkCount() { return chunks.size; }, get treeCellCount() { return FLAGS.trees ? foliage.treeCells : treeCells.size; }, places, treeLodU: foliage.lodU, setTreeLod(o) { Object.assign(TQ, o); }, get treeLod() { return TQ; }, sun };
}

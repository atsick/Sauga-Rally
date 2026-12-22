// Car graphics v2: detailed procedural bodies (visual only, physics untouched).
// Ported from the stand-alone build the player supplied; minified three.js names mapped back to THREE.
import * as THREE from 'three';
const se = THREE.Mesh, ae = THREE.Float32BufferAttribute, Be = THREE.DoubleSide, Ie = THREE.MeshStandardMaterial, Fe = THREE.Group,
  ye = THREE.BufferGeometry, Ue = THREE.Object3D, qs = THREE.MeshPhysicalMaterial, Kn = THREE.RepeatWrapping, it = THREE.Vector3,
  rn = THREE.CanvasTexture, De = THREE.SRGBColorSpace, Kt = THREE.Color, Xr = THREE.SpotLight, _n = THREE.Quaternion;
/* ===================================================================
   CAR GRAPHICS v2 — visual-only module (no physics in here).
   Same public interface as before: Mo (body list) and of({body}) which
   returns {root, body, wheels, parts, update, sync, debris, reset,
   tails, setDirt, paintMat}.
   Coordinates: x = lateral (left -), y = up (ground 0 in body space),
   z = -lon (front of car is -z). Axles at lon 1.1 / -1.5, track 1.5,
   tyre radius 0.31 — all fixed by physics and left untouched.
   =================================================================== */
let Mo, of;
// RALLY TYRES (15 Nov): the tread pattern and sidewall band of the four compounds (weather.js TYRES), drawn by a shader on the shared tyre
// material, installed only when a rally-kit car is built (the open-world game keeps its old tyres). tread: 0 slick, 1 gravel blocks,
// 2 deep chevron (wet / mud), 3 small blocks with steel studs; band: sidewall ring colour. Changing them is a uniform: no new shader.
export const TYRE_LOOK = { uTread: { value: 1 }, uBand: { value: new THREE.Color(0xf2c230) } };
export function installTyreShader(mat) {
  if (mat.userData.tread) return; mat.userData.tread = true;
  mat.customProgramCacheKey = () => 'rallyTyre';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTread = TYRE_LOOK.uTread; sh.uniforms.uBand = TYRE_LOOK.uBand;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTyP;').replace('#include <common>', '#include <common>\nuniform float uTread;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float r = length(position.yz); if (uTread < 0.5 && r > 0.3 && abs(position.x) < 0.06) objectNormal = vec3(0.0, position.yz / r); }').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTyP = position;\n{ float r = length(transformed.yz); if (uTread < 0.5 && r > 0.3) transformed.yz *= 0.3112 / r; } // (a slick has no tread blocks at all)');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTyP; uniform float uTread; uniform vec3 uBand;
float tyB(float x, float lo, float hi, float w) { return smoothstep(lo - w, lo + w, x) * (1.0 - smoothstep(hi - w, hi + w, x)); }
vec3 tyPerturb(vec3 p, vec3 n, vec2 dh, float fd) {
  vec3 sx = normalize(dFdx(p)), sy = normalize(dFdy(p)), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd; return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2));
}`).replace('#include <color_fragment>', `#include <color_fragment>
float tyH = 1.0, tyStud = 0.0, tyOn = 0.0;
{ float r = length(vTyP.yz), a = vTyP.x, t = atan(vTyP.y, vTyP.z) * 0.159155 + 0.5; // t: 0..1 round the tyre
  tyOn = step(0.3, r) * step(abs(a), 0.075);
  float fw = max(fwidth(t) * 1.954, fwidth(a)), w = fw * 0.75, far = clamp(fw * 90.0 - 0.5, 0.0, 1.0), h = 1.0, mean = 1.0;
  if (uTread > 0.5 && uTread < 1.5) { float c = floor((a + 0.07) / 0.0467), fa = fract((a + 0.07) / 0.0467), fu = fract(t * 60.0 + c * 0.5);
    h = tyB(fu, 0.0, 0.64, w / 0.0326) * tyB(fa, 0.1, 0.9, w / 0.0467); mean = 0.5; }
  else if (uTread > 1.5 && uTread < 2.5) { float b = abs(a), fu = fract((t * 1.954 + b * 0.9) / 0.0698 + (a < 0.0 ? 0.5 : 0.0)); // (28 big chevron blocks a side)
    h = tyB(fu, 0.04, 0.48, w / 0.0698) * tyB(b, 0.012, 0.068, w); mean = 0.4; }
  else if (uTread > 2.5) { float c = floor((a + 0.07) / 0.035), fa = fract((a + 0.07) / 0.035), fu = fract(t * 80.0 + c * 0.5);
    h = tyB(fu, 0.0, 0.72, w / 0.0244) * tyB(fa, 0.08, 0.92, w / 0.035); mean = 0.6;
    vec2 sd = vec2((fract(t * 40.0 + c * 0.37) - 0.5) * 0.04886, (fa - 0.5) * 0.035);
    tyStud = (1.0 - smoothstep(0.0028 - w, 0.0034 + w, length(sd))) * (1.0 - far); }
  tyH = mix(1.0, mix(h, mean, far), tyOn);
  diffuseColor.rgb *= mix(1.0, mix(uTread > 1.5 && uTread < 2.5 ? 0.22 : 0.38, 1.15, tyH), tyOn);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.63, 0.66), tyStud * tyOn);
  // the sidewall band: a coloured ring on both faces (the compound's mark)
  float sw = step(0.1, abs(a)) * tyB(r, 0.252, 0.27, fwidth(r) * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, uBand * 0.75, sw);
}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, uTread < 0.5 ? 0.6 : mix(0.97, 0.84, tyH), tyOn); roughnessFactor = mix(roughnessFactor, 0.32, tyStud * tyOn);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 1.0, tyStud * tyOn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 tyN = tyPerturb(-vViewPosition, normal, vec2(dFdx(tyH), dFdy(tyH)) * 0.35, faceDirection); // (derivatives outside the branch)
  if (tyOn > 0.5 && uTread > 0.5) normal = tyN; }`);
  };
}
(() => {
  const BODY_DROP = .55, FRONT = 1.95, REAR = -2.4, AXF = 1.1, AXR = -1.5, AXY = .3, TYRE_R = .311;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // monotone cubic spline through [[x,y],...]
  function spline(pts) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), n = xs.length, d = [], m = [], t = new Array(n);
    for (let i = 0; i < n - 1; i++) { d[i] = xs[i + 1] - xs[i]; m[i] = (ys[i + 1] - ys[i]) / d[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (m[i - 1] * m[i] <= 0) t[i] = 0;
      else { const a = 2 * d[i] + d[i - 1], b = d[i] + 2 * d[i - 1]; t[i] = (a + b) / (a / m[i - 1] + b / m[i]); }
    }
    return x => {
      if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (x > xs[i + 1]) i++;
      const h = d[i], s = (x - xs[i]) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * t[i] + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h * t[i + 1];
    };
  }

  /* ------------------------------------------------------------------
     VEHICLE DESIGNS. u = lon (front +). All heights in metres.
     ------------------------------------------------------------------ */
  const V = {
    rally: { // rally-prepped 5-door hatch: wide arches, big wing, roundels
      color: 0xb3201c, metal: .35, rough: .3, rust: 0, doors: 4, trim: 'black', archR: .385, flareF: .03, flareR: .035,
      bot: [[REAR, .27], [-2.2, .22], [-1.9, .19], [1.55, .19], [1.8, .2], [FRONT, .25]],
      belt: [[REAR, .9], [-2.25, .96], [-1.7, .97], [-1, .95], [0, .93], [.5, .91], [1.2, .86], [1.7, .81], [FRONT, .76]],
      top: [[REAR, .93], [-2.33, 1.0], [-2.2, 1.08], [-1.95, 1.22], [-1.65, 1.35], [-1.4, 1.4], [-.6, 1.415], [-.15, 1.41], [.05, 1.33], [.3, 1.15], [.55, .99], [.65, .97], [1.2, .9], [1.65, .84], [FRONT, .77]],
      hw: [[REAR, .9], [-2.2, .925], [0, .925], [1.6, .92], [FRONT, .9]],
      hwt: [[REAR, .74], [-2.2, .72], [-1.9, .66], [-1.5, .62], [-.3, .62], [.1, .67], [.55, .76], [1.4, .78], [FRONT, .76]],
      endF: [[.15, 1.88], [.3, 1.95], [.5, 1.95], [.7, 1.91], [.78, 1.85], [.82, 1.79]], endR: [[.2, -2.3], [.35, -2.4], [.85, -2.4], [1, -2.36], [1.2, -2.28]],
      zoneF: .42, zoneR: .32, nF: 2.5, nR: 3.2,
      ws: [-.06, .57], rw: [-2.2, -1.48], hoodRear: .6, trunk: { tg: true, u: -1.52, x: .66 },
      dlo: { fb: .5, ft: -.02, rb: -1.72, rt: -1.4, b: [-.52, -.44], q: null },
      doorF: [-.48, .58], doorR: [-1.38, -.48], bumpF: .54, bumpR: .5, cut: .58,
      head: { poly: [[.44, .64], [.82, .67], [.8, .76], [.46, .74]], r: .02, proj: [[.55, .69, .033], [.7, .7, .033]], drl: 'low' },
      tail: [{ poly: [[.44, .9], [.84, .91], [.83, .99], [.5, .98]], r: .015, kind: 'led' }],
      grille: { poly: [[0, .47], [.36, .47], [.4, .66], [0, .66]], r: .03, pat: 'hex', frame: 0 },
      intake: { poly: [[0, .26], [.62, .26], [.66, .38], [0, .38]], r: .03, pat: 'mesh' }, fogs: [[.72, .36, .04]],
      skirt: true, roundel: true, scoop: true,
      wheel: { style: 'rally', rim: .225, col: [.82, .64, .26], cal: [.85, .12, .06] }, extras: ['wing', 'mudflaps', 'roofvent', 'tow'],
      exh: [{ x: .55, r: .05, n: 1 }], mirrorU: .38
    },
    muscle: { // classic-modern fastback muscle coupe with twin stripes
      color: 0xb8231a, metal: .3, rough: .28, rust: 0, doors: 2, trim: 'chrome', archR: .37, flareF: .015, flareR: .045,
      bot: [[REAR, .3], [-2.25, .23], [-1.95, .2], [1.6, .2], [1.85, .22], [FRONT, .26]],
      belt: [[REAR, .9], [-2.2, .94], [-1.6, .95], [-1.2, .93], [-.5, .89], [.3, .88], [1, .85], [1.6, .82], [FRONT, .79]],
      top: [[REAR, .9], [-2.33, .95], [-2.0, .975], [-1.78, 1.0], [-1.2, 1.2], [-.82, 1.31], [-.45, 1.32], [-.25, 1.3], [0, 1.2], [.3, 1.0], [.45, .94], [1, .9], [1.6, .86], [FRONT, .8]],
      hw: [[REAR, .93], [-2.1, .945], [-1.5, .95], [-.8, .925], [.6, .915], [1.6, .91], [FRONT, .9]],
      hwt: [[REAR, .8], [-1.8, .8], [-1.5, .7], [-1.1, .62], [-.3, .62], [.25, .7], [.5, .78], [1.6, .8], [FRONT, .78]],
      endF: [[.18, 1.9], [.3, 1.95], [.66, 1.95], [.76, 1.92], [.82, 1.87]], endR: [[.22, -2.3], [.36, -2.4], [.8, -2.4], [.92, -2.36], [.98, -2.3]],
      zoneF: .36, zoneR: .34, nF: 3.2, nR: 3.4,
      ws: [-.2, .44], rw: [-1.75, -.86], hoodRear: .47, trunk: { tg: false, u: -1.82 },
      dlo: { fb: .34, ft: -.14, rb: -1.45, rt: -.85, b: null, q: [-.66, -.62] },
      doorF: [-.7, .42], doorR: null, bumpF: .54, bumpR: .56, cut: .62, stripes: true,
      head: { round: [[.62, .68, .066], [.44, .68, .052]] },
      tail: [{ poly: [[.36, .76], [.82, .76], [.82, .86], [.36, .86]], r: .012, kind: 'ribs' }],
      grille: { poly: [[0, .59], [.74, .59], [.74, .76], [0, .76]], r: .02, pat: 'bars', frame: 1 },
      intake: { poly: [[0, .26], [.42, .26], [.46, .36], [0, .36]], r: .03, pat: 'mesh' },
      wheel: { style: 'classic5', rim: .23, col: [.78, .79, .82], cal: [.08, .08, .09] }, extras: ['ducktail', 'hoodscoop', 'chromebumpers'],
      exh: [{ x: .62, r: .045, n: 2 }], mirrorU: .3
    },
    sedan: { // modern executive saloon
      color: 0x9ba1a8, metal: .55, rough: .28, rust: 0, doors: 4, trim: 'chrome', archR: .375, flareF: .008, flareR: .012,
      bot: [[REAR, .3], [-2.25, .23], [-2, .2], [1.6, .2], [1.85, .22], [FRONT, .27]],
      belt: [[REAR, .9], [-2.25, .955], [-1.9, .965], [-1.2, .955], [0, .93], [.5, .92], [1.1, .88], [1.6, .83], [FRONT, .77]],
      top: [[REAR, .92], [-2.32, .965], [-2, .99], [-1.88, 1.02], [-1.62, 1.2], [-1.3, 1.37], [-1, 1.425], [-.5, 1.445], [-.2, 1.43], [0, 1.38], [.3, 1.17], [.55, 1.0], [.65, .98], [1.2, .92], [1.65, .86], [FRONT, .79]],
      hw: [[REAR, .905], [-2.1, .925], [0, .93], [1.6, .925], [FRONT, .905]],
      hwt: [[REAR, .78], [-2, .78], [-1.85, .74], [-1.4, .64], [-.4, .63], [.2, .7], [.55, .77], [1.5, .79], [FRONT, .77]],
      endF: [[.18, 1.88], [.3, 1.95], [.55, 1.95], [.7, 1.92], [.78, 1.86], [.82, 1.8]], endR: [[.2, -2.3], [.34, -2.4], [.8, -2.4], [.93, -2.37], [1, -2.31]],
      zoneF: .44, zoneR: .34, nF: 2.4, nR: 3,
      ws: [-.04, .6], rw: [-1.86, -1.08], hoodRear: .62, trunk: { tg: false, u: -1.9 },
      dlo: { fb: .52, ft: .02, rb: -1.6, rt: -1.06, b: [-.5, -.42], q: [-1.38, -1.34] },
      doorF: [-.46, .58], doorR: [-1.36, -.46], bumpF: .55, bumpR: .54, cut: .64,
      head: { poly: [[.4, .655], [.84, .675], [.8, .745], [.44, .725]], r: .012, proj: [[.52, .692, .026], [.64, .698, .026]], drl: 'low' },
      tail: [{ poly: [[.36, .82], [.85, .82], [.86, .91], [.4, .915]], r: .015, kind: 'led' }, { poly: [[0, .86], [.36, .86], [.36, .875], [0, .875]], r: .003, kind: 'bar' }],
      grille: { poly: [[0, .47], [.3, .47], [.32, .68], [0, .68]], r: .035, pat: 'hex', frame: 1 },
      intake: { poly: [[0, .27], [.6, .27], [.64, .38], [0, .38]], r: .03, pat: 'mesh' }, fogs: [[.72, .36, .035]],
      wheel: { style: 'multi', rim: .24, col: [.74, .75, .78], cal: [.14, .14, .15] }, extras: ['lip', 'fin'],
      exh: [{ x: .56, r: .045, n: 1, oval: true }], mirrorU: .42
    },
    hatch: { // hot hatch
      color: 0x2c6b45, metal: .55, rough: .3, rust: 0, doors: 4, trim: 'black', archR: .375, flareF: .012, flareR: .015,
      bot: [[REAR, .3], [-2.22, .23], [-1.95, .2], [1.6, .2], [1.85, .22], [FRONT, .27]],
      belt: [[REAR, .94], [-2.2, 1.0], [-1.7, .99], [-1, .96], [0, .93], [.5, .92], [1.1, .88], [1.6, .83], [FRONT, .77]],
      top: [[REAR, .97], [-2.36, 1.12], [-2.22, 1.24], [-2.0, 1.36], [-1.7, 1.44], [-1.4, 1.46], [-.5, 1.46], [-.15, 1.445], [.05, 1.38], [.3, 1.17], [.55, 1.0], [.65, .98], [1.2, .92], [1.65, .86], [FRONT, .79]],
      hw: [[REAR, .91], [-2.2, .925], [0, .925], [1.6, .92], [FRONT, .9]],
      hwt: [[REAR, .74], [-2.25, .72], [-2.0, .66], [-1.6, .64], [-.3, .63], [.15, .7], [.55, .77], [1.5, .78], [FRONT, .76]],
      endF: [[.18, 1.9], [.3, 1.95], [.6, 1.95], [.74, 1.91], [.82, 1.84]], endR: [[.2, -2.31], [.36, -2.4], [.95, -2.4], [1.15, -2.38], [1.3, -2.34]],
      zoneF: .4, zoneR: .26, nF: 2.6, nR: 3.6,
      ws: [-.05, .57], rw: [-2.3, -1.8], hoodRear: .6, trunk: { tg: true, u: -1.78, x: .64 },
      dlo: { fb: .5, ft: .0, rb: -1.86, rt: -1.55, b: [-.52, -.44], q: [-1.42, -1.38] },
      doorF: [-.48, .58], doorR: [-1.4, -.48], bumpF: .55, bumpR: .56, cut: .62,
      head: { poly: [[.36, .68], [.82, .68], [.8, .775], [.36, .765]], r: .012, proj: [[.48, .72, .03], [.62, .722, .03]], drl: 'top' },
      tail: [{ poly: [[.48, .9], [.87, .9], [.87, 1.0], [.55, .99]], r: .015, kind: 'led' }],
      grille: { poly: [[0, .7], [.38, .7], [.38, .76], [0, .76]], r: .015, pat: 'bars', frame: 0, red: true },
      intake: { poly: [[0, .27], [.66, .27], [.7, .5], [0, .5]], r: .04, pat: 'hex' }, fogs: [[.62, .39, .02, 1]],
      skirt: true, wheel: { style: 'twin5', rim: .24, col: [.2, .2, .22], cal: [.8, .08, .06] }, extras: ['roofspoiler', 'fin', 'diffuser'],
      exh: [{ x: .32, r: .045, n: 2 }], mirrorU: .4
    },
    suv: { // modern premium SUV
      color: 0x22324a, metal: .6, rough: .3, rust: 0, doors: 4, trim: 'chrome', archR: .42, flareF: .02, flareR: .02,
      bot: [[REAR, .4], [-2.25, .33], [-2, .3], [1.6, .3], [1.85, .32], [FRONT, .38]],
      belt: [[REAR, 1.06], [-2.2, 1.1], [-1.8, 1.1], [-1, 1.08], [0, 1.06], [.7, 1.05], [1.3, 1.02], [1.7, 1.0], [FRONT, .97]],
      top: [[REAR, 1.1], [-2.37, 1.42], [-2.28, 1.6], [-2.1, 1.7], [-1.5, 1.73], [-.4, 1.74], [-.05, 1.73], [.15, 1.66], [.4, 1.42], [.7, 1.16], [.8, 1.13], [1.4, 1.09], [1.75, 1.05], [FRONT, .99]],
      hw: [[REAR, .92], [-2.1, .935], [0, .94], [1.6, .935], [FRONT, .92]],
      hwt: [[REAR, .78], [-2.25, .74], [-2.05, .7], [-1.5, .69], [-.1, .68], [.35, .74], [.75, .8], [1.5, .81], [FRONT, .79]],
      endF: [[.3, 1.88], [.45, 1.95], [.8, 1.95], [.94, 1.92], [1.0, 1.86], [1.03, 1.8]], endR: [[.32, -2.32], [.48, -2.4], [1.1, -2.4], [1.4, -2.38], [1.65, -2.34]],
      zoneF: .42, zoneR: .26, nF: 3.2, nR: 4,
      ws: [.12, .74], rw: [-2.33, -2.1], hoodRear: .82, trunk: { tg: true, u: -2.1, x: .7 },
      dlo: { fb: .66, ft: .16, rb: -2.14, rt: -2.04, b: [-.5, -.42], q: [-1.6, -1.56] },
      doorF: [-.46, .78], doorR: [-1.5, -.46], bumpF: .66, bumpR: .66, cut: .76, cladding: .5, roofBlack: false,
      head: { poly: [[.42, .81], [.84, .83], [.83, .93], [.44, .91]], r: .015, proj: [[.53, .87, .032], [.68, .876, .032], [.79, .88, .022]], drl: 'low' },
      tail: [{ poly: [[.5, 1.0], [.88, 1.0], [.88, 1.12], [.56, 1.1]], r: .015, kind: 'led' }, { poly: [[0, 1.05], [.5, 1.05], [.5, 1.065], [0, 1.065]], r: .003, kind: 'bar' }],
      grille: { poly: [[0, .55], [.36, .55], [.38, .89], [0, .89]], r: .03, pat: 'vbars', frame: 1 },
      intake: { poly: [[0, .38], [.56, .38], [.6, .5], [0, .5]], r: .03, pat: 'mesh' }, fogs: [[.7, .47, .035]],
      wheel: { style: 'y5', rim: .245, col: [.6, .61, .64], cal: [.14, .14, .15] }, extras: ['rails', 'roofspoiler', 'fin'],
      exh: [{ x: .58, r: .05, n: 1, oval: true }], mirrorU: .62
    },
    van: { // panel van
      color: 0x5d6648, metal: .15, rough: .4, rust: 0, doors: 2, trim: 'black', archR: .41, flareF: .0, flareR: .0,
      bot: [[REAR, .42], [-2.25, .34], [-2, .32], [1.6, .32], [1.85, .34], [FRONT, .4]],
      belt: [[REAR, 1.12], [-1.5, 1.12], [-.2, 1.12], [.3, 1.12], [.8, 1.12], [1.3, 1.08], [1.7, 1.03], [FRONT, .96]],
      top: [[REAR, 1.6], [-2.38, 1.9], [-2.3, 1.95], [-1.8, 1.97], [.0, 1.97], [.2, 1.95], [.45, 1.82], [.75, 1.45], [.98, 1.2], [1.08, 1.17], [1.5, 1.11], [1.8, 1.05], [FRONT, .98]],
      hw: [[REAR, .93], [-2, .94], [0, .94], [1.6, .93], [FRONT, .91]],
      hwt: [[REAR, .86], [-2, .86], [.2, .86], [.6, .82], [1.05, .82], [1.6, .8], [FRONT, .78]],
      endF: [[.3, 1.88], [.45, 1.95], [.82, 1.95], [.95, 1.92], [1.0, 1.86]], endR: [[.34, -2.33], [.5, -2.4], [1.8, -2.4], [1.92, -2.37], [1.97, -2.33]],
      zoneF: .38, zoneR: .14, nF: 3, nR: 5,
      ws: [.42, 1.04], rw: [-2.4, -2.4], hoodRear: 1.12, trunk: { tg: true, u: -2.2, x: .82, barn: true },
      dlo: { fb: 1.0, ft: .48, rb: -.1, rt: -.06, b: null, q: null, rearwin: true },
      doorF: [-.12, 1.04], doorR: null, bumpF: .62, bumpR: .62, cut: .8, slide: [-1.25, -.15], cladding: .48, darkBumpers: true,
      head: { poly: [[.46, .83], [.84, .84], [.84, .97], [.48, .95]], r: .02, proj: [[.6, .895, .045], [.75, .9, .03]], drl: 'low' },
      tail: [{ poly: [[.8, .62], [.9, .62], [.9, 1.12], [.8, 1.12]], r: .01, kind: 'stack' }],
      grille: { poly: [[0, .63], [.4, .63], [.42, .89], [0, .89]], r: .03, pat: 'slats', frame: 0 },
      intake: { poly: [[0, .4], [.5, .4], [.52, .5], [0, .5]], r: .02, pat: 'mesh' },
      wheel: { style: 'steel', rim: .2, col: [.55, .56, .58], cal: [.12, .12, .13] }, extras: ['rack', 'steps'],
      exh: [{ x: -.62, r: .04, n: 1, down: true }], mirrorU: 1.0, bigMirror: true
    },
    estate: { // boxy 80s estate: long flat roof, upright tailgate, tall rear lamps
      color: 0x2f4a6b, metal: .2, rough: .34, rust: .12, doors: 4, trim: 'chrome', archR: .37, flareF: .004, flareR: .004,
      bot: [[REAR, .3], [-2.25, .23], [-2, .2], [1.6, .2], [1.85, .22], [FRONT, .27]],
      belt: [[REAR, .93], [-2.2, .95], [-1, .95], [0, .94], [.6, .93], [1.2, .9], [1.7, .87], [FRONT, .84]],
      top: [[REAR, .96], [-2.37, 1.2], [-2.3, 1.38], [-2.15, 1.45], [-1.6, 1.47], [-.5, 1.47], [-.12, 1.455], [.02, 1.4], [.28, 1.18], [.5, 1.0], [.6, .975], [1.2, .94], [1.7, .9], [FRONT, .86]],
      hw: [[REAR, .9], [-2.2, .915], [0, .92], [1.6, .915], [FRONT, .9]],
      hwt: [[REAR, .76], [-2.3, .74], [-2.1, .7], [-1.5, .68], [-.3, .67], [.1, .72], [.5, .79], [1.5, .81], [FRONT, .8]],
      endF: [[.2, 1.9], [.3, 1.95], [.8, 1.95], [.86, 1.93]], endR: [[.22, -2.33], [.36, -2.4], [1.2, -2.4], [1.38, -2.38], [1.46, -2.35]],
      zoneF: .34, zoneR: .2, nF: 4, nR: 4.5,
      ws: [-.04, .52], rw: [-2.36, -2.12], hoodRear: .55, trunk: { tg: true, u: -2.12, x: .68 },
      dlo: { fb: .46, ft: .02, rb: -2.14, rt: -2.06, b: [-.5, -.43], q: [-1.44, -1.39] },
      doorF: [-.47, .54], doorR: [-1.4, -.47], bumpF: .5, bumpR: .5, cut: .62, darkBumpers: true,
      head: { rect: [[.63, .715, .2, .075]], ind: [[.7, .42, .11, .022]] },
      tail: [{ poly: [[.69, .6], [.85, .6], [.85, .9], [.69, .9]], r: .008, kind: 'stack' }],
      grille: { poly: [[0, .645], [.4, .645], [.4, .785], [0, .785]], r: .008, pat: 'slats', frame: 1 },
      intake: { poly: [[0, .29], [.5, .29], [.5, .35], [0, .35]], r: .01, pat: 'mesh' },
      wheel: { style: 'turbine', rim: .215, col: [.7, .71, .74], cal: [.12, .12, .13] }, extras: ['rails', 'mudflaps'],
      exh: [{ x: .55, r: .04, n: 1 }], mirrorU: .4
    },
    pickup: { // old farm pickup: upright cab, open bed with a drop tailgate, roll bar, white steel wheels
      color: 0xc9c2ac, metal: .08, rough: .42, rust: .3, doors: 2, trim: 'chrome', archR: .41, flareF: .012, flareR: .012,
      bot: [[REAR, .4], [-2.25, .34], [-2, .31], [1.6, .31], [1.85, .33], [FRONT, .39]],
      belt: [[REAR, 1.03], [-2.2, 1.04], [-1, 1.04], [0, 1.04], [.7, 1.03], [1.3, 1.01], [1.7, .99], [FRONT, .96]],
      top: [[REAR, 1.05], [-1.0, 1.06], [-.92, 1.08], [-.84, 1.5], [-.76, 1.61], [-.55, 1.65], [-.05, 1.65], [.12, 1.59], [.38, 1.37], [.66, 1.13], [.76, 1.1], [1.4, 1.06], [1.75, 1.02], [FRONT, .98]],
      hw: [[REAR, .92], [-2.1, .93], [0, .935], [1.6, .93], [FRONT, .915]],
      hwt: [[REAR, .84], [-1.0, .84], [-.9, .74], [-.6, .68], [-.1, .68], [.35, .74], [.75, .8], [1.5, .81], [FRONT, .8]],
      endF: [[.3, 1.9], [.42, 1.95], [.9, 1.95], [.98, 1.93]], endR: [[.34, -2.34], [.48, -2.4], [1.0, -2.4], [1.08, -2.4]],
      zoneF: .34, zoneR: .12, nF: 4, nR: 5,
      ws: [.1, .7], rw: [-.93, -.75], hoodRear: .78, trunk: { tg: true, u: -2.26, x: .8, drop: true },
      dlo: { fb: .62, ft: .14, rb: -.7, rt: -.62, b: null, q: null },
      doorF: [-.62, .74], doorR: null, bumpF: .6, bumpR: .58, cut: .76,
      bed: { u0: -2.24, u1: -1.0, floor: .74 },
      head: { rect: [[.66, .82, .15, .075]], ind: [[.66, .7, .15, .022]] },
      tail: [{ poly: [[.75, .66], [.86, .66], [.86, .98], [.75, .98]], r: .008, kind: 'stack' }],
      grille: { poly: [[0, .72], [.48, .72], [.48, .9], [0, .9]], r: .01, pat: 'bars', frame: 1 },
      intake: { poly: [[0, .4], [.5, .4], [.5, .47], [0, .47]], r: .01, pat: 'mesh' },
      wheel: { style: 'wagon', rim: .205, col: [.86, .85, .8], cal: [.12, .12, .13] }, extras: ['chromebumpers', 'rollbar', 'mudflaps'],
      exh: [{ x: .62, r: .04, n: 1 }], mirrorU: .6, bigMirror: true
    },
    coupe: { // low 80s grand-tourer coupe: long bonnet, short notchback cabin, ribbed rear lamps, lattice wheels
      color: 0x6c1f2a, metal: .5, rough: .26, rust: .04, doors: 2, trim: 'chrome', archR: .365, flareF: .006, flareR: .01,
      bot: [[REAR, .29], [-2.25, .22], [-1.95, .19], [1.6, .19], [1.85, .21], [FRONT, .25]],
      belt: [[REAR, .86], [-2.2, .89], [-1.5, .9], [-.5, .89], [.3, .87], [1, .84], [1.6, .8], [FRONT, .76]],
      top: [[REAR, .87], [-2.3, .9], [-1.7, .92], [-1.52, .94], [-1.22, 1.16], [-1.0, 1.28], [-.75, 1.315], [-.35, 1.315], [-.2, 1.295], [0, 1.19], [.25, .98], [.38, .92], [1, .88], [1.6, .83], [FRONT, .78]],
      hw: [[REAR, .9], [-2.1, .92], [-1.5, .925], [-.8, .92], [.6, .915], [1.6, .905], [FRONT, .89]],
      hwt: [[REAR, .8], [-1.7, .8], [-1.5, .72], [-1.1, .62], [-.3, .62], [.2, .7], [.45, .78], [1.6, .8], [FRONT, .78]],
      endF: [[.18, 1.9], [.28, 1.95], [.7, 1.95], [.78, 1.93]], endR: [[.2, -2.32], [.34, -2.4], [.8, -2.4], [.88, -2.38]],
      zoneF: .38, zoneR: .3, nF: 3.4, nR: 3.6,
      ws: [-.22, .4], rw: [-1.5, -1.02], hoodRear: .43, trunk: { tg: false, u: -1.56 },
      dlo: { fb: .3, ft: -.16, rb: -1.22, rt: -.98, b: null, q: null },
      doorF: [-.72, .38], doorR: null, bumpF: .5, bumpR: .52, cut: .6,
      head: { rect: [[.63, .665, .2, .052]], ind: [[.72, .4, .1, .02]] },
      tail: [{ poly: [[.3, .69], [.86, .69], [.86, .8], [.3, .8]], r: .01, kind: 'ribs' }],
      grille: { poly: [[0, .575], [.4, .575], [.4, .72], [0, .72]], r: .01, pat: 'bars', frame: 1 },
      intake: { poly: [[0, .25], [.46, .25], [.5, .32], [0, .32]], r: .02, pat: 'mesh' }, fogs: [[.5, .4, .04]],
      wheel: { style: 'lattice', rim: .225, col: [.8, .78, .7], cal: [.1, .1, .11] }, extras: ['chromebumpers', 'lip'],
      exh: [{ x: .5, r: .04, n: 2 }], mirrorU: .26
    },
    mini: { // small boxy 80s three-door hatch: black bumpers, square lamps, four-spoke alloys
      color: 0xd1a51e, metal: .08, rough: .36, rust: .18, doors: 2, trim: 'black', archR: .365, flareF: .01, flareR: .01,
      bot: [[REAR, .3], [-2.22, .23], [-1.95, .2], [1.6, .2], [1.85, .22], [FRONT, .27]],
      belt: [[REAR, .9], [-2.2, .93], [-1, .93], [0, .92], [.6, .91], [1.2, .88], [1.7, .85], [FRONT, .82]],
      top: [[REAR, .94], [-2.36, 1.08], [-2.2, 1.26], [-2.0, 1.38], [-1.75, 1.42], [-.5, 1.43], [-.15, 1.415], [.02, 1.36], [.28, 1.14], [.48, .98], [.58, .955], [1.2, .92], [1.7, .88], [FRONT, .84]],
      hw: [[REAR, .89], [-2.2, .9], [0, .905], [1.6, .9], [FRONT, .885]],
      hwt: [[REAR, .74], [-2.25, .72], [-2.0, .67], [-1.6, .65], [-.3, .65], [.12, .7], [.5, .77], [1.5, .79], [FRONT, .78]],
      endF: [[.2, 1.76], [.3, 1.8], [.78, 1.8], [.84, 1.78]], endR: [[.2, -2.06], [.36, -2.13], [.92, -2.13], [1.12, -2.1], [1.3, -2.02]], // short overhangs: the ends are pulled in (wheelbase is fixed by the physics)
      zoneF: .34, zoneR: .46, nF: 4, nR: 4, tailU: -2.13,
      ws: [-.04, .5], rw: [-2.08, -1.84], hoodRear: .53, trunk: { tg: true, u: -1.82, x: .66 },
      dlo: { fb: .44, ft: .0, rb: -1.9, rt: -1.62, b: [-.76, -.68], q: null },
      doorF: [-.72, .52], doorR: null, bumpF: .52, bumpR: .54, cut: .62, darkBumpers: true,
      head: { rect: [[.66, .71, .15, .068]], ind: [[.66, .44, .1, .02]], bezel: 'black' },
      tail: [{ poly: [[.48, .71], [.85, .71], [.85, .87], [.48, .87]], r: .008, kind: 'hstack' }],
      grille: { poly: [[0, .645], [.48, .645], [.48, .775], [0, .775]], r: .006, pat: 'slats', frame: 0 },
      intake: { poly: [[0, .29], [.5, .29], [.5, .35], [0, .35]], r: .01, pat: 'mesh' },
      wheel: { style: 'slot4', rim: .2, col: [.72, .73, .75], cal: [.12, .12, .13] }, extras: ['mudflaps'],
      exh: [{ x: .5, r: .035, n: 1 }], mirrorU: .38
    },
    lada: { // old Eastern-bloc three-box saloon: four round lamps, chrome grille and bumpers, moon hubcaps
      color: 0xc9b98a, metal: .04, rough: .44, rust: .36, doors: 4, trim: 'chrome', archR: .36, flareF: .0, flareR: .0,
      bot: [[REAR, .31], [-2.25, .25], [-2, .23], [1.6, .23], [1.85, .25], [FRONT, .29]],
      belt: [[REAR, .88], [-2.2, .9], [-1, .9], [0, .9], [.7, .89], [1.3, .87], [FRONT, .83]],
      top: [[REAR, .89], [-2.3, .92], [-1.75, .93], [-1.62, .95], [-1.38, 1.2], [-1.2, 1.36], [-.95, 1.405], [-.3, 1.415], [-.1, 1.395], [.05, 1.33], [.3, 1.12], [.48, .96], [.56, .94], [1.2, .91], [1.7, .88], [FRONT, .85]],
      hw: [[REAR, .88], [-2.1, .895], [0, .9], [1.6, .895], [FRONT, .88]],
      hwt: [[REAR, .78], [-1.8, .78], [-1.6, .72], [-1.3, .66], [-.2, .66], [.1, .7], [.5, .78], [1.5, .8], [FRONT, .79]],
      endF: [[.22, 1.91], [.3, 1.95], [.8, 1.95], [.86, 1.93]], endR: [[.22, -2.34], [.34, -2.4], [.84, -2.4], [.9, -2.38]],
      zoneF: .3, zoneR: .28, nF: 4.5, nR: 4.5,
      ws: [-.02, .5], rw: [-1.62, -1.22], hoodRear: .53, trunk: { tg: false, u: -1.66 },
      dlo: { fb: .44, ft: .02, rb: -1.42, rt: -1.18, b: [-.47, -.41], q: null },
      doorF: [-.44, .52], doorR: [-1.3, -.44], bumpF: .5, bumpR: .5, cut: .6,
      head: { round: [[.72, .71, .068], [.53, .71, .068]] },
      tail: [{ poly: [[.4, .68], [.85, .68], [.85, .8], [.4, .8]], r: .006, kind: 'hstack' }],
      grille: { poly: [[0, .635], [.42, .635], [.42, .785], [0, .785]], r: .005, pat: 'vbars', frame: 1 },
      intake: { poly: [[0, .31], [.4, .31], [.4, .36], [0, .36]], r: .01, pat: 'mesh' },
      wheel: { style: 'dish', rim: .2, col: [.88, .89, .92], cal: [.12, .12, .13] }, extras: ['chromebumpers'],
      exh: [{ x: .5, r: .032, n: 1 }], mirrorU: .4
    },
    niva: { // small lifted country 4x4: short three-door body, round lamps with indicators above, dark steel wheels
      color: 0x8a2f24, metal: .04, rough: .46, rust: .3, doors: 2, trim: 'black', archR: .42, flareF: .02, flareR: .02,
      bot: [[REAR, .43], [-2.2, .37], [-1.95, .34], [1.6, .34], [1.85, .36], [FRONT, .41]],
      belt: [[REAR, 1.0], [-2.2, 1.02], [-1, 1.02], [0, 1.01], [.6, 1.0], [1.2, .98], [1.7, .96], [FRONT, .93]],
      top: [[REAR, 1.03], [-2.36, 1.2], [-2.2, 1.42], [-2.0, 1.54], [-1.75, 1.58], [-.5, 1.59], [-.15, 1.575], [.02, 1.52], [.26, 1.3], [.46, 1.1], [.56, 1.07], [1.2, 1.03], [1.7, .99], [FRONT, .95]],
      hw: [[REAR, .9], [-2.2, .91], [0, .915], [1.6, .91], [FRONT, .895]],
      hwt: [[REAR, .74], [-2.25, .72], [-2.0, .67], [-1.6, .65], [-.3, .65], [.12, .7], [.5, .77], [1.5, .79], [FRONT, .78]],
      endF: [[.3, 1.76], [.42, 1.8], [.9, 1.8], [.96, 1.78]], endR: [[.32, -2.06], [.48, -2.13], [1.0, -2.13], [1.2, -2.1], [1.4, -2.02]],
      zoneF: .34, zoneR: .46, nF: 4.5, nR: 4.5, tailU: -2.13,
      ws: [-.04, .48], rw: [-2.08, -1.86], hoodRear: .52, trunk: { tg: true, u: -1.84, x: .68 },
      dlo: { fb: .42, ft: .0, rb: -1.9, rt: -1.66, b: [-.76, -.68], q: null },
      doorF: [-.72, .5], doorR: null, bumpF: .62, bumpR: .62, cut: .74, darkBumpers: true,
      head: { round: [[.62, .8, .078]], ind: [[.62, .905, .085, .016]] },
      tail: [{ poly: [[.5, .8], [.85, .8], [.85, .93], [.5, .93]], r: .008, kind: 'hstack' }],
      grille: { poly: [[0, .725], [.46, .725], [.46, .875], [0, .875]], r: .006, pat: 'slats', frame: 0 },
      intake: { poly: [[0, .43], [.4, .43], [.4, .48], [0, .48]], r: .01, pat: 'mesh' },
      wheel: { style: 'wagon', rim: .2, col: [.16, .16, .17], cal: [.12, .12, .13] }, extras: ['mudflaps', 'tow', 'spare'],
      exh: [{ x: .55, r: .035, n: 1 }], mirrorU: .38
    },
    jeep: { // army-style field car: flat panels, upright screen, canvas top, drop tailgate with the spare wheel on it
      color: 0x566041, metal: .02, rough: .58, rust: .22, doors: 4, trim: 'black', archR: .42, flareF: .03, flareR: .03,
      bot: [[REAR, .46], [-2.2, .4], [-1.95, .37], [1.6, .37], [1.85, .39], [FRONT, .44]],
      belt: [[REAR, 1.04], [-2.2, 1.05], [0, 1.05], [.5, 1.05], [1.0, 1.04], [1.6, 1.03], [FRONT, 1.01]],
      top: [[REAR, 1.08], [-2.38, 1.5], [-2.3, 1.66], [-2.1, 1.72], [-.3, 1.74], [.28, 1.72], [.4, 1.68], [.5, 1.13], [.58, 1.1], [1.2, 1.09], [1.7, 1.07], [FRONT, 1.04]],
      hw: [[REAR, .9], [-2.1, .91], [0, .915], [1.6, .91], [FRONT, .9]],
      hwt: [[REAR, .78], [-2.2, .78], [.3, .78], [.45, .76], [.58, .66], [1.6, .64], [FRONT, .62]],
      endF: [[.36, 1.92], [.46, 1.95], [1.0, 1.95], [1.06, 1.94]], endR: [[.36, -2.36], [.46, -2.4], [1.6, -2.4], [1.72, -2.38]],
      zoneF: .2, zoneR: .14, nF: 6, nR: 6,
      ws: [.38, .52], rw: [-2.4, -2.4], hoodRear: .58, trunk: { tg: true, u: -2.27, x: .78, drop: true },
      dlo: { fb: .36, ft: .34, rb: -1.55, rt: -1.5, b: [-.52, -.44], q: null, rearwin: true },
      doorF: [-.5, .4], doorR: [-1.4, -.5], bumpF: .64, bumpR: .64, cut: .82, darkBumpers: true, canvas: [.17, .165, .1],
      head: { round: [[.56, .86, .085]], ind: [[.56, .735, .07, .018]] },
      tail: [{ poly: [[.74, .74], [.85, .74], [.85, .98], [.74, .98]], r: .008, kind: 'stack' }],
      grille: { poly: [[0, .76], [.4, .76], [.4, .97], [0, .97]], r: .01, pat: 'vbars', frame: 0 },
      intake: { poly: [[0, .47], [.4, .47], [.4, .52], [0, .52]], r: .01, pat: 'mesh' },
      wheel: { style: 'wagon', rim: .2, col: [.2, .23, .16], cal: [.12, .12, .13] }, extras: ['mudflaps', 'tow', 'spare'],
      exh: [{ x: .6, r: .035, n: 1 }], mirrorU: .44, bigMirror: true
    },
    loaf: { // forward-control country van ('loaf of bread'): rounded nose, driver over the front wheels, round lamps
      color: 0x6f7a66, metal: .03, rough: .5, rust: .28, doors: 2, trim: 'black', archR: .41, flareF: .0, flareR: .0,
      bot: [[REAR, .44], [-2.25, .38], [-2, .36], [1.6, .36], [1.82, .38], [FRONT, .44]],
      belt: [[REAR, 1.15], [-1.5, 1.15], [0, 1.15], [1.4, 1.15], [1.75, 1.13], [FRONT, 1.08]],
      top: [[REAR, 1.66], [-2.38, 1.92], [-2.28, 1.99], [-1.6, 2.03], [.5, 2.03], [1.0, 2.01], [1.3, 1.93], [1.55, 1.68], [1.75, 1.32], [1.83, 1.2], [FRONT, 1.12]],
      hw: [[REAR, .93], [-2, .94], [0, .94], [1.5, .935], [FRONT, .9]],
      hwt: [[REAR, .8], [-2, .8], [1.0, .8], [1.4, .78], [1.7, .76], [FRONT, .74]],
      endF: [[.42, 1.84], [.56, 1.92], [.8, 1.95], [1.12, 1.95]], endR: [[.36, -2.33], [.5, -2.4], [1.7, -2.4], [1.86, -2.37], [1.95, -2.32]],
      zoneF: .22, zoneR: .14, nF: 2.6, nR: 5,
      ws: [1.28, 1.74], rw: [-2.4, -2.4], hoodRear: 1.7, trunk: { tg: true, u: -2.2, x: .82 },
      dlo: { fb: 1.52, ft: 1.34, rb: -1.75, rt: -1.72, b: [.42, .54], q: [-.72, -.58], rearwin: true },
      doorF: [.54, 1.5], doorR: null, bumpF: .64, bumpR: .64, cut: .84, slide: [-.5, .42], darkBumpers: true,
      head: { round: [[.64, .86, .09]], ind: [[.64, .7, .08, .02]] },
      tail: [{ poly: [[.74, .7], [.85, .7], [.85, 1.0], [.74, 1.0]], r: .008, kind: 'stack' }],
      grille: { poly: [[0, .78], [.3, .78], [.3, .94], [0, .94]], r: .01, pat: 'slats', frame: 0 },
      intake: { poly: [[0, .47], [.4, .47], [.4, .52], [0, .52]], r: .01, pat: 'mesh' },
      wheel: { style: 'steel', rim: .2, col: [.5, .53, .47], cal: [.12, .12, .13] }, extras: ['mudflaps'],
      exh: [{ x: -.62, r: .04, n: 1, down: true }], mirrorU: 1.42, bigMirror: true
    },
    truck: { // old farm truck: narrow bonnet between rounded wings, tall cab, wooden drop-side bed loaded with hay bales
      color: 0x3f6a86, metal: .03, rough: .5, rust: .34, doors: 2, trim: 'black', archR: .42, flareF: .03, flareR: .0,
      bot: [[REAR, .5], [-2.25, .46], [-2, .44], [1.6, .4], [1.85, .42], [FRONT, .47]],
      belt: [[REAR, .98], [-1.1, .98], [-.95, 1.08], [0, 1.08], [.6, 1.06], [.8, .98], [1.3, .93], [1.7, .9], [FRONT, .86]],
      top: [[REAR, 1.0], [-1.05, 1.0], [-.95, 1.12], [-.86, 1.62], [-.76, 1.74], [-.5, 1.79], [.0, 1.79], [.18, 1.73], [.4, 1.5], [.6, 1.24], [.7, 1.2], [1.3, 1.17], [1.7, 1.12], [FRONT, 1.02]],
      hw: [[REAR, .93], [-2.1, .935], [0, .935], [1.6, .93], [FRONT, .9]],
      hwt: [[REAR, .86], [-1.05, .86], [-.92, .76], [-.6, .7], [0, .7], [.4, .72], [.66, .6], [1.4, .52], [FRONT, .46]],
      endF: [[.4, 1.86], [.52, 1.93], [.86, 1.95], [1.04, 1.94]], endR: [[.44, -2.36], [.52, -2.4], [.98, -2.4], [1.0, -2.4]],
      zoneF: .36, zoneR: .1, nF: 3, nR: 6,
      ws: [.16, .6], rw: [-.95, -.78], hoodRear: .7, trunk: { tg: true, u: -2.28, x: .84, drop: true },
      dlo: { fb: .56, ft: .2, rb: -.72, rt: -.66, b: null, q: null },
      doorF: [-.64, .66], doorR: null, bumpF: .62, bumpR: .6, cut: .8, darkBumpers: true,
      bed: { u0: -2.26, u1: -1.08, floor: .86 },
      head: { round: [[.68, .88, .085]], ind: [[.68, .75, .06, .018]] },
      tail: [{ poly: [[.76, .66], [.86, .66], [.86, .8], [.76, .8]], r: .008, kind: 'stack' }],
      grille: { poly: [[0, .78], [.36, .78], [.3, 1.04], [0, 1.04]], r: .02, pat: 'vbars', frame: 0 },
      intake: { poly: [[0, .5], [.4, .5], [.4, .55], [0, .55]], r: .01, pat: 'mesh' },
      wheel: { style: 'steel', rim: .2, col: [.3, .31, .3], cal: [.12, .12, .13] }, extras: ['mudflaps', 'stakes', 'hay'],
      exh: [{ x: -.62, r: .04, n: 1, down: true }], mirrorU: .52, bigMirror: true
    }
  };
  Mo = Object.keys(V);
  // The six rally-game cars (15 Nov), in the manner of the pictures he sent: not in `Mo`, so the open-world game and its traffic do not get them.
  Object.assign(V, {
    ridge: { // white four-door turbo saloon: red slash on the doors, big white wing, bonnet vent, white five-spoke wheels
      color: 0xeceeea, metal: .12, rough: .3, rust: 0, doors: 4, trim: 'black', archR: .385, flareF: .035, flareR: .042, livery: 'ridge', scoop: true,
      bot: [[REAR, .28], [-2.25, .22], [-2, .2], [1.6, .2], [1.85, .21], [FRONT, .25]],
      belt: [[REAR, .9], [-2.25, .955], [-1.9, .965], [-1.2, .955], [0, .93], [.5, .92], [1.1, .88], [1.6, .83], [FRONT, .77]],
      top: [[REAR, .92], [-2.32, .97], [-2, .995], [-1.88, 1.03], [-1.6, 1.2], [-1.3, 1.36], [-1, 1.415], [-.5, 1.435], [-.2, 1.42], [0, 1.37], [.3, 1.17], [.55, 1.0], [.65, .98], [1.2, .92], [1.65, .86], [FRONT, .79]],
      hw: [[REAR, .905], [-2.1, .925], [0, .93], [1.6, .925], [FRONT, .905]],
      hwt: [[REAR, .78], [-2, .78], [-1.85, .74], [-1.4, .64], [-.4, .63], [.2, .7], [.55, .77], [1.5, .79], [FRONT, .77]],
      endF: [[.18, 1.88], [.3, 1.95], [.55, 1.95], [.7, 1.92], [.78, 1.86], [.82, 1.8]], endR: [[.2, -2.3], [.34, -2.4], [.8, -2.4], [.93, -2.37], [1, -2.31]],
      zoneF: .42, zoneR: .3, nF: 2.6, nR: 3.2,
      ws: [-.04, .6], rw: [-1.86, -1.08], hoodRear: .62, trunk: { tg: false, u: -1.9 },
      dlo: { fb: .52, ft: .02, rb: -1.6, rt: -1.06, b: [-.5, -.42], q: [-1.38, -1.34] },
      doorF: [-.46, .58], doorR: [-1.36, -.46], bumpF: .55, bumpR: .54, cut: .64,
      head: { poly: [[.42, .655], [.84, .675], [.8, .745], [.46, .725]], r: .012, proj: [[.54, .692, .027], [.68, .698, .027]], drl: 'low' },
      tail: [{ poly: [[.38, .82], [.85, .82], [.86, .91], [.42, .915]], r: .012, kind: 'led' }],
      grille: { poly: [[0, .52], [.3, .52], [.32, .66], [0, .66]], r: .02, pat: 'hex', frame: 0 },
      intake: { poly: [[0, .27], [.66, .27], [.72, .44], [0, .44]], r: .03, pat: 'mesh' }, fogs: [[.76, .36, .04]],
      skirt: true, wheel: { style: 'twin5', rim: .235, col: [.9, .9, .92], cal: [.8, .06, .05] }, extras: ['roofvent', 'mudflaps', 'tow', 'fin'],
      wing: { u: -2.2, h: .21, span: 1.72, chord: .34, plate: [.62, .02, .035], plateH: .15, posts: [.5] },
      exh: [{ x: .55, r: .05, n: 1 }], mirrorU: .42
    },
    cub: { // small red hatch: white roof and bonnet stripes, chrome bumpers, big round lamps, a bar of four driving lights
      color: 0xb3161a, metal: .08, rough: .3, rust: 0, doors: 2, trim: 'chrome', archR: .365, flareF: .05, flareR: .05, livery: 'cub',
      bot: [[REAR, .3], [-2.0, .23], [-1.8, .2], [1.45, .2], [1.62, .22], [FRONT, .27]],
      belt: [[REAR, .86], [-2.0, .87], [-1, .885], [0, .88], [.6, .875], [1.2, .85], [1.6, .82], [FRONT, .8]],
      top: [[REAR, .86], [-1.96, .9], [-1.84, .94], [-1.62, 1.02], [-1.42, 1.25], [-1.2, 1.4], [-.9, 1.455], [-.3, 1.465], [-.1, 1.445], [.1, 1.36], [.35, 1.13], [.5, .96], [.58, .925], [1.2, .885], [1.5, .86], [FRONT, .83]],
      hw: [[REAR, .88], [-2.0, .895], [0, .9], [1.6, .895], [FRONT, .885]],
      hwt: [[REAR, .74], [-2.0, .72], [-1.7, .68], [-1.3, .66], [-.3, .66], [.12, .7], [.5, .77], [1.5, .79], [FRONT, .78]],
      endF: [[.2, 1.44], [.3, 1.55], [.5, 1.61], [.72, 1.63], [.84, 1.61]], endR: [[.2, -1.78], [.3, -1.88], [.5, -1.93], [.8, -1.95], [.92, -1.92]],
      zoneF: .32, zoneR: .3, nF: 2.2, nR: 2.4, tailU: -1.95,
      ws: [-.02, .52], rw: [-1.78, -1.3], hoodRear: .52, trunk: { tg: false, u: -1.86 },
      dlo: { fb: .46, ft: .0, rb: -1.5, rt: -1.28, b: null, q: null },
      doorF: [-.76, .5], doorR: null, bumpF: .52, bumpR: .52, cut: .62,
      head: { round: [[.6, .7, .092]], ind: [[.7, .52, .055, .018]] },
      tail: [{ poly: [[.62, .7], [.84, .7], [.84, .8], [.62, .8]], r: .012, kind: 'hstack' }],
      grille: { poly: [[0, .58], [.3, .58], [.3, .76], [0, .76]], r: .02, pat: 'bars', frame: 1 },
      intake: { poly: [[0, .28], [.5, .28], [.5, .34], [0, .34]], r: .01, pat: 'mesh' },
      wheel: { style: 'classic5', rim: .2, col: [.76, .77, .8], cal: [.12, .12, .13] }, extras: ['chromebumpers', 'mudflaps', 'tow'],
      spots: { y: .52, xs: [.14, .46], r: .075, bar: .5, out: .1 },
      exh: [{ x: .46, r: .035, n: 1 }], mirrorU: .34
    },
    sapphire: { // blue two-door saloon: yellow crescents, gold five-spoke wheels, tall blue wing, bonnet vent
      color: 0x1b3d99, metal: .5, rough: .26, rust: 0, doors: 2, trim: 'black', archR: .385, flareF: .03, flareR: .055, livery: 'sapphire', scoop: true,
      bot: [[REAR, .28], [-2.25, .22], [-2, .2], [1.6, .2], [1.85, .21], [FRONT, .25]],
      belt: [[REAR, .92], [-2.25, .96], [-1.7, .96], [-1, .945], [0, .93], [.5, .915], [1.1, .88], [1.6, .83], [FRONT, .77]],
      top: [[REAR, .93], [-2.34, .98], [-2.05, 1.0], [-1.92, 1.03], [-1.6, 1.19], [-1.25, 1.36], [-.9, 1.42], [-.4, 1.44], [-.15, 1.43], [.05, 1.37], [.32, 1.16], [.55, .99], [.65, .97], [1.2, .9], [1.65, .85], [FRONT, .79]],
      hw: [[REAR, .905], [-2.1, .93], [-1.5, .935], [0, .93], [1.6, .925], [FRONT, .905]],
      hwt: [[REAR, .78], [-2, .78], [-1.85, .74], [-1.4, .66], [-.4, .64], [.2, .7], [.55, .77], [1.5, .79], [FRONT, .77]],
      endF: [[.18, 1.88], [.3, 1.95], [.55, 1.95], [.7, 1.92], [.78, 1.86], [.82, 1.8]], endR: [[.2, -2.3], [.34, -2.4], [.8, -2.4], [.93, -2.37], [1, -2.31]],
      zoneF: .42, zoneR: .3, nF: 2.5, nR: 3.2,
      ws: [-.04, .6], rw: [-1.9, -1.1], hoodRear: .62, trunk: { tg: false, u: -1.96 },
      dlo: { fb: .5, ft: .0, rb: -1.62, rt: -1.08, b: [-.74, -.66], q: null },
      doorF: [-.74, .54], doorR: null, bumpF: .55, bumpR: .54, cut: .64,
      head: { poly: [[.42, .65], [.84, .68], [.82, .77], [.44, .74]], r: .014, proj: [[.54, .7, .03], [.7, .706, .03]], drl: 'low' },
      tail: [{ poly: [[.4, .82], [.85, .82], [.86, .91], [.44, .915]], r: .012, kind: 'led' }],
      grille: { poly: [[0, .5], [.28, .5], [.32, .66], [0, .66]], r: .02, pat: 'hex', frame: 0 },
      intake: { poly: [[0, .27], [.64, .27], [.7, .42], [0, .42]], r: .03, pat: 'mesh' }, fogs: [[.74, .35, .04]],
      skirt: true, wheel: { style: 'classic5', rim: .235, col: [.9, .68, .14], cal: [.1, .2, .72] }, extras: ['roofvent', 'mudflaps', 'tow'],
      wing: { u: -2.2, h: .26, span: 1.74, chord: .36, plate: [.05, .12, .4], plateH: .2, posts: [.52] },
      exh: [{ x: .55, r: .05, n: 1 }], mirrorU: .42
    },
    // white boxy THREE-door hatch (16 Nov: the base is the '80s small hatch `mini` of the earlier editions, Ats's wish; the white paint, the blue / red
    // sweep and the white multi-spoke wheels are the ones the Trio had): short overhangs, upright tailgate, black bumpers, blistered arches, roof spoiler
    trio: Object.assign({}, V.mini, {
      color: 0xf0efea, metal: .1, rough: .3, rust: 0, livery: 'trio', archR: .375, flareF: .04, flareR: .055,
      wheel: { style: 'multi', rim: .22, col: [.95, .95, .97], cal: [.8, .08, .06] }, extras: ['roofspoiler', 'mudflaps', 'tow'],
    }),
    solar: { // white and yellow boxy coupe: eight lamps in the nose, wide flared arches, huge two-level wing
      color: 0xeeeeE6, metal: .1, rough: .3, rust: 0, doors: 2, trim: 'black', archR: .385, flareF: .07, flareR: .09, livery: 'solar',
      bot: [[REAR, .3], [-2.25, .24], [-1.95, .21], [1.6, .21], [1.85, .23], [FRONT, .27]],
      belt: [[REAR, .9], [-2.2, .93], [-1.5, .94], [-.5, .92], [.3, .9], [1, .86], [1.6, .8], [FRONT, .77]],
      top: [[REAR, .93], [-2.33, .98], [-2.12, 1.03], [-1.9, 1.12], [-1.6, 1.24], [-1.25, 1.32], [-.9, 1.345], [-.3, 1.345], [-.05, 1.32], [.2, 1.12], [.45, .96], [.7, .91], [1.2, .87], [1.65, .83], [FRONT, .78]],
      hw: [[REAR, .9], [-2.1, .925], [-1.5, .93], [-.8, .925], [.6, .92], [1.6, .91], [FRONT, .9]],
      hwt: [[REAR, .78], [-1.9, .78], [-1.5, .72], [-1.1, .68], [-.3, .68], [.15, .72], [.45, .8], [1.6, .82], [FRONT, .8]],
      endF: [[.2, 1.9], [.3, 1.95], [.62, 1.95], [.74, 1.93], [.8, 1.9]], endR: [[.22, -2.32], [.34, -2.4], [.9, -2.4], [1.1, -2.37]],
      zoneF: .3, zoneR: .26, nF: 3.8, nR: 3.8,
      ws: [-.1, .46], rw: [-2.02, -1.3], hoodRear: .46, trunk: { tg: true, u: -2.02, x: .62 },
      dlo: { fb: .36, ft: -.08, rb: -1.5, rt: -1.1, b: null, q: null },
      doorF: [-.72, .4], doorR: null, bumpF: .52, bumpR: .54, cut: .6,
      head: { round: [[.74, .7, .066], [.52, .7, .066]] },
      tail: [{ poly: [[.3, .72], [.86, .72], [.86, .82], [.3, .82]], r: .01, kind: 'ribs' }],
      grille: { poly: [[0, .6], [.3, .6], [.3, .76], [0, .76]], r: .01, pat: 'bars', frame: 0 },
      intake: { poly: [[0, .26], [.5, .26], [.54, .34], [0, .34]], r: .02, pat: 'mesh' }, fogs: [[.66, .43, .058], [.43, .43, .058]],
      skirt: true, wheel: { style: 'classic5', rim: .235, col: [.86, .87, .9], cal: [.1, .1, .11] }, extras: ['mudflaps', 'tow'],
      wing: { u: -2.3, h: .26, span: 1.8, chord: .34, two: .12, col: 0x16161a, plate: [.95, .66, .0], plateH: .17, posts: [.55] },
      exh: [{ x: .5, r: .045, n: 1 }], mirrorU: .3
    },
    savanna: { // white coupe with a green and red ribbon: bull bar, snorkel, tall wing, white steel wheels
      color: 0xf0f0ea, metal: .1, rough: .3, rust: 0, doors: 2, trim: 'black', archR: .385, flareF: .03, flareR: .045, livery: 'savanna',
      bot: [[REAR, .28], [-2.25, .22], [-1.95, .2], [1.6, .2], [1.85, .21], [FRONT, .25]],
      belt: [[REAR, .9], [-2.2, .93], [-1.5, .94], [-.5, .92], [.3, .9], [1, .86], [1.6, .8], [FRONT, .76]],
      top: [[REAR, .9], [-2.33, .99], [-2.15, 1.06], [-1.9, 1.16], [-1.55, 1.27], [-1.2, 1.35], [-.7, 1.375], [-.3, 1.375], [-.05, 1.33], [.22, 1.12], [.5, .97], [.62, .93], [1.2, .88], [1.65, .83], [FRONT, .76]],
      hw: [[REAR, .9], [-2.1, .92], [-1.5, .925], [-.8, .92], [.6, .915], [1.6, .905], [FRONT, .89]],
      hwt: [[REAR, .78], [-2.2, .76], [-1.9, .7], [-1.5, .66], [-.3, .64], [.15, .7], [.5, .78], [1.6, .8], [FRONT, .78]],
      endF: [[.18, 1.9], [.28, 1.95], [.7, 1.95], [.78, 1.93]], endR: [[.2, -2.32], [.34, -2.4], [.8, -2.4], [.88, -2.38]],
      zoneF: .4, zoneR: .3, nF: 3.2, nR: 3.4,
      ws: [-.1, .46], rw: [-2.12, -1.42], hoodRear: .46, trunk: { tg: true, u: -1.9, x: .62 },
      dlo: { fb: .34, ft: -.14, rb: -1.5, rt: -1.06, b: null, q: null },
      doorF: [-.72, .4], doorR: null, bumpF: .5, bumpR: .52, cut: .6,
      head: { round: [[.66, .69, .085]], ind: [[.78, .5, .08, .02]] },
      tail: [{ poly: [[.3, .78], [.86, .78], [.86, .9], [.3, .9]], r: .012, kind: 'led' }],
      grille: { poly: [[0, .52], [.34, .52], [.34, .64], [0, .64]], r: .02, pat: 'bars', frame: 0 },
      intake: { poly: [[0, .27], [.5, .27], [.54, .38], [0, .38]], r: .02, pat: 'mesh' }, fogs: [[.3, .4, .045]],
      skirt: true, wheel: { style: 'wagon', rim: .225, col: [.94, .94, .91], cal: [.8, .08, .06] }, extras: ['bullbar', 'snorkel', 'mudflaps', 'tow', 'roofvent'],
      wing: { u: -2.18, h: .22, span: 1.5, chord: .3, plate: [.9, .9, .88], plateH: .22, posts: [.4] },
      exh: [{ x: .5, r: .045, n: 1 }], mirrorU: .3
    }
  });

  // NEW BODIES (26 Nov, approved by Ats): each rally car is a blend of three or four real rally cars of one type (traits only, never a
  // whole car, brand or livery), so that no two share a silhouette or a cross-section (`sec`). Built on the old car of the same name
  // (paint, wheels, extras, livery) and put in its place below.
  Object.assign(V, {
    // 90s four-door turbo saloon: upright six-light greenhouse and big bumper face (Lancer Evo), soft flanks and low lamps (Impreza
    // saloon), long flat bonnet, straight rising waist and a square boot (Sierra Cosworth 4x4)
    ridge2: Object.assign({}, V.ridge, {
      sec: { bulge: 1.4, crease: .6, ledge: .032, glass: .02, crown: 3.6, tuck: 1 },
      bot: [[REAR, .3], [-2.25, .23], [-2, .2], [1.6, .2], [1.85, .22], [FRONT, .27]],
      belt: [[REAR, .99], [-2.25, .995], [-1.8, .99], [-1, .965], [0, .935], [.6, .915], [1.2, .89], [1.7, .86], [FRONT, .82]],
      top: [[REAR, 1.0], [-2.34, 1.0], [-2.0, 1.0], [-1.86, 1.02], [-1.6, 1.2], [-1.3, 1.42], [-1.1, 1.45], [-.3, 1.455], [-.06, 1.43], [.1, 1.35], [.35, 1.15], [.58, 1.0], [.7, .975], [1.3, .935], [1.75, .9], [FRONT, .84]],
      hw: [[REAR, .91], [-2.1, .93], [0, .935], [1.6, .93], [FRONT, .91]],
      hwt: [[REAR, .8], [-1.9, .8], [-1.75, .74], [-1.4, .66], [-.4, .655], [.15, .7], [.6, .79], [1.5, .8], [FRONT, .79]],
      endF: [[.2, 1.86], [.3, 1.95], [.66, 1.95], [.78, 1.92], [.85, 1.86]], endR: [[.22, -2.32], [.34, -2.4], [.94, -2.4], [1.0, -2.37]],
      zoneF: .38, zoneR: .26, nF: 3.4, nR: 3.8,
      ws: [-.06, .6], rw: [-1.86, -1.28], hoodRear: .62, trunk: { tg: false, u: -1.88 },
      dlo: { fb: .55, ft: -.02, rb: -1.62, rt: -1.28, b: [-.52, -.44], q: [-1.4, -1.34] },
      // face: one full-width black band holding wide square-cut lamps and a slatted grille (Sierra), a deep bumper mouth with square fogs (Evo)
      head: { rect: [[.6, .74, .2, .056]], ind: [[.83, .74, .028, .046]], bezel: 'black' },
      tail: [{ poly: [[.36, .86], [.86, .86], [.87, .96], [.4, .96]], r: .012, kind: 'led' }],
      grille: { poly: [[0, .675], [.4, .675], [.4, .805], [0, .805]], r: .01, pat: 'bars', frame: 0 },
      intake: { poly: [[0, .27], [.52, .27], [.56, .5], [0, .5]], r: .03, pat: 'mesh' }, fogs: [[.7, .4, .05, 1]],
      bumpF: .58, bumpR: .58, cut: .68, mirrorU: .44,
    }),
    // 60s tiny two-door: wheels pushed to the corners, short flat bonnet, round lamps (Mini Cooper S), a domed roof falling to a short tail
    // and tall round flanks (Saab 96), a narrow body with add-on arches (Fiat Abarth 1000), a sloping, wrap-round glass house (Hillman Imp)
    cub2: Object.assign({}, V.cub, {
      sec: { bulge: 2.4, crease: .1, ledge: .05, glass: .03, crown: 2.0, tuck: 2.0, widest: .5 },
      archR: .37, flareF: .1, flareR: .1, fuelU: -1.78,
      bot: [[REAR, .3], [-1.98, .24], [-1.8, .21], [1.4, .21], [1.55, .24], [FRONT, .3]],
      belt: [[REAR, .8], [-2.0, .82], [-1.4, .83], [-.5, .83], [.4, .82], [1.2, .81], [1.6, .79], [FRONT, .76]],
      top: [[REAR, .82], [-2.04, .86], [-1.96, .93], [-1.8, 1.05], [-1.55, 1.2], [-1.25, 1.33], [-.95, 1.4], [-.55, 1.425], [-.2, 1.41], [0, 1.36], [.2, 1.18], [.34, 1.0], [.44, .92], [1.0, .88], [1.4, .85], [1.6, .82], [FRONT, .78]],
      hw: [[REAR, .76], [-1.9, .79], [-1.2, .81], [0, .81], [1.2, .8], [FRONT, .76]],
      hwt: [[REAR, .6], [-1.9, .6], [-1.5, .6], [-1.0, .64], [-.3, .66], [.2, .7], [.5, .72], [1.4, .72], [FRONT, .68]],
      endF: [[.24, 1.6], [.3, 1.65], [.55, 1.68], [.75, 1.66], [.84, 1.6]], endR: [[.24, -1.98], [.32, -2.04], [.6, -2.07], [.78, -2.05], [.86, -2.0]],
      zoneF: .3, zoneR: .36, nF: 2.3, nR: 2.2, tailU: -2.07,
      ws: [.0, .42], rw: [-1.9, -1.3], hoodRear: .44, trunk: { tg: false, u: -1.92 },
      dlo: { fb: .32, ft: .02, rb: -1.55, rt: -1.25, b: null, q: null },
      doorF: [-.84, .4], doorR: null, bumpF: .48, bumpR: .5, cut: .6,
      head: { round: [[.56, .66, .085]], ind: [[.68, .48, .05, .018]] },
      tail: [{ poly: [[.48, .6], [.6, .6], [.6, .73], [.48, .73]], r: .02, kind: 'hstack' }],
      grille: { poly: [[0, .5], [.36, .5], [.36, .72], [0, .72]], r: .03, pat: 'bars', frame: 1 },
      intake: { poly: [[0, .3], [.4, .3], [.4, .34], [0, .34]], r: .01, pat: 'mesh' },
      spots: { y: .48, xs: [.14, .44], r: .07, bar: .46, out: .1 }, mirrorU: .3,
    }),
    // 90s three-door liftback coupe: the long, shallow liftback glass and a short tail (Celica GT-Four), wide blistered hips and a bonnet
    // scoop (Impreza 22B), a low round nose with slim lamps (323 GTX), a compact, high tail (Sunny GTI-R)
    sapphire2: Object.assign({}, V.sapphire, {
      sec: { bulge: 1.9, crease: .25, ledge: .045, glass: .035, crown: 2.4, tuck: 1.2 },
      flareF: .04, flareR: .085,
      bot: [[REAR, .3], [-2.15, .23], [-1.9, .2], [1.6, .2], [1.82, .21], [FRONT, .24]],
      belt: [[REAR, .97], [-2.15, .985], [-1.8, .98], [-1, .95], [0, .91], [.6, .885], [1.2, .85], [1.65, .8], [FRONT, .74]],
      top: [[REAR, .98], [-2.3, 1.0], [-2.16, 1.03], [-1.9, 1.1], [-1.4, 1.22], [-.9, 1.27], [-.45, 1.3], [-.2, 1.295], [0, 1.25], [.3, 1.1], [.6, .95], [.72, .92], [1.3, .85], [1.7, .78], [FRONT, .72]],
      hw: [[REAR, .9], [-2.1, .93], [-1.4, .935], [0, .915], [1.6, .91], [FRONT, .88]],
      hwt: [[REAR, .8], [-2.2, .78], [-1.9, .66], [-1.2, .56], [-.4, .56], [.2, .64], [.6, .76], [1.5, .78], [FRONT, .74]],
      endF: [[.18, 1.86], [.26, 1.92], [.5, 1.93], [.64, 1.9], [.72, 1.84]], endR: [[.22, -2.25], [.34, -2.33], [.9, -2.33], [1.0, -2.3]],
      zoneF: .44, zoneR: .3, nF: 2.6, nR: 3.0, tailU: -2.33,
      ws: [-.24, .7], rw: [-2.12, -.7], hoodRear: .72, trunk: { tg: true, u: -2.1, x: .62 },
      dlo: { fb: .6, ft: -.15, rb: -1.55, rt: -.75, b: [-.78, -.72], q: null },
      doorF: [-.78, .6], doorR: null, bumpF: .52, bumpR: .56, cut: .62,
      // face: four small round lamps in a row (Celica), no grille above the bumper but a slot (323 GTX), a big rounded mouth (22B)
      head: { round: [[.73, .628, .044], [.6, .632, .044]] },
      tail: [{ poly: [[.3, .84], [.86, .84], [.86, .9], [.3, .9]], r: .01, kind: 'led' }],
      grille: { poly: [[0, .575], [.2, .575], [.19, .595], [0, .595]], r: .008, pat: 'mesh', frame: 0 },
      intake: { poly: [[0, .29], [.46, .29], [.52, .5], [0, .5]], r: .07, pat: 'hex' }, fogs: [[.72, .38, .04]],
      wing: { u: -2.18, h: .2, span: 1.7, chord: .32, plate: [.05, .12, .4], plateH: .2, posts: [.5] }, mirrorU: .52,
    }),
    // 80s boxy three-door hot hatch: square glass house with flat side glass and box arches (Delta Integrale), a short nose and a slightly
    // raked hatch (205 T16), wide rear hips over the rear wheels (Renault 5 Turbo), a thick upright rear pillar (Golf GTI)
    trio2: Object.assign({}, V.trio, {
      sec: { bulge: .3, crease: .85, ledge: .028, glass: .004, crown: 5, tuck: .7, shoulder: .8 },
      archR: .37, flareF: .06, flareR: .085, fuelU: -1.7,
    }),
    // Group B mid-engine wedge: a low cab pushed forward with a long flat engine deck and a big wing behind it (Lancia 037), a short wedge nose
    // and a wrap-round screen (Stratos), a short, high roof with scoops at its back edge and a square tail full of vents (RS200)
    solar2: Object.assign({}, V.solar, {
      sec: { bulge: .6, crease: .85, ledge: .055, glass: .01, crown: 4.5, tuck: .9, shoulder: .9 },
      flareF: .08, flareR: .12,
      bot: [[REAR, .26], [-2.2, .2], [-1.95, .17], [1.6, .17], [1.8, .18], [FRONT, .2]],
      belt: [[REAR, .88], [-2.2, .9], [-1.6, .93], [-.7, .93], [0, .86], [.5, .8], [1.1, .74], [1.6, .69], [FRONT, .64]],
      top: [[REAR, .9], [-2.3, .94], [-2.0, 1.0], [-1.6, 1.07], [-1.2, 1.13], [-.85, 1.18], [-.62, 1.215], [-.5, 1.235], [-.1, 1.24], [.12, 1.2], [.35, 1.05], [.62, .88], [.78, .8], [1.2, .74], [1.6, .69], [FRONT, .64]],
      hw: [[REAR, .9], [-2.0, .94], [-1.2, .95], [0, .92], [1.0, .91], [1.6, .9], [FRONT, .87]],
      fuelU: -1.95,
      hwt: [[REAR, .8], [-2.0, .78], [-1.4, .7], [-.8, .64], [-.6, .62], [-.1, .62], [.3, .68], [.75, .82], [1.5, .82], [FRONT, .78]],
      endF: [[.17, 1.86], [.24, 1.93], [.38, 1.95], [.5, 1.93], [.6, 1.88]], endR: [[.2, -2.3], [.3, -2.36], [.95, -2.36], [1.02, -2.33]],
      zoneF: .4, zoneR: .2, nF: 3.0, nR: 5.5, tailU: -2.36,
      ws: [-.08, .76], rw: [-.9, -.62], hoodRear: .76, trunk: { tg: false, u: -.95 },
      dlo: { fb: .62, ft: .05, rb: -.62, rt: -.45, b: null, q: null },
      doorF: [-.62, .6], doorR: null, bumpF: .44, bumpR: .5, cut: .54,
      head: { round: [[.66, .55, .06], [.5, .55, .06]] },
      tail: [{ poly: [[.5, .7], [.84, .7], [.84, .8], [.5, .8]], r: .01, kind: 'ribs' }],
      grille: { poly: [[0, .42], [.3, .42], [.3, .5], [0, .5]], r: .01, pat: 'mesh', frame: 0 },
      intake: { poly: [[0, .22], [.6, .22], [.64, .34], [0, .34]], r: .02, pat: 'mesh' }, fogs: [[.72, .32, .05]],
      wing: { u: -2.05, h: .3, span: 1.84, chord: .42, two: .12, col: 0x16161a, plate: [.95, .66, .0], plateH: .2, posts: [.55] }, mirrorU: .58,
    }),
    savanna2: Object.assign({}, V.savanna, {
      sec: { bulge: 1.4, crease: .45, ledge: .04, glass: .02, crown: 2.8, tuck: 1.2, valley: [.3, -.03] },
      flareF: .05, flareR: .06, fuelU: -1.8,
      bot: [[REAR, .36], [-2.2, .3], [-1.95, .27], [1.6, .27], [1.82, .29], [FRONT, .33]],
      belt: [[REAR, .96], [-2.2, .975], [-1.6, .975], [-1.25, .955], [-1.0, .925], [-.2, .91], [.6, .9], [1.3, .885], [1.75, .86], [FRONT, .82]],
      top: [[REAR, .98], [-2.33, 1.0], [-2.24, 1.03], [-2.0, 1.1], [-1.6, 1.2], [-1.2, 1.29], [-.85, 1.33], [-.45, 1.335], [-.3, 1.32], [-.12, 1.2], [.08, 1.03], [.2, .96], [.3, .945], [1.0, .93], [1.5, .905], [1.8, .87], [FRONT, .83]],
      hw: [[REAR, .9], [-2.1, .925], [-1.3, .93], [0, .915], [1.6, .905], [FRONT, .88]],
      hwt: [[REAR, .8], [-2.2, .78], [-1.9, .7], [-1.3, .6], [-.6, .6], [-.25, .66], [.1, .78], [1.4, .8], [FRONT, .76]],
      endF: [[.22, 1.86], [.3, 1.93], [.62, 1.93], [.74, 1.9], [.84, 1.84]], endR: [[.26, -2.3], [.38, -2.37], [.94, -2.37], [1.0, -2.35]],
      zoneF: .4, zoneR: .24, nF: 2.8, nR: 3.6,
      ws: [-.36, .2], rw: [-2.0, -.95], hoodRear: .22, trunk: { tg: true, u: -2.0, x: .6 },
      dlo: { fb: .16, ft: -.34, rb: -1.34, rt: -.92, b: null, q: null },
      doorF: [-1.0, .16], doorR: null, bumpF: .52, bumpR: .58, cut: .64,
      head: { round: [[.64, .8, .078]], ind: [[.76, .54, .07, .02]] },
      wing: { u: -2.2, h: .1, span: 1.5, chord: .26, plate: [.9, .9, .88], plateH: .14, posts: [.4] }, mirrorU: .14,
    }),
  });

  // the rally parts and stickers of each new body (`proto`), chosen per car so that the whole adds up (arch style, aero, cage colour, team colours)
  Object.assign(V.ridge2, { archR: .375, flareF: .045, flareR: .05,
    wing: { u: -2.18, h: .3, span: 1.86, chord: .42, plate: [.78, .06, .05], plateH: .26, posts: [.48] },
    proto: { drop: .03, track: .085, flares: { style: 'round', w: .08, band: .15 }, splitter: true, skirts: true, louvres: true, roofScoop: true, diffuser: true, cage: [.78, .79, .82], harness: [.85, .1, .08], rainLight: true, flaps: true,
      decals: { number: '7', band: '#b3161a', sponsors: [['RAUDNA OIL', '#b3161a', '#ffffff', true], ['NORDGRAVEL', null, '#141414'], ['SAUGA RALLY', null, '#b3161a', true], ['TOHVRI TYRES', null, '#141414']], sun: 'NORDGRAVEL  ·  RAUDNA OIL', flap: 'RAUDNA', flapBg: '#b3161a' } } });
  Object.assign(V.cub2, {
    proto: { drop: .02, track: .06, flares: { style: 'round', w: .07, band: .12, col: 0x18181a }, cage: [.92, .92, .9], harness: [.1, .1, .1], rainLight: true, flaps: true,
      decals: { number: '37', band: '#141414', sponsors: [['RAUDNA OIL', '#f4f2ea', '#b3161a', true], ['NORDGRAVEL', null, '#ffffff'], null, ['SAUGA', null, '#ffffff']], sun: 'SAUGA RALLY', flap: 'SAUGA', flapBg: '#141414' } } });
  Object.assign(V.sapphire2, {
    proto: { drop: .03, track: .085, flares: { style: 'round', w: .06, band: .13 }, splitter: true, skirts: true, diffuser: true, cage: [.9, .68, .14], harness: [.1, .25, .75], rainLight: true, flaps: true,
      decals: { number: '5', band: '#1b3d99', sponsors: [['NORDGRAVEL', '#f2c230', '#1b3d99', true], ['RAUDNA OIL', null, '#f2c230', true], ['SAUGA RALLY', null, '#f2c230', true], ['TOHVRI TYRES', null, '#ffffff']], sun: 'NORDGRAVEL WORLD RALLY TEAM', sunBg: 'rgba(27,61,153,0.95)', flap: 'NORD', flapBg: '#1b3d99' } } });
  Object.assign(V.trio2, { wheel: { style: 'multi', rim: .24, col: [.95, .95, .97], cal: [.8, .08, .06] },
    proto: { drop: .025, track: .1, flares: { style: 'box', w: .12, band: .16 }, splitter: true, skirts: true, pod: true, cage: [.85, .12, .1], harness: [.1, .25, .75], rainLight: true, flaps: true,
      decals: { number: '23', band: '#1d3f8f', sponsors: [['KÕIDAMA SAW', '#1d3f8f', '#ffffff', true], ['RAUDNA OIL', null, '#b3161a', true], ['NORDGRAVEL', null, '#1d3f8f'], ['SAUGA', null, '#141414']], sun: 'SAUGA RALLY TEAM', flap: 'NORDGRAVEL', flapBg: '#1d3f8f' } } });
  Object.assign(V.solar2, {
    proto: { drop: .02, track: .1, flares: { style: 'box', w: .09, band: .15 }, splitter: true, skirts: true, diffuser: true, cage: [.95, .7, .05], harness: [.1, .1, .1], rainLight: true, flaps: true,
      decals: { number: '1', band: '#141414', sponsors: [['NORDGRAVEL', '#f2c230', '#141414', true], ['RAUDNA OIL', null, '#141414', true], ['SAUGA', null, '#141414', true], ['TOHVRI', null, '#141414']], sun: 'GROUP B  ·  SAUGA', sunBg: 'rgba(242,194,48,0.95)', sunFg: '#141414', flap: 'NORD', flapBg: '#f2c230' } } });
  Object.assign(V.savanna2, {
    proto: { drop: 0, track: .07, flares: { style: 'round', w: .06, band: .12 }, cage: [.2, .55, .3], harness: [.85, .1, .08], rainLight: true, flaps: true,
      decals: { number: '14', band: '#1f7a3a', sponsors: [['SAFARI', '#1f7a3a', '#ffffff', true], ['RAUDNA OIL', null, '#c81e1e', true], ['NORDGRAVEL', null, '#1f7a3a'], ['SAUGA', null, '#141414']], sun: 'SAUGA SAFARI', flap: 'SAFARI', flapBg: '#1f7a3a' } } });
  for (const n of ['ridge', 'cub', 'sapphire', 'trio', 'solar', 'savanna']) { V[n] = V[n + '2']; delete V[n + '2']; }

  /* ------------------------------------------------------------------
     Small geometry toolkit (indexed, smooth normals)
     ------------------------------------------------------------------ */
  class Geo {
    constructor() { this.p = []; this.c = []; this.i = []; }
    v(x, y, z, col) { this.p.push(x, y, z); const c = col || [1, 1, 1]; this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
    tri(a, b, c) { this.i.push(a, b, c); }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    // grid of points P[r][c] (rows along s, cols along t) -> quads
    grid(P, col, closeCols) {
      const R = P.length, C = P[0].length, base = this.p.length / 3;
      for (const row of P) for (const q of row) this.v(q[0], q[1], q[2], typeof col === 'function' ? col(q) : col);
      const CC = closeCols ? C : C - 1;
      for (let r = 0; r < R - 1; r++) for (let c = 0; c < CC; c++) {
        const c1 = (c + 1) % C, a = base + r * C + c, b = base + (r + 1) * C + c, cc = base + (r + 1) * C + c1, d = base + r * C + c1;
        this.quad(a, b, cc, d);
      }
      return base;
    }
    // lathe around X axis. prof = [[radius, x], ...]; outward faces
    lathe(prof, segs, col, a0 = 0, a1 = Math.PI * 2) {
      const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6, P = [];
      for (let s = 0; s <= (full ? segs - 1 : segs); s++) {
        const a = a0 + (a1 - a0) * s / segs, ca = Math.cos(a), sa = Math.sin(a);
        P.push(prof.map(([r, x]) => [x, sa * r, ca * r]));
      }
      // rows = angle, cols = profile; close angle direction
      const R = P.length, C = prof.length, base = this.p.length / 3;
      for (const row of P) for (const q of row) this.v(q[0], q[1], q[2], col);
      const RR = full ? R : R - 1;
      for (let r = 0; r < RR; r++) for (let c = 0; c < C - 1; c++) {
        const r1 = (r + 1) % R, a = base + r * C + c, b = base + r * C + c + 1, cc = base + r1 * C + c + 1, d = base + r1 * C + c;
        this.quad(a, b, cc, d);
      }
    }
    // rounded box centred at (cx,cy,cz)
    rbox(cx, cy, cz, w, h, d, r, col, seg = 4, ry = 0) {
      const hw = w / 2, hh = h / 2, hd = d / 2; r = Math.min(r, hw, hh, hd);
      const n = seg * 2 + 1, cs = Math.cos(ry), sn = Math.sin(ry);
      const face = (fn) => { const P = []; for (let a = 0; a <= n; a++) { const row = []; for (let b = 0; b <= n; b++) row.push(fn(a / n * 2 - 1, b / n * 2 - 1)); P.push(row); } return P; };
      const map = ([x, y, z]) => {
        const ix = clamp(x * hw, -hw + r, hw - r), iy = clamp(y * hh, -hh + r, hh - r), iz = clamp(z * hd, -hd + r, hd - r);
        let nx = x * hw - ix, ny = y * hh - iy, nz = z * hd - iz; const l = Math.hypot(nx, ny, nz) || 1;
        const px = ix + nx / l * r, py = iy + ny / l * r, pz = iz + nz / l * r;
        return [cx + px * cs + pz * sn, cy + py, cz - px * sn + pz * cs];
      };
      const faces = [
        (a, b) => [1, b, -a], (a, b) => [-1, b, a], (a, b) => [a, 1, -b], (a, b) => [a, -1, b], (a, b) => [a, b, 1], (a, b) => [-a, b, -1]
      ];
      for (const f of faces) this.grid(face((a, b) => map(f(a, b))), col);
    }
    // extrude closed 2D profile (in y,z) along x from x0 to x1, with caps
    extrudeX(prof, x0, x1, col, fn) {
      const P = [];
      for (const x of [x0, x1]) P.push(prof.map(([z, y]) => fn ? fn(x, y, z) : [x, y, z]));
      const n = prof.length, base = this.p.length / 3;
      // duplicate rows for crisp caps
      for (const row of P) for (const q of row) this.v(q[0], q[1], q[2], col);
      for (let c = 0; c < n; c++) { const c1 = (c + 1) % n; this.quad(base + c, base + c1, base + n + c1, base + n + c); }
      for (let k = 0; k < 2; k++) {
        const cb = this.p.length / 3; let cx = 0, cy = 0, cz = 0;
        for (const q of P[k]) { this.v(q[0], q[1], q[2], col); cx += q[0]; cy += q[1]; cz += q[2]; }
        const ci = this.v(cx / n, cy / n, cz / n, col);
        for (let c = 0; c < n; c++) { const c1 = (c + 1) % n; k ? this.tri(ci, cb + c, cb + c1) : this.tri(ci, cb + c1, cb + c); }
      }
    }
    // sweep circle of radius r along polyline path (array of [x,y,z])
    tube(path, r, col, segs = 8, caps = true) {
      const P = [];
      for (let i = 0; i < path.length; i++) {
        const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
        let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...t) || 1; t = t.map(v => v / tl);
        let up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
        let n1 = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const l1 = Math.hypot(...n1); n1 = n1.map(v => v / l1);
        const n2 = [t[1] * n1[2] - t[2] * n1[1], t[2] * n1[0] - t[0] * n1[2], t[0] * n1[1] - t[1] * n1[0]];
        const row = [];
        for (let s = 0; s < segs; s++) { const an = s / segs * Math.PI * 2, c = Math.cos(an) * r, sn = Math.sin(an) * r; row.push([path[i][0] + n1[0] * c + n2[0] * sn, path[i][1] + n1[1] * c + n2[1] * sn, path[i][2] + n1[2] * c + n2[2] * sn]); }
        P.push(row);
      }
      this.grid(P, col, true);
      if (caps) for (const [k, i] of [[0, 0], [1, path.length - 1]]) {
        const ci = this.v(path[i][0], path[i][1], path[i][2], col), cb = this.p.length / 3;
        for (const q of P[i]) this.v(q[0], q[1], q[2], col);
        for (let s = 0; s < segs; s++) { const s1 = (s + 1) % segs; k ? this.tri(ci, cb + s, cb + s1) : this.tri(ci, cb + s1, cb + s); }
      }
    }
    build(flat) {
      let g = new ye();
      g.setAttribute('position', new ae(this.p, 3));
      g.setAttribute('color', new ae(this.c, 3));
      g.setIndex(this.i);
      if (flat) g = g.toNonIndexed();
      g.computeVertexNormals(); g.computeBoundingSphere();
      return g;
    }
  }
  const mergeGeos = (list) => { const G = new Geo(); for (const g of list) { const b = G.p.length / 3; G.p.push(...g.p); G.c.push(...g.c); for (const i of g.i) G.i.push(i + b); } return G; };

  /* ------------------------------------------------------------------
     Canvas textures
     ------------------------------------------------------------------ */
  const canvasTex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new rn(c); if (srgb) t.colorSpace = De; t.anisotropy = 8; return t;
  };
  let TEX = null;
  function textures() {
    if (TEX) return TEX;
    const roundel = canvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
      g.strokeStyle = '#17181a'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.stroke();
      g.fillStyle = '#17181a'; g.font = 'bold 168px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7', 128, 140);
    });
    const crack = canvasTex(512, 512, (t) => {
      t.fillStyle = '#000'; t.fillRect(0, 0, 512, 512); t.strokeStyle = 'rgba(235,242,248,0.95)'; t.lineWidth = 1.6;
      let s = 23; const r = () => (s = s * 16807 % 2147483647) / 2147483647, cx = 300, cy = 230;
      for (let a = 0; a < 26; a++) { let an = a / 26 * 6.283 + r() * .25, x = cx, y = cy; t.beginPath(); t.moveTo(x, y); for (let f = 0; f < 12; f++) { an += (r() - .5) * .45; const L = 14 + r() * 30; x += Math.cos(an) * L; y += Math.sin(an) * L; t.lineTo(x, y); } t.stroke(); }
      for (let a = 16; a < 240; a += 18 + r() * 14) { t.beginPath(); for (let l = 0; l <= 20; l++) { const c = l / 20 * 6.283, h = a * (.8 + .4 * r()); t.lineTo(cx + Math.cos(c) * h, cy + Math.sin(c) * h); } t.stroke(); }
      t.fillStyle = 'rgba(230,240,245,0.5)'; t.beginPath(); t.arc(cx, cy, 9, 0, 7); t.fill();
    }, false);
    crack.wrapS = crack.wrapT = Kn;
    const plateTex = (text) => canvasTex(512, 112, (t) => {
      t.fillStyle = '#f2f1ea'; t.fillRect(0, 0, 512, 112);
      const gr = t.createLinearGradient(0, 0, 0, 112); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,.08)'); t.fillStyle = gr; t.fillRect(0, 0, 512, 112);
      t.fillStyle = '#1f4fa8'; t.fillRect(4, 4, 50, 104); t.fillStyle = '#f2f0e6'; t.font = 'bold 24px Arial'; t.textAlign = 'center'; t.fillText('EST', 29, 96);
      t.strokeStyle = '#f2c14e'; t.lineWidth = 2.5; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; t.beginPath(); t.arc(29 + Math.cos(a) * 14, 34 + Math.sin(a) * 14, 1.8, 0, 7); t.stroke(); }
      t.fillStyle = '#121418'; t.font = 'bold 82px "Arial Narrow", Arial, Helvetica, sans-serif'; t.textBaseline = 'middle'; t.fillText(text, 285, 60);
      t.strokeStyle = '#121418'; t.lineWidth = 5; t.strokeRect(2.5, 2.5, 507, 107);
    });
    const plate = plateTex('007 ATS');
    const tread = canvasTex(64, 256, (t) => { // sidewall/tread micro detail (linear data)
      t.fillStyle = '#808080'; t.fillRect(0, 0, 64, 256);
      for (let y = 0; y < 256; y += 16) { t.fillStyle = '#383838'; t.beginPath(); t.moveTo(0, y); t.lineTo(28, y + 6); t.lineTo(28, y + 10); t.lineTo(0, y + 4); t.fill(); t.beginPath(); t.moveTo(64, y + 8); t.lineTo(36, y + 14); t.lineTo(36, y + 18); t.lineTo(64, y + 12); t.fill(); }
      t.fillStyle = '#2a2a2a'; t.fillRect(19, 0, 3, 256); t.fillRect(42, 0, 3, 256);
    }, false);
    tread.wrapS = tread.wrapT = Kn;
    const police = canvasTex(1024, 128, (g, w, h) => { // blue band, yellow-green edge lines, POLITSEI in white
      g.fillStyle = '#123f8c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9e51c'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
      g.fillStyle = '#f4f6f8'; g.font = 'bold 88px "Arial Black", Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = '6px';
      g.fillText('POLITSEI', w * 0.46, h * 0.54);
      g.font = 'bold 54px Arial, Helvetica, sans-serif'; g.fillText('112', w * 0.9, h * 0.54);
    });
    TEX = { roundel, crack, plate, plateTex, tread, police };
    return TEX;
  }

  /* ------------------------------------------------------------------
     BODY SHELL: lofted cross-sections with a real character line,
     tumblehome greenhouse, wheel-arch cut-outs and superellipse ends.
     Half-section key points (k): 0 bottom centre .. 10 belt .. 16 roof
     edge .. 22 top centre.  Subdivided by centripetal Catmull–Rom.
     ------------------------------------------------------------------ */
  const KEYS = 22, BELT_K = 10, ROOF_K = 16, SUB = 3;
  function designFns(D) {
    const f = {};
    for (const k of ['bot', 'belt', 'top', 'hw', 'hwt']) f[k] = spline(D[k]);
    f.endF = spline(D.endF); f.endR = spline(D.endR);
    f.sec = D.sec || {};
    f.arch = (u) => {
      let y = -9;
      for (const ax of [AXF, AXR]) { const R = D.archR, s = Math.abs(u - ax); if (s < R) y = Math.max(y, AXY + Math.sqrt(R * R - s * s)); }
      return y;
    };
    f.bed = D.bed ? (u) => (u > D.bed.u0 - .001 && u < D.bed.u1 + .001 ? D.bed.floor : -1) : null; // pickup: floor height inside the bed, -1 outside it
    f.flare = (u) => {
      const b = (ax, w) => { const s = (u - ax) / .62; return Math.abs(s) < 1 ? w * Math.pow(Math.cos(s * Math.PI / 2), 2) : 0; };
      return b(AXF, D.flareF) + b(AXR, D.flareR);
    };
    return f;
  }
  function halfSection(F, u) {
    // (26 Nov) D.sec shapes the cross-section per car (all default to the old shape): bulge = how round the flank is (0 flat slab .. 3 round),
    // tuck = how far the sill rolls under, ledge = the step in from the flank to the bottom of the glass, crease = 1 sharp shoulder .. 0 soft,
    // glass = bow of the side glass, crown = roof edge (2 round dome .. 8 flat with a sharp edge), valley = bonnet lower than the wings
    const S = F.sec, bg = S.bulge != null ? S.bulge : 1, tk = S.tuck != null ? S.tuck : 1, cr = S.crease != null ? S.crease : .5;
    const yb = F.bot(u), yB = F.belt(u), yt = F.top(u);
    const W = F.hw(u) + F.flare(u), Wb = W - (S.ledge != null ? S.ledge : .03) - F.flare(u) * .7, Wt = Math.min(F.hwt(u), Wb - .04);
    const ys = yb + .13, yc = yB - .075 * (S.shoulder != null ? S.shoulder : 1), yw = mix(ys, yc, S.widest != null ? S.widest : .42);
    const valley = S.valley && u > S.valley[0] ? S.valley[1] * sstep(S.valley[0], S.valley[0] + .25, u) : 0;
    const yRE = Math.max(yB + .02, yt - .045 + valley), yTop = valley ? yt : Math.max(yt, yRE + .008);
    const P = [
      [0, yb + .01], [W - .17 * tk, yb], [W - .065 * tk, yb + .014 * tk], [W - .03 * tk, yb + .055 * Math.min(tk, 1.6)], [W - .01 * bg, ys], [W, yw],
      ...(S.crease == null ? [[W - .004 * bg, mix(yw, yc, .55)], [W - .007 * bg, yc], [W - .024, yc + .011], [Wb, yB - .014], [Wb - .014, yB]] // (the old shape, exactly)
        : [[W - .004 * bg, mix(yw, yc, .55)], [W - .007 * bg - .006 * (1 - cr), yc], [W - mix(.03, .008, cr), yc + mix(.016, .005, cr)], [Wb, yB - mix(.02, .006, cr)], [Wb - mix(.02, .006, cr), yB]])
    ];
    const fl = F.bed ? F.bed(u) : -1;
    if (fl > 0) { // open pickup bed: over the rail, down the inside wall, flat floor (same number of key points as a roofed section)
      const xi = Wb - .1, ya = F.arch(u);
      P.push([Wb - .03, yB + .012], [Wb - .06, yB + .014], [Wb - .085, yB + .004], [xi, yB - .04], [xi, fl + .05], [xi - .012, fl]);
      for (let j = 1; j <= 6; j++) P.push([(xi - .012) * (1 - j / 6), fl]);
      if (ya > 0) for (let k = 0; k <= 8; k++) { const lim = ya + .006 * k; if (P[k][1] < lim) P[k][1] = lim; }
      return P;
    }
    const x0 = Wb - (S.crease == null ? .026 : .026 * (1 - cr * .6)), gb = S.glass != null ? S.glass : .014, ce = S.crown != null ? S.crown : 3;
    for (let j = 1; j <= 5; j++) { const s = j / 6; P.push([mix(x0, Wt, s) + Math.sin(Math.PI * s) * gb, mix(yB + .004, yRE, s)]); }
    P.push([Wt, yRE]);
    for (let j = 1; j <= 6; j++) { const t = j / 6, x = Wt * (1 - (ce > 5 ? Math.pow(t, .55) : t)) * (j === 1 ? (ce > 5 ? .985 : .965) : 1); P.push([x, yTop - (yTop - yRE) * Math.pow(x / Wt, ce)]); }
    // wheel-arch cut: push lower points up over the arch
    const ya = F.arch(u);
    if (ya > 0) for (let k = 0; k <= 8; k++) { const lim = ya + .006 * k; if (P[k][1] < lim) P[k][1] = lim; }
    if (!valley) for (let k = 1; k < P.length; k++) if (P[k][1] < P[k - 1][1] - .0001 && k > 1) P[k][1] = P[k - 1][1] + .0005;
    else for (let k = 1; k <= 16; k++) if (P[k][1] < P[k - 1][1] - .0001 && k > 1) P[k][1] = P[k - 1][1] + .0005;
    return P;
  }
  // centripetal Catmull-Rom subdivision of closed loop
  function crLoop(pts, sub) {
    const n = pts.length, out = [];
    const tj = (ti, a, b) => ti + Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, .5);
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
      for (let s = 0; s < sub; s++) {
        const t = t1 + (t2 - t1) * s / sub, L = (a, b, ta, tb) => [0, 1].map(k => (tb - t) / (tb - ta) * a[k] + (t - ta) / (tb - ta) * b[k]);
        const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
        out.push(L(B1, B2, t1, t2));
      }
    }
    return out;
  }
  function ringAt(F, u) {
    const H = halfSection(F, u);
    // closed loop: right half bottom->top, then left half top->bottom (exclusive of centres)
    const loop = H.map(p => [p[0], p[1]]), keys = H.map((_, k) => k);
    for (let k = KEYS - 1; k >= 1; k--) { loop.push([-H[k][0], H[k][1]]); keys.push(k); }
    const pts = crLoop(loop, SUB), kk = [];
    for (let i = 0; i < loop.length; i++) for (let s = 0; s < SUB; s++) {
      const a = keys[i], b = keys[(i + 1) % keys.length];
      kk.push(a + (b - a) * s / SUB);
    }
    return { pts, kk };
  }

  function buildShell(D, F) {
    // stations
    const st = [], zF = D.zoneF, zR = D.zoneR, uF0 = FRONT - zF, uR0 = REAR + zR, NE = 18;
    for (let i = NE; i >= 1; i--) { const t = Math.sin(i / NE * Math.PI / 2); st.push({ u: uR0 - zR * t, t, end: -1 }); }
    const mids = [], step = .03;
    for (let u = uR0; u <= uF0 + 1e-6; u += step) mids.push(u);
    const B = [D.hoodRear, D.trunk.u, D.doorF[0], D.doorF[1], D.ws[0], D.ws[1], D.rw[0], D.rw[1], uF0, uR0,
      AXF + D.archR + .03, AXR - D.archR - .03];
    if (D.doorR) B.push(D.doorR[0], D.doorR[1]);
    if (D.bed) B.push(D.bed.u0, D.bed.u1, D.bed.u0 - .012, D.bed.u1 + .012); // a station each side of the bed's end walls keeps them upright
    for (const b of B) if (b > uR0 && b < uF0) mids.push(b);
    mids.sort((a, b) => a - b);
    const M2 = []; for (const u of mids) if (!M2.length || u - M2[M2.length - 1] > .009) M2.push(u); else if (B.includes(u)) M2[M2.length - 1] = u;
    for (const u of M2) st.push({ u, t: 0, end: 0 });
    for (let i = 1; i <= NE; i++) { const t = Math.sin(i / NE * Math.PI / 2); st.push({ u: uF0 + zF * t, t, end: 1 }); }

    const pos = [], rest = [], sec = [], dirt = [];
    let RN = 0;
    for (const S of st) {
      const { pts, kk } = ringAt(F, S.u); RN = pts.length;
      const se = S.end ? Math.pow(1 - Math.pow(S.t, S.end > 0 ? D.nF : D.nR), 1 / (S.end > 0 ? D.nF : D.nR)) : 1;
      for (let j = 0; j < pts.length; j++) {
        let [x, y] = pts[j], u = S.u;
        if (S.end) {
          const uEnd = S.end > 0 ? F.endF(y) : F.endR(y), u0 = S.end > 0 ? uF0 : uR0;
          u = u0 + (uEnd - u0) * S.t; x *= se;
        }
        pos.push(x, y, -u); sec.push(kk[j]);
        // dirt: low body + behind wheels + rear
        let d = Math.pow(clamp((.9 - y) / .62, 0, 1), 1.25);
        for (const ax of [AXF, AXR]) if (Math.abs(u - ax) < .6 && y < 1) d += .45 * (1 - Math.abs(u - ax) / .6);
        if (u < -1.6) d += .3 * clamp((-1.6 - u) / .6, 0, 1);
        dirt.push(clamp((d + .1) * .9, 0, 1));
      }
    }
    const NS = st.length, idx = [];
    const faceInfo = [];
    for (let i = 0; i < NS - 1; i++) for (let j = 0; j < RN; j++) {
      const j1 = (j + 1) % RN, a = i * RN + j, b = (i + 1) * RN + j, c = (i + 1) * RN + j1, d = i * RN + j1;
      faceInfo.push([a, b, c, d]);
    }
    return { pos, sec, dirt, faceInfo, NS, RN, st };
  }

  /* ------------------------------------------------------------------
     PAINT / BODY SHADER: glass, trims, lamps, grilles, panel gaps,
     liveries, dirt and rust, all drawn per-pixel on the body surface.
     ------------------------------------------------------------------ */
  const f3 = v => (+v).toFixed(4);
  const v2 = p => `vec2(${f3(p[0])},${f3(p[1])})`;

  // Liveries of the six rally-game cars (15 Nov): layers of colour drawn on the body by position (u forward, P.y height, P.x across, k section
  // key: sides 2.6..9.85, roof 16+, bonnet/boot top 12+). Original designs in the manner of the pictures he sent: no maker badges, no sponsor names.
  const LIVERY = {
    // white four-door turbo saloon: red slash across the doors with a black line behind it, red bonnet corners, red lower bumpers
    ridge: (D) => `{
      float lean = (P.y - 0.62) * 1.1;
      float sl = sideZ ? sb(abs(u + 0.58 - lean) - 0.165) : 0.0;
      float sk = sideZ ? sb(abs(u + 0.58 - lean + 0.30) - 0.038) : 0.0;
      float wd = sideZ && u > 0.62 ? sb(abs(P.y - 0.60 - (u - 0.62) * 0.35) - 0.07) : 0.0;
      float hd = (k > 12.0 && k < 25.0 && u > ${f3(D.hoodRear)}) ? sb(0.54 - abs(P.x) + (1.55 - u) * 0.30) * step(0.9, u) : 0.0;
      float lo = (k > 1.2 && k < 12.0 && ((frontF > 0.5 && P.y < 0.33) || (rearF > 0.5 && P.y < 0.40))) ? 1.0 : 0.0;
      livery = lay(livery, vec3(0.06, 0.06, 0.07), sk);
      livery = lay(livery, vec3(0.62, 0.02, 0.035), max(max(sl, wd), max(hd, lo)));
    }`,
    // small red hatch: white roof, two white stripes down the bonnet, dark arch flares
    cub: (D) => `{
      float rf = (k > 15.9 && k < 25.0 && u < ${f3(D.ws[1])} && u > ${f3(D.rw[0] - .1)}) ? 1.0 : 0.0;
      float hs = (k > 12.0 && k < 25.0 && u > ${f3(D.hoodRear - .1)}) ? sb(abs(abs(P.x) - 0.17) - 0.055) : 0.0;
      livery = lay(livery, vec3(0.93, 0.92, 0.86), max(rf, hs));
      float a1 = length(vec2(u - ${f3(AXF)}, P.y - ${f3(AXY)})) - ${f3(D.archR + .07)}, a2 = length(vec2(u - ${f3(AXR)}, P.y - ${f3(AXY)})) - ${f3(D.archR + .07)};
      if (sideZ || k < 3.0) darkM = max(darkM, sb(min(a1, a2)));
    }`,
    // blue two-door saloon: yellow crescents on the doors, rear quarters and bonnet
    sapphire: (D) => `{
      float dd = length(vec2(u + 0.80, P.y - 0.64)) - 0.27, di = length(vec2(u + 0.71, P.y - 0.64)) - 0.245;
      float c1 = sideZ ? sb(max(dd, -di)) : 0.0;
      float e1 = length(vec2(u + 1.92, P.y - 0.74)) - 0.15, e2 = length(vec2(u + 1.86, P.y - 0.74)) - 0.125;
      float c2 = (sideZ && u < -1.6) ? sb(max(e1, -e2)) : 0.0;
      float h1 = length(vec2((u - 1.30) * 0.9, P.x)) - 0.46, h2 = length(vec2((u - 1.40) * 0.9, P.x)) - 0.39;
      float c3 = (k > 12.0 && k < 25.0 && u > ${f3(D.hoodRear)}) ? sb(max(h1, -h2)) : 0.0;
      float t1 = length(vec2(P.x, P.y - 0.78)) - 0.2, t2 = length(vec2(P.x, P.y - 0.78 + 0.07)) - 0.17;
      float c4 = (rearF > 0.5 && k > 2.0) ? sb(max(t1, -t2)) * step(0.55, P.y) : 0.0;
      livery = lay(livery, vec3(0.95, 0.70, 0.02), max(max(c1, c2), max(c3, c4)));
    }`,
    // white boxy hatch: three bands (blue, red, blue) sweeping up the flanks to the rear pillar, matching stripes on the bonnet
    trio: (D) => `{
      float yc = 0.50 + 0.50 * pow(smoothstep(0.65, -2.30, u), 1.5);
      float m = (sideZ && u < 0.74) ? 1.0 : 0.0;
      float b1 = m * sb(abs(P.y - (yc + 0.10)) - 0.046), b2 = m * sb(abs(P.y - (yc - 0.10)) - 0.046), r1 = m * sb(abs(P.y - yc) - 0.046);
      float hm = (k > 12.0 && k < 25.0 && u > ${f3(D.hoodRear)}) ? 1.0 : 0.0;
      float hb = hm * sb(abs(abs(P.x) - 0.60) - 0.028), hr = hm * sb(abs(abs(P.x) - 0.68) - 0.028);
      float rb = (rearF > 0.5 && k > 2.0 && k < 12.0) ? sb(abs(P.y - 0.50) - 0.03) : 0.0;
      livery = lay(livery, vec3(0.05, 0.14, 0.46), max(max(b1, b2), hb));
      livery = lay(livery, vec3(0.62, 0.025, 0.04), max(max(r1, hr), rb));
    }`,
    // white boxy coupe: yellow lower body, nose and rear flares, a grey diagonal with a red line across the doors
    solar: (D) => `{
      float lo = (k > 1.2 && k < 12.0 && P.y < 0.44) ? 1.0 : 0.0;
      float nose = (k > 12.0 && k < 25.0 && u > 1.62) ? 1.0 : 0.0;
      float fl = (sideZ && u < -1.2 && P.y > 0.62 && P.y < 0.70) ? 1.0 : 0.0;
      float lean = (P.y - 0.62) * 1.0;
      float gy = sideZ ? sb(abs(u + 0.30 + lean) - 0.115) : 0.0;
      float rd = sideZ ? sb(abs(u + 0.30 + lean - 0.19) - 0.022) : 0.0;
      livery = lay(livery, vec3(0.38, 0.40, 0.43), gy);
      livery = lay(livery, vec3(0.62, 0.025, 0.04), rd);
      livery = lay(livery, vec3(0.95, 0.66, 0.0), max(max(lo, nose), fl));
    }`,
    // white coupe: a green and red ribbon along the flanks and over the rear quarter, green and red curves on the bonnet corners
    savanna: (D) => `{
      float yb = 0.50 + 0.07 * sin(u * 1.9 + 0.4);
      float m = (sideZ && u > -2.3 && u < 1.5) ? 1.0 : 0.0;
      float g1 = m * sb(abs(P.y - yb) - 0.072), r1 = m * sb(abs(P.y - yb - 0.112) - 0.026);
      float s1 = length(vec2(u + 1.82, P.y - 0.74)) - 0.27, s2 = length(vec2(u + 1.70, P.y - 0.80)) - 0.22;
      float sw = (sideZ && u < -1.3) ? sb(max(s1, -s2)) : 0.0;
      float hm = (k > 12.0 && k < 25.0 && u > ${f3(D.hoodRear)}) ? 1.0 : 0.0;
      float hg = hm * sb(0.50 - abs(P.x) - (u - 0.9) * 0.20), hr = hm * sb(abs(abs(P.x) - (0.50 - (u - 0.9) * 0.20) - 0.0) - 0.03);
      float fb = (frontF > 0.5 && k > 1.2 && k < 12.0 && P.y < 0.36) ? 1.0 : 0.0;
      livery = lay(livery, vec3(0.0, 0.34, 0.15), max(max(g1, sw), max(hg, fb)));
      livery = lay(livery, vec3(0.62, 0.025, 0.04), max(r1, hr));
    }`
  };
  function bodyGLSL(D) {
    const g = [];
    const L = (...s) => g.push(...s);
    const dl = D.dlo, two = D.doors === 4;
    // --- side windows (DLO): h = 0 at belt .. 1 at roof edge
    L(`float hK = clamp((k - ${BELT_K.toFixed(1)}) / ${(ROOF_K - BELT_K).toFixed(1)}, 0.0, 1.0);`);
    L(`bool inGH = k > ${BELT_K + .0}.0 && k < ${ROOF_K}.0;`);
    L(`float dloF = mix(${f3(dl.fb)}, ${f3(dl.ft)}, hK); float dloR = mix(${f3(dl.rb)}, ${f3(dl.rt)}, hK);`);
    // distance-ish (metres along u; k scaled to metres ~0.05 per key)
    L(`float kM = (k - ${BELT_K}.0) * 0.052, kT = (${ROOF_K}.0 - k) * 0.052;`);
    L(`float dSide = max(max(u - dloF, dloR - u), max(0.035 - kM, 0.028 - kT));`);
    L(`float sideGlass = inGH ? 1.0 - smoothstep(-0.003, 0.003 + fw(dSide), dSide) : 0.0;`);
    L(`float sideTrim = inGH ? (1.0 - smoothstep(0.016, 0.019 + fw(dSide), dSide)) * (1.0 - sideGlass) : 0.0;`);
    if (dl.b) L(`float bp = inGH ? step(${f3(dl.b[0])}, u) * step(u, ${f3(dl.b[1])}) * sideGlass : 0.0; sideGlass -= bp; float pillarBlack = bp;`);
    else L(`float pillarBlack = 0.0;`);
    if (dl.q) L(`if (inGH && u > ${f3(dl.q[0])} && u < ${f3(dl.q[1])}) { float qq = sideGlass; sideGlass -= qq; sideTrim += qq; }`);
    if (D.trunk.barn) L(`if (inGH && u < -0.2) { sideGlass = 0.0; sideTrim = 0.0; pillarBlack = 0.0; }`);
    // --- windscreen / backlight on top zone
    L(`bool inTop = k >= ${ROOF_K}.0;`);
    L(`float kIn = (k - ${ROOF_K}.0) * 0.12;`);
    L(`float dWs = max(max(u - ${f3(D.ws[1] - .015)}, ${f3(D.ws[0] + .02)} - u), 0.04 - kIn);`);
    L(`float wsGlass = inTop ? 1.0 - smoothstep(-0.003, 0.003 + fw(dWs), dWs) : 0.0;`);
    L(`float wsFrit = inTop ? (1.0 - smoothstep(0.02, 0.023 + fw(dWs), dWs)) - wsGlass : 0.0;`);
    if (D.rw[1] - D.rw[0] > .05) {
      L(`float dRw = max(max(u - ${f3(D.rw[1] - .02)}, ${f3(D.rw[0] + .02)} - u), 0.05 - kIn);`);
      L(`float rwGlass = inTop ? 1.0 - smoothstep(-0.003, 0.003 + fw(dRw), dRw) : 0.0;`);
      L(`float rwFrit = inTop ? (1.0 - smoothstep(0.022, 0.025 + fw(dRw), dRw)) - rwGlass : 0.0;`);
    } else L(`float rwGlass = 0.0, rwFrit = 0.0;`);
    if (D.dlo.rearwin) { // van rear-door windows on the back face
      L(`{ vec2 q = vec2(abs(P.x), P.y); float d = sdBox(q - vec2(0.44, 1.5), vec2(0.37, 0.24)) - 0.04;`);
      L(`  if (rearF > 0.5) { rwGlass = max(rwGlass, 1.0 - smoothstep(-0.003, 0.003 + fw(d), d)); rwFrit = max(rwFrit, (1.0 - smoothstep(0.02, 0.023 + fw(d), d)) * (1.0 - rwGlass)); } }`);
    }
    L(D.canvas ? `float canvasM = (k > ${BELT_K}.35 && u < ${f3(D.ws[0] - .03)}) ? 1.0 : 0.0;` : `float canvasM = 0.0;`); // soft top: everything above the belt behind the screen frame
    if (D.roofBlack) L(`float roofBlk = inTop && u > ${f3(D.rw[1])} && u < ${f3(D.ws[0])} ? 1.0 : 0.0;`); else L(`float roofBlk = 0.0;`);

    // --- panel gaps
    L(`float gap = 0.0; float gw = 0.0016;`);
    L(`#define GAPU(c, cond) if (cond) gap = max(gap, 1.0 - smoothstep(gw, gw + fw(u - (c)) * 1.2, abs(u - (c))));`);
    L(`#define GAPK(c, cond) if (cond) gap = max(gap, 1.0 - smoothstep(0.0, fw(k) * 1.1, abs(k - (c))));`);
    L(`#define GAPY(c, cond) if (cond) gap = max(gap, 1.0 - smoothstep(gw, gw + fw(P.y - (c)) * 1.2, abs(P.y - (c))));`);
    L(`bool sideZ = k > 2.6 && k < ${BELT_K}.0 - 0.15;`);
    const dF = D.doorF, cutTop = `k < ${BELT_K}.0`;
    L(`GAPU(${f3(dF[1])} + (P.y - 0.6) * 0.06, sideZ && P.y > ${f3(0)})`);
    L(`GAPU(${f3(dF[0])}, sideZ)`);
    if (D.doorR) L(`GAPU(${f3(D.doorR[0])} - (P.y - 0.6) * 0.04, sideZ && P.y > ${f3(AXY + D.archR + .02)} - 0.0)`);
    L(`GAPK(2.75, u > ${f3((D.doorR || dF)[0])} && u < ${f3(dF[1])} + (P.y - 0.6) * 0.06)`);
    if (D.slide) { L(`GAPU(${f3(D.slide[0])}, sideZ && P.x > 0.0)`); L(`GAPU(${f3(D.slide[1])}, sideZ && P.x > 0.0)`); L(`GAPY(1.0, sideZ && P.x > 0.0 && u > ${f3(D.slide[0])} && u < ${f3(D.slide[1])})`); }
    // hood
    L(`GAPU(${f3(D.hoodRear)}, k > 12.0)`);
    L(`GAPK(12.0, u > ${f3(D.hoodRear)})`);
    // trunk / tailgate
    if (!D.trunk.tg) { L(`GAPU(${f3(D.trunk.u)}, k > 12.0)`); L(`GAPK(12.0, u < ${f3(D.trunk.u)})`); }
    else {
      L(`GAPU(${f3(D.trunk.u)}, k > 18.0)`);
      L(`if (rearF > 0.2 || u < ${f3(D.trunk.u)}) { float dx = abs(P.x) - ${f3(D.trunk.x)}; gap = max(gap, (1.0 - smoothstep(gw, gw + fw(dx) * 1.2, abs(dx))) * step(${f3(D.bumpR)}, P.y) * step(u, ${f3(D.trunk.u)})); }`);
      L(`GAPY(${f3(D.bumpR)}, rearF > 0.2 && abs(P.x) < ${f3(D.trunk.x)})`);
      if (D.trunk.barn) L(`if (rearF > 0.5 && P.y > ${f3(D.bumpR)}) gap = max(gap, 1.0 - smoothstep(gw, gw + fw(P.x) * 1.2, abs(P.x)));`);
    }
    // bumpers
    const bfU = AXF + D.archR + .03, brU = AXR - D.archR - .03;
    L(`GAPY(${f3(D.bumpF)}, u > ${f3(bfU)} && k > 1.5 && k < 12.0)`);
    L(`GAPU(${f3(bfU)}, u > ${f3(bfU - .02)} && P.y < ${f3(D.bumpF)} && k > 2.0)`);
    L(`GAPY(${f3(D.bumpR)}, u < ${f3(brU)} && k > 1.5 && k < 12.0 && !(rearF > 0.2 && abs(P.x) < ${f3(D.trunk.x || 0)}))`);
    L(`GAPU(${f3(brU)}, u < ${f3(brU + .02)} && P.y < ${f3(D.bumpR)} && k > 2.0)`);
    // fuel flap (right rear quarter)
    L(`if (P.x > 0.0 && sideZ) { float fd = length(vec2(u - ${f3(D.fuelU || -1.86)}, P.y - ${f3(D.cut + .14)})) - 0.055; gap = max(gap, 1.0 - smoothstep(gw, gw + fw(fd) * 1.2, abs(fd))); }`);
    L(`gap *= 1.0 - max(sideGlass, max(wsGlass, rwGlass));`);

    // --- front lamps / grilles (front view projection)
    L(`vec2 fq = vec2(abs(P.x), P.y); vec3 emis = vec3(0.0); float lampM = 0.0; vec3 lampC = vec3(0.0); float lampRough = 0.1, lampMetal = 0.0;`);
    L(`float darkM = 0.0, chromeM = 0.0, gpat = 0.0;`);
    const H = D.head;
    if (H.poly) {
      const p = H.poly;
      L(`if (frontF > 0.5) { float dh = sdQ(fq, ${p.map(v2).join(',')}) - ${f3(H.r)};`);
      L(`  float inL = 1.0 - smoothstep(-0.002, 0.002 + fw(dh), dh);`);
      L(`  float bez = (1.0 - smoothstep(0.004, 0.0065 + fw(dh), dh)) * (1.0 - inL);`);
      L(`  darkM = max(darkM, bez);`);
      L(`  if (inL > 0.0) { lampM = inL; lampC = vec3(0.07, 0.075, 0.08); lampMetal = 0.95; lampRough = 0.22;`);
      L(`    float ribs = 0.5 + 0.5 * sin(fq.x * 260.0); lampC += vec3(0.05) * ribs;`);
      for (const [x, y, r] of H.proj) {
        L(`    { float dp = length(fq - vec2(${f3(x)}, ${f3(y)})) - ${f3(r)}; float ring = 1.0 - smoothstep(0.0, fw(dp) + 0.003, abs(dp + 0.004));`);
        L(`      float lens = 1.0 - smoothstep(-0.008, -0.006 + fw(dp), dp); lampC = mix(lampC, vec3(0.75, 0.77, 0.8), ring);`);
        L(`      lampC = mix(lampC, vec3(0.02, 0.025, 0.03), lens * 0.85); emis += vec3(1.0, 0.97, 0.9) * lens * uHeadOn * hState; }`);
      }
      // DRL light guide
      const drl = H.drl === 'top' ? `-0.006` : `-0.006`;
      L(`    float dd = abs(dh + 0.007) ; float guide = (1.0 - smoothstep(0.0025, 0.004 + fw(dh), dd)) * ${H.drl === 'top' ? `step(${f3((H.poly[2][1] + H.poly[1][1]) / 2 - .01)}, fq.y - (fq.x - ${f3(H.poly[1][0])}) * 0.0)` : `step(fq.y, ${f3(H.proj[0][1] - .012)})`};`);
      L(`    lampC = mix(lampC, vec3(0.95, 0.96, 1.0), guide); emis += vec3(0.85, 0.92, 1.0) * guide * uDRL * hState; }`);
      L(`}`);
    } else if (H.round) {
      L(`if (frontF > 0.5) {`);
      for (const [x, y, r] of H.round) {
        L(` { float dp = length(fq - vec2(${f3(x)}, ${f3(y)})) - ${f3(r)}; float inL = 1.0 - smoothstep(-0.002, 0.002 + fw(dp), dp);`);
        L(`   float bez = (1.0 - smoothstep(0.008, 0.011 + fw(dp), dp)) * (1.0 - inL); chromeM = max(chromeM, bez);`);
        L(`   if (inL > 0.0) { lampM = max(lampM, inL); float rr = length(fq - vec2(${f3(x)}, ${f3(y)})) / ${f3(r)};`);
        L(`     vec3 c = mix(vec3(0.85, 0.87, 0.9), vec3(0.35, 0.37, 0.4), smoothstep(0.25, 1.0, rr)); c *= 0.75 + 0.25 * step(0.5, fract(rr * 6.0));`);
        L(`     lampC = c; lampMetal = 0.6; lampRough = 0.08; float core = 1.0 - smoothstep(0.25, 0.45, rr);`);
        L(`     emis += vec3(1.0, 0.95, 0.85) * (core * uHeadOn * 1.2 + (1.0 - smoothstep(0.82, 0.9, abs(rr - 0.86) + 0.82)) * uDRL * 0.9) * hState; } }`);
      }
      L(`}`);
    }
    if (H.rect || H.ind) { // old sealed-beam style: rectangular fluted glass in a chrome (or black) bezel, amber indicators
      L(`if (frontF > 0.5) {`);
      for (const [x, y, hw, hh] of (H.rect || [])) {
        L(` { vec2 lq = fq - vec2(${f3(x)}, ${f3(y)}); float dp = sdBox(lq, vec2(${f3(hw - .012)}, ${f3(hh - .012)})) - 0.012; float inL = 1.0 - smoothstep(-0.002, 0.002 + fw(dp), dp);`);
        L(`   float bez = (1.0 - smoothstep(0.008, 0.011 + fw(dp), dp)) * (1.0 - inL); ${H.bezel === 'black' ? 'darkM = max(darkM, bez)' : 'chromeM = max(chromeM, bez)'};`);
        L(`   if (inL > 0.0) { lampM = max(lampM, inL); float rr = length(lq / vec2(${f3(hw)}, ${f3(hh)})); float flute = 0.5 + 0.5 * sin(fq.x * 330.0);`);
        L(`     vec3 c = mix(vec3(0.85, 0.87, 0.9), vec3(0.4, 0.42, 0.45), smoothstep(0.15, 1.1, rr)); c *= 0.78 + 0.22 * flute; lampC = c; lampMetal = 0.6; lampRough = 0.1;`);
        L(`     float core = 1.0 - smoothstep(0.15, 0.7, rr); emis += vec3(1.0, 0.95, 0.85) * core * (uHeadOn * 1.2 + uDRL * 0.12) * hState; } }`);
      }
      for (const [x, y, hw, hh] of (H.ind || [])) {
        L(` { float dp = sdBox(fq - vec2(${f3(x)}, ${f3(y)}), vec2(${f3(hw)}, ${f3(hh)})); float m = 1.0 - smoothstep(0.0, fw(dp) + 0.001, dp);`);
        L(`   float b = (1.0 - smoothstep(0.005, 0.008 + fw(dp), dp)) * (1.0 - m); darkM = max(darkM, b); if (m > 0.0) { lampM = max(lampM, m); lampC = vec3(0.85, 0.4, 0.03) * (0.8 + 0.2 * sin(fq.x * 400.0)); lampMetal = 0.0; lampRough = 0.08; emis += vec3(1.0, 0.45, 0.05) * m * uDRL * 0.25 * hState; } }`);
      }
      L(`}`);
    }
    // grille
    const G = D.grille;
    L(`if (frontF > 0.5 && lampM < 0.5) { float dg = sdQ(fq, ${G.poly.map(v2).join(',')}) - ${f3(G.r)};`);
    L(`  float inG = 1.0 - smoothstep(-0.002, 0.002 + fw(dg), dg);`);
    if (G.frame) L(`  chromeM = max(chromeM, (1.0 - smoothstep(0.008, 0.011 + fw(dg), dg)) * (1.0 - inG));`);
    else L(`  darkM = max(darkM, (1.0 - smoothstep(0.006, 0.009 + fw(dg), dg)) * (1.0 - inG));`);
    L(`  if (inG > 0.0) { darkM = max(darkM, inG); gpat = ${patGLSL(G.pat)}; }`);
    if (G.red) L(`  { float rl = 1.0 - smoothstep(0.002, 0.003 + fw(fq.y), abs(fq.y - ${f3(G.poly[0][1] - .012)})); if (fq.x < ${f3(D.head.poly ? D.head.poly[1][0] : .8)}) { lampM = max(lampM, rl); lampC = mix(lampC, vec3(0.75, 0.03, 0.03), rl); } }`);
    L(`}`);
    // lower intake + fogs
    const I = D.intake;
    L(`if (frontF > 0.5) { float di = sdQ(fq, ${I.poly.map(v2).join(',')}) - ${f3(I.r)}; float inI = 1.0 - smoothstep(-0.002, 0.002 + fw(di), di);`);
    L(`  if (inI > 0.0) { darkM = max(darkM, inI); gpat = max(gpat * step(0.5, darkM), ${patGLSL(I.pat)} * inI); } }`);
    for (const fg of (D.fogs || [])) {
      if (fg[3]) L(`if (frontF > 0.5) { float df = sdBox(fq - vec2(${f3(fg[0])}, ${f3(fg[1])}), vec2(0.07, ${f3(fg[2] / 2)})); float m = 1.0 - smoothstep(0.0, fw(df) + 0.001, df); lampM = max(lampM, m); lampC = mix(lampC, vec3(0.9), m); emis += vec3(0.85, 0.92, 1.0) * m * uDRL * hState * 0.8; }`);
      else L(`if (frontF > 0.5) { float df = length(fq - vec2(${f3(fg[0])}, ${f3(fg[1])})) - ${f3(fg[2])}; float m = 1.0 - smoothstep(0.0, fw(df) + 0.001, df); float b = (1.0 - smoothstep(0.006, 0.009 + fw(df), df)) * (1.0 - m); darkM = max(darkM, b); lampM = max(lampM, m); lampC = mix(lampC, vec3(0.6, 0.62, 0.65), m); emis += vec3(1.0, 0.95, 0.85) * m * uHeadOn * 0.4 * hState; }`);
    }
    // --- rear lamps
    L(`vec2 rq = vec2(abs(P.x), P.y);`);
    for (const T of D.tail) {
      L(`if (rearF > 0.5) { float dt = sdQ(rq, ${T.poly.map(v2).join(',')}) - ${f3(T.r)}; float inT = 1.0 - smoothstep(-0.002, 0.002 + fw(dt), dt);`);
      L(`  darkM = max(darkM, (1.0 - smoothstep(0.003, 0.005 + fw(dt), dt)) * (1.0 - inT));`);
      L(`  if (inT > 0.0) { lampM = max(lampM, inT); lampMetal = 0.0; lampRough = 0.06;`);
      if (T.kind === 'led') {
        L(`    float edge = 1.0 - smoothstep(0.003, 0.005 + fw(dt), abs(dt + 0.012));`);
        L(`    float inner = smoothstep(-0.02, -0.03, dt); float lines = 0.5 + 0.5 * sin(rq.y * 420.0);`);
        L(`    lampC = mix(vec3(0.16, 0.012, 0.014), vec3(0.55, 0.05, 0.05), edge) + vec3(0.03, 0.0, 0.0) * lines;`);
        L(`    float rev = step(${f3(T.poly[0][0] + .02)}, rq.x) * step(rq.x, ${f3(T.poly[0][0] + .11)}) * inner * step(rq.y, ${f3((T.poly[0][1] + T.poly[3][1]) / 2)});`);
        L(`    lampC = mix(lampC, vec3(0.5, 0.52, 0.55), rev * 0.8);`);
        L(`    emis += vec3(1.0, 0.04, 0.03) * (edge * (uTail * 3.0 + uBrake * 2.0) + inner * (1.0 - rev) * (uTail * 0.5 + uBrake * 1.6)) * tState; }`);
      } else if (T.kind === 'bar') {
        L(`    lampC = vec3(0.5, 0.04, 0.04); emis += vec3(1.0, 0.05, 0.03) * (uTail * 2.5 + uBrake * 1.2) * tState; }`);
      } else if (T.kind === 'ribs') {
        L(`    float cell = fract((rq.x - ${f3(T.poly[0][0])}) / ${f3((T.poly[1][0] - T.poly[0][0]) / 3)}); float sep = 1.0 - smoothstep(0.02, 0.05, min(cell, 1.0 - cell));`);
        L(`    float ribs = 0.5 + 0.5 * sin(rq.y * 340.0); lampC = vec3(0.3, 0.02, 0.02) + vec3(0.12, 0.0, 0.0) * ribs; lampC = mix(lampC, vec3(0.8, 0.82, 0.85), sep); lampMetal = sep;`);
        L(`    emis += vec3(1.0, 0.05, 0.03) * (1.0 - sep) * (uTail * 1.3 + uBrake * 2.2) * (0.7 + 0.3 * ribs) * tState; chromeM = max(chromeM, (1.0 - smoothstep(0.005, 0.008 + fw(dt), dt)) * (1.0 - inT)); }`);
      } else if (T.kind === 'hstack') { // old three-colour cluster side by side: reversing lamp inside, red, amber outside
        L(`    float sw = ${f3((T.poly[1][0] - T.poly[0][0]) / 3)}; float seg = fract((rq.x - ${f3(T.poly[0][0])}) / sw); float sid = floor((rq.x - ${f3(T.poly[0][0])}) / sw);`);
        L(`    vec3 c = sid < 0.5 ? vec3(0.55, 0.56, 0.58) : sid < 1.5 ? vec3(0.42, 0.02, 0.02) : vec3(0.65, 0.3, 0.02); float sep = 1.0 - smoothstep(0.03, 0.07, min(seg, 1.0 - seg));`);
        L(`    float ribs = 0.5 + 0.5 * sin(rq.y * 360.0); lampC = mix(c * (0.85 + 0.15 * ribs), vec3(0.03), sep); emis += vec3(1.0, 0.05, 0.03) * step(0.5, sid) * step(sid, 1.5) * (1.0 - sep) * (uTail * 1.4 + uBrake * 2.4) * tState;`);
        L(`    chromeM = max(chromeM, (1.0 - smoothstep(0.004, 0.007 + fw(dt), dt)) * (1.0 - inT) * ${D.trim === 'chrome' ? '1.0' : '0.0'}); }`);
      } else if (T.kind === 'stack') {
        L(`    float seg = fract((rq.y - ${f3(T.poly[0][1])}) / ${f3((T.poly[2][1] - T.poly[0][1]) / 3)}); float sid = floor((rq.y - ${f3(T.poly[0][1])}) / ${f3((T.poly[2][1] - T.poly[0][1]) / 3)});`);
        L(`    vec3 c = sid < 0.5 ? vec3(0.5, 0.52, 0.55) : sid < 1.5 ? vec3(0.6, 0.3, 0.02) : vec3(0.4, 0.02, 0.02); float sep = 1.0 - smoothstep(0.03, 0.08, min(seg, 1.0 - seg));`);
        L(`    lampC = mix(c, vec3(0.03), sep); emis += vec3(1.0, 0.05, 0.03) * step(1.5, sid) * (1.0 - sep) * (uTail * 1.4 + uBrake * 2.4) * tState; }`);
      }
      L(`}`);
    }
    // rear: diffuser / lower black, plate recess
    L(`if (rearF > 0.4 && P.y < ${f3(D.bumpR - .2)} && P.y > 0.0) { float dd = P.y - ${f3(D.bumpR - .2)}; darkM = max(darkM, 1.0 - smoothstep(-0.004, 0.0, dd)); gpat = max(gpat, 0.3 * step(0.5, fract(P.x * 9.0))); }`);
    // reflectors
    L(`if (rearF > 0.5) { float dr = sdBox(rq - vec2(${f3(D.trunk.x ? .74 : .72)}, ${f3(D.bumpR - .12)}), vec2(0.07, 0.012)); float m = 1.0 - smoothstep(0.0, fw(dr) + 0.001, dr); lampM = max(lampM, m); lampC = mix(lampC, vec3(0.45, 0.02, 0.02), m); emis += vec3(1.0, 0.05, 0.03) * m * uTail * 0.4 * tState; }`);

    // --- body cladding / skirts / arch liners on SUV & van
    if (D.cladding) {
      L(`if (k > 1.2 && k < ${BELT_K}.0 && P.y < ${f3(D.cladding)} + 0.0) { float dc = P.y - ${f3(D.cladding)}; darkM = max(darkM, 1.0 - smoothstep(-0.003, 0.0, dc)); gpat = max(gpat, 0.15); }`);
      L(`{ float a1 = length(vec2(u - ${f3(AXF)}, P.y - ${f3(AXY)})) - ${f3(D.archR + .07)}; float a2 = length(vec2(u - ${f3(AXR)}, P.y - ${f3(AXY)})) - ${f3(D.archR + .07)}; if (sideZ || k < 3.0) { darkM = max(darkM, 1.0 - smoothstep(-0.003, 0.0, min(a1, a2))); } }`);
    }
    if (D.skirt) L(`if (k > 1.2 && k < 4.5 && P.y < ${f3(.31)}) darkM = max(darkM, 1.0 - smoothstep(-0.003, 0.0, P.y - 0.31));`);
    if (D.bed) L(`if (k > 13.7 && u > ${f3(D.bed.u0 - .03)} && u < ${f3(D.bed.u1 + .03)}) { darkM = max(darkM, 1.0); lampM = 0.0; emis = vec3(0.0); gpat = max(gpat, 0.22 * step(0.5, fract(P.x * 11.0))); }`); // bed liner: inside walls and ribbed floor
    if (D.darkBumpers) L(`if (k > 1.2 && k < 12.0 && ((u > ${f3(bfU)} && P.y < ${f3(D.bumpF)}) || (u < ${f3(brU)} && P.y < ${f3(D.bumpR)}))) { darkM = max(darkM, 1.0); gpat = max(gpat, 0.12); }`);
    // --- liveries
    L(`float stripe = 0.0;`);
    if (D.stripes) L(`{ float sx = abs(P.x); stripe = (smoothstep(0.05, 0.053, sx) - smoothstep(0.25, 0.253, sx)) * step(${ROOF_K - 4}.0, k); stripe *= 1.0 - step(0.5, lampM); }`);
    if (D.livery) L(LIVERY[D.livery](D));
    if (D.roundel) L(`{ vec2 rp = vec2((u + 0.05) * sign(P.x), P.y - 0.6) / 0.21; if (sideZ && abs(rp.x) < 1.0 && abs(rp.y) < 1.0) { vec4 rl = texture2D(liveryMap, rp * 0.5 + 0.5); livery = ov(rl, livery); } }`);
    // police: lettering strip on both sides (text reads front-to-back on the left, back-to-front on the right, as on a real car)
    if (D.police) L(`{ vec2 rp = vec2((u - ${f3(D.pol.uc)}) * sign(P.x) / ${f3(D.pol.hl)}, (P.y - ${f3(D.pol.yc)}) / ${f3(D.pol.hh)}); if (sideZ && abs(rp.x) < 1.0 && abs(rp.y) < 1.0) { livery = texture2D(liveryMap, rp * 0.5 + 0.5); } }`);
    return g.join('\n');
  }
  function patGLSL(p) {
    switch (p) {
      case 'hex': return `hexPat(fq * 38.0)`;
      case 'mesh': return `meshPat(fq * 52.0)`;
      case 'bars': return `(0.6 * smoothstep(0.35, 0.5, abs(fract(fq.y * 34.0) - 0.5)))`;
      case 'vbars': return `(0.85 * smoothstep(0.3, 0.42, abs(fract(fq.x * 16.0) - 0.5)))`;
      case 'slats': return `(0.55 * smoothstep(0.3, 0.45, abs(fract(fq.y * 14.0) - 0.5)))`;
    }
    return '0.0';
  }

  function makePaintMaterial(D, color, uni) {
    const m = new qs({ color, metalness: D.metal, roughness: D.rough, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.15, side: Be, transparent: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aRest; attribute vec3 aRestN; attribute float aK; attribute float dirt;
varying vec3 vRest; varying vec3 vRestN; varying float vK; varying float vDirt;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = aRest; vRestN = aRestN; vK = aK; vDirt = dirt;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uDirt, uRust, uGlassF, uGlassR, uHeadOn, uDRL, uTail, uBrake, uHL, uHR, uStripe;
uniform sampler2D liveryMap, crackMap;
varying vec3 vRest; varying vec3 vRestN; varying float vK; varying float vDirt;
float fw(float x){ return fwidth(x); }
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdQ(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3){
  vec2 v[4]; v[0]=v0; v[1]=v1; v[2]=v2; v[3]=v3; float d = dot(p - v[0], p - v[0]); float s = 1.0;
  for (int i = 0, j = 3; i < 4; j = i, i++) { vec2 e = v[j] - v[i]; vec2 w = p - v[i]; vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s *= -1.0; }
  return s * sqrt(d); }
float hexPat(vec2 p){ vec2 r = vec2(1.0, 1.732); vec2 h = r * 0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; float d = max(abs(g.x) * 0.866 + abs(g.y) * 0.5, abs(g.y)); return smoothstep(0.36, 0.44, d); }
float meshPat(vec2 p){ vec2 q = abs(fract(vec2(p.x + p.y, p.x - p.y) * 0.5) - 0.5); return smoothstep(0.3, 0.45, max(q.x, q.y)); }
float sb(float d){ return 1.0 - smoothstep(0.0, fwidth(d) * 1.3 + 0.0012, d); }
vec4 ov(vec4 t, vec4 b){ float a = t.a + b.a * (1.0 - t.a); return vec4((t.rgb * t.a + b.rgb * b.a * (1.0 - t.a)) / max(a, 0.0001), a); }
vec4 lay(vec4 base, vec3 c, float m){ return ov(vec4(c, clamp(m, 0.0, 1.0)), base); }
`).replace('#include <color_fragment>', `#include <color_fragment>
vec3 P = vRest; float u = -P.z; float k = vK;
float frontF = (u > ${f3(FRONT - .62)} && -vRestN.z > -0.25) ? 1.0 : 0.0;
float rearF = (u < ${f3(REAR + .62)} && vRestN.z > -0.25) ? 1.0 : 0.0;
float hState = P.x < 0.0 ? (uHL < 0.5 ? 1.0 : 0.0) : (uHR < 0.5 ? 1.0 : 0.0);
float hDmg = P.x < 0.0 ? uHL : uHR; float tState = 1.0;
vec4 livery = vec4(0.0);
${bodyGLSL(D)}
float glassF = wsGlass, glassR = rwGlass, anyGlass = max(sideGlass, max(wsGlass, rwGlass));
// broken glass
float gState = glassF > 0.5 ? uGlassF : glassR > 0.5 ? uGlassR : 0.0;
if (anyGlass > 0.5 && gState > 1.5 && (glassF > 0.5 || glassR > 0.5)) discard;
float crk = 0.0; if (gState > 0.5) crk = texture2D(crackMap, vec2(P.x * 0.55 + 0.5, (glassF > 0.5 ? u : -u) * 0.7 + P.y * 0.3)).r;
// stripes & livery
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.012, 0.014), stripe * uStripe);
diffuseColor.rgb = mix(diffuseColor.rgb, livery.rgb, livery.a);
// dirt / rust (paint only)
float dn = vn(P * 13.0) * 0.55 + vn(P * 41.0) * 0.45;
float dd = clamp(vDirt * uDirt * 1.7 * (0.4 + 1.2 * dn), 0.0, 1.0);
float rn = vn(P * 11.0) * 0.55 + vn(P * 37.0) * 0.45;
float rustK = smoothstep(0.52, 0.66, rn * 0.7 + vDirt * 0.7 - 0.14) * uRust;
// zone colours
float paintK = 1.0 - max(max(anyGlass, darkM), max(chromeM, max(lampM, max(sideTrim, max(pillarBlack, max(wsFrit + rwFrit, roofBlk))))));
paintK = clamp(paintK, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.13, 0.06) * (0.55 + 0.9 * rn), rustK * 0.85 * paintK);
vec3 trimCol = ${D.trim === 'chrome' ? 'vec3(0.86, 0.87, 0.9)' : 'vec3(0.015, 0.015, 0.017)'};
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.014, 0.017), max(pillarBlack, max(wsFrit + rwFrit, roofBlk)));
diffuseColor.rgb = mix(diffuseColor.rgb, trimCol, sideTrim);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.022, 0.025) + 0.05 * gpat, darkM);
${D.canvas ? `{ float wv = 0.86 + 0.14 * sin(P.y * 520.0) * sin((P.x + P.z) * 480.0); float fold = 0.92 + 0.08 * sin(u * 9.0 + P.y * 3.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${D.canvas.map(f3).join(', ')}) * wv * fold, canvasM * (1.0 - anyGlass)); }` : ''}
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.87, 0.9), chromeM);
diffuseColor.rgb = mix(diffuseColor.rgb, lampC * (hDmg > 1.5 && frontF > 0.5 ? 0.1 : 1.0), lampM);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.18, 0.2), anyGlass);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.78, 0.8), crk * anyGlass * 0.85);
diffuseColor.a = mix(1.0, 0.5, anyGlass * (1.0 - crk)); // tinted glass: the cabin shows through
if (frontF > 0.5 && lampM > 0.5 && hDmg > 0.5) { float c2 = texture2D(crackMap, fq * 2.3).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), c2 * 0.7); }
// panel gaps with soft shadow either side
diffuseColor.rgb *= 1.0 - gap * 0.92;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.125, 0.085), dd * 0.9);
float dirtM = max(dd, rustK * 0.9);
`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.09, anyGlass);
roughnessFactor = mix(roughnessFactor, 0.35 + 0.35 * gpat, darkM * (1.0 - anyGlass));
${D.canvas ? 'roughnessFactor = mix(roughnessFactor, 0.97, canvasM * (1.0 - anyGlass));' : ''}
roughnessFactor = mix(roughnessFactor, 0.1, chromeM + sideTrim * ${D.trim === 'chrome' ? '1.0' : '0.0'});
roughnessFactor = mix(roughnessFactor, lampRough, lampM);
roughnessFactor = mix(roughnessFactor, 0.6, gap);
roughnessFactor = mix(roughnessFactor, 0.93, dirtM);
roughnessFactor = mix(roughnessFactor, 0.5, crk * anyGlass);`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.0, max(darkM, max(pillarBlack, wsFrit + rwFrit)));
metalnessFactor = mix(metalnessFactor, 0.9, anyGlass);
metalnessFactor = mix(metalnessFactor, 1.0, chromeM + sideTrim * ${D.trim === 'chrome' ? '1.0' : '0.0'});
metalnessFactor = mix(metalnessFactor, lampMetal, lampM);
metalnessFactor = mix(metalnessFactor, 0.0, dirtM);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += emis * (1.0 - dirtM * 0.6);`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.clearcoat *= (1.0 - dirtM) * (1.0 - darkM * (1.0 - step(0.5, gpat) * 0.0) * 0.8) * (1.0 - chromeM) * (1.0 - gap);
material.clearcoat = mix(material.clearcoat, 0.0, anyGlass);${D.canvas ? '\nmaterial.clearcoat *= 1.0 - canvasM;' : ''}`);
    };
    m.customProgramCacheKey = () => 'carbody3_' + D._name;
    return m;
  }

  /* ------------------------------------------------------------------
     WHEELS
     ------------------------------------------------------------------ */
  function tyreGeo() {
    // profile [radius, axial]; x+ is the outer face
    const R = TYRE_R, Wd = .125, prof = [];
    const sw = (s, rim) => { };
    const half = [[.0, .0]];
    const P = [
      [.205, -.1], [.214, -.112], [.236, -.118], [.27, -.122], [.293, -.118], [.303, -.108], [.309, -.09], [.311, -.07],
      [.3112, -.05], [.305, -.042], [.305, -.032], [.3112, -.025], [.3112, -.006], [.305, -.002], [.305, .006], [.3112, .01], [.3112, .028], [.305, .033], [.305, .043], [.3112, .048],
      [.311, .07], [.309, .09], [.303, .108], [.293, .118], [.27, .122], [.236, .118], [.214, .112], [.205, .1]
    ];
    return P;
  }
  function buildWheelParts(style, rimR, rimCol) {
    const tyre = new Geo(), rim = new Geo(), dark = new Geo();
    // tyre: lathe + tread blocks
    const segs = 72, prof = tyreGeo();
    for (let s = 0; s < segs; s++) {
      const a0 = s / segs * Math.PI * 2, a1 = (s + 1) / segs * Math.PI * 2;
      const blk = s % 2 === 0;
      const P0 = prof.map(([r, x]) => { const rr = (r > .309 && blk) ? r + .0025 : r; return [x, Math.sin(a0) * rr, Math.cos(a0) * rr]; });
      const P1 = prof.map(([r, x]) => { const rr = (r > .309 && blk) ? r + .0025 : r; return [x, Math.sin(a1) * rr, Math.cos(a1) * rr]; });
      const col = q => { const r = Math.hypot(q[1], q[2]); return r > .309 ? [.032, .032, .034] : r > .3 ? [.045, .045, .047] : [.05, .05, .052]; };
      tyre.grid([P0, P1], col);
    }
    // sidewall lettering ring (subtle raised band)
    const ox = .088; // rim outer face plane
    const R = rimR;
    const chrome = [.9, .91, .94], barrel = [.12, .12, .13], dk = [.03, .03, .035];
    // rim lip and barrel
    rim.lathe([[R + .002, ox - .2], [R, ox - .01], [R + .012, ox - .004], [R + .014, ox + .004], [R + .004, ox + .008], [R - .01, ox + .006], [R - .018, ox]], 56, rimCol);
    dark.lathe([[R - .016, ox - .002], [R - .02, ox - .03], [R - .02, ox - .17]], 40, barrel);
    // brake disc (spins) + hub
    dark.lathe([[.07, ox - .1], [.17, ox - .1], [.17, ox - .085], [.07, ox - .085]], 40, [.32, .31, .3]);
    dark.lathe([[0.001, ox - .06], [.07, ox - .06], [.07, ox - .09]], 24, [.2, .2, .21]);
    // spokes
    const spoke = (ang, w0, w1, r0, r1, depth, xFace, curve, col, twist = 0) => {
      // a tapered blade from r0 to r1 at angle ang, face at xFace, dish curve
      const N = 6, P = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, r = mix(r0, r1, t), w = mix(w0, w1, t), x = xFace - curve * t * t, a = ang + twist * t;
        const c = Math.cos(a), s = Math.sin(a), tx = -s, ty = c; // tangent dir in (z,y) plane: radial (s? ) careful
        // radial unit in (y,z): (sin a, cos a); tangential: (cos a, -sin a)
        const ry = Math.sin(a), rz = Math.cos(a), qy = Math.cos(a), qz = -Math.sin(a);
        P.push([[x, ry * r - qy * w, rz * r - qz * w], [x, ry * r + qy * w, rz * r + qz * w], [x - depth, ry * r + qy * w * 1.15, rz * r + qz * w * 1.15], [x - depth, ry * r - qy * w * 1.15, rz * r - qz * w * 1.15]]);
      }
      // build 4 sides
      for (let side = 0; side < 4; side++) {
        const S = P.map(q => [q[side], q[(side + 1) % 4]]);
        rim.grid(S.map(r => r.slice()).map(r => r), col);
      }
    };
    const face = ox + .004;
    const hubR = .06;
    if (style === 'multi') {
      for (let i = 0; i < 10; i++) spoke(i / 10 * Math.PI * 2, .011, .016, hubR, R - .012, .03, face, .03, rimCol, .06);
    } else if (style === 'twin5') {
      for (let i = 0; i < 5; i++) for (const o of [-.1, .1]) spoke(i / 5 * Math.PI * 2 + o * .5, .012, .014, hubR, R - .012, .035, face, .035, rimCol, o * .9);
    } else if (style === 'y5') {
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; spoke(a, .016, .014, hubR, R * .62, .035, face, .012, rimCol); for (const o of [-.17, .17]) spoke(a + o * .25, .011, .012, R * .55, R - .012, .03, face - .012, .02, rimCol, o); }
    } else if (style === 'classic5') {
      for (let i = 0; i < 5; i++) spoke(i / 5 * Math.PI * 2, .03, .022, hubR, R - .03, .04, face - .01, .03, rimCol);
      rim.lathe([[R - .03, face - .04], [R - .012, face - .002], [R - .012, face - .03]], 56, [.6, .61, .64]);
    } else if (style === 'rally') {
      for (let i = 0; i < 6; i++) spoke(i / 6 * Math.PI * 2, .022, .02, hubR, R - .015, .03, face - .02, .015, rimCol);
      rim.lathe([[R - .016, face - .022], [R - .014, face - .032], [hubR, face - .032]], 48, rimCol);
    } else if (style === 'steel') {
      // pressed steel disc with holes + hubcap
      rim.lathe([[R - .016, face - .015], [R - .04, face - .045], [.12, face - .05], [.1, face - .02], [.06, face - .02]], 48, rimCol);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; dark.rbox(face - .046, Math.sin(a) * .16, Math.cos(a) * .16, .006, .03, .03, .012, dk, 2); }
      rim.lathe([[.0, face + .006], [.06, face + .002], [.085, face - .015], [.085, face - .025]], 32, [.7, .71, .74]);
    }
    else if (style === 'dish') { // full chrome 'moon' hubcap with a ring of slots
      rim.lathe([[R - .016, face - .014], [R - .045, face - .004], [R - .07, face + .004], [.11, face + .012], [.05, face + .024], [0.001, face + .027]], 56, rimCol);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; dark.rbox(face - .004, Math.sin(a) * (R - .034), Math.cos(a) * (R - .034), .008, .012, .026, .004, dk, 1); }
    } else if (style === 'slot4') { // 80s four-spoke alloy
      for (let i = 0; i < 4; i++) spoke(i / 4 * Math.PI * 2 + .785, .05, .058, hubR - .01, R - .012, .03, face - .006, .008, rimCol);
      rim.lathe([[R - .014, face - .008], [R - .03, face - .006], [R - .034, face - .03]], 56, rimCol);
    } else if (style === 'lattice') { // cross-laced mesh wheel with a polished lip
      for (let i = 0; i < 14; i++) for (const tw of [-.42, .42]) spoke(i / 14 * Math.PI * 2, .0065, .0065, hubR + .012, R - .03, .016, face - .012, .004, rimCol, tw);
      rim.lathe([[R - .012, face - .002], [R - .03, face - .012], [R - .034, face - .034]], 56, [.9, .91, .94]);
    } else if (style === 'turbine') { // many short swept blades
      for (let i = 0; i < 15; i++) spoke(i / 15 * Math.PI * 2, .011, .02, hubR + .03, R - .012, .022, face - .006, .012, rimCol, .34);
      rim.lathe([[hubR + .04, face - .004], [hubR, face + .004], [hubR, face - .03]], 40, rimCol);
    } else if (style === 'wagon') { // painted eight-spoke steel off-road wheel
      for (let i = 0; i < 8; i++) spoke(i / 8 * Math.PI * 2, .03, .034, hubR + .01, R - .014, .028, face - .022, .0, rimCol);
      rim.lathe([[R - .016, face - .024], [R - .014, face - .036], [hubR, face - .036]], 48, rimCol);
    }
    if (style !== 'steel' && style !== 'dish') {
      // centre cap + lug nuts
      rim.lathe([[0.001, face + .008], [.03, face + .006], [.045, face + .002], [hubR, face - .006], [hubR, face - .03]], 32, style === 'rally' || style === 'wagon' ? rimCol : style === 'lattice' ? [.86, .8, .5] : [.2, .2, .22]);
      for (let i = 0; i < (style === 'slot4' ? 4 : 5); i++) { const a = i / 5 * Math.PI * 2 + .3; rim.rbox(face - .004, Math.sin(a) * .047, Math.cos(a) * .047, .012, .016, .016, .004, [.6, .6, .63], 1); }
    }
    return { tyre: tyre.build(), rim: rim.build(), dark: dark.build() };
  }

  /* ------------------------------------------------------------------
     MAIN BUILDER
     ------------------------------------------------------------------ */
  function paintify(g, k) {
    g.setAttribute('aRest', g.attributes.position.clone()); g.setAttribute('aRestN', g.attributes.normal.clone());
    const n = g.attributes.position.count; g.setAttribute('aK', new ae(new Array(n).fill(k), 1)); g.setAttribute('dirt', new ae(new Array(n).fill(.15), 1));
    return g;
  }
  const MAT = {};
  function mats() {
    if (MAT.ok) return MAT;
    MAT.ok = 1;
    MAT.under = new Ie({ color: 0x1a1b1c, roughness: .9, metalness: .05, side: Be });
    MAT.liner = new Ie({ color: 0x0c0c0d, roughness: .95, metalness: 0, side: Be });
    MAT.tyre = new Ie({ vertexColors: !0, roughness: .86, metalness: 0, envMapIntensity: .6, side: Be });
    MAT.rimChrome = new Ie({ vertexColors: !0, roughness: .2, metalness: 1, envMapIntensity: 1.3, side: Be });
    MAT.rimPaint = new qs({ vertexColors: !0, roughness: .32, metalness: .75, clearcoat: .8, clearcoatRoughness: .1, side: Be });
    MAT.vc = new Ie({ vertexColors: !0, roughness: .55, metalness: .2, side: Be });
    MAT.vcMetal = new Ie({ vertexColors: !0, roughness: .18, metalness: 1, envMapIntensity: 1.2, side: Be });
    MAT.trimBlack = new qs({ color: 0x0a0a0b, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, side: Be });
    MAT.plastic = new Ie({ color: 0x111213, roughness: .7, metalness: 0, side: Be });
    MAT.chrome = new Ie({ color: 0xdfe2e6, roughness: .08, metalness: 1, envMapIntensity: 1.4, side: Be });
    MAT.mirror = new Ie({ color: 0xc8ccd2, roughness: .18, metalness: 1, envMapIntensity: 1.6, side: Be });
    MAT.interior = new Ie({ vertexColors: !0, roughness: .8, metalness: 0, side: Be });
    MAT.broken = new Ie({ color: 0x555150, roughness: .7 });
    MAT.caliper = c => new qs({ color: new Kt(c[0], c[1], c[2]), roughness: .35, metalness: .2, clearcoat: 1, clearcoatRoughness: .1 });
    MAT.exhIn = new Ie({ color: 0x050505, roughness: 1, metalness: 0, side: Be });
    return MAT;
  }

  of = function (i) {
    const name = i && i.body && V[i.body] ? i.body : 'rally', police = !!(i && i.police);
    // a police car is the same body with its own paint-shader livery (own shader program), so civilians are untouched
    let D = police ? Object.assign({}, V[name], { police: true, _name: name + '_police' }) : V[name]; if (!police) D._name = name;
    // rally kit (the rally game): door roundels with the start number and mudflaps on every car (own shader key: the livery differs)
    if (i && i.rallyKit && !police) { const ex = (V[name].extras || []).slice(); if (!ex.includes('mudflaps')) ex.push('mudflaps'); D = Object.assign({}, V[name], { roundel: !(V[name].proto && V[name].proto.decals), extras: V[name].proto && V[name].proto.flaps ? ex.filter((e) => e !== 'mudflaps') : ex, _name: name + '_rk' }); }
    if (i && i.clay) { D = Object.assign({}, D, { livery: null, roundel: false, stripes: false, proto: D.proto ? Object.assign({}, D.proto, { decals: null, flaps: false, cage: null }) : undefined, wing: D.wing ? Object.assign({}, D.wing, { col: 0xb4b2ad, plate: [.7, .69, .67] }) : D.wing, _name: D._name + '_clay' }); }
    const F = designFns(D), M = mats(), TX = textures();
    if (i && i.rallyKit) installTyreShader(M.tyre); // (the rally game's four tyre compounds, see TYRE_LOOK)
    if (police) { // door strip between the wheel arches, just under the window line (bodyGLSL reads D.pol)
      const lo = AXR + D.archR + .08, hi = AXF - D.archR - .08, uc = (lo + hi) / 2;
      D.pol = { uc, hl: (hi - lo) / 2, hh: .1, yc: F.belt(uc) - .155 };
    }
    const color = i && i.clay ? 0xb9b7b2 : i && i.color || D.color;
    const root = new Fe(), body = new Fe(); body.position.y = -BODY_DROP - (D.proto && D.proto.drop || 0); root.add(body);
    const parts = {}, deform = [];
    const reg = g => (deform.push({ geo: g, rest: new Float32Array(g.attributes.position.array) }), g);

    // uniforms shared with paint shader
    const uni = {
      uDirt: { value: 0 }, uRust: { value: D.rust || 0 }, uGlassF: { value: 0 }, uGlassR: { value: 0 },
      uHeadOn: { value: 0 }, uDRL: { value: 1.2 }, uTail: { value: .3 }, uBrake: { value: 0 }, uHL: { value: 0 }, uHR: { value: 0 },
      uStripe: { value: D.stripes ? 1 : 0 }, liveryMap: { value: police ? TX.police : TX.roundel }, crackMap: { value: TX.crack }
    };
    const paint = makePaintMaterial(D, color, uni);
    const wingMat = D.wing ? new qs({ color: D.wing.col != null ? D.wing.col : color, metalness: D.wing.col != null ? .1 : D.metal, roughness: D.wing.col != null ? .4 : D.rough, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.1 }) : null;

    /* ---- shell ---- */
    const S = buildShell(D, F);
    const full = new ye();
    full.setAttribute('position', new ae(S.pos, 3));
    const fidx = []; for (const [a, b, c, d] of S.faceInfo) fidx.push(a, b, c, a, c, d);
    full.setIndex(fidx); full.computeVertexNormals();
    const NRM = full.attributes.normal.array, POS = S.pos;
    // tip normal fix: blend last stations toward +-z
    for (let s = 0; s < S.NS; s++) {
      const stn = S.st[s]; if (!stn.end || stn.t < .985) continue;
      const w = clamp((stn.t - .985) / .015, 0, 1) * .85, sg = stn.end > 0 ? -1 : 1;
      for (let j = 0; j < S.RN; j++) { const o = (s * S.RN + j) * 3; let nx = NRM[o] * (1 - w), ny = NRM[o + 1] * (1 - w), nz = NRM[o + 2] * (1 - w) + sg * w; const l = Math.hypot(nx, ny, nz) || 1; NRM[o] = nx / l; NRM[o + 1] = ny / l; NRM[o + 2] = nz / l; }
    }
    // classify faces
    const bfU = AXF + D.archR + .03, brU = AXR - D.archR - .03;
    const groups = { body: [], under: [], hood: [], trunk: [], doorL: [], doorR: [], bumperF: [], bumperR: [] };
    for (const f of S.faceInfo) {
      let cx = 0, cy = 0, cz = 0, ck = 0;
      for (const v of f) { cx += POS[v * 3]; cy += POS[v * 3 + 1]; cz += POS[v * 3 + 2]; ck += S.sec[v]; }
      cx /= 4; cy /= 4; cz /= 4; ck /= 4; const u = -cz;
      let gname = 'body';
      if (ck < 1.2) gname = 'under';
      else if (ck > 12 && u > D.hoodRear) gname = 'hood';
      else if (!D.trunk.tg && ck > 12 && u < D.trunk.u) gname = 'trunk';
      else if (D.trunk.tg && u < D.trunk.u && cy > D.bumpR && Math.abs(cx) < D.trunk.x && ck > 3) gname = 'trunk';
      else if (ck > 2.75 && ck < BELT_K && u > D.doorF[0] && u < D.doorF[1] + (cy - .6) * .06) gname = cx < 0 ? 'doorL' : 'doorR';
      else if (ck > 1.2 && ck < 12 && u > bfU && cy < D.bumpF) gname = 'bumperF';
      else if (ck > 1.2 && ck < 12 && u < brU && cy < D.bumpR) gname = 'bumperR';
      groups[gname].push(f);
    }
    const pieceGeo = (faces) => {
      const map = new Map(), P = [], N = [], R = [], RN = [], K = [], Dt = [], I = [];
      const vi = v => { let r = map.get(v); if (r === undefined) { r = P.length / 3; map.set(v, r); P.push(POS[v * 3], POS[v * 3 + 1], POS[v * 3 + 2]); N.push(NRM[v * 3], NRM[v * 3 + 1], NRM[v * 3 + 2]); K.push(S.sec[v]); Dt.push(S.dirt[v]); } return r; };
      for (const [a, b, c, d] of faces) { const A = vi(a), B = vi(b), C = vi(c), Dd = vi(d); I.push(A, B, C, A, C, Dd); }
      const g = new ye();
      g.setAttribute('position', new ae(P, 3)); g.setAttribute('normal', new ae(N, 3));
      g.setAttribute('aRest', new ae(P.slice(), 3)); g.setAttribute('aRestN', new ae(N.slice(), 3));
      g.setAttribute('aK', new ae(K, 1)); g.setAttribute('dirt', new ae(Dt, 1)); g.setIndex(I); g.computeBoundingSphere();
      return g;
    };
    const shellMesh = (faces, mat) => { const m = new se(reg(pieceGeo(faces)), mat); m.castShadow = true; m.receiveShadow = true; return m; };
    const bodyMesh = shellMesh(groups.body, paint); body.add(bodyMesh);
    const underMesh = shellMesh(groups.under, M.under); body.add(underMesh);

    // hinged panels
    const hinge = (name, faces, px, py, pu, extra) => {
      const holder = new Fe(), mesh = shellMesh(faces, paint);
      holder.position.set(px, py, -pu); mesh.position.set(-px, -py, pu); holder.add(mesh);
      if (extra) for (const e of extra) { e.position.x -= px; e.position.y -= py; e.position.z += pu; holder.add(e); }
      body.add(holder);
      parts[name] = { holder, mesh, state: 0, rest: holder.position.clone() };
      return parts[name];
    };
    hinge('hood', groups.hood, 0, F.top(D.hoodRear), D.hoodRear);
    if (D.trunk.drop) hinge('trunk', groups.trunk, 0, D.bumpR + .03, REAR + .04); // pickup tailgate: hinged along its bottom edge
    else if (D.trunk.tg) hinge('trunk', groups.trunk, 0, F.top(D.trunk.u) - .02, D.trunk.u);
    else hinge('trunk', groups.trunk, 0, F.top(D.trunk.u), D.trunk.u);
    parts.trunk.tg = D.trunk.tg; parts.trunk.drop = !!D.trunk.drop;
    const W0 = F.hw(D.doorF[1]);
    // door handles ride with the doors
    const handle = (sx, u) => {
      const G = new Geo(), y = D.cut + .09, x = sx * (F.hw(u) + F.flare(u) - .004);
      G.rbox(x + sx * .006, y, -u, .018, .026, .14, .008, [.01, .01, .012], 3);
      const m = new se(G.build(), D.trim === 'chrome' ? M.chrome : M.trimBlack); m.castShadow = true; return m;
    };
    for (const [nm, sx] of [['doorL', -1], ['doorR', 1]]) {
      const hu = D.doorF[0] + .2;
      hinge(nm, groups[nm], sx * W0, .6, D.doorF[1], [handle(sx, hu)]);
      parts[nm].side = sx;
    }
    if (D.doorR) { // rear door handles stay on body
      for (const sx of [-1, 1]) body.add(handle(sx, D.doorR[0] + .2));
    }
    hinge('bumperF', groups.bumperF, 0, D.bumpF - .05, FRONT - .12); parts.bumperF.sign = 1;
    hinge('bumperR', groups.bumperR, 0, D.bumpR - .05, REAR + .12); parts.bumperR.sign = -1;

    /* ---- arch liners ---- */
    {
      const G = new Geo();
      for (const ax of [AXF, AXR]) for (const sx of [-1, 1]) {
        const R = D.archR - .004, xi = sx * .5, xo = sx * (F.hw(ax) + F.flare(ax) - .035), N = 24, P = [];
        for (let i = 0; i <= N; i++) { const a = -.15 + i / N * (Math.PI + .3), y = AXY + Math.sin(a) * R, z = -(ax + Math.cos(a) * R); P.push([[xi, y, z], [xo, y, z]]); }
        G.grid(P, [1, 1, 1]);
        const W = [];
        for (let i = 0; i <= N; i++) { const a = -.15 + i / N * (Math.PI + .3); W.push([[xi, AXY, -ax], [xi, AXY + Math.sin(a) * R, -(ax + Math.cos(a) * R)]]); }
        G.grid(W, [1, 1, 1]);
      }
      const m = new se(G.build(), M.liner); body.add(m);
    }

    /* ---- attachments helper: sample shell surface ---- */
    const surf = (u, k, side = 1) => {
      const { pts, kk } = ringAt(F, u); // right half indices 0..KEYS*SUB
      const idx = clamp(Math.round(k * SUB), 0, KEYS * SUB); const p = pts[idx];
      return [p[0] * side, p[1], -u];
    };

    /* ---- detail bits (vertex-coloured) ---- */
    const blk = new Geo(), met = new Geo(), inter = new Geo();
    const BL = [.02, .02, .022], GR = [.06, .06, .065];
    // wipers at base of windscreen
    {
      const u0 = D.ws[1] - .05, y0 = F.top(u0) + .012;
      for (const [x0, len] of [[-.62, .58], [.06, .52]]) {
        const path = []; for (let i = 0; i <= 8; i++) { const t = i / 8, x = x0 + len * t, uu = u0 - t * .06 - Math.sin(t * Math.PI) * .02; path.push([x, F.top(uu) + .012, -uu]); }
        blk.tube(path, .006, BL, 6);
      }
    }
    // shark-fin antenna
    if ((D.extras || []).includes('fin')) { const u = D.rw[1] + .12, y = F.top(u); blk.rbox(0, y + .03, -u, .05, .06, .16, .025, [.03, .03, .035], 3); }
    // roof rails
    if ((D.extras || []).includes('rails')) for (const sx of [-1, 1]) {
      const path = []; for (let u = D.ws[0] - .05; u >= D.rw[1] + .05; u -= .1) { const p = surf(u, ROOF_K + .8, sx); path.push([p[0] - sx * .02, p[1] + .04, p[2]]); }
      met.tube(path, .016, [.55, .56, .58], 8);
      for (const t of [0, path.length - 1]) blk.rbox(path[t][0], path[t][1] - .02, path[t][2], .04, .04, .1, .015, BL, 2);
    }
    // van roof rack
    if ((D.extras || []).includes('rack')) {
      const y = F.top(-1) + .08;
      for (const sx of [-1, 1]) blk.tube([[sx * .7, y, 2.0], [sx * .7, y, -.1]], .018, GR, 8);
      for (let n = 0; n < 5; n++) { const z = 2.0 - n * .52; blk.tube([[-.7, y, z], [.7, y, z]], .014, GR, 6); }
      for (const sx of [-1, 1]) for (const z of [2.0, .95, -.1]) blk.rbox(sx * .7, y - .04, z, .04, .08, .05, .01, BL, 2);
    }
    // van side steps / ladder
    if ((D.extras || []).includes('steps')) { blk.rbox(0, .36, 2.47, 1.3, .05, .14, .02, BL, 2); }
    // roof spoiler over hatch glass
    if ((D.extras || []).includes('roofspoiler')) {
      const u = D.rw[1] + .02, p = surf(u, KEYS, 1), y = p[1];
      const prof = [[0, 0], [.17, -.025], [.19, -.045], [.02, -.03]].map(([z, yy]) => [z, yy]);
      const G = new Geo(), hw = F.hwt(u) - .02;
      G.extrudeX(prof, -hw, hw, [1, 1, 1], (x, yy, z) => [x, y + .005 + yy - Math.pow(x / hw, 4) * .02, -u + z]);
      const m = new se(paintify(G.build(), 20), paint); body.add(m); m.castShadow = true;
    }
    // rally wing
    if ((D.extras || []).includes('wing')) {
      const u = D.rw[0] - .02, y0 = F.top(u) + .17, zc = -u + .08, G = new Geo();
      const foil = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; foil.push([Math.cos(a) * .17, Math.sin(a) * (a < Math.PI ? .028 : .012) - Math.cos(a) * .02]); }
      G.extrudeX(foil, -.82, .82, [1, 1, 1], (x, y, z) => [x, y0 + y, zc + z]);
      const m = new se(G.build(), M.trimBlack); m.castShadow = true; body.add(m);
      for (const sx of [-1, 1]) { blk.rbox(sx * .83, y0 - .01, zc, .012, .16, .38, .006, BL, 2); blk.rbox(sx * .5, y0 - .09, zc + .02, .02, .17, .1, .008, BL, 2); }
    }
    // rally-game cars (15 Nov): big boot-lid wing, tubular bull bar, snorkel up the right-hand screen pillar, bar of driving lights
    if (D.wing) {
      const Wg = D.wing, u = Wg.u, y0 = F.top(u) + Wg.h, zc = -u, sp = Wg.span / 2, ch = Wg.chord, th = ch / .34, G = new Geo();
      const foil = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; foil.push([Math.cos(a) * ch / 2, (Math.sin(a) * (a < Math.PI ? .03 : .012) - Math.cos(a) * .02) * th]); }
      G.extrudeX(foil, -sp, sp, [1, 1, 1], (x, y, z) => [x, y0 + y, zc + z]);
      if (Wg.two) { const G2 = new Geo(), ch2 = ch * .55; const f2 = foil.map(([z, y]) => [z * .55, y * .8]); G2.extrudeX(f2, -sp * .94, sp * .94, [1, 1, 1], (x, y, z) => [x, y0 + Wg.two + y, zc - ch * .2 + z]); const m2 = new se(G2.build(), wingMat); m2.castShadow = true; body.add(m2); }
      const m = new se(G.build(), wingMat); m.castShadow = true; body.add(m);
      const pc = Wg.plate || [.02, .02, .022], ph = Wg.plateH || .2;
      for (const sx of [-1, 1]) {
        blk.rbox(sx * (sp + .006), y0 + (Wg.two ? Wg.two * .5 : 0) - .02, zc, .014, ph + (Wg.two || 0), ch + .06, .006, pc, 2);
        for (const px of (Wg.posts || [.5])) blk.rbox(sx * px, (F.top(u) + y0) / 2 - .01, zc + .02, .028, y0 - F.top(u) + .02, .085, .008, BL, 2);
      }
    }
    if ((D.extras || []).includes('bullbar')) { // black tubular frame in front of the nose
      const uf = (y) => F.endF(y), z = (y, o) => -(uf(y) + o), R = .022, pts = [[-.5, .34, z(.34, -.02)], [-.57, .42, z(.42, .2)], [-.59, .66, z(.66, .25)], [-.56, .88, z(.8, .2)], [-.3, .93, z(.8, .23)], [.3, .93, z(.8, .23)], [.56, .88, z(.8, .2)], [.59, .66, z(.66, .25)], [.57, .42, z(.42, .2)], [.5, .34, z(.34, -.02)]];
      blk.tube(pts, R, BL, 8);
      blk.tube([[-.59, .6, z(.6, .25)], [.59, .6, z(.6, .25)]], R * .85, BL, 8);
      for (const sx of [-1, 1]) blk.tube([[sx * .4, .93, z(.8, .23)], [sx * .4, .8, z(.8, -.01)]], R * .8, BL, 8);
    }
    if ((D.extras || []).includes('snorkel')) { // air intake along the right-hand screen pillar, mouth facing forward above the roof edge
      const pts = [], uS = 1.1, uE = D.ws[0] + .02;
      for (let i = 0; i <= 10; i++) { const tt = i / 10, uu = mix(uS, uE, tt), x = mix(F.hw(uS) - .12, F.hwt(uE) - .04, Math.min(1, tt * 1.15)); pts.push([x, mix(F.top(uS) - .02, F.top(uE) + .03, Math.pow(tt, .8)), -uu]); }
      pts.push([pts[10][0] - .02, pts[10][1] + .07, -(uE + .02)], [pts[10][0] - .04, pts[10][1] + .12, -(uE + .15)]);
      blk.tube(pts, .034, BL, 10);
    }
    if (D.spots) { // driving lights on a bar in front of the nose (drawn as short cylinders: black housing, chrome rim, glass)
      const S = D.spots, ue = F.endF(S.y) + (S.out || .08);
      met.tube([[-S.bar, S.y - S.r - .02, -ue + .03], [S.bar, S.y - S.r - .02, -ue + .03]], .012, [.9, .91, .94], 8);
      for (const sx of S.xs.flatMap((x) => (x ? [-x, x] : [0]))) {
        blk.tube([[sx, S.y, -(ue - .02)], [sx, S.y, -(ue + .075)]], S.r, [.03, .03, .035], 14);
        met.tube([[sx, S.y, -(ue + .07)], [sx, S.y, -(ue + .095)]], S.r * 1.04, [.9, .91, .94], 14);
        blk.tube([[sx, S.y, -(ue + .092)], [sx, S.y, -(ue + .102)]], S.r * .82, [.97, .96, .86], 14);
      }
    }
    // muscle ducktail
    if ((D.extras || []).includes('ducktail')) {
      const u = REAR + .1, y = F.top(u) + .002, G = new Geo(), hw = F.hwt(u) - .01;
      G.extrudeX([[0, 0], [.1, .035], [.12, .03], [.02, -.01]], -hw, hw, [1, 1, 1], (x, yy, z) => [x, y + yy - Math.pow(x / hw, 6) * .03, -u + z - .04]);
      const m = new se(paintify(G.build(), 20), paint); m.castShadow = true;
      parts.trunk.holder.add(m); m.position.set(-parts.trunk.holder.position.x, -parts.trunk.holder.position.y, -parts.trunk.holder.position.z);
    }
    // hood scoop (muscle: cowl-induction, mouth at rear) / rally (forward-facing vent)
    if ((D.extras || []).includes('hoodscoop') || D.scoop) {
      const len = D.scoop ? .32 : .6, w = D.scoop ? .24 : .34, uB = D.hoodRear + .08, uF = uB + len, hMax = D.scoop ? .055 : .06;
      const G = new Geo(), P = [];
      for (let s2 = 0; s2 <= 10; s2++) {
        const xn = s2 / 10 * 2 - 1, fall = Math.pow(1 - Math.pow(Math.abs(xn), 6), .5), row = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12, uu = mix(uF, uB, t); // t=0 front, t=1 rear
          const h = (D.scoop ? Math.sin(Math.min(1, (1 - t) * 1.6) * Math.PI / 2) : Math.sin(Math.min(1, t * 1.4) * Math.PI / 2)) * hMax;
          row.push([xn * w / 2, F.top(uu) + .003 + h * fall, -uu]);
        }
        P.push(row);
      }
      G.grid(P, [1, 1, 1]);
      const g = paintify(G.build(), 20), m = new se(g, paint); m.castShadow = true;
      const h = parts.hood.holder; m.position.set(-h.position.x, -h.position.y, -h.position.z); h.add(m);
      const uM = D.scoop ? uF : uB, mouth = new Geo();
      mouth.rbox(0, F.top(uM) + hMax * .5, -uM + (D.scoop ? -.004 : .004), w * .82, hMax * .8, .012, .006, [.01, .01, .012], 2);
      const mm = new se(mouth.build(), M.vc); mm.position.copy(m.position); h.add(mm);
    }
    // pickup roll bar behind the cab, standing on the bed rails
    if ((D.extras || []).includes('rollbar')) {
      const u = D.bed ? D.bed.u1 - .14 : -1.1, yb = F.belt(u) + .01, x = F.hw(u) - .09, yt = F.top(-.4) - .04, path = [];
      for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, c = Math.cos(a), sn = Math.sin(a); path.push([-x * Math.sign(c) * Math.pow(Math.abs(c), .35), yb + (yt - yb) * Math.pow(sn, .45), -u]); }
      blk.tube(path, .028, [.05, .05, .055], 10);
      for (const sx of [-1, 1]) { blk.tube([[sx * x, yb + (yt - yb) * .8, -u], [sx * x, yb, -(u - .42)]], .022, [.05, .05, .055], 8); blk.rbox(sx * x, yb, -u, .09, .02, .12, .008, BL, 2); }
    }
    // farm truck: wooden drop sides standing on the bed rails, and a load of hay bales
    if ((D.extras || []).includes('stakes') && D.bed) {
      const b = D.bed, yb = F.belt((b.u0 + b.u1) / 2) + .012, x = F.hw(b.u0) - .075, WD = [[.2, .12, .06], [.16, .1, .05], [.24, .15, .08]];
      for (const sx of [-1, 1]) {
        for (let n = 0; n < 3; n++) blk.rbox(sx * x, yb + .1 + n * .15, -(b.u0 + b.u1) / 2, .028, .13, b.u1 - b.u0 - .04, .006, WD[n], 1);
        for (let n = 0; n < 4; n++) blk.rbox(sx * (x + .022), yb + .2, -(b.u0 + .08 + n * (b.u1 - b.u0 - .16) / 3), .03, .46, .06, .006, [.2, .21, .2], 1);
      }
      for (let n = 0; n < 3; n++) blk.rbox(0, yb + .1 + n * .15, -(b.u1 - .03), 2 * x, .13, .028, .006, WD[(n + 1) % 3], 1); // head board behind the cab
    }
    if ((D.extras || []).includes('hay') && D.bed) {
      const b = D.bed, y0 = b.floor, HY = [[.5, .36, .09], [.44, .31, .08], [.56, .41, .12]], len = (b.u1 - b.u0 - .1) / 3;
      let n = 0;
      for (let row = 0; row < 3; row++) for (const sx of [-1, 1]) { blk.rbox(sx * .36 + (row === 1 ? .02 : 0), y0 + .19, -(b.u0 + .05 + len * (row + .5)), .68, .38, len - .03, .05, HY[n++ % 3], 2); }
      for (let row = 0; row < 2; row++) blk.rbox(row ? -.2 : .16, y0 + .56, -(b.u0 + .3 + len * (row + .55)), .7, .36, len - .03, .05, HY[n++ % 3], 2);
      // baling twine
      for (let row = 0; row < 3; row++) for (const dz of [-.12, .12]) blk.rbox(0, y0 + .385, -(b.u0 + .05 + len * (row + .5) + dz), 1.38, .006, .012, .002, [.1, .2, .5], 1);
    }
    // rally roof vent
    if ((D.extras || []).includes('roofvent')) { const u = -.55, y = F.top(u); blk.rbox(0, y + .03, -u, .3, .05, .26, .02, [.015, .015, .016], 3); }
    // mudflaps
    if ((D.extras || []).includes('mudflaps')) for (const ax of [AXF, AXR]) for (const sx of [-1, 1]) blk.rbox(sx * .78, .2, -(ax - D.archR - .02), .2, .26, .012, .004, [.02, .02, .025], 1);
    // tow hook
    if ((D.extras || []).includes('tow')) blk.rbox(-.5, D.bumpR - .2, -(D.tailU || REAR) + .02, .05, .05, .1, .01, [.9, .2, .05], 1);
    // front lip / skid plate
    if ((D.extras || []).includes('lip')) { blk.rbox(0, .215, -(FRONT - .06), 1.3, .02, .1, .008, BL, 2); }
    if ((D.extras || []).includes('skidplate')) { met.rbox(0, .36, -(FRONT - .1), .9, .03, .14, .01, [.6, .61, .63], 2); met.rbox(0, .4, REAR + .08, .9, .03, .1, .01, [.6, .61, .63], 2); }
    if ((D.extras || []).includes('diffuser')) for (let n = -2; n <= 2; n++) blk.rbox(n * .2, .26, REAR * -1 - .1, .012, .08, .2, .003, BL, 1);
    // chrome bumper bars (muscle)
    if ((D.extras || []).includes('chromebumpers')) {
      for (const [uu, yy, sg] of [[FRONT, D.bumpF - .02, 1], [REAR, D.bumpR - .04, -1]]) {
        const path = []; for (let i = 0; i <= 20; i++) { const x = (i / 20 * 2 - 1) * .86; const ue = (sg > 0 ? F.endF(yy) : F.endR(yy)); const bend = Math.pow(Math.abs(x) / .86, 4) * .16; path.push([x, yy, -(ue + sg * (.015 - bend))]); }
        met.tube(path, .022, [.92, .93, .95], 10);
      }
    }

    // police roof light bar: a dark housing with two lamp blocks; their materials are driven from outside (flashing, HDR so they bloom)
    let siren = null;
    if (police) {
      const uT = D.top.reduce((b, p) => (p[1] > b[1] ? p : b), D.top[0])[0], yT = F.top(uT), hb = Math.min(.44, F.hwt(uT) - .1);
      blk.rbox(0, yT + .026, -uT, hb * 2 + .1, .03, .3, .012, [.03, .03, .035], 3);
      blk.rbox(0, yT + .06, -uT, .05, .06, .24, .01, [.03, .03, .035], 2);
      siren = { l: new THREE.MeshBasicMaterial({ color: 0x050a18 }), r: new THREE.MeshBasicMaterial({ color: 0x050a18 }), roofY: yT + .1 - BODY_DROP, z: -uT };
      for (const [sx, mat] of [[-1, siren.l], [1, siren.r]]) {
        const G = new Geo(); G.rbox(sx * (hb / 2 + .03), yT + .075, -uT, hb - .02, .06, .26, .026, [1, 1, 1], 3);
        body.add(new se(G.build(), mat));
      }
    }

    // exhausts
    for (const E of D.exh || []) {
      const xs = E.x > 0 ? [-E.x, E.x] : [E.x];
      for (const x0 of xs) for (let n = 0; n < (E.n || 1); n++) {
        const x = x0 + (n ? Math.sign(x0) * -(E.r * 2.4) : 0), G = new Geo(), zc = -(D.tailU || REAR) + .02, y = D.bumpR - .3 + E.r;
        const prof = [[E.r * .82, -.02], [E.r, -.016], [E.r * 1.04, .0], [E.r * .9, .008], [E.r * .82, -.2]];
        G.lathe(prof.map(([r, x]) => [r, x]), 24, [.92, .93, .95]);
        const g = G.build(); g.rotateY(-Math.PI / 2); if (E.oval) g.scale(1.5, .75, 1); if (E.down) g.rotateX(.6); g.translate(x, E.down ? .3 : y, zc);
        const m = new se(g, M.vcMetal); body.add(m);
        const cap = new Geo(); cap.lathe([[E.r * .8, 0], [.0005, 0]], 20, [0, 0, 0]); const cg = cap.build(); cg.rotateY(-Math.PI / 2); if (E.oval) cg.scale(1.5, .75, 1); if (E.down) cg.rotateX(.6); cg.translate(x, E.down ? .3 : y, zc - .03);
        body.add(new se(cg, M.exhIn));
      }
    }

    // licence plates (rear on bumper/tailgate, front on bumper)
    {
      const pg = new Geo(); pg.rbox(0, 0, 0, .545, .135, .012, .008, [.02, .02, .022], 1);
      const mk = () => { const g = new ye(); return g; };
      const plane = (w, h) => { const g = new ye(); g.setAttribute('position', new ae([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], 3)); g.setAttribute('normal', new ae([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new ae([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
      // (rally game: every car has its own random Estonian-style number, three digits and three letters, new at every start)
      const pm = new Ie({ map: i && i.plate ? TX.plateTex(i.plate === 'random' ? randomPlate() : i.plate) : TX.plate, roughness: .45, metalness: .1 });
      const yR = D.trunk.tg ? D.bumpR + .14 : D.bumpR - .1, yF = D.bumpF - .14;
      const zR = -F.endR(yR) + .012, zF = -F.endF(yF) - .012;
      const rp = new se(plane(.52, .114), pm); rp.position.set(0, yR, zR);
      const fp = new se(plane(.52, .114), pm); fp.position.set(0, yF, zF); fp.rotation.y = Math.PI;
      const rb = new se(pg.build(), M.vc); rb.position.set(0, yR, zR - .007);
      const fb = new se(pg.build(), M.vc); fb.position.set(0, yF, zF + .007);
      // rear plate rides on bumper or tailgate
      const rHolder = D.trunk.tg && yR > D.bumpR ? parts.trunk.holder : parts.bumperR.holder;
      for (const [m, h] of [[rp, rHolder], [rb, rHolder], [fp, parts.bumperF.holder], [fb, parts.bumperF.holder]]) { m.position.sub(h.position); h.add(m); }
    }

    // mirrors
    {
      const u = D.mirrorU, sxW = F.hw(u) - .04, yb = F.belt(u);
      for (const [nm, sx] of [['mirrorL', -1], ['mirrorR', 1]]) {
        const holder = new Fe(); holder.position.set(sx * sxW, yb + .02, -u);
        const G = new Geo(), big = D.bigMirror ? 1.6 : 1;
        // stalk
        G.rbox(sx * .05, .0, .02, .1, .03, .07, .012, [.02, .02, .022], 2);
        // housing (body coloured via paint material -> separate)
        const H = new Geo(); H.rbox(sx * .13, .05 * big, .04, .17 * (D.bigMirror ? 1.1 : 1), .1 * big, .085, .035, [1, 1, 1], 4);
        const hg = paintify(H.build(), 5);
        const housing = new se(hg, D.darkBumpers ? M.trimBlack : paint); housing.castShadow = true;
        // glass on the rear face (+z)
        const Gl = new Geo(); Gl.rbox(sx * .13, .05 * big, .084, .15 * (D.bigMirror ? 1.1 : 1), .08 * big, .006, .025, [1, 1, 1], 3);
        const glass = new se(Gl.build(), M.mirror);
        // indicator strip
        const Ind = new Geo(); Ind.rbox(sx * .16, .02 * big, -.002, .09, .012, .01, .005, [1, .55, .1], 2);
        const ind = new se(Ind.build(), new Ie({ color: 0xffa020, emissive: 0x552200, roughness: .2 }));
        const stalk = new se(G.build(), M.vc);
        holder.add(stalk, housing, glass, ind); body.add(holder);
        parts[nm] = { holder, mesh: housing, state: 0, rest: holder.position.clone() };
      }
    }

    // interior (visible through broken glass)
    {
      const seat = [.16, .14, .12], dash = [.05, .05, .055];
      const dU = D.ws[1] - .12, dY = F.belt(dU) - .02;
      inter.rbox(0, dY - .05, -(dU - .05), 1.5, .2, .4, .06, dash, 3);
      for (const sx of [-.38, .38]) {
        const su = (D.doorF[0] + D.doorF[1]) / 2 - .05, by = Math.min(F.bot(su) + .25, F.top(su - .32) - 1.06); // low roofs: sink the seat so the head rest stays under the roof
        inter.rbox(sx, by, -su, .48, .12, .5, .05, seat, 3);
        inter.rbox(sx, by + .33, -(su - .3), .48, .62, .12, .05, seat, 3);
        inter.rbox(sx, by + .7, -(su - .32), .24, .16, .1, .04, seat, 2);
      }
      if (D.doors === 4 || name === 'muscle') { const su = D.doorR ? (D.doorR[0] + D.doorR[1]) / 2 : D.doorF[0] - .35, by = F.bot(su) + .25; inter.rbox(0, by, -su, 1.3, .12, .46, .05, seat, 3); inter.rbox(0, by + .3, -(su - .28), 1.3, .56, .12, .05, seat, 3); }
      // steering wheel
      const sw = []; for (let a = 0; a <= 24; a++) { const t = a / 24 * Math.PI * 2; sw.push([-.38 + Math.cos(t) * .17, dY + .1 + Math.sin(t) * .17 * .9, -(dU - .28) + Math.sin(t) * .05]); }
      inter.tube(sw, .016, [.02, .02, .02], 6, false);
    }
    // ---------------- rally parts (26 Nov, the six rally cars): bolt-on arches, aero, cage, decals ----------------
    if (D.proto) {
      const PR = D.proto, BLK = [.018, .018, .02];
      // the car's dirt (uDirt) on the parts too: mud thickest low down, the same colour and roughness as on the paint
      const muddy = (mat) => {
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uDirt = uni.uDirt;
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMudP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMudP = position;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMudP; uniform float uDirt;').replace('#include <map_fragment>', `#include <map_fragment>
float mudN = 0.5 + 0.25 * sin(vMudP.x * 23.0 + vMudP.z * 17.0) * sin(vMudP.y * 31.0 - vMudP.z * 13.0) + 0.25 * sin(vMudP.z * 47.0 + vMudP.y * 29.0);
float mudK = clamp(clamp((0.8 - vMudP.y) * 1.6, 0.0, 1.0) * uDirt * 1.7 * (0.4 + 1.2 * mudN), 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.125, 0.085), mudK * 0.9);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.93, mudK);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - mudK;\n#endif');
        };
        mat.customProgramCacheKey = () => 'mud1'; return mat;
      };
      const toGeo = (T) => { const g = new ye(); g.setAttribute('position', new ae(T.p, 3)); g.setAttribute('normal', new ae(T.n, 3)); g.setAttribute('uv', new ae(T.t, 2)); g.setIndex(T.i); g.computeBoundingSphere(); return g; };
      // a mesh built in body coordinates that rides with a hinged part (bonnet, door, bumper): offset by the holder, dents with the body
      const onPart = (nm, geo, mat) => { const h = parts[nm].holder, m = new se(reg(geo), mat); m.position.set(-h.position.x, -h.position.y, -h.position.z); h.add(m); return m; };
      // side of the shell at height y for section u (right half of the ring, bottom -> belt)
      const sideX = (u, y) => { const { pts } = ringAt(F, u); let best = pts[0][0]; for (let j = 1; j <= BELT_K * SUB; j++) { const a = pts[j - 1], b = pts[j]; if ((a[1] - y) * (b[1] - y) <= 0 && Math.abs(b[1] - a[1]) > 1e-6) { best = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } } return best; };
      // top of the shell at x for section u (right half, belt -> centre)
      const topY = (u, x) => { const { pts } = ringAt(F, u); let y = pts[KEYS * SUB][1]; for (let j = BELT_K * SUB + 1; j <= KEYS * SUB; j++) { const a = pts[j - 1], b = pts[j]; if ((a[0] - x) * (b[0] - x) <= 0 && Math.abs(b[0] - a[0]) > 1e-6) { y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); break; } } return y; };
      // roof scoop shell (a hood over the front of the roof), as a grid of points
      const scoopInto = (G) => { const u = D.ws[0] - .14, P = [];
        for (let a = 0; a <= 10; a++) { const xn = a / 10 * 2 - 1, row = []; for (let i = 0; i <= 8; i++) { const t = i / 8, uu = u - t * .32, hh = Math.sin(Math.min(1, (1 - t) * 1.5) * Math.PI / 2) * .07 * Math.pow(1 - Math.pow(Math.abs(xn), 6), .5); row.push([xn * .13, topY(uu, Math.abs(xn * .13)) + .003 + hh, -uu]); } P.push(row); }
        G.grid(P, [1, 1, 1]); };
      let scoopDone = false;
      // 1. bolt-on wheel arches: a band round each arch cut, standing out from the side (round = 90s overfenders, box = 80s blistered)
      if (PR.flares) {
        const FL = PR.flares, G = new Geo(), n = FL.style === 'box' ? 4 : 2;
        const prof = FL.style === 'box' ? [[-.012, FL.band], [FL.w * .3, FL.band * .97], [FL.w * .8, FL.band * .82], [FL.w * .98, FL.band * .55], [FL.w, FL.band * .2], [FL.w, 0], [FL.w * .5, -.004], [-.01, -.004]]
          : [[-.012, FL.band], [FL.w * .25, FL.band * .88], [FL.w * .6, FL.band * .6], [FL.w * .9, FL.band * .28], [FL.w, FL.band * .1], [FL.w, 0], [FL.w * .5, -.004], [-.01, -.004]];
        for (const ax of [AXF, AXR]) for (const sx of [-1, 1]) {
          const R = D.archR, xb = F.hw(ax) + F.flare(ax) - .018, P = [];
          for (let i = 0; i <= 40; i++) {
            const th = -.16 + i / 40 * (Math.PI + .32), c = Math.cos(th), s = Math.sin(th), sq = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.max(0, s), n), -1 / n);
            const rr = R * (s > 0 ? Math.min(sq, 1.32) : 1), fade = Math.min(1, (Math.min(i, 40 - i)) / 3);
            P.push(prof.map(([dx, dr]) => { const r2 = rr + dr * (.35 + .65 * fade); return [sx * (xb + dx * (.25 + .75 * fade)), AXY + s * r2, -(ax + c * r2)]; }));
          }
          G.grid(P, [1, 1, 1]);
        }
        if (PR.roofScoop && FL.col == null) { scoopInto(G); scoopDone = true; }
        const fm = muddy(new qs({ color: FL.col != null ? FL.col : color, metalness: D.metal, roughness: D.rough, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.15, side: Be }));
        const m = new se(reg(G.build()), fm); m.castShadow = true; m.receiveShadow = true; body.add(m);
      }
      // 2. aero: splitter with canards, side skirts, bonnet louvres, roof scoop, rear diffuser fins
      if (PR.splitter) {
        const yS = F.bot(FRONT - .15) - .005, uS = F.endF(yS + .03), G = new Geo();
        G.rbox(0, yS + .01, -(uS - .03), 1.5, .02, .2, .006, BLK, 2);
        for (const sx of [-1, 1]) { G.rbox(sx * .79, yS + .15, -(uS - .13), .1, .01, .1, .003, BLK, 1, sx * .4); G.rbox(sx * .8, yS + .085, -(uS - .11), .1, .01, .1, .003, BLK, 1, sx * .4); }
        onPart('bumperF', G.build(), M.vc).castShadow = true;
      }
      if (PR.skirts) {
        const u0 = AXR + D.archR + .02, u1 = AXF - D.archR - .02, um = (u0 + u1) / 2;
        for (const sx of [-1, 1]) blk.rbox(sx * (sideX(um, .3) + .02), .25, -um, .07, .09, u1 - u0, .02, BLK, 2);
      }
      if (PR.louvres) {
        const h = parts.hood.holder, G = new Geo();
        for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) {
          const uu = D.hoodRear + .34 + k * .045, x = sx * .36, y = topY(uu, Math.abs(x));
          G.rbox(x, y + .006, -uu, .32, .01, .03, .004, BLK, 1);
        }
        const m = new se(G.build(), M.vc); m.position.set(-h.position.x, -h.position.y, -h.position.z); h.add(m);
      }
      if (PR.roofScoop) {
        const u = D.ws[0] - .14, y = topY(u, 0);
        if (!scoopDone) { const G = new Geo(); scoopInto(G); const m = new se(paintify(G.build(), 20), paint); m.castShadow = true; body.add(m); }
        blk.rbox(0, y + .04, -(u + .004), .2, .056, .01, .004, [.005, .005, .006], 1);
      }
      if (PR.diffuser) { const G = new Geo(); for (let k = -3; k <= 3; k++) G.rbox(k * .17, .24, -(F.endR(.3) + .14), .01, .08, .22, .003, BLK, 1); onPart('bumperR', G.build(), M.vc); }
      // 3. light pod on the bonnet (night stages): a black pod with four big round lamps
      if (PR.pod) {
        const h = parts.hood.holder, G = new Geo(), Gm = new Geo(), Gl = new Geo(), uP = FRONT - .26, y = topY(uP, 0) + .065;
        G.rbox(0, y, -uP, 1.12, .17, .1, .03, BLK, 3);
        for (const x of [-.405, -.135, .135, .405]) { Gm.tube([[x, y, -(uP + .04)], [x, y, -(uP + .07)]], .108, [.88, .89, .92], 18); Gl.tube([[x, y, -(uP + .066)], [x, y, -(uP + .072)]], .094, [1, 1, 1], 18); }
        const lens = new Ie({ color: 0xfff6dc, emissive: 0xfff2d0, emissiveIntensity: .25, roughness: .1 });
        for (const [g, mat] of [[G, M.vc], [Gm, M.vcMetal], [Gl, lens]]) { const m = new se(g.build(), mat); m.position.set(-h.position.x, -h.position.y, -h.position.z); h.add(m); }
      }
      // 4. roll cage you can see through the glass, bucket seats with harnesses
      if (PR.cage) {
        const C = PR.cage, r = .022, uH = D.doorF[0] - .02, uA = D.ws[1] - .06, xi = (u) => F.hwt(u) - .07, yT = (u) => topY(u, 0) - .07, yF = .34;
        met.tube([[-xi(uH), yF, -uH], [-xi(uH), yT(uH) - .06, -uH], [-xi(uH) + .1, yT(uH), -uH], [xi(uH) - .1, yT(uH), -uH], [xi(uH), yT(uH) - .06, -uH], [xi(uH), yF, -uH]], r, C, 8);
        for (const sx of [-1, 1]) {
          const path = []; for (let i = 0; i <= 8; i++) { const t = i / 8, uu = mix(uA, D.ws[0] + .05, t); path.push([sx * mix(F.hw(uA) - .12, xi(D.ws[0]) - .02, t), mix(F.belt(uA) - .05, yT(D.ws[0] + .05), Math.pow(t, .8)), -uu]); }
          met.tube(path, r, C, 8);
          met.tube([[sx * xi(uH), yT(uH) - .03, -uH], [sx * (xi(D.ws[0]) - .02), yT(D.ws[0] + .05), -(D.ws[0] + .05)]], r, C, 8);
          met.tube([[sx * xi(uH), yF + .05, -uH], [sx * (F.hw(uA) - .14), F.belt(uA) - .1, -uA]], r, C, 8);
          met.tube([[sx * xi(uH), F.belt(uH) - .02, -uH], [sx * (F.hw(uA) - .14), yF + .08, -uA]], r, C, 8);
          met.tube([[sx * xi(uH), yT(uH) - .05, -uH], [sx * (F.hwt(D.rw[1]) - .12), F.belt(D.rw[1] - .1) + .02, -(D.rw[1] - .1)]], r, C, 8);
        }
        met.tube([[-xi(uH) + .1, yT(uH), -uH], [xi(uH) - .1, F.belt(uH) + .05, -uH]], r * .9, C, 8);
        const su = (D.doorF[0] + D.doorF[1]) / 2 - .05, by = Math.min(F.bot(su) + .25, F.top(su - .32) - 1.06), HC = PR.harness || [.85, .1, .08];
        for (const sx of [-.38, .38]) { for (const bx of [-.21, .21]) inter.rbox(sx + bx, by + .42, -(su - .3), .08, .72, .2, .03, [.05, .05, .055], 2); inter.rbox(sx, by + .85, -(su - .33), .3, .2, .12, .04, [.05, .05, .055], 2); for (const hx of [-.09, .09]) inter.rbox(sx + hx, by + .45, -(su - .23), .05, .62, .012, .003, HC, 1); }
      }
      // 5. rain light (FIA): red lamp at the top of the rear window
      if (PR.rainLight) { const u = D.rw[1] - .06, y = topY(u, 0); const G = new Geo(); G.rbox(0, y + .02, -u, .14, .045, .04, .01, [1, 1, 1], 2); body.add(new se(G.build(), new Ie({ color: 0xff2a1a, emissive: 0xff1a0a, emissiveIntensity: .8, roughness: .3 }))); }
      // 6. decals: door number boards, sponsor stickers, a sun strip over the windscreen, a bonnet sticker (one canvas atlas, one material)
      if (PR.decals) {
        const DC = PR.decals, tex = canvasTex(512, 512, (g) => { // drawn in 1024 units at half size (6 cars x 1.4 MB with mips, not 5.6)
          g.scale(.5, .5); g.clearRect(0, 0, 1024, 1024); const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
          // door board 0,0 512x256: white plate, event band, big number
          g.fillStyle = '#f6f5ef'; rr(6, 6, 500, 244, 26); g.fill(); g.fillStyle = DC.band || '#1d3f8f'; g.fillRect(6, 6, 500, 62); g.fillStyle = '#fff'; g.font = 'bold 42px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SAUGA RALLY 2026', 256, 39);
          g.fillStyle = '#111'; g.font = 'bold 172px "Arial Black", Arial'; g.fillText(DC.number || '7', 256, 166);
          // sponsor A 0,256 512x128 / sponsor B 512,256 / sponsor C 0,384 / sponsor D 512,384
          const spon = (x, y, txt, bg, fg, it) => { if (bg) { g.fillStyle = bg; rr(x + 6, y + 10, 500, 108, 14); g.fill(); } g.fillStyle = fg; g.font = (it ? 'italic ' : '') + 'bold 70px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x + 256, y + 66, 470); };
          (DC.sponsors || []).forEach((sp, k) => sp && spon((k % 2) * 512, 256 + Math.floor(k / 2) * 128, sp[0], sp[1], sp[2], sp[3]));
          // sun strip 0,512 1024x128
          g.fillStyle = DC.sunBg || 'rgba(18,20,24,0.92)'; g.fillRect(0, 512, 1024, 128); g.fillStyle = DC.sunFg || '#fff'; g.font = 'bold 84px "Arial Black", Arial'; g.textAlign = 'center'; g.fillText(DC.sun || 'SAUGA RALLY', 512, 580, 980);
          // mudflap print 0,640 256x256
          g.fillStyle = DC.flapBg || '#c81e1e'; g.fillRect(0, 640, 256, 256); g.fillStyle = '#fff'; g.font = 'bold 46px "Arial Black", Arial'; g.fillText(DC.flap || 'NORD', 128, 768, 230);
        });
        const mk = () => ({ p: [], n: [], t: [], i: [] }), G = mk(), GB = mk(), GD = { doorL: mk(), doorR: mk() };
        const patch = (T, fn, N1, N2, rect) => { // fn(s, t) -> [pos, normal]; rect = atlas [x0, y0, x1, y1] in px
          const b = T.p.length / 3; for (let a = 0; a <= N2; a++) for (let c = 0; c <= N1; c++) { const s = c / N1, t = a / N2, [p, nrm] = fn(s, t); T.p.push(...p); T.n.push(...nrm); T.t.push(mix(rect[0], rect[2], s) / 1024, 1 - mix(rect[3], rect[1], t) / 1024); }
          for (let a = 0; a < N2; a++) for (let c = 0; c < N1; c++) { const q = b + a * (N1 + 1) + c; T.i.push(q, q + 1, q + N1 + 2, q, q + N1 + 2, q + N1 + 1); }
        };
        const side = (T, sx, uc, yc, w, h, rect) => patch(T, (s, t) => { const u = sx > 0 ? uc - w / 2 + s * w : uc + w / 2 - s * w, y = yc - h / 2 + t * h; return [[sx * (sideX(u, y) + .005), y, -u], [sx, 0, 0]]; }, 10, 4, rect);
        // door board and the sticker under it sit on the front door (they open and fall off with it), kept inside its shut lines
        const dL = D.doorF[1] - D.doorF[0] - .12, uD = (D.doorF[0] + D.doorF[1]) / 2 + .02, yD = F.belt(uD) - .2;
        for (const sx of [-1, 1]) {
          const T = GD[sx < 0 ? 'doorL' : 'doorR'];
          side(T, sx, uD, yD + .02, Math.min(.64, dL), Math.min(.32, dL / 2), [0, 0, 512, 256]);
          if (DC.sponsors && DC.sponsors[0]) side(T, sx, uD, yD - .23, Math.min(.74, dL), Math.min(.15, dL * .2), [0, 256, 512, 384]);
          if (DC.sponsors && DC.sponsors[1]) side(G, sx, AXR + .02, F.belt(AXR) - .15, .62, .13, [512, 256, 1024, 384]);
          if (DC.sponsors && DC.sponsors[3]) side(G, sx, AXF + .02, F.belt(AXF) - .13, .5, .1, [512, 384, 1024, 512]);
        }
        // sun strip across the top of the windscreen, readable from in front
        { const u0 = D.ws[0] + .015, u1 = D.ws[0] + .135; patch(G, (s, t) => { const u = mix(u1, u0, t), Wt = F.hwt(u) * .86, x = mix(Wt, -Wt, s); return [[x, topY(u, Math.abs(x)) + .004, -u], [0, 1, 0]]; }, 16, 3, [0, 512, 1024, 640]); }
        // printed mudflaps (replace the plain black ones): in the same mesh as the stickers
        if (PR.flaps) for (const ax of [AXF, AXR]) for (const sx of [-1, 1]) { const z = -(ax - D.archR - .03), x0 = sx * .9, x1 = sx * .62, b = G.p.length / 3; G.p.push(x0, .06, z, x1, .06, z, x1, .4, z, x0, .4, z); for (let k = 0; k < 4; k++) G.n.push(0, 0, -1); G.t.push(0, 1 - 896 / 1024, 256 / 1024, 1 - 896 / 1024, 256 / 1024, 1 - 640 / 1024, 0, 1 - 640 / 1024); G.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
        const mat = muddy(new Ie({ map: tex, transparent: true, alphaTest: .05, roughness: .35, metalness: 0, side: Be, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        body.add(new se(reg(toGeo(G)), mat));
        for (const nm of ['doorL', 'doorR']) onPart(nm, toGeo(GD[nm]), mat);
        // bonnet sticker rides with the bonnet
        if (DC.sponsors && DC.sponsors[2]) {
          const uc = D.hoodRear + .62;
          patch(GB, (s, t) => { const x = mix(-.36, .36, s), u = uc - .07 + t * .14; return [[x, topY(u, Math.abs(x)) + .004, -u], [0, 1, 0]]; }, 12, 4, [0, 384, 512, 512]);
          onPart('hood', toGeo(GB), mat);
        }
      }
    }
    const mBlk = new se(blk.build(), M.vc); mBlk.castShadow = true; body.add(mBlk);
    if (met.p.length) { const mm = new se(met.build(), M.vcMetal); mm.castShadow = true; body.add(mm); }
    body.add(new se(inter.build(), M.interior));

    // headlight beams
    const beams = [];
    {
      const HL = D.head.poly ? [(D.head.poly[0][0] + D.head.poly[1][0]) / 2, D.head.proj[0][1]] : (D.head.rect || D.head.round)[0], hx = HL[0], hy = HL[1];
      for (const sx of [-1, 1]) {
        const L = new Xr(0xfff4cc, 0, 90, .5, .5, 1.2); L.position.set(sx * hx, hy, -(FRONT - .05));
        const tgt = new Ue(); tgt.position.set(sx * hx * .6, .3, -30); body.add(L, tgt); L.target = tgt; beams.push(L);
      }
    }

    /* ---- wheels ---- */
    const W = D.wheel, WP = buildWheelParts(W.style, W.rim, W.col);
    const rimMat = W.style === 'steel' || W.style === 'rally' || W.style === 'twin5' || W.style === 'wagon' ? M.rimPaint : M.rimChrome;
    const calMat = M.caliper(W.cal);
    const calG = (() => { const G = new Geo(); G.rbox(0, 0, 0, .05, .14, .07, .02, [1, 1, 1], 3); const g = G.build(); return g; })();
    const wheels = [];
    for (let n = 0; n < 4; n++) {
      const grp = new Fe(), spin = new Fe(), flip = n % 2 === 0 ? Math.PI : 0, sx = n % 2 === 0 ? -1 : 1;
      const ty = new se(WP.tyre, M.tyre), rm = new se(WP.rim, rimMat), dk = new se(WP.dark, M.vc);
      for (const m of [ty, rm, dk]) { m.rotation.y = flip; m.castShadow = true; spin.add(m); }
      spin.position.x = sx * (.035 + (D.proto && D.proto.track || 0)); // sit the wheels flush in the arches (visual only)
      grp.add(spin);
      const cal = new se(calG, calMat); cal.position.set(sx * (.035 + .0), .1, .12); cal.rotation.x = .55; cal.position.x = sx * .02; grp.add(cal);
      wheels.push({ group: grp, spin });
    }
    if ((D.extras || []).includes('spare')) { // spare wheel carried on the tailgate
      const h = parts.trunk.holder, g = new Fe(), yS = D.bumpR + .34, uS = F.endR(yS);
      for (const [geo, mat] of [[WP.tyre, M.tyre], [WP.rim, rimMat], [WP.dark, M.vc]]) { const m = new se(geo, mat); m.castShadow = true; g.add(m); }
      g.rotation.y = -Math.PI / 2; g.position.set(.3 - h.position.x, yS - h.position.y, -(uS - .1) - h.position.z); h.add(g);
    }

    /* ---- damage & animation ---- */
    function applyDents(dents) {
      for (const { geo, rest } of deform) {
        const a = geo.attributes.position.array; a.set(rest);
        if (dents.length) for (let k = 0; k < a.length; k += 3) {
          let x = a[k], y = a[k + 1], z = a[k + 2]; const lon = -z, lat = x;
          for (const d of dents) {
            const dist = Math.hypot(lon - d.lon, lat - d.lat, (y - d.y) * 1.2); if (dist >= d.radius) continue;
            let f = 1 - dist / d.radius; f *= f; const n = .7 + .6 * hash3(rest[k] * 23 + d.lon * 9, rest[k + 1] * 19 + d.lat * 5, rest[k + 2] * 29);
            x += -d.nz * d.depth * f * n; z += d.nx * d.depth * f * n; y -= .12 * d.depth * f * hash3(rest[k] * 7, rest[k + 1] * 7, d.lon);
          }
          a[k] = x; a[k + 1] = y; a[k + 2] = z;
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      }
    }
    function hash3(a, b, c) { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); }
    const debris = []; let lastDents = -1;
    function sync(A) {
      if (A.dents.length !== lastDents) { applyDents(A.dents); lastDents = A.dents.length; }
      for (const nm in parts) {
        const want = A.parts[nm] || 0, P = parts[nm];
        if (P.state === want) continue; const prev = P.state; P.state = want;
        if (nm === 'glassF' || nm === 'glassR') continue;
        if (want === 0) { P.holder.visible = true; P.holder.rotation.set(0, 0, 0); P.holder.position.copy(P.rest); continue; }
        if (want === 1) {
          if (nm === 'hood') P.holder.rotation.x = .55;
          else if (nm === 'trunk') P.holder.rotation.x = P.drop ? 1.1 : P.tg ? -.5 : -.45;
          else if (nm.startsWith('door')) P.holder.rotation.y = P.side * .55;
          else if (nm.startsWith('bumper')) { P.holder.rotation.x = nm === 'bumperF' ? .35 : -.35; P.holder.position.y = P.rest.y - .08; }
          else if (nm.startsWith('mirror')) P.holder.rotation.z = nm === 'mirrorL' ? -.5 : .5;
        } else if (want === 2 && prev < 2) {
          const wp = new it(), wq = new _n(); P.holder.getWorldPosition(wp); P.holder.getWorldQuaternion(wq);
          P.holder.visible = false;
          const c = P.holder.clone(true); c.visible = true; c.position.copy(wp); c.quaternion.copy(wq); c.scale.set(1, 1, 1);
          debris.push({ mesh: c, name: nm });
        }
      }
      // glass and lamps live in the shader
      uni.uGlassF.value = A.parts.glassF || 0; uni.uGlassR.value = A.parts.glassR || 0;
      for (const [nm, key] of [['lightL', 'uHL'], ['lightR', 'uHR']]) {
        const s = A.parts[nm] || 0;
        if (s === 2 && uni[key].value < 2) { // lens shards
          const G = new Geo(); G.rbox(0, 0, 0, .22, .08, .05, .02, [.1, .1, .12], 2); const m = new se(G.build(), M.vcMetal);
          const p = new it(nm === 'lightL' ? -.6 : .6, .62, -1.9); body.localToWorld(p); m.position.copy(p); debris.push({ mesh: m, name: nm });
        }
        uni[key].value = s;
      }
    }
    // Wheels of a stepped (physics) car hang from the body in the body's own frame, so they follow its pitch and roll in the air
    // and sit exactly where the body is this frame (the physics wheel positions are from the start of the last step: 20 cm
    // behind at speed). Kinematic traffic cars keep the positions their pose code gives them.
    const wEul = new THREE.Euler(0, 0, 0, 'YXZ'), wq = new _n(), sq = new _n(), cq = new _n(), vY = new it(0, 1, 0), vZ = new it(0, 0, 1), wp = new it();
    function update(A, dt, night) {
      root.position.set(A.px, A.y, A.pz); root.rotation.set(0, 0, 0); root.rotation.order = 'YXZ';
      root.rotation.y = A.yaw; root.rotation.x = A.pitch; root.rotation.z = A.roll;
      const phys = A.wheels[0].zc !== undefined, lf0 = A.P.lfree, tr = A.P.wheelR;
      for (let n = 0; n < 4; n++) {
        const w = A.wheels[n], g = wheels[n], lf = lf0 + (w.front ? A.P.rideF || 0 : A.P.rideR || 0); // (28 Nov: front / rear ride height)
        let free = 0; // 0 while the tyre is on the ground .. 1 hanging at full droop in the air
        if (phys) {
          const hang = Math.min(lf - w.comp, lf + .1); // continuous through take-off and landing
          free = clamp((hang - lf) / .1, 0, 1);
          wp.set(w.lat, -hang, -w.lon).applyQuaternion(root.quaternion).add(root.position);
          if (wp.y < w.h + tr) wp.y = w.h + tr; // never below the ground
          g.group.position.copy(wp);
        } else g.group.position.set(w.x, w.y, w.z);
        wEul.set(A.pitch * free, A.yaw, A.roll * (.5 + .5 * free));
        wq.setFromEuler(wEul);
        sq.setFromAxisAngle(vY, w.front ? -w.steer : 0);
        cq.setFromAxisAngle(vZ, w.dmg > .4 ? (n % 2 ? -1 : 1) * w.dmg * .18 : 0);
        g.group.quaternion.copy(wq).multiply(sq).multiply(cq);
        g.spin.rotation.x = -w.spin;
      }
      const brake = A.brk > .05, on = night > .35 ? 1 : 0;
      uni.uBrake.value = brake ? 1 : 0; uni.uTail.value = on ? 1 : .25; uni.uHeadOn.value = on ? 7 : 0;
      uni.uDRL.value = on ? 2.2 : 1.4;
      setBeams(beams, on && (A.parts.lightL || 0) === 0 && !(A.fault && A.fault.lights), on && (A.parts.lightR || 0) === 0 && !(A.fault && A.fault.lights), night > 1.5);
    }
    function reset() { lastDents = -1; for (const k in parts) parts[k].state = -1; uni.uHL.value = 0; uni.uHR.value = 0; uni.uGlassF.value = 0; uni.uGlassR.value = 0; }
    function setDirt(v) { uni.uDirt.value = v; }
    parts.glassF = { holder: new Ue(), mesh: new Ue(), state: 0 }; parts.glassR = { holder: new Ue(), mesh: new Ue(), state: 0 };
    function redent(A) { applyDents(A.dents); lastDents = A.dents.length; } // (3 Dec: the replay's dents, the same number but others)
    return { root, body, wheels, parts, update, sync, debris, reset, redent, tails: [], setDirt, paintMat: paint, siren };
  };
})();

// (step 65, step 113) the two beams of a car. By default two dipped beams. far (a night rally stage: main.js passes night = 2): one is the wide
// flood that shows the verges and the inside of a hairpin, the other the long pencil of the lamp pod that reaches the next bend; both fade
// softly at their edges. With one lamp broken the other does half of both. No new lights: nothing recompiles, no cost on Low.
export function setBeams(b, okL, okR, far) {
  const set = (L, ok, I, ang, pen, dec, dist, x, y) => { L.intensity = ok ? I : 0; L.angle = ang; L.penumbra = pen; L.decay = dec; L.distance = dist; if (L.userData.x === undefined) L.userData.x = L.target.position.x; L.target.position.set(x === undefined ? L.userData.x : x, y, -30); };
  if (!far) { set(b[0], okL, 220, 0.5, 0.5, 1.2, 90, undefined, 0.3); set(b[1], okR, 220, 0.5, 0.5, 1.2, 90, undefined, 0.3); return; }
  if (okL && okR) { set(b[0], 1, 210, 1.0, 1, 1, 140, 0, 0.1); set(b[1], 1, 46, 0.34, 1, 0.12, 360, 0, 0.62); } else { set(b[0], okL, 110, 0.62, 1, 0.5, 220, 1, 0.4); set(b[1], okR, 110, 0.62, 1, 0.6, 200, -1, 0.4); }
}
export const BODY_NAMES = Mo;
// a random number plate in the Estonian pattern: three digits, three letters (no I, O or Q, which are easy to misread)
function randomPlate() { const A = 'ABCDEFGHJKLMNPRSTUVWXYZ', r = (n) => Math.floor(Math.random() * n); return String(r(10)) + r(10) + r(10) + ' ' + A[r(A.length)] + A[r(A.length)] + A[r(A.length)]; }
export function createCarMesh(opts) { return of(opts || {}); }

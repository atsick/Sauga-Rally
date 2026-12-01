// (step 33) Real people from a 3D model pack: 'Marshals in W.obj' by Jakasan (Sketchfab, CC BY 4.0), packed by tools/glbpeople.py into
// src/props/marshals.js. 17 figures: 9 marshals in SAFETY vests (cls 'm'), 6 photographers with media bibs ('p'), 2 video cameramen ('v').
// They are written into the stage furniture Mesher (opt.uv + opt.anim) like the people.js figures, with their own texture coordinates
// into the sign atlas, where stagefx.js draws the pack's 512 x 512 texture: so they cost no draw call of their own.
// The models are not rigged (no arms to raise), so instead of cheering they TURN TO FOLLOW THE CAR as it comes past (people.js
// animateHumans, kinds 4 = a marshal, a little; 5 = photographers and cameramen, more). Each one gets a random turn, size and tint.
import { unzlibSync } from 'fflate';
import { H, G, T, CREDIT } from './props/marshals.js';

let FIGS = null;
const B64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export function figures() {
  if (FIGS) return FIGS;
  const D = __RALLY__ ? { H, G } : null; // (the open-world game has no stages: the data stays out of gravel-road.html)
  if (!D) return (FIGS = []);
  const buf = unzlibSync(B64(D.G)).buffer, q = D.H.q;
  FIGS = D.H.figs.map((f) => {
    let o = f.o; const nv = f.nv, ni = f.ni;
    const P = new Int16Array(buf.slice(o, o + nv * 6)); o += nv * 6;
    const N = new Int8Array(buf.slice(o, o + nv * 3)); o += nv * 3;
    const U = new Uint16Array(buf.slice(o, o + nv * 4)); o += nv * 4;
    const I = new Uint16Array(buf.slice(o, o + ni * 2));
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv * 3; i++) { pos[i] = P[i] / q; nrm[i] = N[i] / 127; }
    for (let i = 0; i < nv * 2; i++) uv[i] = U[i] / 65535;
    return { name: f.name, cls: f.cls, h: f.h, pos, nrm, uv, idx: I, tris: ni / 3 };
  });
  return FIGS;
}
export const figureTex = __RALLY__ ? T : '';
export const figureCredit = __RALLY__ ? CREDIT : '';
export const figureNames = (cls) => (__RALLY__ ? H.figs : []).filter((f) => !cls || cls.includes(f.cls)).map((f) => f.name);

// write figure `name` into Mesher m (made with opt.uv and opt.anim). o: x, y, z (feet), face (radians, the way the person looks:
// (sin face, cos face) in x / z), scale, tint ([r, g, b] multiplier), kind (animation kind: 0 still, 4 watch the car, 5 follow it with
// the camera), phase; at = {x, y, w, h, AW, AH}: where the texture sits in the atlas (pixels)
export function figure(m, name, o, at) {
  const F = figures().find((f) => f.name === name); if (!F) return 0;
  const c = Math.cos(o.face), s = Math.sin(o.face), k = o.scale || 1, t = o.tint || [1, 1, 1];
  const kind = o.kind === undefined ? 4 : o.kind, ph = o.phase || 0;
  const { pos, nrm, uv, idx } = F;
  for (let n = 0; n < idx.length; n++) {
    const v = idx[n], x = pos[v * 3] * k, y = pos[v * 3 + 1] * k, z = pos[v * 3 + 2] * k, nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
    m.pos.push(o.x + x * c + z * s, o.y + y, o.z - x * s + z * c);
    m.nrm.push(nx * c + nz * s, ny, -nx * s + nz * c);
    m.col.push(t[0], t[1], t[2]);
    m.uv.push((at.x + uv[v * 2] * at.w) / at.AW, 1 - (at.y + uv[v * 2 + 1] * at.h) / at.AH);
    if (m.an) { m.an.push(o.x, o.y, o.z, kind); m.an2.push(ph, o.face); }
  }
  return F.tris;
}

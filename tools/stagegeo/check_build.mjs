// node tools/stagegeo/check_build.mjs <generated.js> '<json info from test_build.py>': decode with the game's own geoDecode and check
import { geoDecode } from '../../src/stagegeo.js';
import { readFileSync } from 'fs';
const m = await import(process.argv[2]), G = Object.values(m)[0], I = JSON.parse(process.argv[3]), D = geoDecode(G);
let bad = 0; const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) bad++; };
ok(Math.hypot(G.rxz[0], G.rxz[1]) < 0.01, 'route starts at 0, 0');
const [x, z] = D.xzOf(I.E, I.N), [E2, N2] = D.enOf(x, z); ok(Math.hypot(E2 - I.E, N2 - I.N) < 0.05, 'xzOf / enOf round trip ' + Math.hypot(E2 - I.E, N2 - I.N).toFixed(4) + ' m');
const ns = D.nearS(x, z, 2); ok(ns && ns[1] < 1, 'nearS finds the road at the test spot (' + (ns ? ns[1].toFixed(2) : '-') + ' m)');
ok(Math.abs(D.hAtS(ns[0]) - I.H0) < 0.15, 'road height ' + D.hAtS(ns[0]).toFixed(2) + ' vs ' + I.H0.toFixed(2));
// the ditch 6.5 m right of travel: (tx, ty) east/north tangent; in game x east, z south: right = (-tz, tx) with tz = -ty
const rx_ = x + (I.ty) * 6.5, rz_ = z - (-I.tx) * 6.5; // right of travel in E,N is (ty, -tx); z = -N
const gd = D.ground(x + I.ty * 6.5, z + I.tx * 6.5);
ok(Math.abs(gd - I.Hd) < 0.25, 'ditch 6.5 m right: ground ' + gd.toFixed(2) + ' vs ' + I.Hd.toFixed(2));
const far = D.ground(x + 300, z); ok(far === far, 'grid ground 300 m out: ' + far.toFixed(2));
ok(D.trees.length === 21, 'trees ' + D.trees.length);
const [hx, hz] = D.xzOf(I.house[0], I.house[1]), h = G.houses.find((q) => q[6] === 'house');
ok(h && Math.hypot(h[0] - hx, h[1] - hz) < 0.5 && Math.abs(h[3] - 12) < 0.3 && Math.abs(h[4] - 12) < 0.3, 'house at its place, 12 x 12 m');
const L = G.houses.filter((q) => q[6] === 'out'); ok(L.length === 2, 'the L-shaped building as ' + L.length + ' rectangles');
ok(G.lakes.length === 1 && G.ponds.length === 1, 'one lake (traced), one pond (round)');
ok(G.walls.length === 1 && G.walls[0][0] === 'stone', 'stone wall');
ok(G.poles.length === 1 && G.poles[0].length >= 30, 'power line poles ' + (G.poles[0] || []).length / 2);
ok(G.side.length >= 1 && G.side[0][0] === 'Pinnas', 'side road');
ok(D.coverAtEN(I.E + I.ty * 40, I.N - I.tx * 40) === 1, 'field cover 40 m right');
const c = D.canAt(Math.floor(I.E / 16) * 16 + 8, Math.floor(I.N / 16) * 16 + 8); ok(c === null || (c[0] === 0.5 || c[0] === 0), 'canopy cells decode');
const pts = readFileSync(I.pts, 'utf8').split(',\n').map((s) => JSON.parse(s)); ok(pts.length * 2 === G.rxz.length, 'pts for stages.js: ' + pts.length);
process.exit(bad ? 1 : 0);

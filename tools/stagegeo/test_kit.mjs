// node tools/stagegeo/test_kit.mjs <dir> '<json info>': runs chrome_kit.js's dtm() / ndsm() / put() on MADE-UP rasters along <dir>/route.json
// (a plane + a 1 m ditch 5.5-7.5 m out; cone-shaped trees) and writes <dir>/dtm.json + ndsm.json for gen_stage.py build (test_build.py)
import { readFileSync, writeFileSync } from 'fs';
import { gunzipSync } from 'zlib';
await import('./chrome_kit.js');
const SK = globalThis.SK, d = process.argv[2], I = JSON.parse(process.argv[3]);
SK.route = JSON.parse(readFileSync(d + '/route.json', 'utf8'));
const EN = SK.route.EN;
const distRoad = (e, n) => { let b = 1e9; for (let i = 1; i < EN.length; i++) { const [ax, ay] = EN[i - 1], ex = EN[i][0] - ax, ey = EN[i][1] - ay, l2 = ex * ex + ey * ey || 1e-9, t = Math.max(0, Math.min(1, ((e - ax) * ex + (n - ay) * ey) / l2)); b = Math.min(b, Math.hypot(ax + ex * t - e, ay + ey * t - n)); } return b; };
const H = (e, n) => 50 + (e - 580000) / 100 - (Math.abs(e - I.E) < 400 && Math.abs(n - I.N) < 400 && (() => { const r = distRoad(e, n); return r > 5.5 && r < 7.5; })() ? 1 : 0);
const T = I.trees;
const S = (e, n) => { let v = 0; for (const [te, tn] of T) { const r = Math.hypot(e - te, n - tn); if (r < 2) v = Math.max(v, 18 - r); } return v; };
const t0 = Date.now(), dtm = SK.dtm(H), t1 = Date.now();
const nd = SK.ndsm(S, SK.route, 120), t2 = Date.now();
writeFileSync(d + '/dtm.json', JSON.stringify(dtm)); writeFileSync(d + '/ndsm.json', JSON.stringify(nd));
// the transfer: put() -> pieces -> joined back here (as the sandbox does with the get_page_text pieces)
const info = await SK.put(dtm), back = JSON.parse(gunzipSync(Buffer.from(SK.chunks.join(''), 'base64')).toString());
const same = JSON.stringify(back) === JSON.stringify(dtm);
console.log('kit: dtm %d ms (rh %d, prof %d rows, grid %d cells); ndsm %d ms (%d tops, %d cells); put %j round trip %s', t1 - t0, dtm.rh.length, dtm.prof.length, dtm.grid.cells.length, t2 - t1, nd.tops.length, nd.can.cells.length, info, same ? 'ok' : 'DIFF');
if (!same || nd.tops.length !== T.length) { console.log('kit test FAILED: tops', nd.tops.length, 'of', T.length); process.exit(1); }

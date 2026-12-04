// node tools/stagegeo/sample_tifs.mjs <dir> dtm|ndsm <tif or zip-extracted tif> ...
// Samples the 1 m DTM (ground) or nDSM (height above ground) GeoTIFF sheets along <dir>/route.json with chrome_kit.js's own dtm() /
// ndsm() (the same code the browser runs, so the conventions are the ones test_build.py checked) -> <dir>/dtm.json or <dir>/ndsm.json.
// For when the sandbox can reach geoportaal itself (4 Dec 2026, rally step 65) or Ats attaches the sheets. Needs `npm i --no-save geotiff`.
import { readFileSync, writeFileSync } from 'fs';
import { fromFile } from 'geotiff';
await import('./chrome_kit.js');
const SK = globalThis.SK, [dir, kind, ...files] = process.argv.slice(2);
SK.route = JSON.parse(readFileSync(dir + '/route.json', 'utf8'));
const sheets = [];
for (const f of files) {
  const tif = await fromFile(f), img = await tif.getImage(), [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
  const data = (await img.readRasters({ interleave: true })), w = img.getWidth(), h = img.getHeight(), nod = img.getGDALNoData();
  sheets.push({ ox, oy, rx, ry, w, h, data, nod: nod === null ? -9999 : nod });
  console.log(f.split('/').pop(), w + 'x' + h, 'origin', ox, oy, 'res', rx, ry, 'nodata', nod);
}
let last = sheets[0];
const pick = (E, N) => {
  const ok = (s) => E >= s.ox && E < s.ox + s.w * s.rx && N <= s.oy && N > s.oy + s.h * s.ry;
  if (last && ok(last)) return last;
  for (const s of sheets) if (ok(s)) return (last = s);
  return null;
};
const bil = (E, N) => { // bilinear, edges and nodata handled (falls back to the nearest pixel)
  const s = pick(E, N); if (!s) return NaN;
  const fx = Math.min(s.w - 1.001, Math.max(0, (E - s.ox) / s.rx - 0.5)), fy = Math.min(s.h - 1.001, Math.max(0, (N - s.oy) / s.ry - 0.5));
  const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y, k = y * s.w + x, d = s.data;
  const a = d[k], b = d[k + 1], c = d[k + s.w], e = d[k + s.w + 1], bad = (q) => q === s.nod || q < -100 || !(q === q);
  if (bad(a) || bad(b) || bad(c) || bad(e)) { const q = d[Math.round(fy) * s.w + Math.round(fx)]; return bad(q) ? NaN : q; }
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
};
const near = (E, N) => { const s = pick(E, N); if (!s) return NaN; const q = s.data[Math.floor((N - s.oy) / s.ry) * s.w + Math.floor((E - s.ox) / s.rx)]; return q === s.nod || q < -100 ? NaN : q; };
const t0 = Date.now();
if (kind === 'dtm') {
  const D = SK.dtm(bil); let nan = 0; for (const c of D.grid.cells) if (!(c[2] === c[2])) nan++;
  writeFileSync(dir + '/dtm.json', JSON.stringify(D));
  console.log('dtm: rh %d m (%s - %s m), prof %d rows, grid %d cells, %d s', D.rh.length, Math.min(...D.rh) / 100, Math.max(...D.rh) / 100, D.prof.length, D.grid.cells.length, ((Date.now() - t0) / 1000).toFixed(1));
} else {
  const D = SK.ndsm(near, SK.route, 320);
  writeFileSync(dir + '/ndsm.json', JSON.stringify(D));
  console.log('ndsm: %d tree tops, %d cells of 16 m, %d s', D.tops.length, D.can.cells.length, ((Date.now() - t0) / 1000).toFixed(1));
}

// Stage data kit for the Maa- ja Ruumiamet services, run IN THE BROWSER (Claude in Chrome, javascript_tool) because the sandbox cannot
// reach those servers. Rebuilt 3 Dec 2026 (rally step 64). Paste this whole file into javascript_tool on a page of the data host, then
// call the steps (see tools/stagegeo/README.md). Everything works in L-EST97 (EPSG:3301) metres. Results go out through SK.put / SK.show:
// JSON -> gzip -> base64 -> 58 000-character pieces, one per page, read with get_page_text (javascript_tool results are cut at ~1 k).
// Also loads in node (test_kit.mjs) for the parts that need no network.
(function (G) {
  const SK = G.SK = G.SK || {};
  SK.WFS = 'https://gsavalik.envir.ee/geoserver/etak/wfs';
  SK.CHUNK = 58000;

  // ---------- moving data out of / into the page ----------
  SK.put = async (obj) => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const gz = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let b64 = ''; for (let i = 0; i < gz.length; i += 0x8000) b64 += String.fromCharCode.apply(null, gz.subarray(i, i + 0x8000));
    b64 = btoa(b64);
    SK.chunks = []; for (let i = 0; i < b64.length; i += SK.CHUNK) SK.chunks.push(b64.slice(i, i + SK.CHUNK));
    return { json: bytes.length, gzip: gz.length, chunks: SK.chunks.length };
  };
  SK.show = (i) => { // the page shows piece i only (between markers), so get_page_text returns it whole
    document.body.innerHTML = ''; const pre = document.createElement('pre'); pre.style.whiteSpace = 'pre-wrap'; pre.style.wordBreak = 'break-all';
    pre.textContent = '<<SK ' + i + '/' + SK.chunks.length + '>>' + SK.chunks[i] + '<<END>>'; document.body.appendChild(pre); return SK.chunks[i].length;
  };
  SK.rin = ''; SK.take = () => { const v = JSON.parse(SK.rin); SK.rin = ''; return v; }; // data in: SK.rin += '...' (pieces), then SK.take()

  // ---------- ETAK (WFS 2.0, GeoJSON, EPSG:3301) ----------
  SK.caps = async (base = SK.WFS) => {
    const t = await (await fetch(base + '?service=WFS&version=2.0.0&request=GetCapabilities')).text();
    return [...t.matchAll(/<FeatureType>[\s\S]*?<Name>([^<]+)<\/Name>[\s\S]*?<Title>([^<]*)<\/Title>/g)].map((m) => m[1] + ' | ' + m[2]);
  };
  SK.fields = async (layer, base = SK.WFS) => { const fc = await SK.wfs(layer, null, base, 3); return fc.features.map((f) => f.properties); };
  SK.wfs = async (layer, bbox, base = SK.WFS, max = 1e9) => { // bbox [E0, N0, E1, N1]; pages of 5000
    const out = { type: 'FeatureCollection', features: [] };
    for (let start = 0; ; start += 5000) {
      const n = Math.min(5000, max - out.features.length);
      const u = base + '?service=WFS&version=2.0.0&request=GetFeature&typeNames=' + encodeURIComponent(layer) + '&outputFormat=application/json&srsName=EPSG:3301'
        + '&count=' + n + '&startIndex=' + start + (bbox ? '&bbox=' + bbox.join(',') + ',EPSG:3301' : '');
      const r = await fetch(u); if (!r.ok) throw new Error(layer + ': HTTP ' + r.status);
      const fc = await r.json(); out.features.push(...fc.features);
      if (fc.features.length < n || out.features.length >= max) break;
    }
    return out;
  };
  SK.etak = async (bbox, layers, base = SK.WFS) => {
    SK.E = SK.E || {}; const log = [];
    for (const L of layers) { try { SK.E[L] = await SK.wfs(L, bbox, base); log.push(L + ' ' + SK.E[L].features.length); } catch (e) { log.push(L + ' ERROR ' + e.message); } }
    return log;
  };

  // ---------- the route and where to sample ----------
  // SK.route = { EN: [[E, N], ...], offs: [...], step: 5, gridR: 480, gridCs: 10 } (gen_stage.py route -> route.json, sent in with SK.rin)
  SK.along = (EN) => { // a point every metre of the route + the length
    const cum = [0]; for (let i = 1; i < EN.length; i++) cum.push(cum[i - 1] + Math.hypot(EN[i][0] - EN[i - 1][0], EN[i][1] - EN[i - 1][1]));
    const L = cum[cum.length - 1];
    const at = (s) => { s = Math.max(0, Math.min(L, s)); let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } const t = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1); return [EN[lo][0] + (EN[hi][0] - EN[lo][0]) * t, EN[lo][1] + (EN[hi][1] - EN[lo][1]) * t]; };
    return { L, at };
  };
  // dtm(H): H(E, N) -> ground height (m) or NaN. rh: every metre (cm); prof: every `step` m, at offs (+ = right of travel, along
  // (ty, -tx) with (tx, ty) the tangent over +-6 m), in 5 cm steps from the centre; grid: 10 m nodes within gridR of the route (dm)
  SK.dtm = (H, R = SK.route) => {
    const A = SK.along(R.EN), n = Math.floor(A.L) + 1, rh = [];
    for (let s = 0; s < n; s++) { const [e, nn] = A.at(s); rh.push(Math.round(H(e, nn) * 100)); }
    for (let s = 0; s < n; s++) if (!(rh[s] === rh[s])) rh[s] = s ? rh[s - 1] : 0;
    const prof = [];
    for (let s = 0; s < n; s += R.step) {
      const [e, nn] = A.at(s), a = A.at(s - 6), b = A.at(s + 6), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, hc = rh[s] / 100;
      prof.push(R.offs.map((o) => { const h = H(e + ty * o, nn - tx * o); return h === h ? Math.round((h - hc) / 0.05) : 0; }));
    }
    const cs = R.gridCs, rad = R.gridR, cells = new Map();
    let E0 = 1e12, N0 = 1e12; for (const [e, nn] of R.EN) { E0 = Math.min(E0, e); N0 = Math.min(N0, nn); }
    E0 = Math.floor((E0 - rad - cs) / cs) * cs; N0 = Math.floor((N0 - rad - cs) / cs) * cs;
    for (let s = 0; s < A.L; s += 20) {
      const [e, nn] = A.at(s), r = Math.ceil(rad / cs);
      const ci = Math.round((e - E0) / cs), cj = Math.round((nn - N0) / cs);
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        const k = j * 100000 + i; if (cells.has(k)) continue;
        const ge = E0 + i * cs, gn = N0 + j * cs; if (Math.hypot(ge - e, gn - nn) > rad) continue;
        const h = H(ge, gn); if (h === h) cells.set(k, [j, i, Math.round(h * 10)]);
      }
    }
    return { rh, prof, grid: { E0, N0, cs, cells: [...cells.values()] } };
  };
  // ndsm(S): S(E, N) -> surface minus ground (m) on the 1 m grid. tops: local maxima >= 3 m (5 x 5 m window) within R m of the route;
  // can: 16 m cells, cover = share of the cell's pixels >= 3 m, canopy = the mean height of those pixels
  SK.ndsm = (S, R = SK.route, rad = 320) => {
    const A = SK.along(R.EN), seen = new Set(), tops = [], can = new Map();
    for (let s = 0; s < A.L; s += 32) {
      const [e, nn] = A.at(s), I = Math.floor(e / 16), J = Math.floor(nn / 16), r = Math.ceil(rad / 16);
      for (let jj = J - r; jj <= J + r; jj++) for (let ii = I - r; ii <= I + r; ii++) {
        const key = jj * 1000000 + ii; if (seen.has(key)) continue;
        if (Math.hypot((ii + 0.5) * 16 - e, (jj + 0.5) * 16 - nn) > rad) continue; seen.add(key);
        let c = 0, hs = 0, any = 0;
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const pe = ii * 16 + x + 0.5, pn = jj * 16 + y + 0.5, v = S(pe, pn); if (!(v === v)) continue; any++;
          if (v >= 3) {
            c++; hs += v; let top = true;
            for (let dy = -2; dy <= 2 && top; dy++) for (let dx = -2; dx <= 2; dx++) { if (!dx && !dy) continue; const w = S(pe + dx, pn + dy); if (w > v || (w === v && (dy < 0 || (dy === 0 && dx < 0)))) { top = false; break; } }
            if (top) tops.push([Math.round(pe * 10) / 10, Math.round(pn * 10) / 10, Math.round(v * 10) / 10]);
          }
        }
        if (any) can.set(key, [jj, ii, Math.round(c / any * 100) / 100, c ? Math.round(hs / c * 10) / 10 : 0]);
      }
    }
    let I0 = 1e9, J0 = 1e9; for (const [J, I] of can.values()) { I0 = Math.min(I0, I); J0 = Math.min(J0, J); }
    return { tops, can: { I0, J0, cells: [...can.values()] } };
  };

  // ---------- rasters (the 1 m DTM / nDSM GeoTIFF sheets) ----------
  SK.sheets = SK.sheets || [];
  SK.loadTif = async (url) => { // geotiff.js from the CDN (if the page blocks it: try another Maa-amet page, or about:blank)
    SK.GT = SK.GT || await import('https://cdn.jsdelivr.net/npm/geotiff@2.1.3/+esm');
    const tif = await SK.GT.fromUrl(url), img = await tif.getImage(), [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
    const data = (await img.readRasters({ interleave: true })), w = img.getWidth(), h = img.getHeight(), nod = img.getGDALNoData();
    const sh = { url, ox, oy, rx, ry, w, h, data, nod }; SK.sheets.push(sh); return { url, w, h, ox, oy, rx, ry, nodata: nod };
  };
  SK.sample = (sheets = SK.sheets) => (E, N) => { // bilinear over whichever loaded sheet holds the point
    for (const s of sheets) {
      const fx = (E - s.ox) / s.rx - 0.5, fy = (N - s.oy) / s.ry - 0.5;
      if (fx < 0 || fy < 0 || fx > s.w - 1.001 || fy > s.h - 1.001) continue;
      const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y, k = y * s.w + x, d = s.data;
      const a = d[k], b = d[k + 1], c = d[k + s.w], e = d[k + s.w + 1];
      if ([a, b, c, e].some((q) => q === s.nod || q < -100)) return a === s.nod || a < -100 ? NaN : a;
      return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
    }
    return NaN;
  };

  // ---------- roof colours from the orthophoto WMS ----------
  // roofs(list of [id, E, N, r]): a small picture around each building centre, the mean colour of its middle (r m) -> {id: 0xRRGGBB}
  SK.roofs = async (list, wms = 'https://kaart.maaamet.ee/wms/fotokaart', layer = 'EESTIFOTO') => {
    const out = {}, cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d', { willReadFrequently: true });
    for (const [id, E, N, r] of list) {
      const h = Math.max(3, r), u = wms + '?service=WMS&version=1.1.1&request=GetMap&layers=' + layer + '&styles=&srs=EPSG:3301&format=image/png&width=32&height=32&bbox=' + [E - h, N - h, E + h, N + h].join(',');
      try {
        const bm = await createImageBitmap(await (await fetch(u)).blob()); g.drawImage(bm, 0, 0, 32, 32);
        const px = g.getImageData(8, 8, 16, 16).data; let R = 0, Gc = 0, B = 0; for (let i = 0; i < px.length; i += 4) { R += px[i]; Gc += px[i + 1]; B += px[i + 2]; }
        const n = px.length / 4; out[id] = (Math.round(R / n) << 16) | (Math.round(Gc / n) << 8) | Math.round(B / n);
      } catch (e) { out[id] = -1; }
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);

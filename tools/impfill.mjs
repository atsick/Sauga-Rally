// (step 122) the far trees' billboards: how many pixels they ask the graphics chip for, as rectangles and as outlines, and what is really tree.
// node tools/impfill.mjs [html] [stage] [s,s,...] [presets] ; ATLAS=/tmp/x.png saves the first preset's pictures
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const [html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url)), stage = '0', list = '1300,3000', presets = 'low,high'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=480,270'] });
for (const q of presets.split(',')) {
  const page = await browser.newPage(); await page.setViewport({ width: 480, height: 270 });
  page.on('pageerror', (e) => console.log('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|ERR_|Failed to load/.test(m.text())) console.log(m.text().slice(0, 600)); });
  await page.goto('file://' + html + '?q=' + q + '&stage=' + stage + '&weather=sun&police=0&traffic=0');
  await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
  await page.evaluate(() => window.__game.rally.start());
  await new Promise((r) => setTimeout(r, 4000));
  const out = await page.evaluate((spots) => {
    const g = window.__game, F = g.sc.foliage, W = g.world, res = [];
    for (const IS of [0, 1, 2, 3, 4]) { // (0 = as the preset has it)
      const T0 = { low: [52, 300], medium: [86, 520], high: [116, 800], ultra: [210, 1300] }[new URLSearchParams(location.search).get('q')];
      const V = F.impInfo().IV, T = { lod0: T0[0], dist: T0[1], lodM: 16, lod0M: T0[0], shadows: false, imp: IS ? [V, 192, IS] : [V, 192, F.impInfo().IS] };
      const sum = { rect: 0, outline: 0, tree: 0, n: 0, tris: 0 }, t0 = performance.now(); let bake = 0;
      for (const s of spots) {
        const i = Math.round(s / W.DS), x = W.road.rx[i], z = W.road.rz[i];
        F.updateTrees(x, z, T, 1e9, 0); if (!bake) bake = performance.now() - t0;
        const I = F.impInfo(); 
        if (!I.fill) { // what is really tree, per prototype (the first picture)
          I.fill = I.flat.map((P, p) => { const px = new Uint8Array(I.IMP_TILE * I.IMP_TILE * 4), k = p * I.IV; g.renderer.readRenderTargetPixels(I.imp.albedo, (k % I.IC) * I.IMP_TILE, Math.floor(k / I.IC) * I.IMP_TILE, I.IMP_TILE, I.IMP_TILE, px); let n = 0; for (let j = 3; j < px.length; j += 4) if (px[j] > 80) n++; return n / (I.IMP_TILE * I.IMP_TILE); });
        }
        F.treeGroup.children.forEach((m) => { if (!m.material || m.material.name !== 'impostor') return;
          const P = m.geometry.attributes.position.array, O = m.geometry.attributes.aOff.array, nv = (I.IS + 1) * 2;
          for (let v = 0; v < P.length / 3; v += nv) {
            const d = Math.hypot(P[v * 3] - x, P[v * 3 + 2] - z); if (d < T.lod0 || d > T.dist) continue;
            const p = Math.round(O[v * 4 + 3] / I.IV), pr = I.flat[p]; let a = 0;
            for (let k = 0; k < I.IS; k++) a += (O[(v + k * 2 + 1) * 4] + O[(v + k * 2 + 3) * 4]) * (O[(v + k * 2 + 2) * 4 + 1] - O[(v + k * 2) * 4 + 1]);
            // the scale of this tree, from its outline
            const w = Math.max(...pr.out.map((q) => q[0])) * pr.iw, W2 = Math.max(...pr.out.map((q, k) => O[(v + k * 2 + 1) * 4])), sx = W2 / w, sy = (O[(v + nv - 1) * 4 + 1] - O[v * 4 + 1]) / ((pr.out[I.IS][1] - pr.out[0][1]) * (pr.y1 - pr.y0));
            sum.outline += a / d / d; sum.rect += 2 * pr.hw * sx * (pr.y1 - pr.y0) * sy / d / d; sum.tree += I.fill[p] * 2 * pr.iw * sx * (pr.y1 - pr.y0) * sy / d / d; sum.n++; sum.tris += I.IS * 2;
          } });
      }
      res.push({ strips: F.impInfo().IS, pictures: F.impInfo().IV, trees: Math.round(sum.n / spots.length), outlinePct: +(100 * sum.outline / sum.rect).toFixed(1), treePct: +(100 * sum.tree / sum.rect).toFixed(1), bakeMs: Math.round(bake) });
    }
    return res;
  }, list.split(',').map(Number));
  console.log(q); for (const r of out) console.log('  ' + JSON.stringify(r));
  if (process.env.ATLAS && q === presets.split(',')[0]) {
    const url = await page.evaluate(() => { const g = window.__game, I = g.sc.foliage.impInfo(), w = I.IC * I.IMP_TILE, h = I.IR * I.IMP_TILE, px = new Uint8Array(w * h * 4); g.renderer.readRenderTargetPixels(I.imp.albedo, 0, 0, w, h, px);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h); for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(d, 0, 0);
      x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#e8e4da'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#f40'; x.lineWidth = 2;
      I.flat.forEach((P, p) => { for (let k = 0; k < I.IV; k++) { const q = p * I.IV + k, x0 = (q % I.IC) * I.IMP_TILE, y0 = h - Math.floor(q / I.IC) * I.IMP_TILE, T = I.IMP_TILE; x.beginPath(); P.out.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](x0 + T / 2 + a * T / 2, y0 - b * T)); [...P.out].reverse().forEach(([a, b]) => x.lineTo(x0 + T / 2 - a * T / 2, y0 - b * T)); x.closePath(); x.stroke(); } });
      return c.toDataURL('image/png'); });
    fs.writeFileSync(process.env.ATLAS, Buffer.from(url.split(',')[1], 'base64'));
  }
  await page.close();
}
await browser.close();

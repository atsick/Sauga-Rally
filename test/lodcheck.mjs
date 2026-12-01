// numeric check of the tree levels of detail: the same forest view drawn as (a) normal, (b) all mid-detail, (c) all billboards.
// Prints mean colour differences per region (no image). usage: node test/_imp.mjs <html> [query]
import puppeteer from 'puppeteer-core';
const [html, query = 'q=medium'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=640,360'] });
const page = await browser.newPage();
await page.setViewport({ width: 640, height: 360 });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') && !/GL Driver|GPU stall|ReadPixels/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 600)); });
await page.goto('file://' + html + '?police=0&traffic=0&wind=0&' + query);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 1500000 });
const res = await page.evaluate(async () => {
  const g = window.__game, raf = () => new Promise((r) => requestAnimationFrame(r)), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('help').classList.add('hide');
  const w0 = g.world, rd = w0.road; let best = -1, bi = 0;
  for (let i = 0; i < w0.M; i += 10) { let f = 0; for (let k = 0; k < 60; k += 10) { const j = (i + k) % w0.M; f += w0.forestAt(rd.rx[j] - rd.tz[j] * 25, rd.rz[j] + rd.tx[j] * 25) + w0.forestAt(rd.rx[j] + rd.tz[j] * 25, rd.rz[j] - rd.tx[j] * 25); } if (f > best) { best = f; bi = i; } }
  g.teleport(bi / w0.M, 0, 0);
  for (let k = 0; k < 4; k++) await raf();
  g.setPaused(true);
  const gl = g.renderer.getContext(), cv = g.renderer.domElement, w = cv.width, h = cv.height;
  const grab = async () => {
    for (let k = 0; k < 3; k++) { await raf(); g.sc.prime(g.camera.position.x, g.camera.position.z); await raf(); }
    await sleep(600); await raf();
    g.post.render(0, 0);
    const px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const GX = 8, GY = 6, grid = [];
    for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let y = Math.floor(gy * h / GY); y < Math.floor((gy + 1) * h / GY); y++) for (let x = Math.floor(gx * w / GX); x < Math.floor((gx + 1) * w / GX); x++) { const i = (y * w + x) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; }
      grid.push([r / n, gg / n, b / n]);
    }
    g.renderer.info.autoReset = false; g.renderer.info.reset(); g.post.render(0, 0);
    return { grid, tris: g.renderer.info.render.triangles, calls: g.renderer.info.render.calls };
  };
  const base = Object.assign({}, g.sc.treeLod);
  const out = { forest: best / 12, base };
  out.normal = await grab();
  out.mid = out.normal;
  g.sc.setTreeLod({ lod0: -1000 }); out.imp = await grab();
  g.sc.setTreeLod({ lod0: 5000 }); out.near = await grab();
  return out;
});
const cmp = (a, b) => { let s = 0, mx = 0, d3 = [0, 0, 0]; a.grid.forEach((c, i) => c.forEach((v, k) => { const d = b.grid[i][k] - v; s += Math.abs(d); d3[k] += d; if (Math.abs(d) > mx) mx = Math.abs(d); })); return 'mean abs ' + (s / a.grid.length / 3).toFixed(2) + '  max cell ' + mx.toFixed(1) + '  mean shift rgb ' + d3.map((v) => (v / a.grid.length).toFixed(1)).join(','); };
console.log('forest', res.forest.toFixed(2), 'lod', JSON.stringify(res.base));
for (const k of ['normal', 'near', 'mid', 'imp']) console.log(k.padEnd(7), 'tris', res[k].tris, 'calls', res[k].calls, ' frame mean', [0, 1, 2].map((c) => (res[k].grid.reduce((s, v) => s + v[c], 0) / res[k].grid.length).toFixed(1)).join(','));
console.log('near (all full detail) vs mid       :', cmp(res.near, res.mid));
console.log('near (all full detail) vs billboards:', cmp(res.near, res.imp));
console.log('normal vs billboards                :', cmp(res.normal, res.imp));
const row = (g) => { for (let r = 5; r >= 0; r--) console.log(g.grid.slice(r * 8, r * 8 + 8).map((c) => c.map(Math.round).join('/')).join('  ')); };
console.log('near:'); row(res.near); console.log('billboards:'); row(res.imp);
console.log(logs.length ? logs.slice(0, 10).join('\n') : 'no console errors');
await browser.close();

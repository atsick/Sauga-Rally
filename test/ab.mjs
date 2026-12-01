// usage: node test/_ab.mjs <html> "<query>" <out.json> [frac] -> mean colour of the rendered frame on a 12 x 8 grid (numbers only, no image)
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const [html, query, out, frac = '0.3', W = '640', H = '360'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${W},${H}`] });
const page = await browser.newPage();
await page.setViewport({ width: +W, height: +H });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') && !/GL Driver|GPU stall|ReadPixels/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 600)); });
await page.goto('file://' + html + '?police=0&traffic=0&' + query);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 1500000 });
const res = await page.evaluate(async (frac) => {
  const g = window.__game, raf = () => new Promise((r) => requestAnimationFrame(r)), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('help').classList.add('hide');
  g.teleport(+frac, 0, 0);
  for (let k = 0; k < 4; k++) await raf();
  g.setPaused(true);
  for (let k = 0; k < 3; k++) { g.sc.prime(g.camera.position.x, g.camera.position.z); await raf(); }
  await sleep(1500); await raf(); await raf();
  const gl = g.renderer.getContext(), cv = g.renderer.domElement, w = cv.width, h = cv.height;
  g.post.render(0, 0);
  const px = new Uint8Array(w * h * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const GX = 12, GY = 8, grid = [];
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    let r = 0, gg = 0, b = 0, n = 0, v = 0;
    const x0 = Math.floor(gx * w / GX), x1 = Math.floor((gx + 1) * w / GX), y0 = Math.floor(gy * h / GY), y1 = Math.floor((gy + 1) * h / GY);
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * w + x) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; }
    r /= n; gg /= n; b /= n;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * w + x) * 4; v += (px[i + 1] - gg) ** 2; }
    grid.push([+r.toFixed(1), +gg.toFixed(1), +b.toFixed(1), +Math.sqrt(v / n).toFixed(1)]);
  }
  return { w, h, grid, scale: g.post.scale, hdr: g.post.hdr, cam: g.camera.position.toArray().map((v) => +v.toFixed(2)), info: { geo: g.renderer.info.memory.geometries, tex: g.renderer.info.memory.textures } };
}, frac);
res.logs = logs;
writeFileSync(out, JSON.stringify(res));
console.log(out, res.w + 'x' + res.h, 'hdr', res.hdr, 'logs:', logs.length ? '\n' + logs.slice(0, 12).join('\n') : 'none');
await browser.close();

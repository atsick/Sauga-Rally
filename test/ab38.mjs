// (3 Dec, step 53) A/B of the WHOLE game loop: two builds, a fake clock (30 fps), the same autopilot keys, fresh browser storage.
// node test/ab38.mjs <build.html> out.json [secs] [stage] [storage json]; compare the rows of two runs (car x, z, yaw, km/h every 0.5 s)
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
import fs from 'node:fs';
const [html, out, secs = '20', stage = '0', store = '{}'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 3600000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
await page.evaluateOnNewDocument((st) => {
  try { localStorage.clear(); localStorage.setItem('rally_radio', 'loop'); const S = JSON.parse(st); for (const k in S) localStorage.setItem(k, S[k]); } catch (e) {}
  const orig = window.requestAnimationFrame.bind(window); window.__raf = [];
  window.requestAnimationFrame = (cb) => (window.__manual ? (window.__raf.push(cb), 1) : orig(cb));
}, store);
await page.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=' + stage);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(1500);
await page.evaluate(() => { window.__manual = true; window.__t = performance.now(); }); await wait(300);
const pump = (n) => page.evaluate((n) => { for (let f = 0; f < n; f++) { window.__t += 1000 / 30; const cbs = window.__raf.splice(0); for (const cb of cbs) cb(window.__t); } }, n);
await pump(5);
await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await pump(10);
await page.evaluate(() => window.__game.rally.update(6)); await pump(3);
const info = await page.evaluate(() => { const g = window.__game, P = g.car.P, o = {}; for (const k in P) if (typeof P[k] !== 'object' || P[k] === null) o[k] = P[k]; return { st: g.rally.state, P: o, gk: JSON.stringify(g.WEATHER.gk), C: (g.car.P.surf || []).map((s) => s.C) }; });
// manual frames
const rec = await page.evaluate(async (secs) => {
  const g = window.__game, c = g.car, W = g.world, R = W.road, inp = g.input, rows = [], gks = [];
  const DS = W.DS || (R.s ? R.s[1] - R.s[0] : 2);
  for (let f = 0; f < secs * 30; f++) {
    const r = W.nearestRoad(c.px, c.pz, 40);
    if (r) { const i0 = Math.round(r.s / DS), i = Math.min(R.rx.length - 1, i0 + Math.round((6 + c.speed * 0.45) / DS)); const ang = Math.atan2(-(R.rx[i] - c.px), -(R.rz[i] - c.pz)); let e = ang - c.yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      let bend = 0; for (let j = i0; j < Math.min(R.rx.length - 1, i0 + Math.round(60 / DS)); j++) bend = Math.max(bend, Math.abs(R.curv ? R.curv[j] || 0 : 0));
      const vmax = Math.min(26, Math.sqrt(7 / Math.max(bend, 1e-3))); inp.left = e > 0.025; inp.right = e < -0.025; inp.up = c.speed < vmax; inp.down = c.speed > vmax + 3; }
    window.__t += 1000 / 30; const cbs = window.__raf.splice(0); for (const cb of cbs) cb(window.__t);
    if (f % 15 === 0) { rows.push([f / 30, +c.px.toFixed(4), +c.pz.toFixed(4), +c.yaw.toFixed(5), +(c.speed * 3.6).toFixed(3), c.dents.length, +g.rally.progress.toFixed(2)]); gks.push(JSON.stringify(g.WEATHER.gk)); }
    if (f % 30 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return { rows, gks };
}, +secs);
fs.writeFileSync(out, JSON.stringify({ info, rec, logs }, null, 1));
console.log(out, info.st, rec.rows[rec.rows.length - 1], logs.join(' '));
await browser.close();

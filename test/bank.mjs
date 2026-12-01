// Browser smoke test of 'bank or push' (no screenshots): node test/bank.mjs after a build. Slow load (~60 s in SwiftShader).
// Checks: the at-risk read-out in the Police Heat panel, the teal arrow on the minimap rim towards the nearest hideout (counted as
// teal pixels on the minimap canvas), the M map drawing with hideouts, banking by sitting in a hideout, the save, no console errors.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const html = fileURLToPath(new URL('../dist/gravel-road.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.evaluateOnNewDocument(() => { try { localStorage.removeItem('rally_stars_v1'); } catch (e) { /* */ } });
await page.goto('file://' + html + '?q=low&traffic=2');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 240000 });
const out = await page.evaluate(async () => {
  const g = window.__game, P = g.police, car = g.car, wait = (ms) => new Promise((r) => setTimeout(r, ms)), res = {}, $ = (id) => document.getElementById(id).textContent;
  const teal = () => { const c = document.getElementById('mapc'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 53) < 12 && Math.abs(d[i + 1] - 208) < 12 && Math.abs(d[i + 2] - 192) < 12) n++; return n; };
  g.teleport(0.3, 0, 0); await wait(2500);
  res.hideouts = P.hideouts.map((p) => p.name + ' ' + p.kind);
  res.panel0 = [$('st1'), $('st2'), document.getElementById('st3').style.display];
  const n0 = P.nearestHideout(); res.nearest = n0.p.name + ' ' + Math.round(n0.d) + ' m';
  res.tealNoRisk = teal();
  P.score.risk = 6; await wait(2500);
  res.panelRisk = [$('st1'), $('st2'), $('st3')];
  res.tealRisk = teal(); // the arrow (unless the hideout itself is on the minimap, then its icon)
  g.hud.openMap(true); await wait(600); res.mapOpen = g.hud.mapOpen; g.hud.openMap(false);
  // sit in the hideout
  const h = n0.p, hold = setInterval(() => { car.px = h.x + 3; car.pz = h.z + 3; car.vx = car.vz = 0; car.speed = 0; }, 4);
  for (let k = 0; k < 40 && P.score.total === 0; k++) await wait(500);
  res.panelInside = [$('st1'), $('st2'), document.getElementById('st3').style.display];
  clearInterval(hold);
  res.score = JSON.parse(JSON.stringify(P.score)); res.saved = localStorage.getItem('rally_stars_v1');
  res.tealAtHideout = teal(); // the hideout icon on the minimap
  return res;
});
console.log(JSON.stringify(out, null, 1)); console.log('console:', logs.length ? logs : 'clean');
await browser.close();
